import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = typeof body?.email === "string" ? body.email.toLowerCase().trim() : "";

    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, passwordHash: true, googleId: true },
    });

    if (user && user.googleId && !user.passwordHash) {
      return NextResponse.json({
        success: true,
        message:
          "If this account uses Google Sign-In, return to the login page and choose \"Continue with Google\".",
      });
    }

    return NextResponse.json({
      success: true,
      message:
        "Password reset email delivery is not configured on this local server. If you registered with Google, sign in with Google; otherwise contact your administrator.",
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to process password reset request." },
      { status: 500 }
    );
  }
}
