import { AnimatePresence, motion } from 'framer-motion';

export type MorphButtonStatus = 'idle' | 'loading' | 'success';

interface MorphButtonProps {
  status: MorphButtonStatus;
  idleLabel: string;
  successLabel?: string;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
}

/**
 * Apple-Fluid Morph Button
 * - idle: standard 12px rounded primary action button
 * - loading: smoothly morphs into a 40x40px circular spinner
 * - success: smoothly morphs into a rounded confirmation pill with animated checkmark
 */
export function MorphButton({
  status,
  idleLabel,
  successLabel = 'Saved',
  type = 'submit',
  disabled = false,
  onClick,
  className = '',
}: MorphButtonProps) {
  const isBusy = status !== 'idle';

  return (
    <motion.button
      layout
      type={type}
      disabled={disabled || isBusy}
      onClick={onClick}
      whileTap={!disabled && !isBusy ? { scale: 0.97 } : undefined}
      transition={{
        layout: { type: 'spring', stiffness: 460, damping: 32 },
        backgroundColor: { duration: 0.2 },
      }}
      style={{
        borderRadius: status === 'idle' ? 12 : 9999,
      }}
      className={`relative inline-flex h-[40px] items-center justify-center overflow-hidden font-semibold text-[13.5px] text-white select-none transition-colors focus:outline-none disabled:cursor-not-allowed ${
        status === 'loading'
          ? 'w-[40px] bg-[#17582D] px-0'
          : status === 'success'
            ? 'bg-[#1D7A3C] px-4'
            : 'bg-[#17582D] px-4 hover:bg-[#124623] disabled:opacity-55'
      } ${className}`.trim()}
    >
      <AnimatePresence mode="wait" initial={false}>
        {status === 'loading' ? (
          <motion.span
            key="morph-loading"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.16 }}
            className="flex items-center justify-center"
            aria-label="Saving"
          >
            <span className="h-[18px] w-[18px] animate-spin rounded-full border-[2.5px] border-white/30 border-t-white" />
          </motion.span>
        ) : status === 'success' ? (
          <motion.span
            key="morph-success"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={{ duration: 0.18 }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <svg
              viewBox="0 0 20 20"
              fill="none"
              className="h-4 w-4 text-white"
              aria-hidden="true"
            >
              <motion.path
                d="M4.5 10.5L8.2 14.2L15.5 6.8"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              />
            </svg>
            <span>{successLabel}</span>
          </motion.span>
        ) : (
          <motion.span
            key="morph-idle"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="whitespace-nowrap"
          >
            {idleLabel}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}
