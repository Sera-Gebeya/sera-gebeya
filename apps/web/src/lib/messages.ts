import { useTranslation } from 'react-i18next';

/**
 * Messages that come from the shared validation schemas or the API are written in English.
 * In Amharic they are looked up in am.json under "messages" (keyed by the English text);
 * i18n keys such as "errors.network" are translated as usual.
 */
export function useMessageText() {
  const { t, i18n } = useTranslation();
  return (message?: string): string => {
    if (!message) return '';
    if (message.startsWith('errors.')) return t(message);
    if (i18n.resolvedLanguage === 'am') {
      const table = i18n.getResource('am', 'translation', 'messages') as Record<string, string> | undefined;
      return table?.[message] ?? message;
    }
    return message;
  };
}
