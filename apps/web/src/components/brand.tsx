import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { LANGUAGES } from '../i18n';

/** Logo mark plus the name, written in the page's language (Sera Gebeya / ሥራ ገበያ). */
export function Logo({ onDark = false, to = '/' }: { onDark?: boolean; to?: string }) {
  const { t } = useTranslation();
  return (
    <Link to={to} className="flex items-center gap-3 no-underline">
      <img src="/logo.png" alt="" className="h-11 w-12 object-contain" />
      <span className={`font-display text-[21px] font-extrabold ${onDark ? 'text-white' : 'text-brand-900'}`}>
        {t('brand.name')}
      </span>
    </Link>
  );
}

/** EN | አማ toggle. Each label is in its own language. Saves the choice in the browser. */
export function LanguageSwitch({ onDark = false }: { onDark?: boolean }) {
  const { i18n, t } = useTranslation();
  const labels = { en: 'EN', am: 'አማ' } as const;
  const ring = onDark ? 'border-white/60' : 'border-brand-900';
  return (
    <div
      role="group"
      aria-label={t('nav.language')}
      className={`flex overflow-hidden rounded-full border-[1.5px] ${ring}`}
    >
      {LANGUAGES.map((lng) => {
        const active = i18n.resolvedLanguage === lng;
        const tone = active
          ? onDark
            ? 'bg-white text-brand-950'
            : 'bg-brand-900 text-white'
          : onDark
            ? 'text-white hover:bg-white/10'
            : 'text-brand-900 hover:bg-brand-50';
        return (
          <button
            key={lng}
            type="button"
            lang={lng}
            aria-pressed={active}
            onClick={() => void i18n.changeLanguage(lng)}
            className={`min-h-11 min-w-11 px-3 text-[13px] font-semibold transition-colors ${tone} ${lng === 'am' ? 'font-ethiopic' : ''}`}
          >
            {labels[lng]}
          </button>
        );
      })}
    </div>
  );
}

export function Tibeb({ className = '' }: { className?: string }) {
  return <div className={`tibeb ${className}`} aria-hidden="true" />;
}

export function TibebEdge({ className = '' }: { className?: string }) {
  return <div className={`tibeb-edge ${className}`} aria-hidden="true" />;
}

/** Small drawn icons, one stroke weight, used instead of text symbols. */
export function Icon({
  name,
  size = 18,
  className = '',
}: {
  name: 'check' | 'arrow-right' | 'arrow-left' | 'verified' | 'plus';
  size?: number;
  className?: string;
}) {
  if (name === 'verified') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={`flex-none ${className}`}
      >
        <path
          d="M12 1.5l2.6 2 3.3-.2.9 3.2 2.8 1.8-1.1 3.1 1.1 3.1-2.8 1.8-.9 3.2-3.3-.2-2.6 2-2.6-2-3.3.2-.9-3.2-2.8-1.8 1.1-3.1-1.1-3.1 2.8-1.8.9-3.2 3.3.2z"
          fill="var(--color-brand-700)"
        />
        <path
          d="M8 12.2l2.6 2.6L16.2 9"
          fill="none"
          stroke="var(--color-white)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  const paths = {
    check: 'M20 6 9 17l-5-5',
    'arrow-right': 'M5 12h14M12 5l7 7-7 7',
    'arrow-left': 'M19 12H5M12 19l-7-7 7-7',
    plus: 'M12 5v14M5 12h14',
  } as const;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === 'check' ? 3 : 2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`flex-none ${className}`}
    >
      <path d={paths[name]} />
    </svg>
  );
}
