"use client";

import { useState, useEffect, useCallback } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import {
  User,
  Clock,
  Mail,
  Shield,
  Sparkles,
  CheckCircle2,
  RefreshCw,
  Sliders,
  SlidersHorizontal,
  Save,
} from "lucide-react";

export default function ProfilePage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [studyHours, setStudyHours] = useState("2.5");
  const [stats, setStats] = useState({ subjectsCount: 0, quizzesCount: 0, materialsCount: 0 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [reSeeding, setReSeeding] = useState(false);

  const fetchProfile = useCallback(async () => {
    try {
      const res = await fetch("/api/profile");
      if (res.ok) {
        const data = await res.json();
        setName(data.user.name);
        setEmail(data.user.email);
        setStudyHours(data.user.studyHours.toString());
        setStats(data.stats);
      }
    } catch (err) {
      console.error("Fetch profile error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedSuccess(false);

    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, studyHours: parseFloat(studyHours) }),
      });

      if (res.ok) {
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 2500);
      }
    } catch (err) {
      console.error("Save profile error:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleReSeed = async () => {
    if (!confirm("This will reload the realistic demo dataset (DSA, DBMS Normalization, CN, Quiz history). Continue?")) return;
    setReSeeding(true);
    try {
      const res = await fetch("/api/demo/seed", { method: "POST" });
      if (res.ok) {
        window.location.href = "/dashboard";
      }
    } catch (err) {
      console.error("Re-seed error:", err);
    } finally {
      setReSeeding(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Student Profile & Settings
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Manage your personal profile, study capacity, and preparation preferences.
          </p>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-3 gap-4">
          <div className="glass-card p-4 rounded-xl text-center">
            <span className="text-xs text-slate-400">Subjects</span>
            <p className="text-2xl font-extrabold text-white mt-1">{stats.subjectsCount}</p>
          </div>
          <div className="glass-card p-4 rounded-xl text-center">
            <span className="text-xs text-slate-400">Quizzes Taken</span>
            <p className="text-2xl font-extrabold text-indigo-400 mt-1">{stats.quizzesCount}</p>
          </div>
          <div className="glass-card p-4 rounded-xl text-center">
            <span className="text-xs text-slate-400">Study Materials</span>
            <p className="text-2xl font-extrabold text-purple-400 mt-1">{stats.materialsCount}</p>
          </div>
        </div>

        {/* Settings Form */}
        <form onSubmit={handleSave} className="glass-card p-6 md:p-8 rounded-2xl space-y-5">
          <h3 className="text-base font-bold text-white pb-3 border-b border-slate-800">
            Account Details
          </h3>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-slate-100 focus:border-indigo-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Email Address</label>
            <input
              type="email"
              disabled
              value={email}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-400 cursor-not-allowed outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Target Daily Study Hours
            </label>
            <input
              type="number"
              min="0.5"
              max="12"
              step="0.5"
              value={studyHours}
              onChange={(e) => setStudyHours(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-slate-100 focus:border-indigo-500 outline-none"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Controls the total minutes scheduled by the AI adaptive planner each day.
            </p>
          </div>

          <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
            {savedSuccess ? (
              <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>Profile updated successfully!</span>
              </span>
            ) : <span />}

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5 transition-all shadow-md shadow-indigo-600/30 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? "Saving..." : "Save Changes"}</span>
            </button>
          </div>
        </form>

        {/* Section 11 & 18: Adaptive Thresholds Card */}
        <div className="glass-card p-6 md:p-8 rounded-2xl space-y-4">
          <h3 className="text-base font-bold text-white flex items-center gap-2 pb-3 border-b border-slate-800">
            <SlidersHorizontal className="w-4 h-4 text-indigo-400" />
            <span>Mastery Classification Thresholds</span>
          </h3>

          <p className="text-xs text-slate-400 leading-relaxed">
            PrepAI evaluates your quiz attempts using the following transparent classification standard:
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            <div className="p-3 rounded-xl bg-red-950/20 border border-red-500/30 text-center">
              <span className="text-[11px] font-bold text-red-400 uppercase block">Weak Topic</span>
              <span className="text-base font-black text-white mt-1 block">0 – 49%</span>
              <span className="text-[10px] text-slate-400">High priority practice</span>
            </div>

            <div className="p-3 rounded-xl bg-amber-950/20 border border-amber-500/30 text-center">
              <span className="text-[11px] font-bold text-amber-400 uppercase block">Needs Work</span>
              <span className="text-base font-black text-white mt-1 block">50 – 69%</span>
              <span className="text-[10px] text-slate-400">Targeted revision</span>
            </div>

            <div className="p-3 rounded-xl bg-indigo-950/20 border border-indigo-500/30 text-center">
              <span className="text-[11px] font-bold text-indigo-400 uppercase block">Good</span>
              <span className="text-base font-black text-white mt-1 block">70 – 84%</span>
              <span className="text-[10px] text-slate-400">Concept reinforcement</span>
            </div>

            <div className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-500/30 text-center">
              <span className="text-[11px] font-bold text-emerald-400 uppercase block">Strong</span>
              <span className="text-base font-black text-white mt-1 block">85 – 100%</span>
              <span className="text-[10px] text-slate-400">Mastered retention</span>
            </div>
          </div>
        </div>

        {/* Development & Demo Mode Actions */}
        <div className="glass-card p-6 md:p-8 rounded-2xl space-y-4 border border-indigo-500/20">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-400" />
                <span>Demo Data Management</span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Reset and re-populate realistic sample data (Data Structures, DBMS Normalization, CN, Quizzes, Mistakes).
              </p>
            </div>

            <button
              onClick={handleReSeed}
              disabled={reSeeding}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${reSeeding ? "animate-spin" : ""}`} />
              <span>{reSeeding ? "Resetting..." : "Reset Demo Data"}</span>
            </button>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
