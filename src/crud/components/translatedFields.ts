// packages/ui/src/crud/components/translatedFields.ts

/**
 * @fileoverview Editing translated fields (`i18n: true`) in every language
 * @description A translated field keeps the default language in itself and the other
 * languages in its companion `<name>I18n` (`{ en: '…' }`). Entity forms and editable
 * lists show one input / column per language, labelled "Label (Language)"
 * (`crud:form.translatedLabel`). An editable list row carries each translation as a
 * flat cell (`nameI18n.en`); a save merges the edited cells into the stored companion.
 *
 * @version 0.1.0
 * @since 0.3.12
 * @author AMBROISE PARK Consulting
 */

import {
  getLanguageRouting,
  getSupportedLanguages,
  i18nFieldName,
} from '@donotdev/core';
import type { AnyEntity } from '@donotdev/core';

type Translate = (key: string, options?: Record<string, unknown>) => string;

/** A language a translated field is edited in. */
export interface ContentLanguage {
  id: string;
  nativeName: string;
}

/**
 * The app's languages, default first: the field holds the default one, `<name>I18n`
 * the others. Throws when the i18n config lists a language the framework does not know.
 */
export function contentLanguagesOf(): ContentLanguage[] {
  const { languages, defaultLanguage } = getLanguageRouting();
  const supported = getSupportedLanguages();
  return [defaultLanguage, ...languages.filter((id) => id !== defaultLanguage)].map((id) => {
    const language = supported.find((candidate) => candidate.id === id);
    if (!language) {
      throw new Error(`Language "${id}" of the i18n config is not a supported language.`);
    }
    return { id: language.id, nativeName: language.nativeName };
  });
}

/** Label of a translated field in one language: "Name (English)". */
export function translatedLabel(t: Translate, label: string, language: ContentLanguage): string {
  return t('crud:form.translatedLabel', { label, language: language.nativeName });
}

/**
 * `t` for one language of a translated field: the field's label key reads
 * "Label (Language)", every other key as `t`.
 */
export function labelledIn(t: Translate, labelKey: string, language: ContentLanguage): Translate {
  return (key, options) =>
    key === labelKey ? translatedLabel(t, t(key, options), language) : t(key, options);
}

/** Key of a translation: the companion entry (`nameI18n.en`), a form path and a list cell. */
export function translationKey(field: string, language: string): string {
  return `${i18nFieldName(field)}.${language}`;
}

/** Translated fields of `entity` among `fields`. */
export function translatedFieldsOf(entity: AnyEntity, fields: readonly string[]): string[] {
  return fields.filter((name) => entity.fields[name]?.i18n === true);
}

/**
 * Stored row with one flat cell per translation (`nameI18n.en`), for list editing.
 *
 * @param row - Stored row (`translate: false`), companions included
 * @param fields - Translated fields shown
 * @param languages - {@link contentLanguagesOf}
 */
export function withTranslationCells<R extends Record<string, unknown>>(
  row: R,
  fields: readonly string[],
  languages: readonly ContentLanguage[]
): R {
  const cells: Record<string, unknown> = {};
  for (const field of fields) {
    const translations = row[i18nFieldName(field)] as Record<string, unknown> | null | undefined;
    for (const { id } of languages.slice(1)) cells[translationKey(field, id)] = translations?.[id];
  }
  return { ...row, ...cells };
}

/**
 * Write patch of edited list cells: translation cells (`nameI18n.en`) merged into the
 * stored companion (`nameI18n: { …stored, en }`), the other cells as they are.
 *
 * @param stored - The stored row the cells were edited on
 * @param cells - Edited cells (`{ [cellKey]: value }`)
 * @param fields - Translated fields shown
 */
export function translationPatch(
  stored: Record<string, unknown>,
  cells: Record<string, unknown>,
  fields: readonly string[]
): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(cells)) {
    const field = fields.find((name) => key.startsWith(`${i18nFieldName(name)}.`));
    if (!field) {
      patch[key] = value;
      continue;
    }
    const companion = i18nFieldName(field);
    const base =
      (patch[companion] as Record<string, unknown> | undefined) ??
      (stored[companion] as Record<string, unknown> | null | undefined) ??
      {};
    patch[companion] = { ...base, [key.slice(companion.length + 1)]: value };
  }
  return patch;
}
