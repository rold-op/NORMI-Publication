import { useEffect, useState } from 'react';
import { User } from 'iconoir-react';

interface ProfileAvatarProps {
  src?: string | null;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showOnlineDot?: boolean;
  className?: string;
}

const SIZE_STYLES = {
  sm: {
    box: 'h-9 w-9 aspect-square rounded-full',
    icon: 'h-4 w-4',
    dot: 'h-2.5 w-2.5 bottom-0 right-0 ring-2',
  },
  md: {
    box: 'h-11 w-11 aspect-square rounded-full',
    icon: 'h-5 w-5',
    dot: 'h-3 w-3 bottom-0 right-0 ring-2',
  },
  lg: {
    box: 'h-16 w-16 aspect-square rounded-full',
    icon: 'h-7 w-7',
    dot: 'h-3.5 w-3.5 bottom-0.5 right-0.5 ring-[2.5px]',
  },
  xl: {
    box: 'h-24 w-24 aspect-square rounded-full',
    icon: 'h-10 w-10',
    dot: 'h-4 w-4 bottom-1 right-1 ring-[3px]',
  },
} as const;

/**
 * Squircle Profile Avatar Component:
 * - Renders Google OAuth or uploaded Supabase Storage profile image cleanly clipped to the squircle.
 * - Automatically falls back to the deep forest-green (#143D1D) badge with white User silhouette on null or load error.
 * - Preserves the bright green bottom-right online status dot with a crisp white cutout ring.
 */
export function ProfileAvatar({
  src,
  name,
  size = 'sm',
  showOnlineDot = true,
  className = '',
}: ProfileAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const styles = SIZE_STYLES[size];
  const hasValidImage = Boolean(src && src.trim().length > 0 && !imgFailed);

  return (
    <span className={`relative inline-flex shrink-0 select-none ${className}`}>
      <span
        className={`flex items-center justify-center overflow-hidden bg-[#143D1D] text-white shadow-xs ${styles.box}`}
      >
        {hasValidImage ? (
          <img
            src={src!}
            alt={name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover object-center"
          />
        ) : (
          <User className={styles.icon} strokeWidth={1.8} />
        )}
      </span>

      {showOnlineDot && (
        <span
          aria-hidden="true"
          className={`absolute rounded-full bg-[#22C55E] ring-surface ${styles.dot}`}
        />
      )}
    </span>
  );
}

export const UserAvatar = ProfileAvatar;
