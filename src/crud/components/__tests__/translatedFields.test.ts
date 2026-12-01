// packages/ui/src/crud/components/__tests__/translatedFields.test.ts

import { afterAll, beforeAll, describe, it, expect } from 'vitest';

import {
  contentLanguagesOf,
  labelledIn,
  translationKey,
  translationPatch,
  withTranslationCells,
} from '../translatedFields';

const FR = { id: 'fr', nativeName: 'Français' };
const EN = { id: 'en', nativeName: 'English' };
const DE = { id: 'de', nativeName: 'Deutsch' };

const previousConfig = globalThis._DNDEV_CONFIG_;
beforeAll(() => {
  // why: only the i18n keys getLanguageRouting reads
  globalThis._DNDEV_CONFIG_ = {
    i18n: { languages: ['en', 'fr', 'de'], fallback: 'fr', eager: [], mapping: {} },
  } as unknown as typeof globalThis._DNDEV_CONFIG_;
});
afterAll(() => {
  globalThis._DNDEV_CONFIG_ = previousConfig;
});

describe('contentLanguagesOf', () => {
  it('lists the app languages, default first, with their native names', () => {
    expect(contentLanguagesOf()).toEqual([FR, EN, DE]);
  });
});

describe('labelledIn', () => {
  const t = (key: string, options?: Record<string, unknown>) =>
    key === 'crud:form.translatedLabel'
      ? `${String(options?.label)} (${String(options?.language)})`
      : `t(${key})`;

  it('adds the language to the field label only', () => {
    const tEn = labelledIn(t, 'fields.name', EN);
    expect(tEn('fields.name')).toBe('t(fields.name) (English)');
    expect(tEn('placeholders.name')).toBe('t(placeholders.name)');
  });
});

describe('list translation cells', () => {
  const stored = { id: 'p1', name: 'Trame Dorée', nameI18n: { en: 'Golden Weave' }, price: 10 };

  it('flattens each translation into its own cell', () => {
    expect(withTranslationCells(stored, ['name'], [FR, EN, DE])).toEqual({
      ...stored,
      [translationKey('name', 'en')]: 'Golden Weave',
      [translationKey('name', 'de')]: undefined,
    });
  });

  it('merges edited translation cells into the stored companion', () => {
    expect(
      translationPatch(stored, { 'nameI18n.de': 'Goldenes Gewebe', price: 12 }, ['name'])
    ).toEqual({ nameI18n: { en: 'Golden Weave', de: 'Goldenes Gewebe' }, price: 12 });
  });

  it('keeps a default-language edit on the field itself', () => {
    expect(translationPatch(stored, { name: 'Trame d’or' }, ['name'])).toEqual({
      name: 'Trame d’or',
    });
  });

  it('merges several languages of one field, from an empty companion', () => {
    expect(
      translationPatch({ id: 'p2', name: 'X', nameI18n: null }, { 'nameI18n.en': 'A', 'nameI18n.de': 'B' }, ['name'])
    ).toEqual({ nameI18n: { en: 'A', de: 'B' } });
  });
});
