import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MAX_SKILLS } from '@sera/shared';
import { useSkillSearch } from '../lib/employer-listings';
import { useMessageText } from '../lib/messages';
import { Icon } from './brand';

export interface PickedSkill {
  skillId: string;
  name: string;
  required: boolean;
}

/** Waits until typing pauses before searching, so each keystroke isn't a request. */
function useDebounced(value: string, ms = 200) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setV(value), ms);
    return () => window.clearTimeout(id);
  }, [value, ms]);
  return v;
}

/**
 * Search the skills list and add up to ten. Each picked skill toggles between "required" and
 * "nice to have". Plain buttons and a labelled search box, so it works with a keyboard and a
 * screen reader without a custom combobox.
 */
export function SkillPicker({
  value,
  onChange,
  error,
}: {
  value: PickedSkill[];
  onChange: (next: PickedSkill[]) => void;
  error?: string;
}) {
  const { t } = useTranslation();
  const msg = useMessageText();
  const id = useId();
  const [query, setQuery] = useState('');
  const q = useDebounced(query.trim());
  const { data: options = [], isFetching } = useSkillSearch(q);
  const picked = new Set(value.map((s) => s.skillId));
  const suggestions = options.filter((o) => !picked.has(o.id)).slice(0, 12);
  const full = value.length >= MAX_SKILLS;

  return (
    <fieldset className="flex flex-col gap-3" aria-describedby={error ? `${id}-error` : `${id}-hint`}>
      <legend className="mb-1.5 text-sm font-semibold text-ink">{t('jobForm.skills')}</legend>

      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={t('jobForm.pickedSkills')}>
          {value.map((s) => (
            <li
              key={s.skillId}
              className={`flex items-center overflow-hidden rounded-full border text-sm font-semibold ${
                s.required ? 'border-brand-700 bg-brand-50 text-brand-900' : 'border-line bg-white text-body'
              }`}
            >
              <span className="py-1.5 pr-2 pl-3">{s.name}</span>
              <button
                type="button"
                aria-pressed={s.required}
                onClick={() =>
                  onChange(value.map((x) => (x.skillId === s.skillId ? { ...x, required: !x.required } : x)))
                }
                className={`min-h-9 border-l px-2.5 text-xs font-bold transition-colors ${
                  s.required
                    ? 'border-brand-700/30 bg-brand-700 text-white'
                    : 'border-line text-muted hover:text-brand-700'
                }`}
              >
                {s.required ? t('jobForm.required') : t('jobForm.niceToHave')}
              </button>
              <button
                type="button"
                onClick={() => onChange(value.filter((x) => x.skillId !== s.skillId))}
                aria-label={t('jobForm.removeSkill', { name: s.name })}
                className="grid min-h-9 min-w-9 place-items-center border-l border-line text-muted hover:text-danger"
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}

      <label htmlFor={id} className="sr-only">
        {t('jobForm.searchSkills')}
      </label>
      <input
        id={id}
        type="search"
        value={query}
        disabled={full}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={full ? t('jobForm.skillsFull') : t('jobForm.searchSkills')}
        className={`min-h-12 rounded-xl border-[1.5px] bg-white px-4 text-base outline-none placeholder:text-muted/70 focus:border-brand-700 disabled:bg-surface ${
          error ? 'border-danger' : 'border-line'
        }`}
        aria-invalid={error ? true : undefined}
      />
      {!full && (
        <div aria-live="polite" aria-busy={isFetching} className="flex flex-wrap gap-2">
          {suggestions.length === 0 && q
            ? !isFetching && <p className="text-sm text-muted">{t('jobForm.noSkillMatch', { q })}</p>
            : suggestions.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    onChange([
                      ...value,
                      {
                        skillId: o.id,
                        name: o.name,
                        required: value.every((x) => !x.required) || value.length < 3,
                      },
                    ]);
                    setQuery('');
                  }}
                  className="inline-flex min-h-9 items-center gap-1 rounded-full border border-dashed border-line bg-white px-3 text-sm font-medium text-ink transition-colors hover:border-brand-700 hover:text-brand-700"
                >
                  <Icon name="plus" size={13} />
                  {o.name}
                </button>
              ))}
        </div>
      )}
      {error ? (
        <p id={`${id}-error`} className="text-sm font-medium text-danger">
          {msg(error)}
        </p>
      ) : (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {t('jobForm.skillsHint', { max: MAX_SKILLS })}
        </p>
      )}
    </fieldset>
  );
}
