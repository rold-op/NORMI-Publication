import { useState } from 'react';
import {
  Plus,
  Shield,
  ShieldAlert,
  Trash,
  UserBadgeCheck,
} from 'iconoir-react';
import {
  BOARD_ACCOUNT_STATUSES,
  EDITORIAL_DIVISIONS,
  type EditorialBoardDTO,
} from '@api/contracts/editorialBoard.contract';
import { HoverDropdown } from '../common/HoverDropdown';
import { UserAvatar } from '../common/ProfileAvatar';
import { SearchInputWithRecents } from '../common/SearchInputWithRecents';
import { UiButton } from '../common/UiButton';
import { ScrollReveal } from '../motion/MotionPrimitives';

interface EditorialBoardViewProps {
  boardMembers: EditorialBoardDTO[];
  currentUserEmail?: string | null;
  onOpenAssignMember: () => void;
  onOpenEditPermissions: (member: EditorialBoardDTO) => void;
  onToggleMemberStatus: (member: EditorialBoardDTO) => void;
  onDeleteMember?: (member: EditorialBoardDTO) => void;
}

const RLS_TIERS = [
  {
    tier: 'Tier 1 • Full Admin / Adviser',
    role: 'Publication Adviser',
    scope: 'Unrestricted SELECT/INSERT/UPDATE/DELETE across students, storage, publications, and RBAC masthead.',
    badge: 'bg-brand-soft text-brand',
  },
  {
    tier: 'Tier 2 • Executive Board',
    role: 'Editor-in-Chief, Associate & Managing Editors',
    scope: 'CSV roster imports, graduating portrait uploads (per role), and Yearbook / School Paper publishing.',
    badge: 'bg-brand-soft text-brand',
  },
  {
    tier: 'Tier 3 • Photojournalism & Archive',
    role: 'Head Photojournalist',
    scope: 'Direct JPEG compression uploads into graduation-photos bucket & graduating record updates only.',
    badge: 'bg-gold-soft text-gold-ink',
  },
  {
    tier: 'Tier 4 • Layout & Production',
    role: 'Senior Layout Artist',
    scope: 'Read-only archival roster, portrait downloads, and publication status inspection (zero write mutation).',
    badge: 'bg-canvas text-ink-secondary border border-hairline',
  },
];

export function EditorialBoardView({
  boardMembers,
  currentUserEmail,
  onOpenAssignMember,
  onOpenEditPermissions,
  onToggleMemberStatus,
  onDeleteMember,
}: EditorialBoardViewProps) {
  const [search, setSearch] = useState('');
  const [divisionFilter, setDivisionFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const divisionOptions = [
    { value: 'ALL', label: 'All Editorial Divisions' },
    ...EDITORIAL_DIVISIONS.map((d) => ({ value: d, label: d })),
  ];

  const statusOptions = [
    { value: 'ALL', label: 'All Account Statuses' },
    ...BOARD_ACCOUNT_STATUSES.map((s) => ({ value: s, label: s })),
  ];

  const filtered = boardMembers.filter((m) => {
    const q = search.trim().toLowerCase();
    if (q) {
      const hay = `${m.full_name} ${m.staff_id} ${m.email} ${m.role}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (divisionFilter !== 'ALL' && m.division !== divisionFilter) return false;
    if (statusFilter !== 'ALL' && m.status !== statusFilter) return false;
    return true;
  });

  const activeCount = boardMembers.filter((m) => m.status === 'Active').length;
  const adminCount = boardMembers.filter((m) => m.is_admin && m.status === 'Active').length;
  const uploaderCount = boardMembers.filter(
    (m) => (m.can_upload_photos || m.is_admin) && m.status === 'Active'
  ).length;
  const importCount = boardMembers.filter(
    (m) => (m.can_import_csv || m.is_admin) && m.status === 'Active'
  ).length;

  return (
    <section id="view-editorial-board" className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="typo-page-title">Editorial Board</h2>
          <p className="mt-1 text-[13.5px] text-ink-secondary">
            Masthead governance, role-based access control (RBAC), and Supabase RLS privilege tiers.
          </p>
        </div>
        <UiButton variant="primary" size="md" onClick={onOpenAssignMember}>
          <Plus className="h-4 w-4" />
          <span>Assign Board Member</span>
        </UiButton>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card-archival p-5">
          <p className="typo-meta-header">Active Masthead Staff</p>
          <p className="tabular-nums mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-ink-primary">
            {activeCount}
          </p>
          <p className="tabular-nums mt-3.5 text-[12px] text-ink-secondary">
            of {boardMembers.length} registered accounts
          </p>
        </div>
        <div className="card-archival p-5">
          <p className="typo-meta-header">Full Admin / Adviser</p>
          <p className="tabular-nums mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-brand">
            {adminCount}
          </p>
          <p className="mt-3.5 text-[12px] text-ink-secondary">Tier 1 RBAC governance</p>
        </div>
        <div className="card-archival p-5">
          <p className="typo-meta-header">Portrait Uploaders</p>
          <p className="tabular-nums mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-ink-primary">
            {uploaderCount}
          </p>
          <p className="mt-3.5 text-[12px] text-ink-secondary">JPEG bucket write access</p>
        </div>
        <div className="card-archival p-5">
          <p className="typo-meta-header">Roster Import Authorized</p>
          <p className="tabular-nums mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-ink-primary">
            {importCount}
          </p>
          <p className="mt-3.5 text-[12px] text-ink-secondary">CSV batch &amp; alumni linking</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="card-archival p-4 overflow-visible">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <SearchInputWithRecents
            storageKey="editorial-board"
            value={search}
            onChange={setSearch}
            placeholder="Search staff name, institutional ID, email, or editorial role..."
            className="md:col-span-6"
          />
          <div className="md:col-span-3">
            <HoverDropdown
              value={divisionFilter}
              options={divisionOptions}
              placeholder="All Editorial Divisions"
              onChange={setDivisionFilter}
            />
          </div>
          <div className="md:col-span-3">
            <HoverDropdown
              value={statusFilter}
              options={statusOptions}
              placeholder="All Account Statuses"
              onChange={setStatusFilter}
            />
          </div>
        </div>
      </div>

      {/* Masthead Table */}
      <ScrollReveal>
        <div className="card-archival overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-hairline bg-canvas">
                <th className="typo-meta-header px-4 py-3">Staff Member, Institutional ID &amp; Email</th>
                <th className="typo-meta-header px-4 py-3">Editorial Role, Division &amp; Term SY</th>
                <th className="typo-meta-header px-4 py-3">System Permissions (RBAC)</th>
                <th className="typo-meta-header px-4 py-3">Account Status</th>
                <th className="typo-meta-header px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="text-[13px]">
              {filtered.map((m) => {
                const isReadOnly =
                  !m.is_admin && !m.can_import_csv && !m.can_upload_photos && !m.can_publish_editions;

                return (
                  <tr key={m.id} className="transition-colors hover:bg-brand-soft/50">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <UserAvatar
                          src={m.avatar_url}
                          name={m.full_name}
                          size="sm"
                          showOnlineDot={false}
                        />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-ink-primary">{m.full_name}</p>
                          <p className="tabular-nums mt-0.5 truncate text-[12px] text-ink-secondary">
                            {m.staff_id} • {m.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-ink-primary">{m.role}</p>
                      <p className="tabular-nums mt-0.5 text-[12px] text-ink-secondary">
                        {m.division} • SY {m.term_sy}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        {m.is_admin && (
                          <span className="rounded-full bg-brand px-2 py-0.5 text-[11px] font-medium text-white">
                            Full Admin
                          </span>
                        )}
                        {m.can_import_csv && (
                          <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand">
                            CSV Import
                          </span>
                        )}
                        {m.can_upload_photos && (
                          <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[11px] font-medium text-gold-ink">
                            JPEG Portraits
                          </span>
                        )}
                        {m.can_publish_editions && (
                          <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand">
                            Publish Issues
                          </span>
                        )}
                        {isReadOnly && (
                          <span className="rounded-full border border-hairline bg-canvas px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                            Read-Only Layout
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium ${
                          m.status === 'Active'
                            ? 'bg-brand-soft text-brand'
                            : 'bg-[#FEF2F2] text-[#991B1B]'
                        }`}
                      >
                        {m.status === 'Active' ? (
                          <UserBadgeCheck className="h-3 w-3" />
                        ) : (
                          <ShieldAlert className="h-3 w-3" />
                        )}
                        {m.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <UiButton
                          variant={m.status === 'Active' ? 'gold' : 'secondary'}
                          size="sm"
                          disabled={
                            Boolean(currentUserEmail) &&
                            m.email.toLowerCase() === currentUserEmail?.toLowerCase()
                          }
                          onClick={() => onToggleMemberStatus(m)}
                        >
                          {m.status === 'Active' ? 'Suspend' : 'Activate'}
                        </UiButton>
                        <UiButton
                          variant="secondary"
                          size="sm"
                          onClick={() => onOpenEditPermissions(m)}
                        >
                          <Shield className="h-3.5 w-3.5" />
                          <span>Permissions</span>
                        </UiButton>
                        {onDeleteMember &&
                          (!currentUserEmail ||
                            m.email.toLowerCase() !== currentUserEmail.toLowerCase()) && (
                            <UiButton
                              variant="destructive-soft"
                              size="icon"
                              aria-label={`Remove ${m.full_name}`}
                              title={`Remove ${m.full_name}`}
                              onClick={() => onDeleteMember(m)}
                            >
                              <Trash className="h-3.5 w-3.5" />
                            </UiButton>
                          )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </div>
      </ScrollReveal>

      {/* Supabase Row-Level Security (RLS) Role Matrix */}
      <ScrollReveal delay={0.05}>
        <div className="card-archival p-5">
        <div className="border-b border-hairline pb-3">
          <h3 className="typo-card-heading">Supabase Row-Level Security (RLS) Role Matrix</h3>
          <p className="mt-0.5 text-[12.5px] text-ink-secondary">
            Enforced identically across PostgreSQL RLS policies, Storage buckets, and Express RBAC middleware.
          </p>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {RLS_TIERS.map((item) => (
            <div key={item.tier} className="rounded-lg border border-hairline bg-canvas p-4">
              <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${item.badge}`}>
                {item.tier}
              </span>
              <p className="mt-2.5 text-[13px] font-semibold text-ink-primary">{item.role}</p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-secondary">{item.scope}</p>
            </div>
          ))}
        </div>
        </div>
      </ScrollReveal>
    </section>
  );
}
