import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Achievex | AI-Powered Personalized Exam Preparation",
  description:
    "Achievex is an AI-powered learning platform that analyzes your syllabus, generates personalized practice questions, identifies weak topics, and builds adaptive study plans.",
};

const themeInitScript = `
(function() {
  try {
    var raw = localStorage.getItem('achievex-theme') || localStorage.getItem('prepai-theme');
    var pref = (raw === 'light' || raw === 'dark' || raw === 'system') ? raw : 'dark';
    var isDark = pref === 'dark' || (pref === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', !!isDark);
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full flex flex-col bg-app text-ink selection:bg-brand selection:text-white">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
