import { useTranslation } from 'react-i18next';
import { addisNow, ethiopianTime, toGeez } from '../lib/ethiopian-date';
import { prefersReducedMotion, useNow } from '../lib/use-now';

const C = 230; // centre of the 460×460 face

/** Diamonds on the rim: a large gold one at each hour, small teal ones for the minutes. */
const MARKS = Array.from({ length: 60 }, (_, k) => {
  const a = ((k * 6 - 90) * Math.PI) / 180;
  const hour = k % 5 === 0;
  const size = hour ? 11 : 4;
  return {
    k,
    x: C + 206 * Math.cos(a),
    y: C + 206 * Math.sin(a),
    size,
    rotate: k * 6 + 45,
    hour,
  };
});

const NUMERALS = Array.from({ length: 12 }, (_, i) => {
  const n = i + 1;
  const a = ((n * 30 - 90) * Math.PI) / 180;
  const glyph = toGeez(n);
  return { n, glyph, x: C + 166 * Math.cos(a), y: C + 166 * Math.sin(a) + 11 };
});

function Hand({
  deg,
  length,
  tail,
  width,
  color,
}: {
  deg: number;
  length: number;
  tail: number;
  width: number;
  color: string;
}) {
  return (
    <line
      x1={C}
      y1={C + tail}
      x2={C}
      y2={C - length}
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      transform={`rotate(${deg} ${C} ${C})`}
    />
  );
}

/**
 * A live clock showing Ethiopian time in Addis Ababa, with Ge'ez numerals.
 * The face is decorative for screen readers; the time underneath is read out instead.
 */
export function EthiopianClock({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  const now = addisNow(useNow());
  const h = now.getUTCHours();
  const m = now.getUTCMinutes();
  const s = now.getUTCSeconds();
  const et = ethiopianTime(h, m);
  const still = prefersReducedMotion();
  const time = `${et.hour}:${String(et.minute).padStart(2, '0')}`;

  return (
    <figure className={`m-0 flex flex-col items-center gap-4 ${className}`}>
      <svg viewBox="0 0 460 460" className="w-full max-w-[440px]" aria-hidden="true">
        <circle cx={C} cy={C} r={214} fill="var(--color-brand-700)" fillOpacity={0.22} />
        <circle cx={C} cy={C} r={226} fill="none" stroke="var(--color-sea)" strokeOpacity={0.25} />
        <circle
          cx={C}
          cy={C}
          r={118}
          fill="none"
          stroke="var(--color-sea)"
          strokeOpacity={0.18}
          strokeDasharray="2 6"
        />
        {MARKS.map((mk) => (
          <rect
            key={mk.k}
            x={mk.x - mk.size / 2}
            y={mk.y - mk.size / 2}
            width={mk.size}
            height={mk.size}
            transform={`rotate(${mk.rotate} ${mk.x} ${mk.y})`}
            fill={mk.hour ? 'var(--color-gold-500)' : 'var(--color-sea)'}
            fillOpacity={mk.hour ? 1 : 0.6}
          />
        ))}
        {NUMERALS.map((nm) => (
          <text
            key={nm.n}
            x={nm.x}
            y={nm.y}
            textAnchor="middle"
            fill="var(--color-gold-300)"
            fontFamily="'Noto Serif Ethiopic Variable', serif"
            fontWeight={800}
            fontSize={nm.glyph.length > 1 ? 27 : 32}
          >
            {nm.glyph}
          </text>
        ))}
        <Hand
          deg={(et.hour % 12) * 30 + m * 0.5}
          length={100}
          tail={14}
          width={8}
          color="var(--color-white)"
        />
        <Hand deg={m * 6 + s * 0.1} length={150} tail={18} width={5} color="var(--color-brand-100)" />
        {!still && <Hand deg={s * 6} length={178} tail={26} width={2} color="var(--color-gold-500)" />}
        <circle cx={C} cy={C} r={9} fill="var(--color-gold-500)" />
        <circle cx={C} cy={C} r={3} fill="var(--color-brand-950)" />
      </svg>
      <figcaption className="text-center leading-snug">
        <span className="block font-display text-[22px] font-bold text-white" aria-live="off">
          <span className="sr-only">{t('home.clockLabel')}: </span>
          {time}
        </span>
        <span className="text-[13px] font-medium tracking-wide text-mint">{t('home.clockCaption')}</span>
      </figcaption>
    </figure>
  );
}
