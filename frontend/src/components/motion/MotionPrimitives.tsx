import { useEffect, useState, type ReactNode } from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { NavArrowUp } from 'iconoir-react';
import { NormiSealLogo } from '../brand/BrandLogos';

export const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function AnimatedCounter({
  value,
  suffix = '',
  prefix = '',
}: {
  value: number;
  suffix?: string;
  prefix?: string;
}) {
  const count = useMotionValue(0);
  const rounded = useTransform(count, (latest) => Math.round(latest).toLocaleString());
  const [displayValue, setDisplayValue] = useState('0');

  useEffect(() => {
    const unsubscribe = rounded.on('change', (v) => setDisplayValue(v));
    const controls = animate(count, value, { duration: 0.6, ease: EDITORIAL_EASE });
    return () => {
      unsubscribe();
      controls.stop();
    };
  }, [value, count, rounded]);

  return (
    <span className="tabular-nums">
      {prefix}
      {displayValue}
      {suffix}
    </span>
  );
}

export function NormiPortalEntry({ phase }: { phase: 'center' | 'docked' }) {
  return (
    <AnimatePresence>
      {phase === 'center' && (
        <motion.div
          key="normi-portal-backdrop"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.55, ease: EDITORIAL_EASE }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#17582d] px-4 pointer-events-none"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45, ease: EDITORIAL_EASE }}
            className="flex items-center justify-center"
          >
            <NormiSealLogo
              variant="monochrome-white"
              imageSrc="/assets/normi-seal-white.png"
              className="h-40 w-40 sm:h-44 sm:w-44"
            />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1, ease: EDITORIAL_EASE }}
            className="mt-7 text-center"
          >
            <div className="text-sm font-bold uppercase tracking-[0.14em] text-[#F59E0B] sm:text-base">
              Northern Mindanao Colleges, Inc.
            </div>
            <div className="mt-1.5 text-base font-medium tracking-tight text-[#F8F9FA]/85 sm:text-lg">
              Norminian Publication Archival System
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function StaggerContainer({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: 0.06,
            delayChildren: 0.05,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className = '',
  hoverLift = false,
}: {
  children: ReactNode;
  className?: string;
  hoverLift?: boolean;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 14, scale: 0.99 },
        visible: {
          opacity: 1,
          y: 0,
          scale: 1,
          transition: { duration: 0.38, ease: EDITORIAL_EASE },
        },
      }}
      className="h-full"
    >
      <div
        className={`h-full ${
          hoverLift
            ? 'transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md'
            : ''
        } ${className}`}
      >
        {children}
      </div>
    </motion.div>
  );
}

export function SkeletonMorphCard({
  heightClass = 'h-32',
  className = '',
}: {
  heightClass?: string;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-5 ${heightClass} ${className}`}
    >
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-brand-soft/80" />
        <div className="flex-1 space-y-2">
          <div className="h-3 w-28 rounded bg-hairline" />
          <div className="h-6 w-20 rounded bg-hairline/80" />
        </div>
      </div>
      <div className="mt-4 h-3 w-3/4 rounded bg-canvas" />
    </div>
  );
}

export function AnimatedDonutChart({
  percentage,
  size = 52,
  strokeWidth = 5.5,
}: {
  percentage: number;
  size?: number;
  strokeWidth?: number;
}) {
  const clamped = Math.max(0, Math.min(100, percentage));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference - (clamped / 100) * circumference;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="-rotate-90 shrink-0"
      role="img"
      aria-label={`${clamped}% portrait completion`}
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="#EDF4EF"
        strokeWidth={strokeWidth}
      />
      <motion.circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="#16542B"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circumference}
        initial={{ strokeDashoffset: circumference }}
        animate={{ strokeDashoffset: targetOffset }}
        transition={{ duration: 0.75, delay: 0.06, ease: EDITORIAL_EASE }}
      />
    </svg>
  );
}

/**
 * Critically damped Apple-style scroll progress hairline anchored to the top chrome.
 * Uses GPU-composited scaleX with zero overshoot.
 */
export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const prefersReduced = useReducedMotion();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 280,
    damping: 34,
    mass: 0.45,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{
        scaleX: prefersReduced ? scrollYProgress : smoothProgress,
        transformOrigin: '0% 50%',
      }}
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#16542B] via-[#1B4332] to-[#E5A00D]"
    />
  );
}

/**
 * Scroll-linked viewport reveal (compositor-only transform + opacity, CLS = 0).
 * Degrades to a gentle opacity cross-fade under prefers-reduced-motion.
 */
export function ScrollReveal({
  children,
  className = '',
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.992 }}
      whileInView={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{
        duration: prefersReduced ? 0.2 : 0.46,
        delay,
        ease: EDITORIAL_EASE,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Frosted floating wayfinding pill that materializes after scrolling past 320px.
 */
export function ScrollToTopPill() {
  const { scrollY } = useScroll();
  const [visible, setVisible] = useState(false);
  const prefersReduced = useReducedMotion();

  useMotionValueEvent(scrollY, 'change', (latest) => {
    setVisible(latest > 320);
  });

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          key="scroll-top-pill"
          type="button"
          aria-label="Scroll back to top"
          onClick={() =>
            window.scrollTo({
              top: 0,
              behavior: prefersReduced ? 'auto' : 'smooth',
            })
          }
          initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.92 }}
          animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.94 }}
          transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
          className="btn-tactile header-scrolled-glass fixed bottom-6 right-6 z-40 inline-flex items-center gap-1.5 rounded-full border border-hairline px-3.5 py-2 text-[12px] font-semibold text-ink-primary hover:border-brand/40 hover:text-brand"
        >
          <NavArrowUp className="h-3.5 w-3.5 text-brand" />
          <span>Top</span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
