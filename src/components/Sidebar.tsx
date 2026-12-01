"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  BookOpen,
  FileText,
  FolderOpen,
  Sparkles,
  CalendarCheck2,
  AlertCircle,
  BarChart3,
  Bot,
  User,
  GraduationCap,
  History,
  TrendingUp,
  Zap,
} from "lucide-react";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  badge?: string;
  badgeColor?: string;
}

const navItems: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Subjects", href: "/subjects", icon: BookOpen },
  { label: "Syllabus", href: "/syllabus", icon: FileText, badge: "AI Extract", badgeColor: "bg-indigo-500/20 text-indigo-300" },
  { label: "Materials", href: "/materials", icon: FolderOpen },
  { label: "Past Papers", href: "/past-papers", icon: History, badge: "Trends", badgeColor: "bg-sky-500/20 text-sky-300" },
  { label: "Quiz Practice", href: "/quiz/generate", icon: Zap, badge: "AI Gen", badgeColor: "bg-emerald-500/20 text-emerald-300" },
  { label: "Study Plan", href: "/study-plan", icon: CalendarCheck2, badge: "Adaptive", badgeColor: "bg-amber-500/20 text-amber-300" },
  { label: "Mistakes Review", href: "/mistakes", icon: AlertCircle },
  { label: "Analytics", href: "/analytics", icon: BarChart3 },
  { label: "AI Tutor", href: "/tutor", icon: Bot, badge: "Live", badgeColor: "bg-purple-500/20 text-purple-300" },
  { label: "Profile", href: "/profile", icon: User },
];

export default function Sidebar({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();

  return (
    <aside className="w-64 h-full flex flex-col bg-[#0b101d] border-r border-slate-800/80 text-slate-300 select-none">
      {/* Brand Header */}
      <div className="h-18 flex items-center px-6 border-b border-slate-800/60 justify-between">
        <Link
          href="/dashboard"
          onClick={onClose}
          className="flex items-center gap-3 group focus:outline-none"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-purple-500 flex items-center justify-center shadow-lg shadow-indigo-500/25 ring-1 ring-white/20 group-hover:scale-105 transition-transform duration-200">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-lg text-white tracking-tight">PrepAI</span>
              <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                PRO
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-medium">Adaptive Exam Prep</p>
          </div>
        </Link>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <div className="px-3 pb-2 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
          Study Portal
        </div>
        {navItems.map((item) => {
          const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 group ${
                isActive
                  ? "bg-indigo-600/15 text-indigo-300 border border-indigo-500/30 shadow-sm"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent"
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon
                  className={`w-4 h-4 transition-colors ${
                    isActive ? "text-indigo-400" : "text-slate-400 group-hover:text-slate-200"
                  }`}
                />
                <span>{item.label}</span>
              </div>
              {item.badge && (
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border border-white/5 ${
                    item.badgeColor || "bg-slate-800 text-slate-300"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Adaptive Status Card */}
      <div className="p-4 border-t border-slate-800/60">
        <div className="p-3.5 rounded-xl bg-gradient-to-br from-indigo-950/40 to-slate-900 border border-indigo-500/20 relative overflow-hidden">
          <div className="flex items-center gap-2 mb-1.5">
            <Sparkles className="w-4 h-4 text-indigo-400 animate-spin-slow" />
            <span className="text-xs font-semibold text-indigo-300">Adaptive Engine</span>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Continuous quiz tracking auto-calibrates weak topic priority in your study plan.
          </p>
        </div>
      </div>
    </aside>
  );
}
