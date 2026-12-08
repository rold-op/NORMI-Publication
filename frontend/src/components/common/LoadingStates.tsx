import { motion } from 'framer-motion';
import { NorminianPublicationLogo } from '../brand/BrandLogos';
import type { ActiveModule } from './Sidebar';

interface SystemLoadingScreenProps {
  message?: string;
}

export function SystemLoadingScreen({
  message = 'Preparing your publication workspace...',
}: SystemLoadingScreenProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#FFFFFF] px-6 text-center"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col items-center"
      >
        {/* Emblem with smooth rotating emerald ring */}
        <div className="relative flex h-28 w-28 items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full border-[3px] border-[#EDF4EF]"
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 animate-spin rounded-full border-[3px] border-transparent border-t-[#17582D]"
            style={{ animationDuration: '0.9s' }}
          />
          <NorminianPublicationLogo
            imageSrc="/assets/publication-logo.png"
            className="h-20 w-20"
          />
        </div>

        <p className="mt-6 text-[16px] font-bold tracking-[-0.02em] text-ink-primary">
          Northern Mindanao Colleges, Inc.
        </p>
        <p className="mt-1 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#D99100]">
          Publication Department • Est. 1946
        </p>

        {/* Subtle animated loading message + dots */}
        <div className="mt-5 flex items-center gap-2 text-[13px] font-medium text-ink-secondary">
          <span>{message}</span>
          <span className="inline-flex items-center gap-1" aria-hidden="true">
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#17582D] [animation-delay:-0.24s]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#17582D] [animation-delay:-0.12s]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#17582D]" />
          </span>
        </div>
      </motion.div>
    </div>
  );
}

function ShimmerBlock({ className = '' }: { className?: string }) {
  return (
    <div
      className={`relative overflow-hidden rounded-[12px] bg-[#EDF4EF] ${className}`}
      aria-hidden="true"
    >
      <motion.div
        initial={{ x: '-100%' }}
        animate={{ x: '100%' }}
        transition={{ repeat: Infinity, duration: 1.35, ease: 'easeInOut' }}
        className="absolute inset-0 bg-gradient-to-r from-transparent via-white/75 to-transparent"
      />
    </div>
  );
}

export function ModuleSkeleton({ module }: { module: ActiveModule }) {
  if (module === 'directory' || module === 'claiming') {
    return (
      <div className="space-y-5" aria-label="Loading student directory" role="status">
        {/* Page Header Skeleton */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <ShimmerBlock className="h-3.5 w-32 rounded-md" />
            <ShimmerBlock className="h-7 w-64" />
          </div>
          <div className="flex items-center gap-2.5">
            <ShimmerBlock className="h-10 w-32" />
            <ShimmerBlock className="h-10 w-36" />
          </div>
        </div>

        {/* Search & Filter Controls Skeleton */}
        <div className="flex flex-wrap items-center gap-2.5">
          <ShimmerBlock className="h-10 w-full sm:w-72" />
          <ShimmerBlock className="h-10 w-36" />
          <ShimmerBlock className="h-10 w-32" />
          <ShimmerBlock className="h-10 w-32" />
          <ShimmerBlock className="h-10 w-28" />
        </div>

        {/* Table Rows Skeleton */}
        <div className="space-y-2.5 rounded-2xl bg-[#FFFFFF] p-4">
          <div className="grid grid-cols-12 gap-3 px-2 pb-2">
            <ShimmerBlock className="col-span-4 h-3.5 rounded-md" />
            <ShimmerBlock className="col-span-3 h-3.5 rounded-md" />
            <ShimmerBlock className="col-span-2 h-3.5 rounded-md" />
            <ShimmerBlock className="col-span-2 h-3.5 rounded-md" />
            <ShimmerBlock className="col-span-1 h-3.5 rounded-md" />
          </div>
          {Array.from({ length: 7 }).map((_, idx) => (
            <div
              key={idx}
              className="grid grid-cols-12 items-center gap-3 rounded-xl bg-[#F7FAF8] px-3 py-3"
            >
              <div className="col-span-4 flex items-center gap-3">
                <ShimmerBlock className="h-10 w-10 shrink-0 rounded-full" />
                <div className="flex-1 space-y-1.5">
                  <ShimmerBlock className="h-3.5 w-3/4 rounded-md" />
                  <ShimmerBlock className="h-3 w-1/2 rounded-md" />
                </div>
              </div>
              <div className="col-span-3 space-y-1.5">
                <ShimmerBlock className="h-3.5 w-4/5 rounded-md" />
                <ShimmerBlock className="h-3 w-3/5 rounded-md" />
              </div>
              <ShimmerBlock className="col-span-2 h-6 w-24 rounded-full" />
              <ShimmerBlock className="col-span-2 h-6 w-20 rounded-full" />
              <ShimmerBlock className="col-span-1 ml-auto h-8 w-8 rounded-lg" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (module === 'yearbooks' || module === 'school-papers' || module === 'alumni-archive') {
    return (
      <div className="space-y-5" aria-label="Loading publications" role="status">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <ShimmerBlock className="h-3.5 w-32 rounded-md" />
            <ShimmerBlock className="h-7 w-60" />
          </div>
          <ShimmerBlock className="h-10 w-40" />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <ShimmerBlock className="h-10 w-64" />
          <ShimmerBlock className="h-10 w-36" />
          <ShimmerBlock className="h-10 w-36" />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="space-y-3 rounded-2xl bg-[#F7FAF8] p-4">
              <ShimmerBlock className="h-44 w-full rounded-xl" />
              <ShimmerBlock className="h-4 w-3/4 rounded-md" />
              <ShimmerBlock className="h-3.5 w-1/2 rounded-md" />
              <div className="flex items-center justify-between pt-2">
                <ShimmerBlock className="h-6 w-20 rounded-full" />
                <ShimmerBlock className="h-8 w-24 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (module === 'editorial-board') {
    return (
      <div className="space-y-5" aria-label="Loading editorial board" role="status">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <ShimmerBlock className="h-3.5 w-36 rounded-md" />
            <ShimmerBlock className="h-7 w-64" />
          </div>
          <ShimmerBlock className="h-10 w-44" />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="space-y-2.5 rounded-2xl bg-[#F7FAF8] p-4">
              <ShimmerBlock className="h-3.5 w-28 rounded-md" />
              <ShimmerBlock className="h-5 w-44 rounded-md" />
              <ShimmerBlock className="h-3 w-full rounded-md" />
            </div>
          ))}
        </div>

        <div className="space-y-2.5 rounded-2xl bg-[#FFFFFF] p-4">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="grid grid-cols-12 items-center gap-3 rounded-xl bg-[#F7FAF8] px-4 py-3.5"
            >
              <div className="col-span-4 space-y-1.5">
                <ShimmerBlock className="h-4 w-40 rounded-md" />
                <ShimmerBlock className="h-3 w-52 rounded-md" />
              </div>
              <div className="col-span-3 space-y-1.5">
                <ShimmerBlock className="h-3.5 w-32 rounded-md" />
                <ShimmerBlock className="h-3 w-40 rounded-md" />
              </div>
              <div className="col-span-3 flex flex-wrap gap-1.5">
                <ShimmerBlock className="h-6 w-20 rounded-full" />
                <ShimmerBlock className="h-6 w-24 rounded-full" />
              </div>
              <div className="col-span-2 flex justify-end gap-2">
                <ShimmerBlock className="h-8 w-20 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Default: Dashboard Skeleton
  return (
    <div className="space-y-6" aria-label="Loading dashboard" role="status">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <ShimmerBlock className="h-3.5 w-36 rounded-md" />
          <ShimmerBlock className="h-7 w-72" />
        </div>
        <div className="flex items-center gap-2.5">
          <ShimmerBlock className="h-10 w-36" />
          <ShimmerBlock className="h-10 w-32" />
        </div>
      </div>

      {/* 4 KPI Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="space-y-3 rounded-2xl bg-[#F7FAF8] p-5">
            <div className="flex items-center justify-between">
              <ShimmerBlock className="h-3.5 w-28 rounded-md" />
              <ShimmerBlock className="h-9 w-9 rounded-xl" />
            </div>
            <ShimmerBlock className="h-8 w-24 rounded-md" />
            <ShimmerBlock className="h-3 w-36 rounded-md" />
          </div>
        ))}
      </div>

      {/* Main Analytics Panel */}
      <div className="space-y-4 rounded-2xl bg-[#F7FAF8] p-5">
        <div className="flex items-center justify-between">
          <ShimmerBlock className="h-5 w-52 rounded-md" />
          <ShimmerBlock className="h-8 w-28 rounded-lg" />
        </div>
        <ShimmerBlock className="h-56 w-full rounded-xl" />
      </div>

      {/* Bottom 2-Column Panels */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-2xl bg-[#F7FAF8] p-5 lg:col-span-5">
          <ShimmerBlock className="h-5 w-44 rounded-md" />
          <ShimmerBlock className="h-44 w-full rounded-xl" />
        </div>
        <div className="space-y-3 rounded-2xl bg-[#F7FAF8] p-5 lg:col-span-7">
          <ShimmerBlock className="h-5 w-48 rounded-md" />
          {Array.from({ length: 4 }).map((_, idx) => (
            <ShimmerBlock key={idx} className="h-10 w-full rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
