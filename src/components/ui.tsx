import React from 'react';
import { ClassifiedMedicine, ActionStatus } from '../data/types';

/* ── Badges ──────────────────────────────────────────────────────────────── */

const BADGE_STYLES = {
  danger:  { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' },
  warning: { bg: '#fffbeb', color: '#b45309', border: '#fde68a' },
  success: { bg: '#ecfdf5', color: '#065f46', border: '#a7f3d0' },
  info:    { bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
  neutral: { bg: '#f8fafc', color: '#475569', border: '#e2e8f0' },
  purple:  { bg: '#f5f3ff', color: '#5b21b6', border: '#ddd6fe' },
} as const;

type BadgeVariant = keyof typeof BADGE_STYLES;

export function Badge({ children, variant }: { children: React.ReactNode; variant: BadgeVariant }) {
  const s = BADGE_STYLES[variant];
  return (
    <span className="badge" style={{ background: s.bg, color: s.color, border: `1px solid ${s.border}` }}>
      {children}
    </span>
  );
}

export function ActionBadge({ status }: { status: ActionStatus }) {
  const map: Record<ActionStatus, { label: string; variant: BadgeVariant }> = {
    'Critical Stock-out Risk': { label: 'Critical',     variant: 'danger' },
    'Reorder This Week':       { label: 'Reorder',      variant: 'warning' },
    'Watch List':              { label: 'Watch',         variant: 'info' },
    'Near-expiry Risk':        { label: 'Near-expiry',  variant: 'purple' },
    'Overstocked':             { label: 'Overstocked',  variant: 'neutral' },
    'Stable':                  { label: 'Stable',        variant: 'success' },
    'Non-moving':              { label: 'Non-moving',   variant: 'neutral' },
  };
  const { label, variant } = map[status];
  return <Badge variant={variant}>{label}</Badge>;
}

export function ABCBadge({ cls }: { cls: 'A' | 'B' | 'C' }) {
  const map = { A: 'danger', B: 'warning', C: 'info' } as const;
  return <Badge variant={map[cls]}>ABC-{cls}</Badge>;
}

export function XYZBadge({ cls }: { cls: 'X' | 'Y' | 'Z' }) {
  const map = { X: 'success', Y: 'warning', Z: 'danger' } as const;
  return <Badge variant={map[cls]}>XYZ-{cls}</Badge>;
}

export function MovementBadge({ cls }: { cls: string }) {
  const map: Record<string, BadgeVariant> = {
    Fast: 'success', Medium: 'info', Slow: 'warning', 'Non-moving': 'neutral',
  };
  return <Badge variant={map[cls] ?? 'neutral'}>{cls}</Badge>;
}

export function ConfidenceBadge({ conf }: { conf: 'High' | 'Medium' | 'Low' }) {
  const map = { High: 'success', Medium: 'warning', Low: 'danger' } as const;
  return <Badge variant={map[conf]}>{conf}</Badge>;
}

/* ── KPI Card ────────────────────────────────────────────────────────────── */

const COLOR_MAP = {
  blue:   { number: '#1d4ed8', sub: '#6b7280' },
  red:    { number: '#b91c1c', sub: '#6b7280' },
  amber:  { number: '#b45309', sub: '#6b7280' },
  green:  { number: '#065f46', sub: '#6b7280' },
  purple: { number: '#5b21b6', sub: '#6b7280' },
  slate:  { number: '#334155', sub: '#6b7280' },
} as const;

export function KPICard({
  title, value, subtitle, icon, color = 'blue', trend,
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  color?: keyof typeof COLOR_MAP;
  trend?: { value: number; label: string };
}) {
  const c = COLOR_MAP[color];
  return (
    <div className={`kpi-card kpi-${color}`}>
      <div className="flex items-start justify-between">
        <p className="kpi-label" style={{ fontFamily: 'var(--font-body)' }}>{title}</p>
        {icon && (
          <span style={{ color: c.number, opacity: 0.7 }}>{icon}</span>
        )}
      </div>
      <p className="kpi-number mt-1" style={{ color: c.number }}>{value}</p>
      {subtitle && (
        <p className="text-xs mt-1.5" style={{ color: c.sub, fontFamily: 'var(--font-body)' }}>{subtitle}</p>
      )}
      {trend && (
        <p className="text-xs mt-2 font-medium" style={{ color: trend.value >= 0 ? 'var(--green)' : 'var(--red)', fontFamily: 'var(--font-body)' }}>
          {trend.value >= 0 ? '↑' : '↓'} {Math.abs(trend.value)}% {trend.label}
        </p>
      )}
    </div>
  );
}

/* ── Card ────────────────────────────────────────────────────────────────── */

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`card ${className}`}>
      {children}
    </div>
  );
}

/* ── Section Header ──────────────────────────────────────────────────────── */

export function SectionHeader({ title, subtitle, action }: {
  title: string; subtitle?: string; action?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between mb-4">
      <div>
        <h2 className="text-base font-bold text-gray-900 tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>{title}</h2>
        {subtitle && <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-body)' }}>{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/* ── Info Box ────────────────────────────────────────────────────────────── */

export function InfoBox({ title, children, variant = 'info' }: {
  title: string; children: React.ReactNode; variant?: 'info' | 'warning' | 'success' | 'danger';
}) {
  const map = {
    info:    { bg: '#eff6ff', border: '#bfdbfe', title: '#1d4ed8', body: '#1e40af' },
    warning: { bg: '#fffbeb', border: '#fde68a', title: '#b45309', body: '#92400e' },
    success: { bg: '#ecfdf5', border: '#a7f3d0', title: '#065f46', body: '#047857' },
    danger:  { bg: '#fef2f2', border: '#fecaca', title: '#b91c1c', body: '#991b1b' },
  };
  const s = map[variant];
  return (
    <div className="rounded-xl p-3.5" style={{ background: s.bg, border: `1px solid ${s.border}` }}>
      <p className="text-xs font-semibold mb-1" style={{ color: s.title, fontFamily: 'var(--font-body)' }}>{title}</p>
      <div className="text-xs leading-relaxed" style={{ color: s.body, fontFamily: 'var(--font-body)' }}>{children}</div>
    </div>
  );
}

/* ── Format ──────────────────────────────────────────────────────────────── */

export function formatINR(value: number): string {
  if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(1)}K`;
  return `₹${value.toFixed(0)}`;
}
