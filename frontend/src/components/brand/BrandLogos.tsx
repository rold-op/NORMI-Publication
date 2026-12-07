import { useId } from 'react';
import { motion } from 'framer-motion';

export interface NormiSealLogoProps {
  variant?: 'color' | 'monochrome-white';
  layoutId?: string;
  className?: string;
  imageSrc?: string;
}

export interface NorminianPublicationLogoProps {
  className?: string;
  imageSrc?: string;
}

export function NormiSealLogo({
  variant = 'color',
  layoutId,
  className = 'w-10 h-10',
  imageSrc,
}: NormiSealLogoProps) {
  const uid = useId().replace(/:/g, '');
  const topArcId = `normi-top-${uid}`;
  const bottomArcId = `normi-bottom-${uid}`;

  const isMono = variant === 'monochrome-white';
  const outerFill = isMono ? '#17582d' : '#16542B';
  const innerFill = '#17582d';
  const outerStroke = isMono ? '#F7F7F5' : '#E5A00D';
  const midStroke = isMono ? '#F7F7F5' : '#FFFFFF';
  const innerStroke = isMono ? '#F7F7F5' : '#E5A00D';
  const topTextFill = isMono ? '#F7F7F5' : '#FFFFFF';
  const bottomTextFill = isMono ? '#F7F7F5' : '#F59E0B';
  const flameMain = isMono ? '#F7F7F5' : '#F97316';
  const flameSide = isMono ? '#F7F7F5' : '#F59E0B';
  const collarFill = isMono ? '#F7F7F5' : '#E5A00D';
  const bookFill = isMono ? '#F7F7F5' : '#FFFFFF';
  const bookStroke = isMono ? '#17582d' : '#16542B';
  const yearFill = isMono ? '#F7F7F5' : '#F59E0B';

  const content = imageSrc ? (
    <img
      src={imageSrc}
      alt="Northern Mindanao Colleges, Inc. 1946 Seal"
      className="h-full w-full object-contain"
    />
  ) : (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 200 200"
      preserveAspectRatio="xMidYMid meet"
      fill="none"
      className="h-full w-full"
      role="img"
      aria-label="Northern Mindanao Colleges, Inc. 1946 Institutional Seal"
    >
      <defs>
        <path id={topArcId} d="M 22,100 A 78,78 0 1,1 178,100" />
        <path id={bottomArcId} d="M 18,106 A 82,82 0 0,0 182,106" />
      </defs>
      {/* Concentric double outer rings & inner ring */}
      <circle cx="100" cy="100" r="96.5" fill={outerFill} stroke={outerStroke} strokeWidth="2.8" />
      <circle
        cx="100"
        cy="100"
        r="91.5"
        stroke={midStroke}
        strokeWidth="1.25"
        strokeOpacity={isMono ? '0.82' : '0.9'}
      />
      <circle cx="100" cy="100" r="67" fill={innerFill} stroke={innerStroke} strokeWidth="1.8" />

      {/* Curved Institutional Arc Typography */}
      <text
        fill={topTextFill}
        fontFamily="Geist, -apple-system, BlinkMacSystemFont, sans-serif"
        fontSize="9.1"
        fontWeight="700"
        letterSpacing="1.15"
      >
        <textPath href={`#${topArcId}`} startOffset="50%" textAnchor="middle">
          NORTHERN MINDANAO COLLEGES, INC.
        </textPath>
      </text>
      <text
        fill={bottomTextFill}
        fontFamily="Geist, -apple-system, BlinkMacSystemFont, sans-serif"
        fontSize="10.4"
        fontWeight="800"
        letterSpacing="2.2"
      >
        <textPath href={`#${bottomArcId}`} startOffset="50%" textAnchor="middle">
          ★ NORMI ★
        </textPath>
      </text>

      {/* Central Equilateral Triangle */}
      <polygon
        points="100,40 150,126 50,126"
        fill="none"
        stroke={midStroke}
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Fluted Classical Torch & Three-Tongued Flame */}
      <path d="M100 50 C106 58, 108 66, 100 73 C92 66, 94 58, 100 50 Z" fill={flameMain} />
      <path
        d="M94 59 C96 63, 96 68, 99 72 C93 70, 91 64, 94 59 Z"
        fill={flameSide}
        fillOpacity={isMono ? '0.8' : '1'}
      />
      <path
        d="M106 59 C104 63, 104 68, 101 72 C107 70, 109 64, 106 59 Z"
        fill={flameSide}
        fillOpacity={isMono ? '0.8' : '1'}
      />
      <rect x="94" y="73" width="12" height="4" rx="1.5" fill={collarFill} />
      <path d="M96.5 77 L103.5 77 L102 99 L98 99 Z" fill={bookFill} />
      <line x1="99" y1="78" x2="99.3" y2="98" stroke={bookStroke} strokeWidth="0.7" />
      <line x1="101" y1="78" x2="100.7" y2="98" stroke={bookStroke} strokeWidth="0.7" />

      {/* Layered Open Book */}
      <path
        d="M68 102 Q84 95 100 103 Q116 95 132 102 L132 119 Q116 112 100 120 Q84 112 68 119 Z"
        fill={bookFill}
        stroke={bookStroke}
        strokeWidth="1.5"
      />
      <line x1="100" y1="103" x2="100" y2="120" stroke={bookStroke} strokeWidth="1.6" />
      <line x1="74" y1="107" x2="95" y2="109" stroke={bookStroke} strokeWidth="0.9" strokeOpacity="0.45" />
      <line x1="126" y1="107" x2="105" y2="109" stroke={bookStroke} strokeWidth="0.9" strokeOpacity="0.45" />

      {/* 1946 & Twin Crossed Laurel Branches */}
      <text
        x="100"
        y="140"
        textAnchor="middle"
        fill={yearFill}
        fontFamily="Geist, -apple-system, BlinkMacSystemFont, sans-serif"
        fontSize="11.5"
        fontWeight="800"
        letterSpacing="1.6"
      >
        1946
      </text>
      <path
        d="M74 146 Q88 152 100 148 Q112 152 126 146"
        stroke={midStroke}
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M80 150 Q92 146 100 151 Q108 146 120 150"
        stroke={outerStroke}
        strokeWidth="1.25"
        strokeOpacity={isMono ? '0.8' : '1'}
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );

  if (layoutId) {
    return (
      <motion.div
        layoutId={layoutId}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className={`aspect-square shrink-0 ${className}`}
      >
        {content}
      </motion.div>
    );
  }

  return <div className={`aspect-square shrink-0 ${className}`}>{content}</div>;
}

export function NorminianPublicationLogo({
  className = 'w-[34px] h-[34px]',
  imageSrc,
}: NorminianPublicationLogoProps) {
  const uid = useId().replace(/:/g, '');
  const topArcId = `pub-top-${uid}`;
  const bottomArcId = `pub-bottom-${uid}`;

  return (
    <div className={`aspect-square shrink-0 ${className}`}>
      {imageSrc ? (
        <img
          src={imageSrc}
          alt="Norminian Publication Press Crest"
          className="h-full w-full object-contain"
        />
      ) : (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 200 200"
          preserveAspectRatio="xMidYMid meet"
          fill="none"
          className="h-full w-full"
          role="img"
          aria-label="Norminian Publication Press Crest"
        >
          <defs>
            <path id={topArcId} d="M 24,100 A 76,76 0 1,1 176,100" />
            <path id={bottomArcId} d="M 18,106 A 82,82 0 0,0 182,106" />
          </defs>
          <circle cx="100" cy="100" r="96" fill="#FFFFFF" stroke="#1E293B" strokeWidth="3.2" />
          <circle cx="100" cy="100" r="89" stroke="#1E293B" strokeWidth="1.4" />
          <circle cx="100" cy="100" r="66" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.4" />

          <text
            fill="#1E293B"
            fontFamily="Geist, -apple-system, BlinkMacSystemFont, sans-serif"
            fontSize="10.4"
            fontWeight="800"
            letterSpacing="1.8"
          >
            <textPath href={`#${topArcId}`} startOffset="50%" textAnchor="middle">
              NORMINIAN PUBLICATION
            </textPath>
          </text>
          <text
            fill="#16542B"
            fontFamily="Geist, -apple-system, BlinkMacSystemFont, sans-serif"
            fontSize="7.8"
            fontWeight="700"
            letterSpacing="1.3"
          >
            <textPath href={`#${bottomArcId}`} startOffset="50%" textAnchor="middle">
              OFFICIAL NORMINIAN PUBLICATION
            </textPath>
          </text>

          {/* Warm Sun Disc */}
          <circle cx="100" cy="94" r="34" fill="#F59E0B" />

          {/* Kneeling Photojournalist Silhouette with Telephoto Lens & Tripod */}
          <circle cx="94" cy="80" r="7.5" fill="#1E293B" />
          <path
            d="M84 94 C84 88, 98 87, 102 95 L100 112 L112 118 L108 124 L92 118 L82 124 L78 118 L86 108 Z"
            fill="#1E293B"
          />
          <rect x="98" y="83" width="24" height="7" rx="2" fill="#1E293B" />
          <rect x="122" y="81.5" width="7" height="10" rx="1.5" fill="#16542B" />
          <line x1="112" y1="90" x2="104" y2="128" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="112" y1="90" x2="114" y2="129" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="112" y1="90" x2="124" y2="128" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" />

          {/* Mini Camera Badge (Left) */}
          <circle cx="52" cy="100" r="11" fill="#1E293B" stroke="#FFFFFF" strokeWidth="1.5" />
          <rect x="46.5" y="96.5" width="11" height="7.5" rx="1.5" fill="#FFFFFF" />
          <circle cx="52" cy="100.2" r="2.2" fill="#F59E0B" />

          {/* Miniature NORMI Seal (Right) */}
          <circle cx="148" cy="100" r="11" fill="#16542B" stroke="#F59E0B" strokeWidth="1.5" />
          <polygon points="148,93 154,104 142,104" fill="none" stroke="#FFFFFF" strokeWidth="1.2" />
          <circle cx="148" cy="98" r="1.8" fill="#F59E0B" />
        </svg>
      )}
    </div>
  );
}
