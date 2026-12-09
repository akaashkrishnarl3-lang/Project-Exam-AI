"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  BookOpen,
  FolderOpen,
  CalendarCheck2,
  AlertCircle,
  BarChart3,
  Bot,
  User,
  History,
  Zap,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { BrandMark } from "./ui/primitives";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    title: "Overview",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    ],
  },
  {
    title: "Curriculum",
    items: [
      { label: "Academic Structure", href: "/subjects", icon: BookOpen },
      { label: "Materials", href: "/materials", icon: FolderOpen },
      { label: "Past Papers", href: "/past-papers", icon: History },
    ],
  },
  {
    title: "Practice & Mastery",
    items: [
      { label: "Quiz Practice", href: "/quiz/generate", icon: Zap },
      { label: "Study Plan", href: "/study-plan", icon: CalendarCheck2 },
      { label: "Mistake Review", href: "/mistakes", icon: AlertCircle },
      { label: "Analytics", href: "/analytics", icon: BarChart3 },
      { label: "AI Tutor", href: "/tutor", icon: Bot },
    ],
  },
  {
    title: "Account",
    items: [
      { label: "Profile & Settings", href: "/profile", icon: User },
    ],
  },
];

export default function Sidebar({
  onClose,
  collapsed = false,
  onToggleCollapse,
}: {
  onClose?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}) {
  const pathname = usePathname();

  return (
    <aside
      aria-label="Primary Sidebar Navigation"
      className={`${
        collapsed ? "w-[72px]" : "w-64"
      } h-full flex flex-col bg-sidebar border-r border-line text-ink transition-[width] duration-200 select-none`}
    >
      {/* Brand Header */}
      <div className="h-16 flex items-center px-4 border-b border-line justify-between flex-shrink-0">
        <Link
          href="/dashboard"
          onClick={onClose}
          className="flex items-center min-w-0 focus-ring rounded-lg p-1"
          title="Achievex Dashboard"
        >
          <BrandMark
            size="sm"
            iconOnly={collapsed}
            subtitle="Personalized Exam Prep"
          />
        </Link>

        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden md:inline-flex p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-secondary transition-colors cursor-pointer focus-ring"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 px-2.5 py-4 space-y-5 overflow-y-auto">
        {navGroups.map((group) => (
          <div key={group.title} className="space-y-1">
            {!collapsed && (
              <div className="px-3 pb-1 text-[11px] font-semibold text-ink-muted uppercase tracking-wider">
                {group.title}
              </div>
            )}
            {group.items.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== "/dashboard" && pathname.startsWith(item.href));
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onClose}
                  title={collapsed ? item.label : undefined}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center ${
                    collapsed ? "justify-center px-2" : "gap-2.5 px-3"
                  } py-2 rounded-lg text-[13px] font-medium transition-colors focus-ring ${
                    isActive
                      ? "bg-brand-soft text-brand font-semibold border border-brand/25"
                      : "text-ink-muted hover:text-ink hover:bg-surface-secondary border border-transparent"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 flex-shrink-0 ${
                      isActive ? "text-brand" : "text-ink-muted"
                    }`}
                    aria-hidden="true"
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Footer Note */}
      {!collapsed && (
        <div className="p-3.5 border-t border-line">
          <div className="p-3 rounded-xl bg-surface-secondary border border-line">
            <p className="text-xs font-semibold text-ink">Adaptive Engine</p>
            <p className="text-[11px] text-ink-muted leading-relaxed mt-0.5">
              Quiz performance automatically updates topic priorities and study tasks.
            </p>
          </div>
        </div>
      )}
    </aside>
  );
}
