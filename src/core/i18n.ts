import en from '@data/i18n/en.json';

type Dict = Record<string, string>;
const dictionaries: Record<string, Dict> = { en };
let current: Dict = en;

export function setLocale(locale: string): void {
  current = dictionaries[locale] ?? en;
}

/** Translate a key, interpolating {name} params. Missing keys render visibly as ⟦key⟧. */
export function t(key: string, params?: Record<string, string | number>): string {
  const template = current[key] ?? en[key as keyof typeof en];
  if (template === undefined) return `⟦${key}⟧`;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, p: string) =>
    params[p] !== undefined ? String(params[p]) : `{${p}}`,
  );
}

export function hasKey(key: string): boolean {
  return key in current;
}
