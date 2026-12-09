/**
 * OCR Engine for Scanned PDFs and Image-based Academic Documents
 * Priority order:
 * 1. Google Gemini Multimodal (Primary, if GEMINI_API_KEY is configured and available)
 * 2. Local Tesseract.js OCR (Secondary Fallback — works completely offline without API credits)
 */

import {
  AIProviderCallError,
  callGeminiContent,
} from "@/lib/ai/provider";

export interface ImageOCRResult {
  text: string;
  provider: "gemini-vision" | "openai-vision" | "tesseract" | "none";
  confidence: number;
  warning?: string;
}

export interface ScannedPDFOCRResult {
  pageTexts: Map<number, string>;
  provider: "gemini-pdf" | "openai-vision" | "tesseract" | "none";
  warnings: string[];
}

async function runTesseractOCR(buffer: Buffer): Promise<{ text: string; confidence: number }> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng");
  try {
    const result = await worker.recognize(buffer);
    const text = (result?.data?.text || "").trim();
    const conf =
      typeof result?.data?.confidence === "number"
        ? Math.max(0, Math.min(1, result.data.confidence / 100))
        : 0.65;
    return { text, confidence: conf };
  } finally {
    await worker.terminate();
  }
}

/**
 * Extract readable academic text from PNG/JPG/WEBP images using multimodal AI or local Tesseract OCR.
 */
export async function runOCROnImage(
  buffer: Buffer,
  mimeType: string,
  label = "document image",
  options: { geminiApiKey?: string; openaiApiKey?: string; bypassCooldown?: boolean } = {}
): Promise<ImageOCRResult> {
  const prompt = `Transcribe ALL visible text in this academic ${label} verbatim.
Rules:
1. Preserve exact headings, unit/module numbers, course codes, bullet lists, and numbered lists.
2. Convert any tables into pipe-delimited Markdown rows so columns remain aligned.
3. Do NOT summarize, omit notes, or invent text that is not visible.
4. Output plain transcribed text only.`;

  const geminiKey =
    options.geminiApiKey !== undefined ? options.geminiApiKey : process.env.GEMINI_API_KEY;
  if (geminiKey && geminiKey.trim()) {
    try {
      const res = await callGeminiContent({
        apiKey: geminiKey,
        parts: [
          { text: prompt },
          { inlineData: { mimeType, data: buffer.toString("base64") } },
        ],
        jsonMode: false,
        temperature: 0.1,
        timeoutMs: 35000,
        bypassCooldown: options.bypassCooldown,
      });
      return { text: res.text, provider: "gemini-vision", confidence: 0.92 };
    } catch (err) {
      const reason = err instanceof AIProviderCallError ? err.details.kind : "unavailable";
      console.warn(`Gemini image OCR skipped (${reason}); using built-in Tesseract OCR.`);
    }
  }

  try {
    const localResult = await runTesseractOCR(buffer);
    if (localResult.text.length > 0) {
      return {
        text: localResult.text,
        provider: "tesseract",
        confidence: localResult.confidence,
        warning:
          localResult.confidence < 0.7
            ? "Built-in OCR was used on this image; please review extracted spellings and numbers."
            : undefined,
      };
    }
  } catch (err) {
    console.warn("Local Tesseract OCR failed:", err);
  }

  return {
    text: "",
    provider: "none",
    confidence: 0,
    warning: "OCR could not detect readable text in this image.",
  };
}

/**
 * OCR fallback for scanned PDFs:
 * 1) Uses Gemini native PDF multimodal understanding when configured and available (up to 18 MB).
 * 2) Falls back cleanly to OCRing extracted embedded page images via OpenAI Vision or built-in Tesseract OCR.
 */
export async function runOCROnScannedPDF(
  pdfBuffer: Buffer,
  pageImages: { pageNumber: number; images: Uint8Array[] }[] = [],
  options: { geminiApiKey?: string; openaiApiKey?: string; bypassCooldown?: boolean } = {}
): Promise<ScannedPDFOCRResult> {
  const pageTexts = new Map<number, string>();
  const warnings: string[] = [];

  const geminiKey =
    options.geminiApiKey !== undefined ? options.geminiApiKey : process.env.GEMINI_API_KEY;
  if (geminiKey && geminiKey.trim() && pdfBuffer.length <= 18 * 1024 * 1024) {
    try {
      const prompt = `You are a high-precision OCR engine for academic PDF documents.
Extract ALL visible text page by page verbatim without summarizing or omitting any lines, tables, footnotes, marks, or syllabus items.
Return strictly valid JSON:
{
  "pages": [
    { "pageNumber": 1, "text": "Full verbatim text of page 1..." }
  ]
}`;
      const res = await callGeminiContent({
        apiKey: geminiKey,
        parts: [
          { text: prompt },
          { inlineData: { mimeType: "application/pdf", data: pdfBuffer.toString("base64") } },
        ],
        jsonMode: true,
        temperature: 0.1,
        timeoutMs: 40000,
        bypassCooldown: options.bypassCooldown,
      });

      const cleaned = res.text
        .trim()
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/, "");
      const parsed = JSON.parse(cleaned) as {
        pages?: { pageNumber?: number; text?: string }[];
      };
      if (Array.isArray(parsed.pages) && parsed.pages.length > 0) {
        for (const p of parsed.pages) {
          const pNum = typeof p.pageNumber === "number" ? p.pageNumber : pageTexts.size + 1;
          const pText = typeof p.text === "string" ? p.text.trim() : "";
          if (pText) pageTexts.set(pNum, pText);
        }
        if (pageTexts.size > 0) {
          return { pageTexts, provider: "gemini-pdf", warnings };
        }
      }
    } catch (err) {
      const reason = err instanceof AIProviderCallError ? err.details.kind : "unavailable";
      console.warn(`Gemini scanned-PDF OCR skipped (${reason}); switching to embedded-image OCR.`);
    }
  }

  let usedProvider: ScannedPDFOCRResult["provider"] = "none";

  for (const entry of pageImages) {
    const parts: string[] = [];
    for (const imgBytes of entry.images) {
      const res = await runOCROnImage(
        Buffer.from(imgBytes),
        "image/png",
        `scanned PDF page ${entry.pageNumber}`,
        { geminiApiKey: "", bypassCooldown: options.bypassCooldown }
      );
      if (res.text) {
        parts.push(res.text);
        if (usedProvider === "none") {
          usedProvider = res.provider === "tesseract" ? "tesseract" : "none";
        }
      }
      if (res.warning) warnings.push(`Page ${entry.pageNumber}: ${res.warning}`);
    }
    if (parts.length > 0) {
      pageTexts.set(entry.pageNumber, parts.join("\n\n"));
    }
  }

  if (pageTexts.size === 0) {
    warnings.push(
      "Scanned PDF pages contained no extractable embedded text or recoverable OCR images."
    );
  } else if (usedProvider === "tesseract") {
    warnings.push(
      "Built-in OCR extracted text from scanned pages; please verify spellings and structure during review."
    );
  }

  return { pageTexts, provider: usedProvider, warnings: Array.from(new Set(warnings)) };
}
