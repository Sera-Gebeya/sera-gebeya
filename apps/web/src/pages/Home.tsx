import { useTranslation } from 'react-i18next';
import { Tibeb } from '../components/brand';
import { SiteHeader } from '../components/layouts';
import { LinkButton } from '../components/ui';

export function Home() {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <section className="bg-brand-900 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-12 px-4 pt-16 pb-20 sm:px-8">
          <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-6">
            <span className="self-start rounded-full border border-gold-500/50 bg-gold-500/15 px-3 py-1.5 text-[13px] font-semibold text-gold-300">
              {t('home.eyebrow')}
            </span>
            <h1 className="font-display text-5xl leading-[1.02] font-extrabold tracking-tight sm:text-6xl lg:text-7xl">
              {t('home.titleA')} <span className="text-gold-300">{t('home.titleHighlight')}</span>
              {t('home.titleB')}
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-[#d9e8e4]">{t('home.body')}</p>
            <div className="flex flex-wrap gap-3">
              <LinkButton to="/signup?role=candidate">{t('home.ctaCandidate')}</LinkButton>
              <LinkButton to="/signup?role=employer" variant="onDark">
                {t('home.ctaEmployer')}
              </LinkButton>
            </div>
            <p className="text-sm text-[#b9d3cd]">{t('home.comingSoon')}</p>
          </div>
          <div className="flex flex-[1_1_320px] justify-center">
            <div className="flex aspect-square w-full max-w-md items-center justify-center rounded-full bg-[radial-gradient(circle,rgba(242,194,122,0.35),rgba(11,75,73,0)_68%)]">
              <img src="/logo.png" alt="Two young professionals walking to work" className="w-[92%]" />
            </div>
          </div>
        </div>
        <Tibeb />
      </section>
    </div>
  );
}
