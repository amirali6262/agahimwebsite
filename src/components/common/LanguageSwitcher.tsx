import {LocaleSwitcher} from '@weglot/translate-react/react';
import {
  apiLocales,
  sourceLocale,
} from '@weglot/translate-react/virtual/config';

function getLocaleLabel(code: string): string {
  try {
    return new Intl.DisplayNames([code], {type: 'language'}).of(code) || code;
  } catch {
    return code;
  }
}

export function LanguageSwitcher() {
  const targetLocales = Object.keys(apiLocales);
  if (targetLocales.length === 0) {
    return null;
  }

  const codes = [sourceLocale, ...targetLocales];
  return (
    <LocaleSwitcher
      locales={codes.map((code) => ({code, label: getLocaleLabel(code)}))}
    />
  );
}
