"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { Menu, LogOut, Zap, ChevronDown, User as UserIcon } from "lucide-react";
import ThemeToggle from "./ThemeToggle";

interface HeaderProps {
  onMenuToggle?: () => void;
  userName?: string;
  userEmail?: string;
  avatarUrl?: string | null;
}

const ROUTE_TITLES: { prefix: string; title: string }[] = [
  { prefix: "/dashboard", title: "Dashboard" },
  { prefix: "/subjects", title: "Academic Structure & Syllabus" },
  { prefix: "/syllabus", title: "Academic Structure & Syllabus" },
  { prefix: "/materials", title: "Study Materials" },
  { prefix: "/past-papers/trends", title: "Exam Trends" },
  { prefix: "/past-papers/practice", title: "Pattern Practice" },
  { prefix: "/past-papers", title: "Past Papers" },
  { prefix: "/quiz/generate", title: "Quiz Generator" },
  { prefix: "/quiz", title: "Assessment" },
  { prefix: "/study-plan", title: "Study Plan" },
  { prefix: "/mistakes", title: "Mistake Review" },
  { prefix: "/analytics", title: "Analytics" },
  { prefix: "/tutor", title: "AI Tutor" },
  { prefix: "/profile", title: "Profile & Settings" },
];

export default function Header({
  onMenuToggle,
  userName = "",
  userEmail = "",
  avatarUrl = null,
}: HeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onClickOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch (err) {
      console.error("Logout error:", err);
    }
  };

  const currentSection =
    ROUTE_TITLES.find((r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`))
      ?.title || "Workspace";

  return (
    <header className="h-16 px-4 md:px-6 border-b border-line bg-surface/95 backdrop-blur-xs flex items-center justify-between sticky top-0 z-30 flex-shrink-0">
      {/* Left: Mobile Menu Toggle & Section Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onMenuToggle}
          className="md:hidden p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-secondary focus-ring cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <span className="text-sm font-semibold text-ink truncate">{currentSection}</span>
      </div>

      {/* Right: Theme Switcher, Quick Quiz & User Profile Menu */}
      <div className="flex items-center gap-2.5 sm:gap-3">
        <ThemeToggle compact />

        <button
          type="button"
          onClick={() => router.push("/quiz/generate")}
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium achievex-gradient achievex-gradient-hover text-white transition-all cursor-pointer focus-ring"
        >
          <Zap className="w-3.5 h-3.5" aria-hidden="true" />
          <span>New Quiz</span>
        </button>

        {/* User Profile Dropdown */}
        <div className="relative pl-2 border-l border-line" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="Account menu"
            className="flex items-center gap-2 p-1 rounded-lg hover:bg-surface-secondary transition-colors cursor-pointer focus-ring"
          >
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarUrl}
                alt={userName ? `${userName} profile photo` : "User profile photo"}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full object-cover border border-line"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-brand-soft text-brand border border-brand/25 flex items-center justify-center text-xs font-semibold">
                {userName ? userName.charAt(0).toUpperCase() : "S"}
              </div>
            )}

            {userName && (
              <span className="hidden lg:inline text-xs font-medium text-ink max-w-[120px] truncate">
                {userName}
              </span>
            )}
            <ChevronDown className="w-3.5 h-3.5 text-ink-muted hidden sm:block" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-56 surface-card p-1.5 shadow-lg z-50"
            >
              {(userName || userEmail) && (
                <div className="px-3 py-2 border-b border-line mb-1">
                  {userName && <p className="text-xs font-semibold text-ink truncate">{userName}</p>}
                  {userEmail && <p className="text-[11px] text-ink-muted truncate">{userEmail}</p>}
                </div>
              )}

              <Link
                href="/profile"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-ink hover:bg-surface-secondary transition-colors"
              >
                <UserIcon className="w-3.5 h-3.5 text-ink-muted" />
                <span>Profile &amp; Settings</span>
              </Link>

              <button
                type="button"
                role="menuitem"
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-danger hover:bg-danger-soft transition-colors cursor-pointer text-left"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Log Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
