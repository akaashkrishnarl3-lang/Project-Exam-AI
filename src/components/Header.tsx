"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Menu,
  LogOut,
  Sparkles,
  Zap,
  RefreshCw,
  CheckCircle2,
} from "lucide-react";

interface HeaderProps {
  onMenuToggle?: () => void;
  userName?: string;
  userEmail?: string;
}

export default function Header({
  onMenuToggle,
  userName = "Student",
  userEmail = "student@prepai.edu",
}: HeaderProps) {
  const router = useRouter();
  const [seeding, setSeeding] = useState(false);
  const [seedSuccess, setSeedSuccess] = useState(false);

  const handleSeedDemo = async () => {
    setSeeding(true);
    setSeedSuccess(false);
    try {
      const res = await fetch("/api/demo/seed", { method: "POST" });
      if (res.ok) {
        setSeedSuccess(true);
        setTimeout(() => {
          setSeedSuccess(false);
          router.refresh();
          window.location.href = "/dashboard";
        }, 800);
      }
    } catch (err) {
      console.error("Demo seed error:", err);
    } finally {
      setSeeding(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch (err) {
      console.error("Logout error:", err);
    }
  };

  return (
    <header className="h-16 px-4 md:px-8 border-b border-slate-800/80 bg-[#090d16]/90 backdrop-blur-md flex items-center justify-between sticky top-0 z-30">
      {/* Left: Mobile Toggle & Status */}
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuToggle}
          className="md:hidden p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 focus:outline-none"
          aria-label="Toggle Navigation Menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="hidden sm:inline text-xs font-medium text-slate-400">
            PrepAI Engine Online
          </span>
        </div>
      </div>

      {/* Right: Quick Actions & Profile */}
      <div className="flex items-center gap-2.5 sm:gap-4">
        {/* Quick Demo Re-seed Button */}
        <button
          onClick={handleSeedDemo}
          disabled={seeding}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 transition-all cursor-pointer disabled:opacity-50"
          title="Seed realistic sample data (Data Structures, DBMS Normalization, Quiz History)"
        >
          {seeding ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-400" />
          ) : seedSuccess ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
          )}
          <span>{seedSuccess ? "Data Loaded!" : "Load Demo Data"}</span>
        </button>

        {/* Quick Quiz CTA */}
        <button
          onClick={() => router.push("/quiz/generate")}
          className="hidden md:flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-md shadow-indigo-600/20 transition-all cursor-pointer"
        >
          <Zap className="w-3.5 h-3.5 fill-current" />
          <span>Quick Quiz</span>
        </button>

        {/* User Info & Logout */}
        <div className="flex items-center gap-3 pl-2 sm:pl-3 border-l border-slate-800">
          <div className="hidden sm:flex flex-col text-right">
            <span className="text-xs font-semibold text-slate-200">{userName}</span>
            <span className="text-[10px] text-slate-500 truncate max-w-[120px]">{userEmail}</span>
          </div>

          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-purple-600 to-indigo-600 flex items-center justify-center text-xs font-bold text-white shadow-sm ring-1 ring-white/10">
            {userName.charAt(0).toUpperCase()}
          </div>

          <button
            onClick={handleLogout}
            className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
            title="Log Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
