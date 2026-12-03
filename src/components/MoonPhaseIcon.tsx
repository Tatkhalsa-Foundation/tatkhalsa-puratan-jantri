import React from 'react';

interface MoonPhaseIconProps {
  elongationDeg: number; // 0 = Masya (New Moon), 180 = Puranmashi (Full Moon)
  size?: number;
  className?: string;
  title?: string;
  decorative?: boolean;
}

/**
 * Astronomically accurate live Moon Phase SVG indicator.
 * Renders illuminated lunar hemisphere dynamically from Sun–Moon elongation (0°..360°):
 * - 0° / 360°: Masya (New Moon, deep Surmai disc with muted gold rim)
 * - 0°..180°: Sudhi (Waxing, lit on right in Northern Hemisphere / Punjab view)
 * - 180°: Puranmashi (Full Moon, radiant gold-parchment disc with Kesri halo)
 * - 180°..360°: Vadhi (Waning, lit on left)
 */
export const MoonPhaseIcon: React.FC<MoonPhaseIconProps> = ({
  elongationDeg,
  size = 24,
  className = '',
  title,
  decorative = false,
}) => {
  const norm = ((elongationDeg % 360) + 360) % 360;
  const r = 42;
  const cx = 50;
  const cy = 50;

  const isPuranmashi = Math.abs(norm - 180) < 7;
  const isMasya = norm < 7 || norm > 353;

  const rad = (norm * Math.PI) / 180;
  const cosPhase = Math.cos(rad);
  const rx = Math.abs(cosPhase) * r;
  const waxing = norm < 180;

  let litPath = '';
  if (!isMasya && !isPuranmashi) {
    const outerSweep = waxing ? 1 : 0;
    const gibbous = cosPhase < 0;
    const innerSweep = waxing ? (gibbous ? 1 : 0) : gibbous ? 0 : 1;
    litPath = `M ${cx} ${cy - r} A ${r} ${r} 0 0 ${outerSweep} ${cx} ${cy + r} A ${rx.toFixed(2)} ${r} 0 0 ${innerSweep} ${cx} ${cy - r} Z`;
  }

  const litFill = isPuranmashi ? '#D49A2A' : '#DFB24C';
  const darkFill = 'var(--moon-dark-fill, #1B263B)';
  const ringStroke = isPuranmashi ? '#C86400' : 'var(--moon-ring-stroke, #44403C)';
  const masyaRim = 'var(--moon-masya-rim, #B8860B)';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={className}
      aria-hidden={decorative ? 'true' : undefined}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : title || `Lunar phase ${Math.round(norm)} degrees`}
    >
      {!decorative && title && <title>{title}</title>}
      {size >= 56 && (
        <circle
          cx={cx}
          cy={cy}
          r={48}
          fill="none"
          stroke={isPuranmashi ? '#C86400' : '#B8860B'}
          strokeOpacity={isPuranmashi ? '0.85' : '0.45'}
          strokeWidth="1.25"
          strokeDasharray={isPuranmashi ? 'none' : '3 3'}
        />
      )}
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill={darkFill}
        stroke={ringStroke}
        strokeWidth={isMasya ? '6' : '3'}
      />

      {isPuranmashi ? (
        <>
          <circle cx={cx} cy={cy} r={r - 0.8} fill="#FBE7A3" />
          <circle cx={cx} cy={cy} r={r - 0.8} fill={litFill} fillOpacity="0.4" />
        </>
      ) : isMasya ? (
        <circle
          cx={cx}
          cy={cy}
          r={r - 8}
          fill="none"
          stroke={masyaRim}
          strokeWidth="2.5"
          strokeOpacity="0.85"
        />
      ) : (
        <path d={litPath} fill={litFill} />
      )}

      {size >= 48 && !isMasya && (
        <g opacity="0.14" fill="#6D4400">
          <circle cx="42" cy="38" r="7" />
          <circle cx="58" cy="54" r="9" />
          <circle cx="47" cy="64" r="5" />
        </g>
      )}
    </svg>
  );
};
