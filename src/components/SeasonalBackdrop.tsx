import { SeasonalEffect } from '../lib/seasonalTheme';

interface SeasonalBackdropProps {
  effect: SeasonalEffect;
}

const SNOW_FLAKES = [
  { left: '8%', size: 5, delay: '0s', duration: '4.8s', drift: '14px' },
  { left: '19%', size: 4, delay: '0.2s', duration: '5.4s', drift: '-12px' },
  { left: '31%', size: 6, delay: '0.4s', duration: '4.6s', drift: '10px' },
  { left: '44%', size: 4, delay: '0.1s', duration: '5.6s', drift: '-16px' },
  { left: '56%', size: 5, delay: '0.5s', duration: '4.9s', drift: '12px' },
  { left: '68%', size: 4, delay: '0.3s', duration: '5.2s', drift: '-10px' },
  { left: '79%', size: 6, delay: '0.6s', duration: '4.5s', drift: '16px' },
  { left: '91%', size: 4, delay: '0.2s', duration: '5.5s', drift: '-14px' },
  { left: '14%', size: 4, delay: '0.7s', duration: '5.0s', drift: '10px' },
  { left: '37%', size: 5, delay: '0.9s', duration: '4.7s', drift: '-12px' },
  { left: '62%', size: 4, delay: '0.4s', duration: '5.3s', drift: '14px' },
  { left: '85%', size: 5, delay: '0.8s', duration: '4.8s', drift: '-10px' },
];

const SPARK_DOTS = [
  { left: '12%', size: 4, delay: '0s', duration: '3.2s' },
  { left: '26%', size: 5, delay: '0.2s', duration: '3.6s' },
  { left: '39%', size: 4, delay: '0.4s', duration: '3.4s' },
  { left: '53%', size: 4, delay: '0.1s', duration: '3.8s' },
  { left: '67%', size: 5, delay: '0.3s', duration: '3.3s' },
  { left: '80%', size: 4, delay: '0.5s', duration: '3.5s' },
  { left: '90%', size: 4, delay: '0.2s', duration: '3.7s' },
  { left: '20%', size: 4, delay: '0.6s', duration: '3.4s' },
  { left: '46%', size: 5, delay: '0.3s', duration: '3.1s' },
  { left: '73%', size: 4, delay: '0.4s', duration: '3.6s' },
];

const RAIN_LINES = [
  { left: '10%', delay: '0s', duration: '1.5s' },
  { left: '22%', delay: '0.2s', duration: '1.3s' },
  { left: '35%', delay: '0.4s', duration: '1.6s' },
  { left: '48%', delay: '0.1s', duration: '1.4s' },
  { left: '61%', delay: '0.3s', duration: '1.5s' },
  { left: '74%', delay: '0.5s', duration: '1.3s' },
  { left: '86%', delay: '0.2s', duration: '1.6s' },
  { left: '94%', delay: '0.4s', duration: '1.4s' },
];

const FIREWORK_BURSTS = [
  { left: '20%', top: '24%', delay: '0s', color: 'rgba(251, 191, 36, 0.58)' },
  { left: '80%', top: '22%', delay: '0.35s', color: 'rgba(249, 115, 22, 0.52)' },
  { left: '50%', top: '20%', delay: '0.7s', color: 'rgba(253, 224, 71, 0.5)' },
  { left: '82%', top: '62%', delay: '0.5s', color: 'rgba(251, 146, 60, 0.44)' },
];

const TRICOLOR = ['rgba(255, 153, 51, 0.55)', 'rgba(248, 250, 252, 0.46)', 'rgba(19, 136, 8, 0.55)'];
const HOLI_COLORS = [
  'rgba(244, 114, 182, 0.44)',
  'rgba(56, 189, 248, 0.44)',
  'rgba(250, 204, 21, 0.4)',
  'rgba(167, 139, 250, 0.44)',
  'rgba(52, 211, 153, 0.44)',
];

export function SeasonalBackdrop({ effect }: SeasonalBackdropProps) {
  if (effect === 'none') return null;

  const isSnow = effect === 'christmas' || effect === 'winter';
  const snowList = effect === 'winter' ? SNOW_FLAKES.slice(0, 8) : SNOW_FLAKES;
  const snowOpacity = effect === 'winter' ? 0.3 : 0.52;

  return (
    <div
      aria-hidden="true"
      data-seasonal-effect={effect}
      className="seasonal-backdrop pointer-events-none absolute inset-0 z-0 overflow-hidden"
    >
      {/* Christmas / Winter: light falling snow specks */}
      {isSnow &&
        snowList.map((f, idx) => (
          <span
            key={idx}
            className="seasonal-snow absolute -top-3 rounded-full bg-white"
            style={{
              left: f.left,
              width: `${f.size}px`,
              height: `${f.size}px`,
              opacity: snowOpacity,
              animationDelay: f.delay,
              animationDuration: f.duration,
              ['--drift-x' as string]: f.drift,
            }}
          />
        ))}

      {/* New Year: golden firework rings */}
      {effect === 'new_year' && (
        <>
          {FIREWORK_BURSTS.map((b, idx) => (
            <span
              key={idx}
              className="seasonal-burst absolute h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{
                left: b.left,
                top: b.top,
                border: `1.5px dashed ${b.color}`,
                boxShadow: `0 0 28px ${b.color}`,
                animationDelay: b.delay,
              }}
            />
          ))}
          {SPARK_DOTS.slice(0, 7).map((s, idx) => (
            <span
              key={`sp-${idx}`}
              className="seasonal-rise absolute bottom-0 rounded-full bg-[#FCD34D]"
              style={{
                left: s.left,
                width: `${s.size}px`,
                height: `${s.size}px`,
                opacity: 0.45,
                animationDelay: s.delay,
                animationDuration: s.duration,
              }}
            />
          ))}
        </>
      )}

      {/* Lohri / Dussehra / Diwali / Gurpurab: warm rising embers & calm golden glow */}
      {(effect === 'lohri' || effect === 'dussehra' || effect === 'diwali' || effect === 'gurpurab') && (
        <>
          <div
            className="seasonal-glow absolute inset-x-0 bottom-0 h-[42vh]"
            style={{
              background:
                'radial-gradient(ellipse at 50% 100%, rgba(251, 191, 36, 0.22) 0%, rgba(249, 115, 22, 0.08) 45%, transparent 75%)',
            }}
          />
          {SPARK_DOTS.map((s, idx) => (
            <span
              key={idx}
              className="seasonal-rise absolute bottom-0 rounded-full"
              style={{
                left: s.left,
                width: `${s.size}px`,
                height: `${s.size}px`,
                backgroundColor:
                  effect === 'lohri' ? '#FB923C' : idx % 2 === 0 ? '#FCD34D' : '#FB923C',
                opacity: effect === 'gurpurab' ? 0.36 : 0.48,
                animationDelay: s.delay,
                animationDuration: s.duration,
              }}
            />
          ))}
        </>
      )}

      {/* Eid: calm crescent glow + soft golden twinkles */}
      {effect === 'eid' && (
        <>
          <div
            className="seasonal-glow absolute right-8 top-12 h-28 w-28 rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(253, 224, 71, 0.24) 0%, transparent 70%)',
            }}
          />
          {SPARK_DOTS.slice(0, 9).map((s, idx) => (
            <span
              key={idx}
              className="seasonal-twinkle absolute rounded-full bg-[#FDE68A]"
              style={{
                left: s.left,
                top: `${12 + ((idx * 11) % 66)}%`,
                width: `${s.size}px`,
                height: `${s.size}px`,
                animationDelay: s.delay,
              }}
            />
          ))}
        </>
      )}

      {/* Republic Day / Independence Day: subtle tricolor drifting specks */}
      {(effect === 'republic_day' || effect === 'independence_day') &&
        SPARK_DOTS.map((s, idx) => (
          <span
            key={idx}
            className="seasonal-rise absolute bottom-0 rounded-full"
            style={{
              left: s.left,
              width: `${s.size + 1}px`,
              height: `${s.size + 1}px`,
              backgroundColor: TRICOLOR[idx % TRICOLOR.length],
              animationDelay: s.delay,
              animationDuration: s.duration,
            }}
          />
        ))}

      {/* Holi: gentle pastel drifting puffs */}
      {effect === 'holi' &&
        SPARK_DOTS.map((s, idx) => (
          <span
            key={idx}
            className="seasonal-rise absolute bottom-0 rounded-full"
            style={{
              left: s.left,
              width: `${s.size + 8}px`,
              height: `${s.size + 8}px`,
              backgroundColor: HOLI_COLORS[idx % HOLI_COLORS.length],
              filter: 'blur(2px)',
              animationDelay: s.delay,
              animationDuration: s.duration,
            }}
          />
        ))}

      {/* Monsoon: subtle slanted fine rain lines */}
      {effect === 'monsoon' &&
        RAIN_LINES.map((r, idx) => (
          <span
            key={idx}
            className="seasonal-rain absolute -top-12 h-12 w-[1.5px] bg-sky-200/35"
            style={{
              left: r.left,
              animationDelay: r.delay,
              animationDuration: r.duration,
            }}
          />
        ))}
    </div>
  );
}

interface FestiveLogoMarkProps {
  effect: SeasonalEffect;
  size?: 'sm' | 'lg';
}

// Tiny inline-SVG festival accent placed cleanly on the corner of the in-app logo
// (zero extra image files; automatically disappears outside 3-day festival windows).
export function FestiveLogoMark({ effect, size = 'sm' }: FestiveLogoMarkProps) {
  if (effect === 'none' || effect === 'winter' || effect === 'monsoon') return null;

  const isLarge = size === 'lg';
  const wrapClass = isLarge
    ? 'pointer-events-none absolute -right-2.5 -top-3.5 z-20 h-8 w-8 drop-shadow-md'
    : 'pointer-events-none absolute -right-1.5 -top-2 z-20 h-5 w-5 drop-shadow-sm';

  if (effect === 'christmas') {
    return (
      <svg viewBox="0 0 32 32" aria-hidden="true" className={`${wrapClass} rotate-[16deg]`}>
        <path d="M5 23 L17 5 L27 21 Z" fill="#DC2626" />
        <path d="M17 5 Q24 6 26 12" fill="none" stroke="#DC2626" strokeWidth="4" strokeLinecap="round" />
        <circle cx="27" cy="13" r="3" fill="#F8FAFC" />
        <rect x="4" y="20" width="23" height="5" rx="2.5" fill="#F8FAFC" />
      </svg>
    );
  }

  if (effect === 'new_year') {
    return (
      <svg viewBox="0 0 32 32" aria-hidden="true" className={`${wrapClass} rotate-[18deg]`}>
        <path d="M6 25 L16 5 L26 25 Z" fill="#F59E0B" />
        <path d="M10 19 L22 19 M12 13 L20 13" stroke="#FEF3C7" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="16" cy="5" r="2.8" fill="#FEF08A" />
      </svg>
    );
  }

  if (effect === 'republic_day' || effect === 'independence_day') {
    return (
      <svg viewBox="0 0 32 32" aria-hidden="true" className={`${wrapClass} rotate-[14deg]`}>
        <path d="M6 23 L16 6 L26 23 Z" fill="#FFFFFF" />
        <path d="M12 13 L16 6 L20 13 Z" fill="#FF9933" />
        <path d="M8.5 18.5 L23.5 18.5 L26 23 L6 23 Z" fill="#138808" />
        <circle cx="16" cy="15.8" r="1.8" fill="none" stroke="#1D4ED8" strokeWidth="1.2" />
        <rect x="4.5" y="21.5" width="23" height="3.5" rx="1.75" fill="#F8FAFC" />
      </svg>
    );
  }

  if (effect === 'eid') {
    return (
      <svg viewBox="0 0 28 28" aria-hidden="true" className={wrapClass}>
        <path
          d="M17.5 4.5a9.5 9.5 0 1 0 6.5 15.8 7.5 7.5 0 1 1-6.5-15.8z"
          fill="#FDE68A"
        />
      </svg>
    );
  }

  if (effect === 'holi') {
    return (
      <svg viewBox="0 0 28 28" aria-hidden="true" className={wrapClass}>
        <circle cx="10" cy="14" r="5" fill="#F472B6" />
        <circle cx="18" cy="11" r="4.5" fill="#38BDF8" />
        <circle cx="17" cy="19" r="4" fill="#FACC15" />
      </svg>
    );
  }

  // Diwali / Lohri / Dussehra / Gurpurab: warm tiny golden spark/flame dot
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" className={wrapClass}>
      <path
        d="M14 3 C18 9, 22 12, 22 17 A8 8 0 0 1 6 17 C6 12, 10 9, 14 3 Z"
        fill="#FB923C"
      />
      <path
        d="M14 9 C16 13, 18 15, 18 18 A4 4 0 0 1 10 18 C10 15, 12 13, 14 9 Z"
        fill="#FEF08A"
      />
    </svg>
  );
}
