"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  GraduationCap,
  Sparkles,
  ArrowRight,
  Target,
  Brain,
  Calendar,
  CheckCircle2,
  FileText,
  BarChart3,
  Bot,
  Zap,
} from "lucide-react";

export default function LandingPage() {
  const router = useRouter();
  const [loadingDemo, setLoadingDemo] = useState(false);

  const handleLaunchDemo = async () => {
    setLoadingDemo(true);
    try {
      const res = await fetch("/api/demo/seed", { method: "POST" });
      if (res.ok) {
        router.push("/dashboard");
      } else {
        router.push("/login");
      }
    } catch {
      router.push("/login");
    } finally {
      setLoadingDemo(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col selection:bg-indigo-500 selection:text-white overflow-hidden">
      {/* Navbar */}
      <header className="h-20 border-b border-slate-800/80 bg-[#090d16]/80 backdrop-blur-md sticky top-0 z-50 px-6 lg:px-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-purple-500 flex items-center justify-center shadow-lg shadow-indigo-500/25 ring-1 ring-white/20">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-xl tracking-tight text-white">PrepAI</span>
              <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                PRO
              </span>
            </div>
            <p className="text-[11px] text-slate-400 hidden sm:block">AI Exam Preparation Platform</p>
          </div>
        </Link>

        <div className="flex items-center gap-3 sm:gap-4">
          <Link
            href="/login"
            className="text-sm font-semibold text-slate-300 hover:text-white px-3 py-2 transition-colors"
          >
            Log In
          </Link>

          <button
            onClick={handleLaunchDemo}
            disabled={loadingDemo}
            className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 transition-all cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span>{loadingDemo ? "Launching..." : "Instant Demo"}</span>
          </button>

          <Link
            href="/signup"
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-lg shadow-indigo-600/25 transition-all"
          >
            <span>Start Preparing</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-16 pb-24 px-6 lg:px-16 flex flex-col items-center text-center">
        {/* Ambient Gradient Glow */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-gradient-to-tr from-indigo-600/20 via-purple-600/15 to-transparent blur-3xl pointer-events-none -z-10" />

        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs font-semibold mb-8 animate-pulse-subtle">
          <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
          <span>Next-Generation Adaptive Learning Engine</span>
        </div>

        <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight max-w-4xl text-slate-100 leading-[1.15]">
          Stop studying everything.{" "}
          <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
            Master your weak topics.
          </span>
        </h1>

        <p className="mt-6 text-base sm:text-xl text-slate-400 max-w-2xl leading-relaxed">
          PrepAI analyzes your syllabus, study materials, and diagnostic quizzes to uncover exact
          knowledge gaps, generate grounded exam questions, and continually adapt your study plan in real-time.
        </p>

        <div className="mt-10 flex flex-col sm:flex-row items-center gap-4">
          <Link
            href="/signup"
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl font-bold text-base bg-gradient-to-r from-indigo-600 via-indigo-500 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-xl shadow-indigo-600/30 flex items-center justify-center gap-2 group transition-all"
          >
            <span>Start Preparing Free</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>

          <button
            onClick={handleLaunchDemo}
            disabled={loadingDemo}
            className="w-full sm:w-auto px-6 py-3.5 rounded-xl font-semibold text-sm bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 border border-slate-700/80 hover:border-indigo-500/40 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <span>{loadingDemo ? "Preparing Sandbox..." : "Explore Live Interactive Demo"}</span>
          </button>
        </div>

        {/* Live Adaptive Loop Showcase Card */}
        <div className="mt-16 w-full max-w-4xl rounded-2xl glass-card p-6 md:p-8 text-left shadow-2xl relative">
          <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-slate-800 gap-4">
            <div>
              <span className="text-xs font-semibold text-indigo-400 uppercase tracking-wider">
                The PrepAI Feedback Loop
              </span>
              <h3 className="text-lg font-bold text-white mt-1">Real-Time Continuous Adaptation</h3>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400 bg-slate-900/60 px-3 py-1.5 rounded-lg border border-slate-800">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              <span>Simulated Student: Alex Mercer • Subject: DBMS</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6">
            <div className="p-4 rounded-xl bg-slate-900/60 border border-red-500/20">
              <span className="text-[11px] font-bold text-red-400 uppercase">1. Weak Area Detected</span>
              <h4 className="text-sm font-bold text-white mt-1">DBMS Normalization (48%)</h4>
              <p className="text-xs text-slate-400 mt-1.5">
                Diagnostic test revealed 2 repeated mistakes in 3NF and BCNF superkey dependencies.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/60 border border-indigo-500/20">
              <span className="text-[11px] font-bold text-indigo-400 uppercase">2. Targeted Generation</span>
              <h4 className="text-sm font-bold text-white mt-1">Grounded Practice Quiz</h4>
              <p className="text-xs text-slate-400 mt-1.5">
                AI generates 10 focused questions specifically derived from your uploaded lecture notes.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/60 border border-emerald-500/20">
              <span className="text-[11px] font-bold text-emerald-400 uppercase">3. Plan Self-Updates</span>
              <h4 className="text-sm font-bold text-white mt-1">Study Hours Reallocated</h4>
              <p className="text-xs text-slate-400 mt-1.5">
                Shifted 65% of study schedule toward normalization; reduced redundant arrays drills.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-6 lg:px-16 border-t border-slate-800/80 bg-[#070b13]">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-xs font-bold text-indigo-400 uppercase tracking-widest mb-3">
              Designed For High-Stakes Prep
            </h2>
            <h3 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              A Complete System, Not Just Flashcards
            </h3>
            <p className="text-slate-400 text-sm sm:text-base mt-4">
              PrepAI brings commercial EdTech intelligence to your personal study workflow.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Feature 1 */}
            <div className="glass-card p-6 rounded-2xl">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 mb-4">
                <FileText className="w-5 h-5" />
              </div>
              <h4 className="text-lg font-bold text-white mb-2">AI Syllabus Extraction</h4>
              <p className="text-slate-400 text-sm leading-relaxed">
                Upload your course PDF or syllabus document. PrepAI automatically breaks it into
                structured Units, Topics, and Subtopics with full human confirmation before saving.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="glass-card p-6 rounded-2xl">
              <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 mb-4">
                <Zap className="w-5 h-5" />
              </div>
              <h4 className="text-lg font-bold text-white mb-2">Grounded Question Generator</h4>
              <p className="text-slate-400 text-sm leading-relaxed">
                Generates questions strictly aligned with your syllabus and lecture slides. No generic,
                hallucinated trivia—only what you actually need to know for the exam.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="glass-card p-6 rounded-2xl">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-4">
                <Calendar className="w-5 h-5" />
              </div>
              <h4 className="text-lg font-bold text-white mb-2">Self-Calibrating Study Plan</h4>
              <p className="text-slate-400 text-sm leading-relaxed">
                Set your exam date and daily available hours. Whenever you finish a quiz, the system
                recalculates weak areas and re-prioritizes your remaining tasks.
              </p>
            </div>

            {/* Feature 4 */}
            <div className="glass-card p-6 rounded-2xl">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mb-4">
                <Target className="w-5 h-5" />
              </div>
              <h4 className="text-lg font-bold text-white mb-2">Mistake Review & Retest</h4>
              <p className="text-slate-400 text-sm leading-relaxed">
                Never repeat the same exam mistake. PrepAI tracks recurring errors and allows you to
                generate a targeted &ldquo;Practice My Mistakes&rdquo; drill with 1 click.
              </p>
            </div>

            {/* Feature 5 */}
            <div className="glass-card p-6 rounded-2xl">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-4">
                <Bot className="w-5 h-5" />
              </div>
              <h4 className="text-lg font-bold text-white mb-2">AI Tutor with Grounding</h4>
              <p className="text-slate-400 text-sm leading-relaxed">
                Chat with an interactive tutor that answers questions using your uploaded study material,
                explicitly highlighting whether answers come from your notes or general knowledge.
              </p>
            </div>

            {/* Feature 6 */}
            <div className="glass-card p-6 rounded-2xl">
              <div className="w-10 h-10 rounded-xl bg-pink-500/10 border border-pink-500/20 flex items-center justify-center text-pink-400 mb-4">
                <BarChart3 className="w-5 h-5" />
              </div>
              <h4 className="text-lg font-bold text-white mb-2">In-Depth Analytics</h4>
              <p className="text-slate-400 text-sm leading-relaxed">
                Clear visualizations of your overall accuracy trajectory, topic-by-topic mastery
                breakdowns, subject comparisons, and historical exam readiness.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="py-20 px-6 lg:px-16 border-t border-slate-800/80">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-xs font-bold text-indigo-400 uppercase tracking-widest mb-3">
              How It Works
            </h2>
            <h3 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              From Syllabus to Exam-Ready in 4 Steps
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="p-6 rounded-2xl bg-slate-900/50 border border-slate-800">
              <div className="text-2xl font-black text-indigo-400 mb-2">01</div>
              <h4 className="text-base font-bold text-white mb-2">Upload Syllabus</h4>
              <p className="text-slate-400 text-xs leading-relaxed">
                Upload your course outlines or lecture slides. Confirm the extracted units and topics.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-900/50 border border-slate-800">
              <div className="text-2xl font-black text-purple-400 mb-2">02</div>
              <h4 className="text-base font-bold text-white mb-2">Take Diagnostic</h4>
              <p className="text-slate-400 text-xs leading-relaxed">
                Complete a short initial assessment. PrepAI records correct answers, errors, and time taken.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-900/50 border border-slate-800">
              <div className="text-2xl font-black text-pink-400 mb-2">03</div>
              <h4 className="text-base font-bold text-white mb-2">Pinpoint Weak Areas</h4>
              <p className="text-slate-400 text-xs leading-relaxed">
                Topics are categorized as Weak (&lt;50%), Needs Improvement, Good, or Strong with clear reasons.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-900/50 border border-slate-800">
              <div className="text-2xl font-black text-emerald-400 mb-2">04</div>
              <h4 className="text-base font-bold text-white mb-2">Adaptive Study Plan</h4>
              <p className="text-slate-400 text-xs leading-relaxed">
                Follow daily tasks that dynamically shift focus away from mastered topics toward remaining gaps.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Footer Banner */}
      <section className="py-16 px-6 lg:px-16 border-t border-slate-800/80 bg-gradient-to-b from-[#090d16] to-[#0d1322] text-center">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-3xl font-extrabold text-white tracking-tight mb-4">
            Ready to ace your upcoming examinations?
          </h2>
          <p className="text-slate-400 text-base mb-8">
            Experience the full adaptive exam preparation workflow in under 2 minutes.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/signup"
              className="w-full sm:w-auto px-8 py-3 rounded-xl font-bold text-base bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 transition-all"
            >
              Create Free Account
            </Link>
            <button
              onClick={handleLaunchDemo}
              disabled={loadingDemo}
              className="w-full sm:w-auto px-6 py-3 rounded-xl font-semibold text-sm bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-all cursor-pointer"
            >
              {loadingDemo ? "Loading Demo..." : "Launch Demo Account"}
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-6 lg:px-16 border-t border-slate-800/60 text-slate-500 text-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          © 2026 PrepAI • AI-Powered Personalized Exam Preparation Platform. Built for excellence.
        </div>
        <div className="flex items-center gap-6">
          <Link href="/login" className="hover:text-slate-300">Sign In</Link>
          <Link href="/signup" className="hover:text-slate-300">Register</Link>
          <Link href="/dashboard" className="hover:text-slate-300">Dashboard</Link>
        </div>
      </footer>
    </div>
  );
}
