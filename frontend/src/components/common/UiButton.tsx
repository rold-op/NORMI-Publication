import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

export type UiButtonVariant =
  | 'primary'
  | 'secondary'
  | 'subtle'
  | 'destructive'
  | 'destructive-soft'
  | 'gold'
  | 'surface';

export type UiButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface UiButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: UiButtonVariant;
  size?: UiButtonSize;
  fullWidth?: boolean;
  children?: ReactNode;
}

const VARIANT_CLASS: Record<UiButtonVariant, string> = {
  primary: 'ui-btn-primary',
  secondary: 'ui-btn-secondary',
  subtle: 'ui-btn-subtle',
  destructive: 'ui-btn-destructive',
  'destructive-soft': 'ui-btn-destructive-soft',
  gold: 'ui-btn-gold',
  surface: 'ui-btn-surface',
};

const SIZE_CLASS: Record<UiButtonSize, string> = {
  sm: 'ui-btn-sm',
  md: 'ui-btn-md',
  lg: 'ui-btn-lg',
  icon: 'ui-btn-icon',
};

/**
 * Shared System-Wide UI Button (Apple-Fluid Standard)
 * - Universal 12px border radius across every size and variant
 * - Strictly centered content, balanced symmetrical padding, zero border strokes
 * - Instant pointer-down scale(0.97) with critically damped release curve
 * - 100% driven by semantic CSS variables in tokens.css (zero hardcoded hex)
 */
export const UiButton = forwardRef<HTMLButtonElement, UiButtonProps>(function UiButton(
  {
    variant = 'primary',
    size = 'md',
    fullWidth = false,
    type = 'button',
    className = '',
    children,
    ...rest
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      className={`ui-btn active:scale-[0.98] transition-transform duration-100 ${VARIANT_CLASS[variant]} ${SIZE_CLASS[size]} ${
        fullWidth ? 'w-full' : ''
      } ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
});
