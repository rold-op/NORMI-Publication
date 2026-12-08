import { useCallback, useEffect, useRef, useState } from 'react';
import { ClockRotateRight, Search, Xmark } from 'iconoir-react';

interface SearchInputWithRecentsProps {
  storageKey: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
}

const MAX_RECENT_ITEMS = 6;

function readRecentSearches(storageKey: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`normi_recent_search_${storageKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

function writeRecentSearches(storageKey: string, items: string[]): void {
  try {
    window.localStorage.setItem(`normi_recent_search_${storageKey}`, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function SearchInputWithRecents({
  storageKey,
  value,
  onChange,
  placeholder,
  className = '',
}: SearchInputWithRecentsProps) {
  const [recents, setRecents] = useState<string[]>(() => readRecentSearches(storageKey));
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const saveRecent = useCallback(
    (rawTerm: string) => {
      const term = rawTerm.trim();
      if (term.length < 2) return;
      setRecents((prev) => {
        const next = [
          term,
          ...prev.filter((item) => item.toLowerCase() !== term.toLowerCase()),
        ].slice(0, MAX_RECENT_ITEMS);
        writeRecentSearches(storageKey, next);
        return next;
      });
    },
    [storageKey]
  );

  // Auto-save recent search when user pauses typing for 900ms
  useEffect(() => {
    const trimmed = value.trim();
    if (trimmed.length < 2) return;
    const timer = window.setTimeout(() => {
      saveRecent(trimmed);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [value, saveRecent]);

  // Close popover on outside click or Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleRemoveRecent = (termToRemove: string) => {
    setRecents((prev) => {
      const next = prev.filter((item) => item !== termToRemove);
      writeRecentSearches(storageKey, next);
      return next;
    });
  };

  const handleClearAll = () => {
    setRecents([]);
    writeRecentSearches(storageKey, []);
    setIsOpen(false);
  };

  const normalizedQuery = value.trim().toLowerCase();
  const visibleRecents = normalizedQuery
    ? recents.filter(
        (item) =>
          item.toLowerCase().includes(normalizedQuery) &&
          item.toLowerCase() !== normalizedQuery
      )
    : recents;

  return (
    <div ref={containerRef} className={`relative ${isOpen ? 'z-50' : ''} ${className}`.trim()}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
      <input
        type="text"
        value={value}
        onFocus={() => setIsOpen(true)}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            saveRecent(value);
            setIsOpen(false);
          }
        }}
        placeholder={placeholder}
        className="w-full rounded-xl bg-[#EDF4EF] py-2 pl-9 pr-8 text-[13px] text-ink-primary placeholder:text-ink-secondary focus:bg-[#E4EFE8] focus:outline-none"
      />
      {value.length > 0 && (
        <button
          type="button"
          onClick={() => {
            onChange('');
            setIsOpen(true);
          }}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-md text-ink-secondary hover:bg-[#DDE8E0] hover:text-ink-primary"
        >
          <Xmark className="h-3.5 w-3.5" />
        </button>
      )}

      {isOpen && visibleRecents.length > 0 && (
        <div
          role="listbox"
          aria-label="Recent searches"
          className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl bg-[#FFFFFF] p-1.5 shadow-[0_12px_28px_-6px_rgba(20,31,24,0.16),0_2px_6px_rgba(20,31,24,0.06)]"
        >
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <span className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-ink-secondary">
              Recent Searches
            </span>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleClearAll}
              className="text-[11px] font-semibold text-brand hover:underline"
            >
              Clear all
            </button>
          </div>
          <div className="space-y-0.5">
            {visibleRecents.map((term) => (
              <div
                key={term}
                className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[13px] text-ink-primary transition-colors hover:bg-[#EDF4EF]"
              >
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onChange(term);
                    saveRecent(term);
                    setIsOpen(false);
                  }}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <ClockRotateRight className="h-3.5 w-3.5 shrink-0 text-ink-secondary" />
                  <span className="truncate font-medium">{term}</span>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleRemoveRecent(term)}
                  aria-label={`Remove "${term}" from recent searches`}
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-ink-secondary hover:bg-[#DCE8DF] hover:text-ink-primary"
                >
                  <Xmark className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
