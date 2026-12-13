import { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Search, User, Xmark } from 'iconoir-react';
import type { AcademicRecordDTO, StudentWithRecordsDTO } from '@api/contracts/students.contract';

export interface UnifiedSearchSuggestion {
  student: StudentWithRecordsDTO;
  record: AcademicRecordDTO;
  fullName: string;
}

interface UnifiedStudentSearchProps {
  students: StudentWithRecordsDTO[];
  value: string;
  onDebouncedChange: (debouncedValue: string) => void;
  onSelectSuggestion?: (student: StudentWithRecordsDTO, record: AcademicRecordDTO) => void;
  placeholder?: string;
  debounceMs?: number;
  maxSuggestions?: number;
  className?: string;
}

/**
 * Unified debounced (300ms) search bar consolidating Student Name, 10-digit Student ID,
 * and RFID UID lookup with keyboard-accessible autocomplete suggestions.
 */
export const UnifiedStudentSearch = memo(function UnifiedStudentSearch({
  students,
  value,
  onDebouncedChange,
  onSelectSuggestion,
  placeholder = 'Search by Student Name, 10-digit ID, Course, or RFID UID...',
  debounceMs = 300,
  maxSuggestions = 8,
  className = '',
}: UnifiedStudentSearchProps) {
  const [localInput, setLocalInput] = useState(value);
  const [debouncedQuery, setDebouncedQuery] = useState(value);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  // Keep local input synced when parent resets filters externally
  useEffect(() => {
    setLocalInput(value);
  }, [value]);

  // 300ms debounce before propagating filter to parent grid/table
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(localInput);
      onDebouncedChange(localInput);
    }, debounceMs);
    return () => window.clearTimeout(timer);
  }, [localInput, debounceMs, onDebouncedChange]);

  // Close autocomplete on outside click
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  const suggestions = useMemo<UnifiedSearchSuggestion[]>(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (q.length < 2) return [];

    const matches: UnifiedSearchSuggestion[] = [];
    for (const student of students) {
      if (matches.length >= maxSuggestions) break;
      const fullName = `${student.first_name} ${student.middle_initial ? `${student.middle_initial} ` : ''}${student.last_name}`;
      const rfid = (student.rfid_uid ?? '').toLowerCase();
      for (const record of student.records) {
        const haystack =
          `${fullName} ${student.last_name}, ${student.first_name} ${record.department_student_id} ${record.course_or_strand ?? ''} ${rfid}`.toLowerCase();
        if (haystack.includes(q)) {
          matches.push({ student, record, fullName });
          break;
        }
      }
    }
    return matches;
  }, [students, debouncedQuery, maxSuggestions]);

  const handleSelect = useCallback(
    (item: UnifiedSearchSuggestion) => {
      setIsOpen(false);
      setActiveIndex(-1);
      if (onSelectSuggestion) {
        onSelectSuggestion(item.student, item.record);
      } else {
        setLocalInput(item.record.department_student_id);
        onDebouncedChange(item.record.department_student_id);
      }
    },
    [onSelectSuggestion, onDebouncedChange]
  );

  const handleClear = useCallback(() => {
    setLocalInput('');
    setDebouncedQuery('');
    onDebouncedChange('');
    setIsOpen(false);
    setActiveIndex(-1);
  }, [onDebouncedChange]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (!isOpen || suggestions.length === 0) {
        if (e.key === 'Escape' && localInput) {
          handleClear();
        }
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % suggestions.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
      } else if (e.key === 'Enter' && activeIndex >= 0 && suggestions[activeIndex]) {
        e.preventDefault();
        handleSelect(suggestions[activeIndex]);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setIsOpen(false);
        setActiveIndex(-1);
      }
    },
    [isOpen, suggestions, activeIndex, localInput, handleSelect, handleClear]
  );

  const showDropdown = isOpen && suggestions.length > 0;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
      <input
        type="text"
        role="combobox"
        aria-expanded={showDropdown}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-activedescendant={
          activeIndex >= 0 && suggestions[activeIndex]
            ? `${listboxId}-opt-${activeIndex}`
            : undefined
        }
        value={localInput}
        onFocus={() => setIsOpen(true)}
        onChange={(e) => {
          setLocalInput(e.target.value);
          setIsOpen(true);
          setActiveIndex(-1);
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className="w-full rounded-[12px] bg-[#EDF4EF] py-2.5 pl-10 pr-9 text-[13px] font-medium text-ink-primary placeholder:text-ink-secondary/75 focus:outline-none focus:ring-2 focus:ring-brand/25"
      />
      {localInput && (
        <button
          type="button"
          onClick={handleClear}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-secondary hover:bg-black/5 hover:text-ink-primary"
        >
          <Xmark className="h-3.5 w-3.5" />
        </button>
      )}

      {showDropdown && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 max-h-72 overflow-y-auto rounded-[12px] bg-surface p-1.5 shadow-xl ring-1 ring-black/5"
        >
          {suggestions.map((item, idx) => {
            const isHighlighted = idx === activeIndex;
            return (
              <button
                key={item.record.id}
                id={`${listboxId}-opt-${idx}`}
                role="option"
                aria-selected={isHighlighted}
                type="button"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => handleSelect(item)}
                className={`flex w-full items-center justify-between gap-3 rounded-[10px] px-2.5 py-2 text-left transition-colors ${
                  isHighlighted ? 'bg-brand-soft' : 'hover:bg-[#EDF4EF]/70'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="aspect-[3/4] w-7 shrink-0 overflow-hidden rounded-md bg-[#EDF4EF]">
                    {item.record.photo_url ? (
                      <img
                        src={item.record.photo_url}
                        alt={item.fullName}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-ink-secondary">
                        <User className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-ink-primary">
                      {item.student.last_name}, {item.student.first_name}{' '}
                      {item.student.middle_initial ?? ''}
                    </p>
                    <p className="tabular-nums truncate text-[11.5px] text-ink-secondary">
                      {item.record.department_student_id} • {item.record.department}
                      {item.record.course_or_strand ? ` • ${item.record.course_or_strand}` : ''}
                    </p>
                  </div>
                </div>
                {item.student.rfid_uid && (
                  <span className="tabular-nums shrink-0 rounded-full bg-[#EDF4EF] px-2 py-0.5 text-[10.5px] font-semibold text-brand">
                    RFID
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});
