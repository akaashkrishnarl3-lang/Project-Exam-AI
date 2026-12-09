import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getAllProviderStatuses,
  testProviderConnection,
  type AIProviderName,
} from "@/lib/ai/provider";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const url = new URL(req.url);
    const autoVerify = url.searchParams.get("verify") === "1";
    const statuses = await getAllProviderStatuses({ autoVerifyIfUntested: autoVerify });
    return NextResponse.json(statuses);
  } catch {
    return NextResponse.json(
      { error: "Unable to read AI provider status." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as { provider?: string };
    const target = body.provider;

    if (target !== "gemini" && target !== "openai" && target !== "all") {
      return NextResponse.json(
        { error: "Invalid provider specified. Use 'gemini', 'openai', or 'all'." },
        { status: 400 }
      );
    }

    if (target === "all") {
      await Promise.all([
        testProviderConnection("gemini", { forceProbe: true }),
        testProviderConnection("openai", { forceProbe: true }),
      ]);
    } else {
      await testProviderConnection(target as AIProviderName, { forceProbe: true });
    }

    const statuses = await getAllProviderStatuses({ autoVerifyIfUntested: false });
    return NextResponse.json(statuses);
  } catch {
    return NextResponse.json(
      { error: "Failed to run AI provider connection test." },
      { status: 500 }
    );
  }
}
