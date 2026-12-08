import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

interface LoginSuccessBurstProps {
  open: boolean;
  userName?: string | null;
  onClose: () => void;
}

const BURST_PARTICLES = Array.from({ length: 12 }, (_, idx) => {
  const angle = (idx * 360) / 12;
  const rad = (angle * Math.PI) / 180;
  const distance = idx % 2 === 0 ? 64 : 50;
  return {
    id: idx,
    x: Math.cos(rad) * distance,
    y: Math.sin(rad) * distance,
    size: idx % 3 === 0 ? 8 : 6,
    color: idx % 3 === 0 ? '#F5C14A' : idx % 2 === 0 ? '#17582D' : '#2E8B57',
    delay: (idx % 4) * 0.03,
  };
});

export function LoginSuccessBurst({ open, userName, onClose }: LoginSuccessBurstProps) {
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(onClose, 1800);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  const displayName = userName?.trim() ? userName.trim().split(/\s+/)[0] : null;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="login-success-burst"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-ink-primary/25 p-4 backdrop-blur-[3px]"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.86, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: -8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 26, mass: 0.8 }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex w-full max-w-[340px] flex-col items-center overflow-hidden rounded-2xl bg-[#FFFFFF] px-7 py-8 text-center shadow-2xl"
          >
            {/* Burst Animation Stage */}
            <div className="relative flex h-24 w-24 items-center justify-center">
              {/* Expanding emerald pulse ring 1 */}
              <motion.span
                initial={{ scale: 0.65, opacity: 0.55 }}
                animate={{ scale: 1.95, opacity: 0 }}
                transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                className="pointer-events-none absolute h-16 w-16 rounded-full bg-[#17582D]/25"
              />
              {/* Expanding gold pulse ring 2 */}
              <motion.span
                initial={{ scale: 0.7, opacity: 0.6 }}
                animate={{ scale: 1.65, opacity: 0 }}
                transition={{ duration: 0.75, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="pointer-events-none absolute h-16 w-16 rounded-full border-2 border-[#F5C14A]/60"
              />

              {/* Radial burst particles */}
              {BURST_PARTICLES.map((p) => (
                <motion.span
                  key={p.id}
                  initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                  animate={{ x: p.x, y: p.y, scale: [0, 1.15, 0], opacity: [1, 1, 0] }}
                  transition={{
                    duration: 0.78,
                    delay: 0.06 + p.delay,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  style={{
                    width: p.size,
                    height: p.size,
                    backgroundColor: p.color,
                  }}
                  className="pointer-events-none absolute rounded-full"
                />
              ))}

              {/* Core emerald badge with animated SVG checkmark */}
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 460, damping: 20, delay: 0.04 }}
                className="relative z-10 flex h-16 w-16 items-center justify-center rounded-full bg-[#17582D] shadow-lg shadow-[#17582D]/25"
              >
                <svg
                  viewBox="0 0 28 28"
                  fill="none"
                  className="h-8 w-8 text-white"
                  aria-hidden="true"
                >
                  <motion.path
                    d="M6.5 14.5L11.5 19.5L21.5 9.5"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{ duration: 0.36, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  />
                </svg>
              </motion.div>
            </div>

            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.26, delay: 0.18 }}
              className="mt-2 text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#D99100]"
            >
              Login Successful
            </motion.p>

            <motion.h2
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: 0.22 }}
              className="mt-1 text-[20px] font-bold tracking-[-0.025em] text-ink-primary"
            >
              {displayName ? `Welcome back, ${displayName}!` : 'Welcome back!'}
            </motion.h2>

            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: 0.27 }}
              className="mt-1.5 text-[13px] text-ink-secondary"
            >
              Opening NORMI Publication Workspace...
            </motion.p>

            {/* Subtle auto-dismiss progress bar */}
            <div className="mt-5 h-1 w-full overflow-hidden rounded-full bg-[#EDF4EF]">
              <motion.div
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: 1.7, ease: 'linear' }}
                style={{ transformOrigin: 'left' }}
                className="h-full w-full rounded-full bg-[#17582D]"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
