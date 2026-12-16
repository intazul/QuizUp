import React, { useId, useMemo } from 'react';
import { motion } from 'motion/react';

interface RingProgressProps {
  value: number; // 0 to 100
  label: string;
  realmLabel?: string;
  centerText: string;
  detailText: string;
  subBadge?: string;
  accentHex?: string;
  strokeWidth?: number;
  frameless?: boolean;
}

const VIEW_SIZE = 280;

export const RingProgress: React.FC<RingProgressProps> = ({
  value,
  label,
  realmLabel,
  centerText,
  detailText,
  subBadge,
  accentHex = '#FF9F1C',
  strokeWidth = 14,
  frameless = true,
}) => {
  const gradId = useId();
  const haloId = useId();
  const clamped = Math.max(0, Math.min(100, value));
  const outerPad = 28;
  const radius = (VIEW_SIZE - strokeWidth) / 2 - outerPad;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference - (clamped / 100) * circumference;

  const cx = VIEW_SIZE / 2;
  const cy = VIEW_SIZE / 2;

  const orbitDots = useMemo(() => {
    const pts: Array<{ x: number; y: number; color: string; big: boolean }> = [];
    const r = VIEW_SIZE / 2 - 12;
    const palette = ['#FF9F1C', '#38BDF8', '#34D399', '#F472B6'];
    for (let i = 0; i < 16; i++) {
      const rad = (i * 22.5 - 90) * (Math.PI / 180);
      pts.push({
        x: cx + r * Math.cos(rad),
        y: cy + r * Math.sin(rad),
        color: palette[i % palette.length],
        big: i % 4 === 0,
      });
    }
    return pts;
  }, [cx, cy]);

  const tipRad = ((clamped / 100) * 360 - 90) * (Math.PI / 180);
  const tipX = cx + radius * Math.cos(tipRad);
  const tipY = cy + radius * Math.sin(tipRad);

  const content = (
    <div className="flex flex-col items-center text-center">
      <div className="relative flex items-center justify-center w-[184px] h-[184px] sm:w-[228px] sm:h-[228px] lg:w-[248px] lg:h-[248px]">
        <svg
          viewBox={`0 0 ${VIEW_SIZE} ${VIEW_SIZE}`}
          aria-hidden="true"
          className="w-full h-full overflow-visible"
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={accentHex} />
              <stop offset="50%" stopColor="#FBBF24" />
              <stop offset="100%" stopColor="#34D399" />
            </linearGradient>
            <radialGradient id={haloId} cx="50%" cy="50%" r="50%">
              <stop offset="32%" stopColor={accentHex} stopOpacity="0.24" />
              <stop offset="76%" stopColor="#38BDF8" stopOpacity="0.11" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Warm Sunny Halo */}
          <circle cx={cx} cy={cy} r={VIEW_SIZE / 2} fill={`url(#${haloId})`} />

          {/* Gentle Centered Candy Star Dots */}
          <motion.g
            animate={{ rotate: 360 }}
            transition={{ duration: 110, repeat: Infinity, ease: 'linear' }}
            style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
          >
            <circle cx={cx} cy={cy} r={VIEW_SIZE / 2 - 4} fill="none" stroke="none" />
            {orbitDots.map((dot, idx) => (
              <circle
                key={idx}
                cx={dot.x}
                cy={dot.y}
                r={dot.big ? 4.2 : 2.3}
                fill={dot.color}
                fillOpacity={dot.big ? 0.88 : 0.55}
              />
            ))}
          </motion.g>

          {/* Soft Storybook Cloud Inner Circle */}
          <circle
            cx={cx}
            cy={cy}
            r={radius - strokeWidth * 0.92}
            className="fill-white/95 dark:fill-[#1F2347]/95 stroke-amber-200 dark:stroke-amber-400/35"
            strokeWidth={2.5}
          />

          {/* Chunky Toy Ring Track */}
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            className="stroke-amber-100 dark:stroke-[#262B54]"
            strokeWidth={strokeWidth}
          />

          {/* Progress Arc */}
          <motion.circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            transform={`rotate(-90 ${cx} ${cy})`}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: targetOffset }}
            transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
          />

          {/* Steady Progress Tip Marker */}
          <circle
            cx={tipX}
            cy={tipY}
            r={strokeWidth * 0.72}
            fill="#FFFFFF"
            stroke={accentHex}
            strokeWidth={3.5}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center px-6">
          {subBadge && (
            <span className="text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-300 mb-0.5 tabular-nums">
              {subBadge}
            </span>
          )}
          <span className="font-mono text-3xl sm:text-4xl lg:text-[38px] leading-none font-bold tracking-tight text-[#1E1B4B] dark:text-white tabular-nums">
            {centerText}
          </span>
          <span className="mt-1 font-display text-sm sm:text-base font-bold text-amber-600 dark:text-amber-300 tracking-tight truncate max-w-[130px]">
            {label}
          </span>
          {realmLabel && (
            <span className="text-[10px] font-bold text-indigo-900/55 dark:text-indigo-200/70 truncate max-w-[125px]">
              {realmLabel}
            </span>
          )}
        </div>
      </div>

      <p className="mt-1 text-[11px] sm:text-xs font-bold text-indigo-950/75 dark:text-indigo-200/85 tabular-nums">
        {detailText}
      </p>
    </div>
  );

  if (frameless) {
    return content;
  }

  return (
    <div className="p-6 border-3 border-amber-300 dark:border-amber-400/50 rounded-3xl bg-white dark:bg-[#1B1F3B]">
      {content}
    </div>
  );
};
