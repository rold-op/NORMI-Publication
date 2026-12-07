import { useRef, useState } from 'react';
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
 * - Opens on :hover and :focus-within via CSS with a 4px top padding bridge.
 * - Selected item highlights with #EDF4EF background and #16542B medium text (no dots).
 * - Clicking an option updates the hidden input, calls onChange, and immediately
 *   retracts via .is-closed-override, which is cleared on mouseleave / blur.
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
  const [closedOverride, setClosedOverride] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);
  const displayLabel = selectedOption ? selectedOption.label : placeholder;

  const handleSelect = (optValue: string) => {
    if (disabled) return;
    onChange(optValue);
    setClosedOverride(true);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  return (
    <div
      ref={wrapperRef}
      id={id}
      className={`hover-dd ${closedOverride ? 'is-closed-override' : ''} ${className}`}
      onMouseLeave={() => setClosedOverride(false)}
      onBlur={(e) => {
        if (!wrapperRef.current?.contains(e.relatedTarget as Node | null)) {
          setClosedOverride(false);
        }
      }}
    >
      <input type="hidden" name={name} value={value} />
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        className="btn-tactile flex w-full items-center justify-between gap-2 rounded-xl bg-[#EDF4EF] px-3 py-2 text-left text-[13px] font-medium text-ink-primary hover:bg-[#E2ECE5] disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span className="truncate">{displayLabel}</span>
        <NavArrowDown className="h-4 w-4 shrink-0 text-ink-secondary" aria-hidden="true" />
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
