import jwt from "jsonwebtoken";
import { NextResponse } from "next/server";
import { getJwtSecret, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface ResetTokenPayload {
  userId: string;
  purpose: "password_reset";
  phSig: string;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const token = typeof body?.token === "string" ? body.token.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!token) {
      return NextResponse.json({ error: "Reset token is missing." }, { status: 400 });
    }
    if (!password || password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters long." },
        { status: 400 }
      );
    }

    let payload: ResetTokenPayload;
    try {
      payload = jwt.verify(token, getJwtSecret()) as ResetTokenPayload;
    } catch {
      return NextResponse.json({ error: "Invalid or expired reset link." }, { status: 400 });
    }

    if (payload.purpose !== "password_reset" || !payload.userId) {
      return NextResponse.json({ error: "Invalid reset token." }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { id: true, passwordHash: true },
    });

    if (!user) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    const currentSig = (user.passwordHash || "").slice(0, 12);
    if (payload.phSig !== currentSig) {
      return NextResponse.json(
        { error: "This reset link has already been used or is no longer valid." },
        { status: 400 }
      );
    }

    const nextHash = await hashPassword(password);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: nextHash },
    });

    return NextResponse.json({
      success: true,
      message: "Your password has been updated. You can now sign in.",
    });
  } catch {
    return NextResponse.json({ error: "Unable to reset password." }, { status: 500 });
  }
}
