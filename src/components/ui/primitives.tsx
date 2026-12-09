"use client";

import React, { useEffect } from "react";
import Image from "next/image";
import { AlertCircle, CheckCircle2, AlertTriangle, Info, X } from "lucide-react";

/** Achievex geometric brand mark (used in Sidebar, Landing navbar, Footer, and Auth screens) */
export function BrandMark({
  size = "md",
  subtitle,
  iconOnly = false,
}: {
  size?: "sm" | "md";
  subtitle?: string;
  iconOnly?: boolean;
}) {
  const iconBox = size === "sm" ? "w-8 h-8 rounded-lg" : "w-9 h-9 rounded-xl";

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div
        className={`${iconBox} bg-[#111426] border border-brand/30 p-0.5 flex items-center justify-center shadow-xs flex-shrink-0 overflow-hidden`}
      >
        <Image
          src="/assets/achievex-logo.png"
          alt="Achievex logo"
          width={36}
          height={36}
          className="w-full h-full object-contain"
          priority
        />
      </div>
      {!iconOnly && (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-base tracking-tight text-ink">
              Achievex
            </span>
          </div>
          {subtitle && (
            <p className="text-[11px] text-ink-muted leading-none mt-0.5 truncate">
              {subtitle}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** Button primitive */
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...props
}: ButtonProps) {
  const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
    primary: "achievex-gradient achievex-gradient-hover text-white border border-transparent shadow-xs",
    secondary: "bg-surface-secondary hover:bg-line text-ink border border-line",
    outline: "bg-surface hover:bg-surface-secondary text-ink border border-line",
    ghost: "bg-transparent hover:bg-surface-secondary text-ink-muted hover:text-ink border border-transparent",
    danger: "bg-danger-soft hover:opacity-90 text-danger border border-danger/30",
  };

  const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
    sm: "px-3 py-1.5 text-xs rounded-lg",
    md: "px-4 py-2 text-xs sm:text-sm rounded-xl",
    lg: "px-5 py-2.5 text-sm rounded-xl",
  };

  return (
    <button
      className={`inline-flex items-center justify-center gap-2 font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-ring ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

/** Form Input, Textarea, Select */
export const inputBaseClass =
  "w-full rounded-xl bg-surface border border-line text-sm text-ink placeholder:text-ink-muted/70 px-3.5 py-2.5 transition-colors focus:outline-none focus:border-brand focus-ring disabled:opacity-60 disabled:cursor-not-allowed";

export function Input({
  className = "",
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${inputBaseClass} ${className}`} {...props} />;
}

export function Textarea({
  className = "",
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${inputBaseClass} ${className}`} {...props} />;
}

export function Select({
  className = "",
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`${inputBaseClass} ${className}`} {...props}>
      {children}
    </select>
  );
}

/** Card container */
export function Card({
  className = "",
  interactive = false,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { interactive?: boolean }) {
  return (
    <div
      className={`surface-card ${interactive ? "surface-card-interactive" : ""} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

/** Status Badge */
export function Badge({
  variant = "neutral",
  className = "",
  children,
}: {
  variant?: "neutral" | "accent" | "success" | "warning" | "error";
  className?: string;
  children: React.ReactNode;
}) {
  const styles: Record<string, string> = {
    neutral: "bg-surface-secondary text-ink-muted border-line",
    accent: "bg-brand-soft text-brand border-brand/25",
    success: "bg-success-soft text-success border-success/25",
    warning: "bg-warning-soft text-warning border-warning/25",
    error: "bg-danger-soft text-danger border-danger/25",
  };

  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${styles[variant]} ${className}`}
    >
      {children}
    </span>
  );
}

/** Alert banner */
export function Alert({
  variant = "info",
  title,
  children,
  className = "",
}: {
  variant?: "info" | "success" | "warning" | "error";
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const config = {
    info: {
      classes: "bg-brand-soft border-brand/25 text-ink",
      iconClass: "text-brand",
      Icon: Info,
    },
    success: {
      classes: "bg-success-soft border-success/25 text-ink",
      iconClass: "text-success",
      Icon: CheckCircle2,
    },
    warning: {
      classes: "bg-warning-soft border-warning/25 text-ink",
      iconClass: "text-warning",
      Icon: AlertTriangle,
    },
    error: {
      classes: "bg-danger-soft border-danger/25 text-danger",
      iconClass: "text-danger",
      Icon: AlertCircle,
    },
  }[variant];

  const Icon = config.Icon;

  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={`p-3.5 rounded-xl border text-xs sm:text-sm flex items-start gap-2.5 ${config.classes} ${className}`}
    >
      <Icon className={`w-4 h-4 mt-0.5 flex-shrink-0 ${config.iconClass}`} aria-hidden="true" />
      <div className="flex-1 min-w-0 leading-relaxed">
        {title && <p className="font-semibold mb-0.5 text-ink">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}

/** Progress Bar */
export function ProgressBar({
  value,
  tone = "brand",
  className = "",
  label,
}: {
  value: number;
  tone?: "brand" | "success" | "warning" | "error";
  className?: string;
  label?: string;
}) {
  const clamped = Math.min(100, Math.max(0, value));
  const tones = {
    brand: "achievex-gradient",
    success: "bg-success",
    warning: "bg-warning",
    error: "bg-danger",
  };

  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label || "Progress"}
      className={`w-full bg-surface-secondary rounded-full h-2 overflow-hidden border border-line/60 ${className}`}
    >
      <div
        className={`h-full rounded-full transition-all duration-300 ${tones[tone]}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

/** Page Header */
export function PageHeader({
  title,
  description,
  badge,
  actions,
}: {
  title: string;
  description?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-line">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl sm:text-2xl font-semibold text-ink tracking-tight">{title}</h1>
          {badge}
        </div>
        {description && (
          <p className="text-sm text-ink-muted mt-1 leading-relaxed max-w-2xl">{description}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2.5 flex-wrap">{actions}</div>}
    </div>
  );
}

/** Empty State */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="p-10 sm:p-12 text-center">
      <div className="w-11 h-11 rounded-xl bg-surface-secondary border border-line flex items-center justify-center text-ink-muted mx-auto mb-3.5">
        <Icon className="w-5 h-5" aria-hidden="true" />
      </div>
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      <p className="text-sm text-ink-muted max-w-md mx-auto mt-1.5 leading-relaxed">{description}</p>
      {action && <div className="mt-5 flex items-center justify-center gap-3 flex-wrap">{action}</div>}
    </Card>
  );
}

/** Loading Skeleton block */
export function Skeleton({ className = "h-24" }: { className?: string }) {
  return <div className={`rounded-xl bg-surface-secondary animate-pulse border border-line/50 ${className}`} />;
}

/** Accessible Modal Dialog */
export function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  maxWidth = "max-w-lg",
  children,
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidth} surface-card p-6 shadow-xl relative my-auto max-h-[90vh] flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-line">
          <div>
            <h2 id="modal-title" className="text-lg font-semibold text-ink">
              {title}
            </h2>
            {subtitle && <p className="text-xs text-ink-muted mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-secondary transition-colors cursor-pointer focus-ring"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="pt-4 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}
