import { NextResponse } from "next/server";
import { seedDemoData, DEMO_USER_EMAIL } from "@/lib/demo-data";
import { signToken, AUTH_COOKIE_NAME } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST() {
  try {
    const seedResult = await seedDemoData();

    const user = await prisma.user.findUnique({
      where: { email: DEMO_USER_EMAIL },
    });

    if (!user) {
      return NextResponse.json({ error: "Could not initialize demo user" }, { status: 500 });
    }

    const token = signToken({
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    const response = NextResponse.json({
      success: true,
      message: "Realistic demo dataset seeded successfully!",
      seedResult,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    });

    response.cookies.set(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });

    return response;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Seeding failed";
    console.error("Demo seed error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
