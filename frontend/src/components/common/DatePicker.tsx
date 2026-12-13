import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, NavArrowLeft, NavArrowRight, Xmark } from 'iconoir-react';

interface DatePickerProps {
  value: string; // YYYY-MM-DD or ''
  onChange: (nextIsoDate: string) => void;
  placeholder?: string;
  className?: string;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

function parseIsoDate(iso: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const mm = String(monthIndex + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

function formatDisplayDate(iso: string): string {
  const parsed = parseIsoDate(iso);
  if (!parsed) return '';
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * Custom NORMI-themed DatePicker replacing the native browser date popup.
 * - Forest-green (#17582D) active selection, warm gold (#F59E0B) today indicator,
 *   #EDF4EF borderless 12px trigger, Geist tabular numerals, and month/year quick-jump.
 */
export function DatePicker({
  value,
  onChange,
  placeholder = 'Select release date',
  className = '',
}: DatePickerProps) {
  const today = useMemo(() => new Date(), []);
  const todayIso = toIsoDate(today.getFullYear(), today.getMonth(), today.getDate());
  const parsedValue = useMemo(() => parseIsoDate(value), [value]);

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'days' | 'months'>('days');
  const [viewYear, setViewYear] = useState<number>(
    parsedValue?.getFullYear() ?? today.getFullYear()
  );
  const [viewMonth, setViewMonth] = useState<number>(
    parsedValue?.getMonth() ?? today.getMonth()
  );
  const [popoverCoords, setPopoverCoords] = useState<{
    left: number;
    top: number;
    openUpward: boolean;
  } | null>(null);

  const triggerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (parsedValue) {
      setViewYear(parsedValue.getFullYear());
      setViewMonth(parsedValue.getMonth());
    }
  }, [parsedValue]);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
      setMode('days');
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        setMode('days');
      }
    };

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const toggleOpen = () => {
    if (open) {
      setOpen(false);
      setMode('days');
      return;
    }
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      const POPOVER_HEIGHT = 336;
      const POPOVER_WIDTH = 292;
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUpward = spaceBelow < POPOVER_HEIGHT + 16 && rect.top > POPOVER_HEIGHT;
      const left = Math.max(12, Math.min(rect.left, window.innerWidth - POPOVER_WIDTH - 12));
      setPopoverCoords({
        left,
        top: openUpward ? rect.top - 8 : rect.bottom + 8,
        openUpward,
      });
    }
    setMode('days');
    setOpen(true);
  };

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInCurrent = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthYear = viewMonth === 0 ? viewYear - 1 : viewYear;
    const prevMonthIdx = viewMonth === 0 ? 11 : viewMonth - 1;
    const daysInPrev = new Date(prevMonthYear, prevMonthIdx + 1, 0).getDate();
    const nextMonthYear = viewMonth === 11 ? viewYear + 1 : viewYear;
    const nextMonthIdx = viewMonth === 11 ? 0 : viewMonth + 1;

    const cells: Array<{
      iso: string;
      day: number;
      inCurrentMonth: boolean;
    }> = [];

    for (let i = firstDayOfWeek - 1; i >= 0; i -= 1) {
      const day = daysInPrev - i;
      cells.push({
        iso: toIsoDate(prevMonthYear, prevMonthIdx, day),
        day,
        inCurrentMonth: false,
      });
    }

    for (let day = 1; day <= daysInCurrent; day += 1) {
      cells.push({
        iso: toIsoDate(viewYear, viewMonth, day),
        day,
        inCurrentMonth: true,
      });
    }

    const remaining = 42 - cells.length;
    for (let day = 1; day <= remaining; day += 1) {
      cells.push({
        iso: toIsoDate(nextMonthYear, nextMonthIdx, day),
        day,
        inCurrentMonth: false,
      });
    }

    return cells;
  }, [viewYear, viewMonth]);

  const handleSelectDate = (iso: string) => {
    onChange(iso);
    setOpen(false);
    setMode('days');
  };

  return (
    <div ref={triggerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={toggleOpen}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="flex h-[38px] w-full items-center justify-between gap-2 rounded-[12px] bg-[#EDF4EF] px-3 text-left text-[13px] font-medium text-ink-primary transition-colors hover:bg-[#E2EFE6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/35"
      >
        <span className="flex min-w-0 items-center gap-2">
          <Calendar className="h-4 w-4 shrink-0 text-brand" />
          <span
            className={`tabular-nums truncate ${
              value ? 'text-ink-primary' : 'font-normal text-ink-secondary'
            }`}
          >
            {value ? formatDisplayDate(value) : placeholder}
          </span>
        </span>

        {value && (
          <span
            role="button"
            tabIndex={0}
            aria-label="Clear date"
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                onChange('');
              }
            }}
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-ink-secondary hover:bg-black/10 hover:text-ink-primary"
          >
            <Xmark className="h-3.5 w-3.5" />
          </span>
        )}
      </button>

      {open && popoverCoords && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Choose date"
          style={{
            left: `${popoverCoords.left}px`,
            top: `${popoverCoords.top}px`,
          }}
          className={`fixed z-[120] w-[292px] rounded-2xl bg-[#FFFFFF] p-4 shadow-[0_22px_54px_-12px_rgba(10,38,18,0.28),0_4px_14px_-4px_rgba(10,38,18,0.10)] ring-1 ring-black/5 ${
            popoverCoords.openUpward ? '-translate-y-full' : ''
          }`}
        >
          {/* Header: Month/Year Toggle + Prev/Next */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setMode((m) => (m === 'days' ? 'months' : 'days'))}
              className="inline-flex items-center gap-1.5 rounded-[10px] px-2 py-1 text-[13.5px] font-bold tracking-[-0.015em] text-ink-primary transition-colors hover:bg-[#EDF4EF] hover:text-brand"
            >
              <span>
                {mode === 'days' ? `${MONTH_NAMES[viewMonth]} ${viewYear}` : `${viewYear}`}
              </span>
            </button>

            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label={mode === 'days' ? 'Previous month' : 'Previous year'}
                onClick={mode === 'days' ? goPrevMonth : () => setViewYear((y) => y - 1)}
                className="flex h-7 w-7 items-center justify-center rounded-[10px] bg-[#EDF4EF] text-ink-primary transition-colors hover:bg-[#DFECE3] hover:text-brand active:scale-95"
              >
                <NavArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label={mode === 'days' ? 'Next month' : 'Next year'}
                onClick={mode === 'days' ? goNextMonth : () => setViewYear((y) => y + 1)}
                className="flex h-7 w-7 items-center justify-center rounded-[10px] bg-[#EDF4EF] text-ink-primary transition-colors hover:bg-[#DFECE3] hover:text-brand active:scale-95"
              >
                <NavArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {mode === 'months' ? (
            <div className="mt-3 grid grid-cols-3 gap-1.5">
              {MONTH_NAMES.map((mName, idx) => {
                const isCurrent = idx === viewMonth;
                return (
                  <button
                    key={mName}
                    type="button"
                    onClick={() => {
                      setViewMonth(idx);
                      setMode('days');
                    }}
                    className={`rounded-[10px] py-2 text-[12px] font-semibold transition-colors ${
                      isCurrent
                        ? 'bg-[#17582D] text-white'
                        : 'bg-[#EDF4EF]/70 text-ink-primary hover:bg-[#DFECE3] hover:text-brand'
                    }`}
                  >
                    {mName.slice(0, 3)}
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              {/* Weekday Labels */}
              <div className="mt-3 grid grid-cols-7 text-center">
                {WEEKDAYS.map((wd) => (
                  <span
                    key={wd}
                    className="py-1 text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-secondary/80"
                  >
                    {wd}
                  </span>
                ))}
              </div>

              {/* 6-Row Day Grid */}
              <div className="mt-1 grid grid-cols-7 gap-0.5 text-center">
                {calendarCells.map((cell) => {
                  const isSelected = value === cell.iso;
                  const isToday = cell.iso === todayIso;

                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => handleSelectDate(cell.iso)}
                      className={`tabular-nums relative flex h-8 w-full items-center justify-center rounded-[10px] text-[12.5px] transition-all active:scale-95 ${
                        isSelected
                          ? 'bg-[#17582D] font-bold text-white shadow-xs'
                          : isToday
                            ? 'bg-[#FEF3C7] font-bold text-[#92400E] hover:bg-[#FDE68A]'
                            : cell.inCurrentMonth
                              ? 'font-medium text-ink-primary hover:bg-[#EDF4EF] hover:text-brand'
                              : 'font-normal text-ink-secondary/40 hover:bg-[#EDF4EF]/60 hover:text-ink-secondary'
                      }`}
                    >
                      <span>{cell.day}</span>
                      {isToday && !isSelected && (
                        <span
                          aria-hidden="true"
                          className="absolute bottom-1 h-1 w-1 rounded-full bg-[#F59E0B]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* Footer: Clear & Today */}
          <div className="mt-3 flex items-center justify-between border-t border-hairline pt-2.5">
            <button
              type="button"
              onClick={() => handleSelectDate('')}
              className="rounded-[10px] px-2.5 py-1 text-[12px] font-semibold text-ink-secondary transition-colors hover:bg-[#EDF4EF] hover:text-ink-primary"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => handleSelectDate(todayIso)}
              className="rounded-[10px] bg-[#EDF4EF] px-3 py-1 text-[12px] font-semibold text-[#17582D] transition-colors hover:bg-[#DFECE3]"
            >
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
