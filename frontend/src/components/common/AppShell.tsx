import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, useMotionValueEvent, useScroll } from 'framer-motion';
import {
  BookStack,
  CheckCircle,
  Download,
  GraduationCap,
  Group,
  JournalPage,
  LogOut,
  Menu,
  RefreshDouble,
  ShieldCheck,
  User,
  ViewGrid,
  Xmark,
} from 'iconoir-react';
import { NorminianPublicationLogo } from '../brand/BrandLogos';
import {
  EDITORIAL_EASE,
  ScrollProgressBar,
  ScrollToTopPill,
} from '../motion/MotionPrimitives';
import type { ActiveModule } from './Sidebar';
import { UiButton } from './UiButton';

interface AppShellProps {
  introPhase: 'center' | 'docked';
  introRunKey: number;
  activeModule: ActiveModule;
  onSelectModule: (mod: ActiveModule) => void;
  counts: {
    students: number;
    alumniArchive?: number;
    claimingLogs?: number;
    yearbooks: number;
    schoolPapers: number;
    boardMembers: number;
  };
  storageStats: {
    totalKb: number;
    totalPortraits: number;
    quotaMb: number;
  };
  searchValue: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit: () => void;
  actorName: string;
  actorRole: string;
  actorInitials: string;
  userEmail?: string | null;
  isSupabaseConnected?: boolean;
  isSyncing?: boolean;
  onRefreshArchive?: () => void;
  onSignOut?: () => void;
  onExportCompleteCsv: () => void;
  children: ReactNode;
}

const NAV_GROUPS: Array<{
  heading: string;
  items: Array<{
    id: ActiveModule;
    label: string;
    icon: typeof ViewGrid;
  }>;
}> = [
  {
    heading: 'MAIN MENU',
    items: [
      { id: 'dashboard', label: 'Overview Dashboard', icon: ViewGrid },
      { id: 'directory', label: 'Student Directory', icon: Group },
      { id: 'alumni-archive', label: 'Alumni Archive', icon: GraduationCap },
    ],
  },
  {
    heading: 'WORKSPACE',
    items: [
      { id: 'claiming', label: 'Claiming / Release', icon: CheckCircle },
      { id: 'yearbooks', label: 'Yearbooks', icon: BookStack },
      { id: 'school-papers', label: 'School Papers', icon: JournalPage },
    ],
  },
  {
    heading: 'GOVERNANCE',
    items: [{ id: 'editorial-board', label: 'Editorial Board', icon: ShieldCheck }],
  },
];

export function AppShell({
  introPhase,
  introRunKey,
  activeModule,
  onSelectModule,
  counts,
  storageStats,
  actorName,
  actorRole,
  userEmail,
  isSupabaseConnected,
  isSyncing,
  onRefreshArchive,
  onSignOut,
  onExportCompleteCsv,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const [wipeComplete, setWipeComplete] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const { scrollY } = useScroll();

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [accountMenuOpen]);

  useMotionValueEvent(scrollY, 'change', (latest) => {
    setIsScrolled(latest > 8);
  });

  useEffect(() => {
    if (introPhase === 'center') {
      setWipeComplete(false);
    }
  }, [introPhase, introRunKey]);

  const getCountBadge = (id: ActiveModule): number | null => {
    if (id === 'directory') return counts.students;
    if (id === 'alumni-archive') return counts.alumniArchive ?? 0;
    if (id === 'claiming') return counts.claimingLogs ?? 0;
    if (id === 'yearbooks') return counts.yearbooks;
    if (id === 'school-papers') return counts.schoolPapers;
    if (id === 'editorial-board') return counts.boardMembers;
    return null;
  };

  const formattedWeight =
    storageStats.totalKb >= 1024
      ? `${(storageStats.totalKb / 1024).toFixed(2)} MB`
      : `${storageStats.totalKb.toLocaleString()} KB`;

  const quotaPercent = Math.min(
    100,
    Math.max(3, (storageStats.totalKb / (storageStats.quotaMb * 1024)) * 100)
  );

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-surface">
      <div className="overflow-y-auto px-3.5 py-5">
        <nav className="space-y-5" aria-label="Primary Editorial Modules">
          {NAV_GROUPS.map((group) => (
            <div key={group.heading}>
              <p className="mb-1.5 px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink-secondary/80">
                {group.heading}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeModule === item.id;
                  const badgeCount = getCountBadge(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectModule(item.id);
                        setMobileOpen(false);
                      }}
                      className={`btn-tactile relative flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition-colors ${
                        isActive
                          ? 'bg-brand-soft font-semibold text-brand'
                          : 'font-medium text-ink-secondary hover:bg-canvas hover:text-ink-primary'
                      }`}
                    >
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r bg-gold"
                        />
                      )}
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg">
                          {isActive && (
                            <motion.span
                              layoutId="activeNavPill"
                              transition={{ duration: 0.32, ease: EDITORIAL_EASE }}
                              className="absolute inset-0 rounded-lg bg-[#1B4332]"
                            />
                          )}
                          <Icon
                            className={`relative z-10 h-3.5 w-3.5 ${
                              isActive ? 'text-white' : 'text-ink-secondary'
                            }`}
                          />
                        </span>
                        <span className="truncate text-[13px] tracking-[-0.005em]">
                          {item.label}
                        </span>
                      </span>
                      {badgeCount !== null && (
                        <span
                          className={`tabular-nums ml-2 shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            isActive
                              ? 'bg-surface text-brand shadow-sm'
                              : 'bg-canvas text-ink-secondary'
                          }`}
                        >
                          {badgeCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom Forest-Green Quota & Export Card */}
      <div className="p-3.5">
        <div className="rounded-2xl bg-brand p-4 text-white shadow-sm">
          <div className="flex items-center justify-between gap-1.5">
            <span className="flex items-center gap-1.5 text-[12px] font-semibold text-white">
              <span>Portrait Storage Quota</span>
              <span
                aria-hidden="true"
                className="inline-block h-2 w-2 shrink-0 rounded-full bg-gold"
              />
            </span>
            <span className="tabular-nums shrink-0 whitespace-nowrap rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-semibold text-white">
              {storageStats.totalPortraits} JPEG
            </span>
          </div>

          <p className="mt-1.5 text-[11px] leading-relaxed text-white/80">
            800×800px max • 80% JPEG compression across 6 graduating tiers.
          </p>

          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/20">
            <div
              className="h-full rounded-full bg-gold transition-all duration-300"
              style={{ width: `${quotaPercent}%` }}
            />
          </div>

          <div className="mt-2 flex items-center justify-between gap-1.5 text-[10.5px] text-white/85">
            <span className="shrink-0">Total Portrait Weight</span>
            <span className="tabular-nums whitespace-nowrap font-semibold text-white">
              {formattedWeight} / {storageStats.quotaMb.toLocaleString()} MB
            </span>
          </div>

          <UiButton
            variant="surface"
            size="sm"
            fullWidth
            onClick={onExportCompleteCsv}
            className="mt-3.5 font-semibold"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            <span>Export Complete CSV</span>
          </UiButton>
        </div>
      </div>
    </div>
  );

  return (
    <motion.div
      key={`shell-wipe-${introRunKey}`}
      initial={{ clipPath: 'circle(0% at 34px 34px)' }}
      animate={{
        clipPath:
          introPhase === 'docked'
            ? 'circle(160% at 34px 34px)'
            : 'circle(0% at 34px 34px)',
      }}
      transition={{ duration: 0.75, ease: EDITORIAL_EASE }}
      onAnimationComplete={() => {
        if (introPhase === 'docked') {
          setWipeComplete(true);
        }
      }}
      style={wipeComplete ? { clipPath: 'none' } : undefined}
      className="min-h-screen bg-canvas text-ink-primary"
    >
      {/* Persistent Top Header with Top-Left Publication Logo Lockup (p-[16px]) */}
      <header
        className={`sticky top-0 z-30 flex items-center justify-between border-b border-hairline transition-[background-color,box-shadow] duration-200 ${
          isScrolled ? 'header-scrolled-glass' : 'bg-surface'
        }`}
      >
        <div className="flex items-center gap-3.5 p-4">
          <div className="aspect-square shrink-0">
            <NorminianPublicationLogo
              imageSrc="/assets/publication-logo.png"
              className="h-14 w-14 shrink-0"
            />
          </div>

          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="hidden h-8 w-[1px] bg-[#E5E7EB] sm:block" />
            <div className="leading-tight">
              <h1 className="text-[20px] font-bold tracking-[-0.025em] text-ink-primary">
                Norminian Aperture
              </h1>
              <p className="mt-0.5 text-[13px] font-medium text-ink-secondary">
                Northern Mindanao Colleges, Inc.
              </p>
            </div>
          </div>
        </div>

        {/* Right Utility Controls */}
        <div className="flex items-center gap-2.5 pr-4 lg:pr-6">
          <div ref={accountMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setAccountMenuOpen((prev) => !prev)}
              title={`${actorName} — ${actorRole}`}
              aria-label="Open user account menu"
              className="btn-tactile relative flex h-9 w-9 items-center justify-center rounded-full bg-brand text-white hover:bg-brand-hover"
            >
              <User className="h-4 w-4" />
              {isSupabaseConnected && (
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#22C55E] ring-2 ring-surface"
                />
              )}
            </button>

            {accountMenuOpen && (
              <div className="absolute right-0 top-11 z-50 w-72 rounded-2xl border border-hairline bg-surface p-4 shadow-xl">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSupabaseConnected ? 'bg-[#16A34A]' : 'bg-gold'
                      }`}
                    />
                    {isSupabaseConnected ? 'Supabase Live' : 'Local Demo'}
                  </span>
                </div>

                <div className="mt-3 border-b border-hairline pb-3">
                  <p className="truncate text-[14px] font-semibold text-ink-primary">{actorName}</p>
                  <p className="mt-0.5 truncate text-[12px] font-medium text-brand">{actorRole}</p>
                  {userEmail && (
                    <p className="mt-0.5 truncate text-[11.5px] text-ink-secondary">{userEmail}</p>
                  )}
                </div>

                <div className="mt-3 space-y-1.5">
                  {onRefreshArchive && isSupabaseConnected && (
                    <UiButton
                      variant="secondary"
                      size="sm"
                      fullWidth
                      disabled={isSyncing}
                      onClick={() => {
                        onRefreshArchive();
                        setAccountMenuOpen(false);
                      }}
                    >
                      <RefreshDouble className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                      <span>{isSyncing ? 'Syncing Database...' : 'Sync Live Database'}</span>
                    </UiButton>
                  )}

                  {onSignOut && isSupabaseConnected && (
                    <UiButton
                      variant="destructive-soft"
                      size="sm"
                      fullWidth
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onSignOut();
                      }}
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Sign Out</span>
                    </UiButton>
                  )}
                </div>
              </div>
            )}
          </div>

          <UiButton
            variant="secondary"
            size="icon"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </UiButton>
        </div>

        {/* Critically damped scroll progress hairline */}
        <ScrollProgressBar />
      </header>

      <div className="flex min-h-[calc(100vh-89px)]">
        {/* Static Desktop Navigation Sidebar */}
        <aside className="sticky top-[89px] hidden h-[calc(100vh-89px)] w-64 shrink-0 border-r border-hairline bg-surface lg:block">
          {navContent}
        </aside>

        {/* Mobile Slide-Over Sidebar */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div
              className="drawer-backdrop fixed inset-0 bg-ink-primary/40"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="drawer-panel relative z-10 flex h-full w-64 flex-col border-r border-hairline bg-surface shadow-xl">
              <div className="flex items-center justify-between border-b border-hairline px-4 py-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-[12px] font-bold text-white">
                  NP
                </span>
                <UiButton
                  variant="subtle"
                  size="icon"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                >
                  <Xmark className="h-5 w-5" />
                </UiButton>
              </div>
              <div className="flex-1 overflow-hidden">{navContent}</div>
            </aside>
          </div>
        )}

        {/* Main Workspace Canvas */}
        <main className="min-w-0 flex-1">
          <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-7">{children}</div>
        </main>
      </div>

      <ScrollToTopPill />
    </motion.div>
  );
}
