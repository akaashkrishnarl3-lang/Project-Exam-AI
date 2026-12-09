/**
 * Centralized AI Provider Manager for PrepAI
 * - Reads configurable model IDs from environment (GEMINI_MODEL / OPENAI_MODEL)
 * - Initializes and manages Google Gemini and OpenAI REST integrations server-side
 * - Distinguishes invalid API keys, model_not_found, insufficient_credits, quota_exceeded,
 *   temporary rate limits, timeouts, and network/service unavailability
 * - Applies exponential backoff ONLY for temporary retryable failures (rate_limit, timeout, 5xx/network)
 * - Never retries exhausted credits/billing or invalid keys; maintains per-key cooldowns
 * - Tracks sanitized per-provider health telemetry & supports lightweight connectivity checks
 * - Never exposes API keys in URLs, error messages, logs, or API responses
 */

import { createHash } from "node:crypto";

export type AIProviderName = "gemini" | "openai";

export type AIErrorKind =
  | "rate_limit"
  | "quota_exceeded"
  | "insufficient_credits"
  | "invalid_key"
  | "auth_failure"
  | "model_not_found"
  | "timeout"
  | "service_unavailable"
  | "empty_response"
  | "disabled"
  | "unknown";

export type ProviderHealthStatus =
  | "connected"
  | "available"
  | "disabled"
  | "not_configured"
  | "authentication_failed"
  | "model_unavailable"
  | "quota_exceeded"
  | "billing_required"
  | "temporarily_unavailable"
  | "unverified";

export interface ProviderStatusSnapshot {
  provider: AIProviderName | "local_nlp";
  displayName: string;
  configured: boolean;
  enabled: boolean;
  model: string;
  status: ProviderHealthStatus;
  statusLabel: string;
  lastSuccessfulAt: string | null;
  lastCheckedAt: string | null;
  latestErrorCategory: AIErrorKind | null;
  latestMessage: string | null;
  billingActionRequired: boolean;
}

export interface ClassifiedAIError {
  provider: AIProviderName;
  kind: AIErrorKind;
  statusCode?: number;
  retryable: boolean;
  tripCooldownMs: number;
  friendlyMessage: string;
}

export class AIProviderCallError extends Error {
  readonly details: ClassifiedAIError;

  constructor(details: ClassifiedAIError) {
    super(details.friendlyMessage);
    this.name = "AIProviderCallError";
    this.details = details;
  }
}

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
export const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";

export function getGeminiModel(override?: string): string {
  const m = (override ?? process.env.GEMINI_MODEL ?? "").trim();
  return m || DEFAULT_GEMINI_MODEL;
}

export function getOpenAIModel(override?: string): string {
  const m = (override ?? process.env.OPENAI_MODEL ?? "").trim();
  return m || DEFAULT_OPENAI_MODEL;
}

/**
 * OpenAI is disabled by default so PrepAI has zero OpenAI billing dependency.
 * Set OPENAI_ENABLED=true in .env only if you explicitly want to activate OpenAI.
 */
export function isOpenAIEnabled(): boolean {
  return (process.env.OPENAI_ENABLED || "").trim().toLowerCase() === "true";
}

interface CooldownEntry {
  until: number;
  kind: AIErrorKind;
  friendlyMessage: string;
}

interface TelemetryEntry {
  lastSuccessfulAt: string | null;
  lastCheckedAt: string | null;
  latestErrorCategory: AIErrorKind | null;
  latestMessage: string | null;
  verifiedConnected: boolean;
}

const providerCooldowns = new Map<string, CooldownEntry>();
const providerTelemetry = new Map<string, TelemetryEntry>();

function keyFingerprint(provider: AIProviderName, apiKey: string, model?: string): string {
  const hash = createHash("sha256").update(apiKey.trim()).digest("hex").slice(0, 12);
  return `${provider}:${hash}:${model || "default"}`;
}

function telemetryKey(provider: AIProviderName, apiKey: string, model: string): string {
  const hash = apiKey.trim()
    ? createHash("sha256").update(apiKey.trim()).digest("hex").slice(0, 12)
    : "none";
  return `${provider}:${hash}:${model}`;
}

export function resetProviderCooldowns(): void {
  providerCooldowns.clear();
  providerTelemetry.clear();
}

export function isProviderInCooldown(
  provider: AIProviderName,
  apiKey: string,
  model?: string
): CooldownEntry | null {
  if (!apiKey.trim()) return null;
  const resolvedModel =
    model || (provider === "gemini" ? getGeminiModel() : getOpenAIModel());
  const fp = keyFingerprint(provider, apiKey, resolvedModel);
  const entry = providerCooldowns.get(fp);
  if (!entry) return null;
  if (Date.now() >= entry.until) {
    providerCooldowns.delete(fp);
    return null;
  }
  return entry;
}

function setProviderCooldown(
  provider: AIProviderName,
  apiKey: string,
  model: string,
  details: ClassifiedAIError
): void {
  if (details.tripCooldownMs <= 0 || !apiKey.trim()) return;
  const fp = keyFingerprint(provider, apiKey, model);
  providerCooldowns.set(fp, {
    until: Date.now() + details.tripCooldownMs,
    kind: details.kind,
    friendlyMessage: details.friendlyMessage,
  });
}

function clearProviderCooldown(provider: AIProviderName, apiKey: string, model: string): void {
  if (!apiKey.trim()) return;
  providerCooldowns.delete(keyFingerprint(provider, apiKey, model));
}

function recordProviderSuccess(provider: AIProviderName, apiKey: string, model: string): void {
  const tk = telemetryKey(provider, apiKey, model);
  const now = new Date().toISOString();
  providerTelemetry.set(tk, {
    lastSuccessfulAt: now,
    lastCheckedAt: now,
    latestErrorCategory: null,
    latestMessage: null,
    verifiedConnected: true,
  });
  clearProviderCooldown(provider, apiKey, model);
}

function recordProviderFailure(
  provider: AIProviderName,
  apiKey: string,
  model: string,
  details: ClassifiedAIError
): void {
  const tk = telemetryKey(provider, apiKey, model);
  const existing = providerTelemetry.get(tk);
  providerTelemetry.set(tk, {
    lastSuccessfulAt: existing?.lastSuccessfulAt || null,
    lastCheckedAt: new Date().toISOString(),
    latestErrorCategory: details.kind,
    latestMessage: sanitizeMessage(details.friendlyMessage),
    verifiedConnected: false,
  });
}

function sanitizeMessage(msg: string): string {
  return msg
    .replace(/sk-[A-Za-z0-9\-_]{10,}/g, "[redacted]")
    .replace(/AIza[A-Za-z0-9\-_]{10,}/g, "[redacted]")
    .replace(/([?&]key=)[^&\s]+/gi, "$1[redacted]");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function classifyProviderError(
  provider: AIProviderName,
  statusCode: number | undefined,
  rawBody: string
): ClassifiedAIError {
  const lower = (rawBody || "").toLowerCase();
  const label = provider === "gemini" ? "Gemini" : "OpenAI";

  // 1. Check insufficient credits / billing exhaustion FIRST (before generic 429)
  if (
    statusCode === 402 ||
    /credit_balance_exhausted|no credits|insufficient credits|out of credits|billing|payment required|exceeded your plan|hard limit|insufficient_quota/i.test(
      lower
    )
  ) {
    return {
      provider,
      kind: "insufficient_credits",
      statusCode,
      retryable: false,
      tripCooldownMs: 10 * 60 * 1000,
      friendlyMessage:
        provider === "openai"
          ? "OpenAI account has no available API credits. Please update OpenAI billing to restore fallback access."
          : "Gemini billing or credit limit has been reached.",
    };
  }

  // 2. Model unavailable / not found (check both HTTP 404 and explicit NOT_FOUND bodies)
  if (
    statusCode === 404 ||
    (/"status"\s*:\s*"not_found"|is not found|no longer available|not supported for generatecontent|model_not_found|does not exist/i.test(
      lower
    ) &&
      /model/i.test(lower))
  ) {
    return {
      provider,
      kind: "model_not_found",
      statusCode,
      retryable: false,
      tripCooldownMs: 60 * 1000,
      friendlyMessage: `${label} configured model is unavailable or not found for this API key.`,
    };
  }

  // 3. Invalid API key / authentication failure (Google also uses HTTP 400 API_KEY_INVALID)
  if (
    statusCode === 401 ||
    /api_key_invalid|api key not valid|invalid_api_key|incorrect api key|invalid api key|unauthorized|authentication failed/i.test(
      lower
    )
  ) {
    return {
      provider,
      kind: "invalid_key",
      statusCode,
      retryable: false,
      tripCooldownMs: 10 * 60 * 1000,
      friendlyMessage: `${label} API key is invalid or unauthorized.`,
    };
  }

  if (statusCode === 403 || /permission_denied/i.test(lower)) {
    return {
      provider,
      kind: "auth_failure",
      statusCode,
      retryable: false,
      tripCooldownMs: 5 * 60 * 1000,
      friendlyMessage: `${label} API access denied for this project/key.`,
    };
  }

  // 4. Quota exhaustion (429 / RESOURCE_EXHAUSTED with daily/quota limit signals)
  if (
    /resource_exhausted|quota|exceeded your current quota|daily limit|limit:\s*0|free_tier/i.test(
      lower
    )
  ) {
    return {
      provider,
      kind: "quota_exceeded",
      statusCode,
      retryable: false,
      tripCooldownMs: 5 * 60 * 1000,
      friendlyMessage: `${label} API quota exceeded.`,
    };
  }

  // 5. True temporary rate limit (HTTP 429 without billing/quota keywords)
  if (statusCode === 429 || /rate limit|too many requests/i.test(lower)) {
    return {
      provider,
      kind: "rate_limit",
      statusCode,
      retryable: true,
      tripCooldownMs: 30 * 1000,
      friendlyMessage: `${label} is temporarily rate limited. Please retry shortly.`,
    };
  }

  // 6. Temporary service unavailability (5xx)
  if (statusCode && statusCode >= 500) {
    return {
      provider,
      kind: "service_unavailable",
      statusCode,
      retryable: true,
      tripCooldownMs: 45 * 1000,
      friendlyMessage: `${label} service is temporarily experiencing high demand or downtime.`,
    };
  }

  return {
    provider,
    kind: "unknown",
    statusCode,
    retryable: false,
    tripCooldownMs: 0,
    friendlyMessage: `${label} request failed unexpectedly.`,
  };
}

function classifyThrownException(provider: AIProviderName, err: unknown): ClassifiedAIError {
  if (err instanceof AIProviderCallError) return err.details;
  const msg = err instanceof Error ? err.message : String(err);
  const name = err instanceof Error ? err.name : "";
  const label = provider === "gemini" ? "Gemini" : "OpenAI";

  if (name === "AbortError" || /timeout|timed out|etimedout/i.test(msg)) {
    return {
      provider,
      kind: "timeout",
      retryable: true,
      tripCooldownMs: 0,
      friendlyMessage: `${label} request timed out.`,
    };
  }

  return {
    provider,
    kind: "service_unavailable",
    retryable: true,
    tripCooldownMs: 30 * 1000,
    friendlyMessage: `${label} service is temporarily unreachable.`,
  };
}

async function fetchWithRetry(
  provider: AIProviderName,
  apiKey: string,
  model: string,
  doFetch: (signal: AbortSignal) => Promise<Response>,
  options: { timeoutMs?: number; maxRateLimitRetries?: number; bypassCooldown?: boolean } = {}
): Promise<Response> {
  const timeoutMs = options.timeoutMs ?? 40000;
  const maxRetries = options.maxRateLimitRetries ?? 2;

  if (!options.bypassCooldown) {
    const cooldown = isProviderInCooldown(provider, apiKey, model);
    if (cooldown) {
      throw new AIProviderCallError({
        provider,
        kind: cooldown.kind,
        retryable: false,
        tripCooldownMs: 0,
        friendlyMessage: cooldown.friendlyMessage,
      });
    }
  }

  let attempt = 0;
  while (true) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await doFetch(controller.signal);
      clearTimeout(timer);

      if (response.ok) {
        return response;
      }

      const bodyText = await response.text().catch(() => "");
      const classified = classifyProviderError(provider, response.status, bodyText);

      if (!classified.retryable || attempt >= maxRetries) {
        setProviderCooldown(provider, apiKey, model, classified);
        recordProviderFailure(provider, apiKey, model, classified);
        throw new AIProviderCallError(classified);
      }

      const retryAfterSec = parseInt(response.headers.get("retry-after") || "", 10);
      const backoffMs =
        !isNaN(retryAfterSec) && retryAfterSec > 0 && retryAfterSec <= 4
          ? retryAfterSec * 1000
          : Math.min(3500, 650 * Math.pow(2, attempt) + Math.floor(Math.random() * 250));
      attempt++;
      await sleep(backoffMs);
    } catch (err) {
      clearTimeout(timer);
      const classified = classifyThrownException(provider, err);

      if (!classified.retryable || attempt >= maxRetries) {
        if (!(err instanceof AIProviderCallError)) {
          setProviderCooldown(provider, apiKey, model, classified);
          recordProviderFailure(provider, apiKey, model, classified);
        }
        throw err instanceof AIProviderCallError ? err : new AIProviderCallError(classified);
      }

      const backoffMs = 600 * Math.pow(2, attempt);
      attempt++;
      await sleep(backoffMs);
    }
  }
}

export async function callGeminiContent(params: {
  apiKey: string;
  parts: Record<string, unknown>[];
  model?: string;
  jsonMode?: boolean;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
  maxRateLimitRetries?: number;
  bypassCooldown?: boolean;
}): Promise<{ text: string; model: string }> {
  const key = params.apiKey.trim();
  if (!key) {
    throw new AIProviderCallError({
      provider: "gemini",
      kind: "invalid_key",
      retryable: false,
      tripCooldownMs: 0,
      friendlyMessage: "Gemini API key is not configured.",
    });
  }

  const model = getGeminiModel(params.model);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const response = await fetchWithRetry(
    "gemini",
    key,
    model,
    (signal) =>
      fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key,
        },
        signal,
        body: JSON.stringify({
          contents: [{ parts: params.parts }],
          generationConfig: {
            temperature: params.temperature ?? 0.15,
            ...(params.maxOutputTokens ? { maxOutputTokens: params.maxOutputTokens } : {}),
            ...(params.jsonMode ? { responseMimeType: "application/json" } : {}),
          },
        }),
      }),
    {
      timeoutMs: params.timeoutMs,
      maxRateLimitRetries: params.maxRateLimitRetries,
      bypassCooldown: params.bypassCooldown,
    }
  );

  const data = await response.json();
  const parts = data.candidates?.[0]?.content?.parts;
  const text = Array.isArray(parts)
    ? parts.map((p: { text?: string }) => p?.text || "").join("").trim()
    : "";

  if (!text) {
    const emptyErr: ClassifiedAIError = {
      provider: "gemini",
      kind: "empty_response",
      retryable: false,
      tripCooldownMs: 0,
      friendlyMessage: "Gemini returned an empty response.",
    };
    recordProviderFailure("gemini", key, model, emptyErr);
    throw new AIProviderCallError(emptyErr);
  }

  recordProviderSuccess("gemini", key, model);
  return { text, model };
}

export async function callOpenAIChat(params: {
  apiKey: string;
  messages: Record<string, unknown>[];
  model?: string;
  jsonMode?: boolean;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  maxRateLimitRetries?: number;
  bypassCooldown?: boolean;
  allowWhenDisabled?: boolean;
}): Promise<{ text: string; model: string }> {
  if (!isOpenAIEnabled() && !params.allowWhenDisabled) {
    throw new AIProviderCallError({
      provider: "openai",
      kind: "disabled",
      retryable: false,
      tripCooldownMs: 0,
      friendlyMessage: "OpenAI provider is disabled (optional).",
    });
  }

  const key = params.apiKey.trim();
  if (!key) {
    throw new AIProviderCallError({
      provider: "openai",
      kind: "invalid_key",
      retryable: false,
      tripCooldownMs: 0,
      friendlyMessage: "OpenAI API key is not configured.",
    });
  }

  const model = getOpenAIModel(params.model);
  const response = await fetchWithRetry(
    "openai",
    key,
    model,
    (signal) =>
      fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
        },
        signal,
        body: JSON.stringify({
          model,
          temperature: params.temperature ?? 0.15,
          ...(params.maxTokens ? { max_tokens: params.maxTokens } : {}),
          ...(params.jsonMode ? { response_format: { type: "json_object" } } : {}),
          messages: params.messages,
        }),
      }),
    {
      timeoutMs: params.timeoutMs,
      maxRateLimitRetries: params.maxRateLimitRetries,
      bypassCooldown: params.bypassCooldown,
    }
  );

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content || !String(content).trim()) {
    const emptyErr: ClassifiedAIError = {
      provider: "openai",
      kind: "empty_response",
      retryable: false,
      tripCooldownMs: 0,
      friendlyMessage: "OpenAI returned an empty response.",
    };
    recordProviderFailure("openai", key, model, emptyErr);
    throw new AIProviderCallError(emptyErr);
  }

  recordProviderSuccess("openai", key, model);
  return { text: String(content).trim(), model };
}

/**
 * Centralized primary AI provider router:
 * 1. Uses Google Gemini (Primary) if configured and available
 * 2. Throws classified AIProviderCallError cleanly when unavailable so callers fall back to Local NLP
 * (OpenAI is disabled by default and removed from the automatic fallback chain)
 */
export async function callAvailableLLM(params: {
  prompt: string;
  systemPrompt?: string;
  jsonMode?: boolean;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  geminiApiKey?: string;
  bypassCooldown?: boolean;
}): Promise<{ text: string; provider: AIProviderName; model: string }> {
  const geminiKey =
    params.geminiApiKey !== undefined
      ? params.geminiApiKey.trim()
      : (process.env.GEMINI_API_KEY || "").trim();

  if (!geminiKey) {
    throw new AIProviderCallError({
      provider: "gemini",
      kind: "invalid_key",
      retryable: false,
      tripCooldownMs: 0,
      friendlyMessage: "Gemini API key is not configured. Using local fallback engine.",
    });
  }

  const g = await callGeminiContent({
    apiKey: geminiKey,
    parts: [
      {
        text: params.systemPrompt ? `${params.systemPrompt}\n\n${params.prompt}` : params.prompt,
      },
    ],
    jsonMode: params.jsonMode,
    temperature: params.temperature,
    maxOutputTokens: params.maxTokens,
    timeoutMs: params.timeoutMs,
    bypassCooldown: params.bypassCooldown,
  });

  return { text: g.text, provider: "gemini", model: g.model };
}

function mapErrorKindToStatus(kind: AIErrorKind): {
  status: ProviderHealthStatus;
  statusLabel: string;
} {
  switch (kind) {
    case "invalid_key":
    case "auth_failure":
      return { status: "authentication_failed", statusLabel: "Authentication failed" };
    case "model_not_found":
      return { status: "model_unavailable", statusLabel: "Model unavailable" };
    case "quota_exceeded":
      return { status: "quota_exceeded", statusLabel: "Quota exceeded" };
    case "insufficient_credits":
      return { status: "billing_required", statusLabel: "Billing required" };
    case "rate_limit":
    case "timeout":
    case "service_unavailable":
    case "empty_response":
    case "unknown":
    default:
      return { status: "temporarily_unavailable", statusLabel: "Temporarily unavailable" };
  }
}

export function getLocalNlpStatusSnapshot(): ProviderStatusSnapshot {
  return {
    provider: "local_nlp",
    displayName: "Local NLP",
    configured: true,
    enabled: true,
    model: "Built-in Academic NLP + OCR",
    status: "available",
    statusLabel: "Available",
    lastSuccessfulAt: null,
    lastCheckedAt: null,
    latestErrorCategory: null,
    latestMessage:
      "Built-in academic classifier, unit grouping engine, and local OCR ready as offline fallback.",
    billingActionRequired: false,
  };
}

export function getProviderStatusSnapshot(
  provider: AIProviderName,
  overrideApiKey?: string,
  overrideModel?: string
): ProviderStatusSnapshot {
  const apiKey =
    overrideApiKey !== undefined
      ? overrideApiKey.trim()
      : (provider === "gemini"
          ? process.env.GEMINI_API_KEY || ""
          : process.env.OPENAI_API_KEY || ""
        ).trim();

  const model =
    provider === "gemini" ? getGeminiModel(overrideModel) : getOpenAIModel(overrideModel);
  const displayName = provider === "gemini" ? "Google Gemini" : "OpenAI";

  // OpenAI is disabled by default so PrepAI operates cleanly without OpenAI billing dependency
  if (provider === "openai" && !isOpenAIEnabled()) {
    return {
      provider: "openai",
      displayName: "OpenAI",
      configured: Boolean(apiKey),
      enabled: false,
      model,
      status: "disabled",
      statusLabel: "Disabled (Optional)",
      lastSuccessfulAt: null,
      lastCheckedAt: null,
      latestErrorCategory: null,
      latestMessage:
        "OpenAI is disabled by default. Achievex runs on Google Gemini (Primary) and Local NLP (Fallback).",
      billingActionRequired: false,
    };
  }

  if (!apiKey) {
    return {
      provider,
      displayName,
      configured: false,
      enabled: true,
      model,
      status: "not_configured",
      statusLabel: "Not configured",
      lastSuccessfulAt: null,
      lastCheckedAt: null,
      latestErrorCategory: null,
      latestMessage: `No ${provider === "gemini" ? "GEMINI_API_KEY" : "OPENAI_API_KEY"} found in environment configuration.`,
      billingActionRequired: false,
    };
  }

  const tk = telemetryKey(provider, apiKey, model);
  const tel = providerTelemetry.get(tk);

  if (tel?.latestErrorCategory) {
    const mapped = mapErrorKindToStatus(tel.latestErrorCategory);
    return {
      provider,
      displayName,
      configured: true,
      enabled: true,
      model,
      status: mapped.status,
      statusLabel: mapped.statusLabel,
      lastSuccessfulAt: tel.lastSuccessfulAt,
      lastCheckedAt: tel.lastCheckedAt,
      latestErrorCategory: tel.latestErrorCategory,
      latestMessage: tel.latestMessage,
      billingActionRequired: tel.latestErrorCategory === "insufficient_credits",
    };
  }

  if (tel?.verifiedConnected) {
    return {
      provider,
      displayName,
      configured: true,
      enabled: true,
      model,
      status: "connected",
      statusLabel: "Connected",
      lastSuccessfulAt: tel.lastSuccessfulAt,
      lastCheckedAt: tel.lastCheckedAt,
      latestErrorCategory: null,
      latestMessage: `${displayName} (${model}) verified and ready.`,
      billingActionRequired: false,
    };
  }

  // Never report Connected merely because an API key exists in .env
  return {
    provider,
    displayName,
    configured: true,
    enabled: true,
    model,
    status: "unverified",
    statusLabel: "Not tested yet",
    lastSuccessfulAt: tel?.lastSuccessfulAt || null,
    lastCheckedAt: tel?.lastCheckedAt || null,
    latestErrorCategory: null,
    latestMessage: "API key is configured. Click Test Connection to verify live connectivity.",
    billingActionRequired: false,
  };
}

/**
 * Lightweight, safe connectivity check against the configured model.
 * Never runs expensive document analysis, never calls disabled OpenAI, and avoids futile billing retries.
 */
export async function testProviderConnection(
  provider: AIProviderName,
  options: { apiKey?: string; model?: string; forceProbe?: boolean } = {}
): Promise<ProviderStatusSnapshot> {
  if (provider === "openai" && !isOpenAIEnabled()) {
    return getProviderStatusSnapshot("openai", options.apiKey, options.model);
  }

  const apiKey =
    options.apiKey !== undefined
      ? options.apiKey.trim()
      : (provider === "gemini"
          ? process.env.GEMINI_API_KEY || ""
          : process.env.OPENAI_API_KEY || ""
        ).trim();

  const model =
    provider === "gemini" ? getGeminiModel(options.model) : getOpenAIModel(options.model);

  if (!apiKey) {
    return getProviderStatusSnapshot(provider, "", model);
  }

  // Respect existing non-retryable billing/key cooldowns unless explicitly forced via Test Connection
  const cooldown = isProviderInCooldown(provider, apiKey, model);
  if (
    cooldown &&
    !options.forceProbe &&
    (cooldown.kind === "insufficient_credits" || cooldown.kind === "invalid_key")
  ) {
    return getProviderStatusSnapshot(provider, apiKey, model);
  }

  try {
    if (provider === "gemini") {
      await callGeminiContent({
        apiKey,
        model,
        parts: [{ text: "Reply OK" }],
        jsonMode: false,
        temperature: 0,
        maxOutputTokens: 64,
        timeoutMs: 12000,
        maxRateLimitRetries: 0,
        bypassCooldown: Boolean(options.forceProbe),
      });
    } else {
      await callOpenAIChat({
        apiKey,
        model,
        messages: [{ role: "user", content: "OK" }],
        jsonMode: false,
        temperature: 0,
        maxTokens: 1,
        timeoutMs: 12000,
        maxRateLimitRetries: 0,
        bypassCooldown: Boolean(options.forceProbe),
      });
    }
  } catch {
    // Telemetry is already updated cleanly inside fetchWithRetry / call* helpers
  }

  return getProviderStatusSnapshot(provider, apiKey, model);
}

export async function getAllProviderStatuses(options: {
  autoVerifyIfUntested?: boolean;
  cacheTtlMs?: number;
} = {}): Promise<{
  gemini: ProviderStatusSnapshot;
  openai: ProviderStatusSnapshot;
  localNlp: ProviderStatusSnapshot;
}> {
  const ttlMs = options.cacheTtlMs ?? 5 * 60 * 1000;
  let gemini = getProviderStatusSnapshot("gemini");
  const openai = getProviderStatusSnapshot("openai");
  const localNlp = getLocalNlpStatusSnapshot();

  if (options.autoVerifyIfUntested) {
    const needsCheck = (snap: ProviderStatusSnapshot) => {
      if (!snap.configured || !snap.enabled) return false;
      if (!snap.lastCheckedAt) return true;
      if (snap.status === "unverified") return true;
      return Date.now() - new Date(snap.lastCheckedAt).getTime() > ttlMs;
    };

    if (needsCheck(gemini)) {
      gemini = await testProviderConnection("gemini");
    }
  }

  return { gemini, openai, localNlp };
}
