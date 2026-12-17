import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { LANGUAGES } from '../i18n';

export function Logo({ onDark = false, to = '/' }: { onDark?: boolean; to?: string }) {
  return (
    <Link to={to} className="flex items-center gap-3 no-underline">
      <img src="/logo.png" alt="" className="h-11 w-12 object-contain" />
      <span className="flex flex-col leading-none">
        <span
          className={`font-display text-[21px] font-extrabold ${onDark ? 'text-white' : 'text-brand-900'}`}
        >
          Sera Gebeya
        </span>
        <span
          className={`font-ethiopic text-[13px] font-bold ${onDark ? 'text-gold-300' : 'text-earth-700'}`}
        >
          ሥራ ገበያ
        </span>
      </span>
    </Link>
  );
}

/** EN | አማ toggle. Saves the choice in the browser. */
export function LanguageSwitch() {
  const { i18n, t } = useTranslation();
  const labels = { en: 'EN', am: 'አማ' } as const;
  return (
    <div
      role="group"
      aria-label={t('nav.language')}
      className="flex overflow-hidden rounded-full border-[1.5px] border-brand-700"
    >
      {LANGUAGES.map((lng) => {
        const active = i18n.resolvedLanguage === lng;
        return (
          <button
            key={lng}
            type="button"
            lang={lng}
            aria-pressed={active}
            onClick={() => void i18n.changeLanguage(lng)}
            className={`min-h-9 px-3 text-[13px] font-semibold ${
              active ? 'bg-brand-700 text-white' : 'text-brand-700 hover:bg-brand-50'
            } ${lng === 'am' ? 'font-ethiopic' : ''}`}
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
