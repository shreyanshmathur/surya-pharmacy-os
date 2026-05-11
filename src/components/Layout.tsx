import React, { useState } from 'react';
import {
  Activity, BarChart3, Package, ShoppingCart, AlertTriangle,
  TrendingDown, Grid, Sliders, Database, Zap, ChevronRight
} from 'lucide-react';

export type Page = 'overview' | 'risk-table' | 'purchase' | 'expiry' | 'leakage' | 'classification' | 'simulator' | 'medicine';

interface NavItem {
  id: Page;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
  badge?: string;
  badgeColor?: string;
}

const navItems: NavItem[] = [
  { id: 'overview',        label: 'Executive Overview',       shortLabel: 'Overview',    icon: <Activity size={15} /> },
  { id: 'risk-table',      label: 'Medicine Risk Table',      shortLabel: 'Medicines',   icon: <Database size={15} /> },
  { id: 'purchase',        label: 'Purchase Recommendations', shortLabel: 'Purchase',    icon: <ShoppingCart size={15} /> },
  { id: 'expiry',          label: 'Expiry Risk Dashboard',    shortLabel: 'Expiry',      icon: <AlertTriangle size={15} /> },
  { id: 'leakage',         label: 'Prescription Leakage',     shortLabel: 'Leakage',     icon: <TrendingDown size={15} /> },
  { id: 'classification',  label: 'ABC–XYZ Classification',   shortLabel: 'ABC–XYZ',    icon: <Grid size={15} /> },
  { id: 'simulator',       label: 'Scenario Simulator',       shortLabel: 'Simulator',   icon: <Sliders size={15} /> },
];

interface LayoutProps {
  currentPage: Page;
  onNavigate: (page: Page) => void;
  children: React.ReactNode;
}

export default function Layout({ currentPage, onNavigate, children }: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const SidebarContent = () => (
    <div className="flex flex-col h-full sidebar-scroll overflow-y-auto">
      {/* Logo */}
      <div className="px-5 py-5 flex items-center gap-3" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <div className="w-9 h-9 rounded-10 flex items-center justify-center flex-shrink-0"
          style={{ background: 'linear-gradient(135deg,#2563eb,#4f46e5)', borderRadius: 10, boxShadow: '0 4px 12px rgba(37,99,235,0.4)' }}>
          <Activity size={17} className="text-white" />
        </div>
        <div>
          <div className="font-display text-white text-sm font-bold tracking-tight leading-none" style={{ fontFamily: 'var(--font-display)' }}>
            General Healthcare OS
          </div>
          <div className="text-xs mt-0.5" style={{ color: 'rgba(148,163,184,0.7)', fontFamily: 'var(--font-body)' }}>
            Pharmacy Intelligence
          </div>
        </div>
      </div>

      {/* Nav section */}
      <div className="px-3 pt-5 pb-2">
        <p className="px-3 mb-2 text-xs font-semibold uppercase tracking-widest" style={{ color: 'rgba(100,116,139,0.8)', fontFamily: 'var(--font-body)' }}>
          Modules
        </p>
        <nav className="flex flex-col gap-0.5">
          {navItems.map(item => (
            <button
              key={item.id}
              onClick={() => { onNavigate(item.id); setMobileOpen(false); }}
              className={`nav-item ${currentPage === item.id ? 'active' : ''}`}
            >
              <span className="nav-icon">{item.icon}</span>
              <span className="flex-1 text-left">{item.label}</span>
              {currentPage === item.id && <ChevronRight size={12} style={{ opacity: 0.5 }} />}
            </button>
          ))}
        </nav>
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Bottom section */}
      <div className="px-3 pb-5 space-y-2">
        {/* AI status */}
        <div className="mx-1 p-3 rounded-10" style={{ background: 'rgba(37,99,235,0.1)', borderRadius: 10, border: '1px solid rgba(37,99,235,0.2)' }}>
          <div className="flex items-center gap-2 mb-1">
            <Zap size={12} style={{ color: '#93c5fd' }} />
            <span className="text-xs font-semibold" style={{ color: '#93c5fd', fontFamily: 'var(--font-body)' }}>AI Copilot Active</span>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'rgba(148,163,184,0.7)', fontFamily: 'var(--font-body)' }}>
            Groq · llama-3.3-70b · Ask anything about your inventory
          </p>
        </div>

        {/* Mock badge */}
        <div className="mx-1 p-2.5 rounded-lg" style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)', borderRadius: 8 }}>
          <p className="text-xs" style={{ color: 'rgba(252,211,77,0.7)', fontFamily: 'var(--font-body)' }}>
            ⚠ Mock data PoC · General Healthcare
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: 'var(--page-bg)' }}>
      {/* Desktop Sidebar */}
      <aside className="sidebar hidden md:flex flex-col w-56 shrink-0 h-full">
        <SidebarContent />
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="sidebar relative z-10 w-56 h-full">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main */}
      <div className="flex flex-col flex-1 min-w-0 h-full overflow-hidden">
        {/* Top bar (mobile only + breadcrumb) */}
        <header className="flex items-center justify-between px-5 py-3.5 shrink-0 md:px-8"
          style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}>
          {/* Mobile burger */}
          <button className="md:hidden p-1.5 rounded-lg" style={{ color: 'var(--text-secondary)' }}
            onClick={() => setMobileOpen(true)}>
            <div className="w-5 h-0.5 bg-current mb-1.5 rounded" />
            <div className="w-5 h-0.5 bg-current mb-1.5 rounded" />
            <div className="w-5 h-0.5 bg-current rounded" />
          </button>

          {/* Breadcrumb */}
          <div className="hidden md:flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-body)' }}>
            <BarChart3 size={12} />
            <span>General Healthcare · Pediatric & Maternity</span>
            <span style={{ color: 'var(--border-strong)' }}>·</span>
            <span style={{ color: 'var(--text-secondary)' }}>
              {navItems.find(n => n.id === currentPage)?.label ?? 'Medicine Detail'}
            </span>
          </div>

          {/* Right side */}
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full" style={{ background: 'var(--green)', boxShadow: '0 0 6px rgba(5,150,105,0.5)' }} />
            <span className="text-xs hidden sm:inline" style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-body)' }}>
              110 medicines · Live
            </span>
          </div>
        </header>

        {/* Scrollable content */}
        <main className="flex-1 overflow-y-auto">
          <div className="page-enter px-5 py-6 md:px-8 md:py-7 max-w-screen-2xl mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
