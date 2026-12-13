import { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'iconoir-react';
import type { EditorialBoardDTO } from '@api/contracts/editorialBoard.contract';

const OFFICIAL_POSITION_ORDER: readonly string[] = [
  'Coordinator Publication',
  'Editor-in-Chief',
  'Managing Editor',
  'Associate Editor-in-Chief',
  'Circulation Manager',
  'Layout Director',
  'Cartooning Director',
  'Photojournalism Director',
  'News Writer',
  'Feature Writer',
  'Sports Writer',
  'Layout Artist',
  'Photojournalist',
];

const POSITION_RANK_MAP = new Map<string, number>(
  OFFICIAL_POSITION_ORDER.map((role, idx) => [role.toLowerCase(), idx + 1])
);

const MAX_VISIBLE_AVATARS = 5;

interface OrganizationalAvatarStackProps {
  members: EditorialBoardDTO[];
}

function MemberAvatarVisual({
  src,
  name,
}: {
  src?: string | null;
  name: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && src.trim().length > 0 && !failed) {
    return (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover object-center"
      />
    );
  }

  return (
    <span className="flex h-full w-full items-center justify-center bg-[#143D1D] text-white">
      <User className="h-4 w-4" strokeWidth={1.85} />
    </span>
  );
}

/**
 * Compact, avatar-only Organizational Member Stack sorted by official NORMI
 * publication hierarchy (max 5 visible avatars + "+N" overflow counter).
 * Clicking any avatar opens a lightweight popover anchored directly at that
 * avatar showing only the user's Full Name and Official Position.
 */
export function OrganizationalAvatarStack({ members }: OrganizationalAvatarStackProps) {
  const [activeMemberId, setActiveMemberId] = useState<string | null>(null);
  const [overflowOpen, setOverflowOpen] = useState(false);
  const [anchorPos, setAnchorPos] = useState<{ left: number; top: number } | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const sortedMembers = useMemo(() => {
    return members
      .filter((m) => {
        if (m.status !== 'Active') return false;
        const hasPosition =
          Boolean(m.publication_role_id) ||
          POSITION_RANK_MAP.has((m.role ?? '').trim().toLowerCase());
        return m.has_completed_onboarding !== false && hasPosition;
      })
      .sort((a, b) => {
        const rankA = POSITION_RANK_MAP.get((a.role ?? '').trim().toLowerCase()) ?? 999;
        const rankB = POSITION_RANK_MAP.get((b.role ?? '').trim().toLowerCase()) ?? 999;
        if (rankA !== rankB) return rankA - rankB;
        return a.full_name.localeCompare(b.full_name);
      });
  }, [members]);

  const visibleMembers = sortedMembers.slice(0, MAX_VISIBLE_AVATARS);
  const overflowMembers = sortedMembers.slice(MAX_VISIBLE_AVATARS);
  const overflowCount = overflowMembers.length;
  const activeMember = visibleMembers.find((m) => m.id === activeMemberId) ?? null;

  useEffect(() => {
    if (!activeMemberId && !overflowOpen) return;

    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setActiveMemberId(null);
      setOverflowOpen(false);
      setAnchorPos(null);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveMemberId(null);
        setOverflowOpen(false);
        setAnchorPos(null);
      }
    };

    const handleViewportChange = () => {
      setActiveMemberId(null);
      setOverflowOpen(false);
      setAnchorPos(null);
    };

    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleViewportChange, true);
    window.addEventListener('resize', handleViewportChange);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleViewportChange, true);
      window.removeEventListener('resize', handleViewportChange);
    };
  }, [activeMemberId, overflowOpen]);

  if (sortedMembers.length === 0) {
    return null;
  }

  const handleAvatarClick = (
    memberId: string,
    buttonEl: HTMLButtonElement
  ) => {
    setOverflowOpen(false);
    if (activeMemberId === memberId) {
      setActiveMemberId(null);
      setAnchorPos(null);
      return;
    }

    const rect = buttonEl.getBoundingClientRect();
    const clampedLeft = Math.max(110, Math.min(rect.left + rect.width / 2, window.innerWidth - 110));
    setAnchorPos({
      left: clampedLeft,
      top: rect.top - 10,
    });
    setActiveMemberId(memberId);
  };

  const handleOverflowClick = (buttonEl: HTMLButtonElement) => {
    setActiveMemberId(null);
    if (overflowOpen) {
      setOverflowOpen(false);
      setAnchorPos(null);
      return;
    }

    const rect = buttonEl.getBoundingClientRect();
    const clampedLeft = Math.max(130, Math.min(rect.left + rect.width / 2, window.innerWidth - 130));
    setAnchorPos({
      left: clampedLeft,
      top: rect.top - 10,
    });
    setOverflowOpen(true);
  };

  return (
    <div ref={containerRef} className="relative px-4 py-4">
      <div
        role="group"
        aria-label="Publication team members"
        className="flex items-center -space-x-2.5"
      >
        {visibleMembers.map((member) => {
          const isSelected = activeMemberId === member.id;
          return (
            <button
              key={member.id}
              type="button"
              aria-label={`${member.full_name} — ${member.role}`}
              aria-expanded={isSelected}
              onClick={(e) => handleAvatarClick(member.id, e.currentTarget)}
              className={`relative aspect-square h-10 w-10 shrink-0 overflow-hidden rounded-full ring-2 ring-surface transition-transform duration-200 ease-out hover:z-20 hover:-translate-y-0.5 hover:scale-105 focus-visible:z-20 focus-visible:-translate-y-0.5 focus-visible:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2 ${
                isSelected ? 'z-20 -translate-y-0.5 scale-105 ring-brand' : 'z-10'
              }`}
            >
              <MemberAvatarVisual src={member.avatar_url} name={member.full_name} />
            </button>
          );
        })}

        {overflowCount > 0 && (
          <button
            type="button"
            aria-label={`View ${overflowCount} more registered publication ${overflowCount === 1 ? 'member' : 'members'}`}
            aria-expanded={overflowOpen}
            onClick={(e) => handleOverflowClick(e.currentTarget)}
            className={`tabular-nums relative flex aspect-square h-10 w-10 shrink-0 cursor-pointer select-none items-center justify-center rounded-full bg-[#EDF4EF] text-[12px] font-bold text-[#17582D] ring-2 ring-surface transition-transform duration-200 ease-out hover:z-20 hover:-translate-y-0.5 hover:scale-105 hover:bg-[#DFECE3] focus-visible:z-20 focus-visible:-translate-y-0.5 focus-visible:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2 ${
              overflowOpen ? 'z-20 -translate-y-0.5 scale-105 ring-brand' : 'z-10'
            }`}
          >
            +{overflowCount}
          </button>
        )}
      </div>

      {/* Anchored Popover directly above the clicked avatar (Full Name & Position only) */}
      {activeMember && anchorPos && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label={activeMember.full_name}
          style={{
            left: `${anchorPos.left}px`,
            top: `${anchorPos.top}px`,
          }}
          className="fixed z-50 -translate-x-1/2 -translate-y-full rounded-xl bg-[#17582D] px-3.5 py-2.5 text-left text-white shadow-[0_14px_32px_-8px_rgba(10,38,18,0.45)]"
        >
          <p className="whitespace-nowrap text-[13px] font-semibold leading-snug text-white">
            {activeMember.full_name}
          </p>
          <p className="mt-0.5 whitespace-nowrap text-[11.5px] font-medium leading-snug text-[#F5C14A]">
            {activeMember.role}
          </p>
        </div>
      )}

      {/* Anchored Popover directly above the "+N" button showing remaining registered members */}
      {overflowOpen && overflowMembers.length > 0 && anchorPos && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Additional registered publication members"
          style={{
            left: `${anchorPos.left}px`,
            top: `${anchorPos.top}px`,
          }}
          className="fixed z-50 w-60 -translate-x-1/2 -translate-y-full overflow-hidden rounded-xl bg-[#17582D] p-2 text-left text-white shadow-[0_14px_32px_-8px_rgba(10,38,18,0.45)]"
        >
          <div className="max-h-60 space-y-1 overflow-y-auto">
            {overflowMembers.map((member) => (
              <div
                key={member.id}
                className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-white/10"
              >
                <span className="aspect-square h-8 w-8 shrink-0 overflow-hidden rounded-full ring-1 ring-white/25">
                  <MemberAvatarVisual src={member.avatar_url} name={member.full_name} />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-semibold leading-snug text-white">
                    {member.full_name}
                  </p>
                  <p className="truncate text-[11px] font-medium leading-snug text-[#F5C14A]">
                    {member.role}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
