import {
  BookStack,
  CheckCircle,
  Download,
  GraduationCap,
  Group,
  JournalPage,
  Menu,
  ShieldCheck,
  ViewGrid,
  Xmark,
} from 'iconoir-react';

export type ActiveModule =
  | 'dashboard'
  | 'directory'
  | 'alumni-archive'
  | 'claiming'
  | 'yearbooks'
  | 'school-papers'
  | 'editorial-board';

interface SidebarProps {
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
  onExportCompleteCsv: () => void;
  mobileOpen: boolean;
  onSetMobileOpen: (open: boolean) => void;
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
    heading: 'PUBLICATIONS',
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

export function Sidebar({
  activeModule,
  onSelectModule,
  counts,
  storageStats,
  onExportCompleteCsv,
  mobileOpen,
  onSetMobileOpen,
}: SidebarProps) {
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

  const sidebarBody = (
    <div className="flex h-full flex-col justify-between bg-surface">
      <div className="overflow-y-auto px-4 py-5">
        {/* Dual Institutional Masthead */}
        <div className="border-b border-hairline pb-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <img
                src="/assets/normi-seal.svg"
                alt="NORMI Seal"
                className="h-10 w-10 shrink-0 rounded-full"
              />
              <img
                src="/assets/publication-seal.svg"
                alt="Norminian Aperture Seal"
                className="h-10 w-10 shrink-0 rounded-full"
              />
            </div>
            <button
              type="button"
              onClick={() => onSetMobileOpen(false)}
              className="rounded-lg p-1.5 text-ink-secondary hover:bg-canvas lg:hidden"
              aria-label="Close navigation menu"
            >
              <Xmark className="h-5 w-5" />
            </button>
          </div>
          <div className="mt-3">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.04em] text-brand">
              Northern Mindanao Colleges, Inc.
            </p>
            <h1 className="mt-0.5 text-[15.5px] font-bold tracking-[-0.02em] text-ink-primary">
              Norminian Aperture
            </h1>
            <p className="mt-0.5 text-[11px] font-medium text-ink-secondary">
              Domus Excellentia • Archival System
            </p>
          </div>
        </div>

        {/* Grouped Airy Navigation (Reference Layout) */}
        <nav className="mt-5 space-y-5" aria-label="Primary Editorial Modules">
          {NAV_GROUPS.map((group) => (
            <div key={group.heading}>
              <p className="mb-1.5 px-3 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink-secondary/80">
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
                        onSetMobileOpen(false);
                      }}
                      className={`btn-tactile relative flex w-full items-center justify-between rounded-xl px-2.5 py-2.5 text-left transition-colors ${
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
                      <span className="flex min-w-0 items-center gap-2">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isActive ? 'text-brand' : 'text-ink-secondary'
                          }`}
                        />
                        <span className="truncate text-[13px] tracking-[-0.005em]">{item.label}</span>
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

      {/* Bottom Forest-Green Quota & Export Card (Reference Bottom Feature Card) */}
      <div className="p-4">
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

          <button
            type="button"
            onClick={onExportCompleteCsv}
            className="btn-tactile mt-3.5 flex w-full items-center justify-center gap-2 rounded-xl bg-surface px-3 py-2 text-[12.5px] font-semibold text-brand hover:bg-canvas"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            <span>Export Complete CSV</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Compact Header with "NP" Monogram Badge */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-hairline bg-surface px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-[13px] font-bold tracking-tight text-white">
            NP
          </span>
          <div>
            <p className="text-[13.5px] font-bold leading-tight text-ink-primary">
              Norminian Aperture
            </p>
            <p className="text-[11px] font-medium text-ink-secondary">
              NORMI • Est. 1946
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onSetMobileOpen(true)}
          aria-label="Open navigation menu"
          className="btn-tactile rounded-xl border border-hairline bg-canvas p-2 text-ink-primary hover:bg-brand-soft"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {/* Desktop Fixed 256px Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-hairline bg-surface lg:block">
        {sidebarBody}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="drawer-backdrop fixed inset-0 bg-ink-primary/40"
            onClick={() => onSetMobileOpen(false)}
          />
          <aside className="drawer-panel relative z-10 h-full w-64 border-r border-hairline bg-surface shadow-xl">
            {sidebarBody}
          </aside>
        </div>
      )}
    </>
  );
}
