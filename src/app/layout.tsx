import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PrepAI | AI-Powered Personalized Exam Preparation Platform",
  description:
    "Adaptive EdTech platform that analyzes your syllabus, study materials, and quiz performance to pinpoint weak areas, generate personalized questions, and continuously adapt your study plan.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#090d16] text-slate-100 selection:bg-indigo-500 selection:text-white">
        {children}
      </body>
    </html>
  );
}
