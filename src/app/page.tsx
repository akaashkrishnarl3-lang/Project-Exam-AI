"use client";

import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Bot,
  CalendarCheck2,
  CheckCircle2,
  Compass,
  FileText,
  History,
  Layers,
  Sparkles,
  Target,
  TrendingUp,
  Zap,
} from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { BrandMark } from "@/components/ui/primitives";

const PLATFORM_FEATURES = [
  {
    icon: FileText,
    title: "AI Syllabus Analysis",
    description:
      "Upload PDF, DOCX, Markdown, or text syllabi from any discipline. Achievex extracts programmes, subjects, units, topics, and subtopics with full human review before saving.",
  },
  {
    icon: Zap,
    title: "Intelligent Question Generation",
    description:
      "Generate focused multiple-choice and true/false practice questions grounded directly in your syllabus hierarchy and uploaded lecture materials.",
  },
  {
    icon: CalendarCheck2,
    title: "Personalized Study Plans",
    description:
      "Build day-by-day preparation schedules tailored to your exam dates and daily hours, dynamically recalibrating as your topic mastery evolves.",
  },
  {
    icon: Bot,
    title: "AI Study Tutor",
    description:
      "Ask questions in multi-turn conversations anchored in your own study notes, with clear citations distinguishing notes from general academic guidance.",
  },
  {
    icon: Target,
    title: "Weak Topic Detection",
    description:
      "Automatically surface low-accuracy concepts and recurring struggle areas from completed assessments so effort goes where marks matter most.",
  },
  {
    icon: AlertCircle,
    title: "Mistake Tracking",
    description:
      "Capture every missed question by subject, topic, and difficulty with explanations, then launch targeted re-tests to turn gaps into strengths.",
  },
  {
    icon: History,
    title: "Past Paper Analysis",
    description:
      "Upload previous examination papers to extract questions, map them to syllabus units, and inspect recurring high-yield topic trends.",
  },
  {
    icon: BarChart3,
    title: "Performance Analytics",
    description:
      "Follow chronological quiz accuracy trends, topic mastery tiers, and exam readiness signals across all active subjects in one workspace.",
  },
];

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Parse & verify your syllabus",
    description:
      "Upload university syllabi or subject outlines. Edit subjects, units, topics, and subtopics freely before confirming your academic tree.",
  },
  {
    step: "02",
    title: "Add notes & past exam papers",
    description:
      "Attach lecture PDFs and past papers so generated practice drills, explanations, and revision priorities mirror your actual course.",
  },
  {
    step: "03",
    title: "Practice & isolate weak topics",
    description:
      "Take focused topic quizzes while Achievex records accuracy per concept and logs repeated mistakes for rapid review.",
  },
  {
    step: "04",
    title: "Follow an adaptive schedule",
    description:
      "Your daily plan prioritizes low-mastery and frequently examined topics while moving strong concepts into light maintenance.",
  },
];

const WHY_ACHIEVEX = [
  {
    title: "Zero generic templates",
    description:
      "Supports Engineering, Medicine, Law, Commerce, Humanities, and Science—preserving your exact modules, chapters, units, or lab headings.",
  },
  {
    title: "Resilient AI + Built-in Local NLP",
    description:
      "Powered by Google Gemini with an offline local NLP and OCR engine fallback so your study workflow never stalls.",
  },
  {
    title: "Verified source provenance",
    description:
      "Every extracted subject and unit retains original page references so you can inspect source content alongside structured topics.",
  },
];

const MASTERY_TIERS = [
  { label: "Weak Area", range: "0 – 49%", focus: "High-priority drills & tutor review", width: "36%" },
  { label: "Needs Work", range: "50 – 69%", focus: "Targeted revision & mistake re-tests", width: "60%" },
  { label: "Good Mastery", range: "70 – 84%", focus: "Concept reinforcement checks", width: "78%" },
  { label: "Exam Ready", range: "85 – 100%", focus: "Light periodic maintenance", width: "92%" },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-app text-ink flex flex-col overflow-x-hidden">
      {/* Navbar */}
      <header className="h-16 border-b border-line bg-surface/90 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto h-full px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
          <Link href="/" className="focus-ring rounded-lg p-1 min-w-0">
            <BrandMark />
          </Link>

          <nav
            aria-label="Landing navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-ink-muted"
          >
            <a href="#features" className="hover:text-ink transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-ink transition-colors">
              How It Works
            </a>
            <a href="#tracking" className="hover:text-ink transition-colors">
              Analytics
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0">
            <ThemeToggle compact />

            <Link
              href="/login"
              className="px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-ink-muted hover:text-ink hover:bg-surface-secondary transition-colors focus-ring"
            >
              Login
            </Link>

            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium achievex-gradient achievex-gradient-hover text-white shadow-xs transition-all focus-ring"
            >
              <span>Get Started</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden py-16 sm:py-22 px-4 sm:px-6 lg:px-8 border-b border-line bg-surface">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 right-0 w-[440px] h-[440px] rounded-full bg-brand/10 blur-3xl"
          />

          <div className="max-w-6xl mx-auto relative grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-soft border border-brand/25 text-xs font-medium text-brand">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>AI-Powered Personalized Exam Preparation Platform</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-ink leading-[1.13]">
                Your Potential. Your Preparation.{" "}
                <span className="achievex-text-gradient">Your Achievement.</span>
              </h1>

              <p className="text-base sm:text-lg text-ink-muted max-w-xl leading-relaxed">
                Achievex uses AI to understand your syllabus, identify your weak areas, generate
                personalized practice questions, and create adaptive study plans that help you
                prepare with confidence.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <Link
                  href="/signup"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-medium achievex-gradient achievex-gradient-hover text-white shadow-sm transition-all focus-ring"
                >
                  <span>Start Learning</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>

                <a
                  href="#features"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-medium bg-surface-secondary hover:bg-line/70 text-ink border border-line transition-colors focus-ring"
                >
                  <Compass className="w-4 h-4 text-brand" aria-hidden="true" />
                  <span>Explore Platform</span>
                </a>
              </div>

              <ul className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-ink-muted">
                <li className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                  <span>Syllabus &amp; multi-subject extraction</span>
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                  <span>Note-grounded quizzes &amp; AI tutor</span>
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                  <span>Google &amp; email sign-in</span>
                </li>
              </ul>
            </div>

            {/* Learning Dashboard & Study Analytics Visual Preview */}
            <div className="lg:col-span-5">
              <div className="surface-card p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-line">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-brand" aria-hidden="true" />
                    <span className="text-xs font-semibold text-ink">
                      Achievex Adaptive Study Core
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full bg-brand-soft text-brand border border-brand/25">
                    Live Architecture
                  </span>
                </div>

                {/* Structural Pipeline Metrics Preview */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-surface-secondary border border-line space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-ink-muted">
                      <span>Syllabus Hierarchy</span>
                      <Layers className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                    </div>
                    <p className="text-xs font-semibold text-ink">
                      Programme → Subject → Unit → Topic
                    </p>
                    <div className="w-full h-1.5 rounded-full bg-surface overflow-hidden border border-line/60">
                      <div className="h-full w-4/5 achievex-gradient rounded-full" />
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-surface-secondary border border-line space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-ink-muted">
                      <span>Analytics Engine</span>
                      <TrendingUp className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                    </div>
                    <p className="text-xs font-semibold text-ink">
                      Accuracy + Past-Paper Trends
                    </p>
                    <div className="w-full h-1.5 rounded-full bg-surface overflow-hidden border border-line/60">
                      <div className="h-full w-3/4 achievex-gradient rounded-full" />
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {[
                    {
                      icon: FileText,
                      title: "1. Intelligent Syllabus Mapping",
                      detail: "Parse university curricula & verify units cleanly before saving.",
                    },
                    {
                      icon: Zap,
                      title: "2. Targeted Assessment Drills",
                      detail: "Generate practice quizzes directly from uploaded materials.",
                    },
                    {
                      icon: AlertCircle,
                      title: "3. Weak-Area & Mistake Isolation",
                      detail: "Surface recurring error patterns with clear concept explanations.",
                    },
                    {
                      icon: CalendarCheck2,
                      title: "4. Daily Adaptive Re-Scheduling",
                      detail: "Automatically allocate hours toward your highest-impact exam topics.",
                    },
                  ].map((row) => {
                    const Icon = row.icon;
                    return (
                      <div
                        key={row.title}
                        className="p-3 rounded-xl bg-surface-secondary/80 border border-line flex items-start gap-3"
                      >
                        <div className="w-8 h-8 rounded-lg bg-brand-soft border border-brand/25 flex items-center justify-center text-brand flex-shrink-0">
                          <Icon className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-ink">{row.title}</p>
                          <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
                            {row.detail}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 8 Core Platform Features */}
        <section id="features" className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto space-y-12">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold text-brand uppercase tracking-wider">
                Platform Features
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
                Everything needed for deliberate, confident preparation
              </h2>
              <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
                Eight integrated modules built to connect your syllabus, study notes, past papers,
                quizzes, and revision schedule.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {PLATFORM_FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="surface-card surface-card-interactive p-5 space-y-3 hover:-translate-y-0.5"
                  >
                    <div className="w-9 h-9 rounded-lg bg-brand-soft border border-brand/25 text-brand flex items-center justify-center">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <h3 className="text-sm font-semibold text-ink">{feat.title}</h3>
                    <p className="text-xs sm:text-[13px] text-ink-muted leading-relaxed">
                      {feat.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* How Achievex Works */}
        <section
          id="how-it-works"
          className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 border-t border-line bg-surface"
        >
          <div className="max-w-6xl mx-auto space-y-12">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold text-brand uppercase tracking-wider">
                How Achievex Works
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
                From syllabus upload to exam-day confidence
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {HOW_IT_WORKS.map((item) => (
                <div
                  key={item.step}
                  className="p-5 rounded-xl bg-surface-secondary border border-line space-y-2.5"
                >
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-mono font-semibold bg-brand-soft text-brand border border-brand/25">
                    {item.step}
                  </span>
                  <h3 className="text-sm font-semibold text-ink">{item.title}</h3>
                  <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Why Choose Achievex & Personalized Learning */}
        <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 border-t border-line">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-3">
              <p className="text-xs font-semibold text-brand uppercase tracking-wider">
                Why Choose Achievex
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
                Personalized learning grounded in your real coursework
              </h2>
              <p className="text-sm text-ink-muted leading-relaxed">
                Instead of generic study templates or disconnected flashcard apps, Achievex builds
                every quiz, tutor response, and study plan around your verified curriculum.
              </p>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
              {WHY_ACHIEVEX.map((item) => (
                <div key={item.title} className="surface-card p-5 space-y-2">
                  <h3 className="text-sm font-semibold text-ink">{item.title}</h3>
                  <p className="text-xs text-ink-muted leading-relaxed">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Performance Tracking */}
        <section
          id="tracking"
          className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 border-t border-line bg-surface"
        >
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-3">
              <p className="text-xs font-semibold text-brand uppercase tracking-wider">
                Performance Tracking
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
                Clarity on every topic before exam day
              </h2>
              <p className="text-sm text-ink-muted leading-relaxed">
                Achievex classifies each syllabus topic from your actual quiz attempts so weak
                areas trigger immediate focused practice while strong topics shift to light review.
              </p>
            </div>

            <div className="lg:col-span-6 surface-card p-5 sm:p-6 space-y-3.5">
              {MASTERY_TIERS.map((tier) => (
                <div key={tier.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-ink">
                      {tier.label}{" "}
                      <span className="text-ink-muted font-normal">({tier.range})</span>
                    </span>
                    <span className="text-[11px] text-ink-muted">{tier.focus}</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-surface-secondary overflow-hidden border border-line/60">
                    <div
                      className="h-full achievex-gradient rounded-full"
                      style={{ width: tier.width }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Final Get Started CTA */}
        <section className="py-16 px-4 sm:px-6 lg:px-8 border-t border-line">
          <div className="max-w-4xl mx-auto surface-card p-8 sm:p-10 text-center space-y-5">
            <p className="text-xs font-semibold text-brand uppercase tracking-wider">
              Learn Smarter. Prepare Better. Achieve More.
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
              Build your personalized exam workspace with Achievex
            </h2>
            <p className="text-sm text-ink-muted max-w-xl mx-auto leading-relaxed">
              Upload your first syllabus, organize your subjects, and let adaptive diagnostics guide
              your daily preparation.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <Link
                href="/signup"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-medium achievex-gradient achievex-gradient-hover text-white shadow-sm transition-all focus-ring"
              >
                <span>Start Learning</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                href="/login"
                className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3 rounded-xl text-sm font-medium bg-surface-secondary hover:bg-line text-ink border border-line transition-colors focus-ring"
              >
                Sign In
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="py-8 px-4 sm:px-6 lg:px-8 border-t border-line bg-surface">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-ink-muted">
          <div className="flex items-center gap-4">
            <BrandMark size="sm" subtitle="Learn Smarter. Prepare Better. Achieve More." />
          </div>

          <div className="flex items-center gap-6">
            <Link href="/login" className="hover:text-ink transition-colors">
              Login
            </Link>
            <Link href="/signup" className="hover:text-ink transition-colors">
              Get Started
            </Link>
            <Link href="/dashboard" className="hover:text-ink transition-colors">
              Dashboard
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
