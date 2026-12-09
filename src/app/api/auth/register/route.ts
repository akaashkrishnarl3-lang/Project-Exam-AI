import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, signToken, setSessionCookie } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, email, password, studyHours } = body;

    if (!name || !email || !password) {
      return NextResponse.json(
        { error: "Name, email, and password are required." },
        { status: 400 }
      );
    }

    const cleanEmail = email.toLowerCase().trim();

    const existing = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (existing) {
      const errorMsg = existing.googleId && !existing.passwordHash
        ? "An account with this email already exists via Google Sign-In. Please sign in with Google."
        : "An account with this email already exists. Please log in.";
      return NextResponse.json(
        { error: errorMsg },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: cleanEmail,
        passwordHash,
        authProvider: "credentials",
        studyHours: studyHours ? parseFloat(studyHours) : 2.0,
      },
    });

    const token = signToken({
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
        studyHours: user.studyHours,
      },
    });

    setSessionCookie(response, token);

    return response;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Registration failed";
    console.error("Register error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
