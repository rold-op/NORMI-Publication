import { useEffect, useRef, useState } from 'react';
import { NavArrowDown } from 'iconoir-react';

export interface HoverDropdownOption {
  value: string;
  label: string;
}

interface HoverDropdownProps {
  id?: string;
  name?: string;
  value: string;
  options: readonly HoverDropdownOption[];
  placeholder?: string;
  onChange: (value: string) => void;
  className?: string;
  disabled?: boolean;
}

/**
 * Flicker-free Hover-Activated Dropdown (No native <select>).
 * - Opens smoothly on hover (or trigger click for keyboard/touch).
 * - Selecting any option immediately updates value and closes the menu without reopening.
 * - Leaves cleanly on mouseleave, Escape key, or outside click.
 */
export function HoverDropdown({
  id,
  name,
  value,
  options,
  placeholder = 'Select option',
  onChange,
  className = '',
  disabled = false,
}: HoverDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const selectedOption = options.find((opt) => opt.value === value);
  const displayLabel = selectedOption ? selectedOption.label : placeholder;

  const handleSelect = (optValue: string) => {
    if (disabled) return;
    onChange(optValue);
    setIsOpen(false);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  return (
    <div
      ref={wrapperRef}
      id={id}
      className={`hover-dd ${isOpen && !disabled ? 'is-open' : ''} ${className}`}
      onMouseEnter={() => {
        if (!disabled) setIsOpen(true);
      }}
      onMouseLeave={() => setIsOpen(false)}
    >
      <input type="hidden" name={name} value={value} />
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen && !disabled}
        onClick={() => {
          if (!disabled) setIsOpen((prev) => !prev);
        }}
        className="btn-tactile flex w-full items-center justify-between gap-2 rounded-xl bg-[#EDF4EF] px-3 py-2 text-left text-[13px] font-medium text-ink-primary hover:bg-[#E2ECE5] disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span className="truncate">{displayLabel}</span>
        <NavArrowDown
          className={`h-4 w-4 shrink-0 text-ink-secondary transition-transform duration-150 ${
            isOpen && !disabled ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {!disabled && (
        <div className="hover-dd-bridge" role="listbox" aria-label={placeholder}>
          <div className="hover-dd-menu">
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleSelect(opt.value)}
                  className={`hover-dd-option ${isSelected ? 'is-selected' : ''}`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
