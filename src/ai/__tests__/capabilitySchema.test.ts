// packages/ui/src/ai/__tests__/capabilitySchema.test.ts

/**
 * @fileoverview A capability's JSON Schema as entity fields
 * @description Field types, rules, texts and groups of the mapped fields; values in and out;
 * the list shape and what is left to ask.
 */

import { describe, expect, it } from 'vitest';

import type { JsonSchema } from '@donotdev/core';

import {
  capabilityView,
  fromViewValues,
  hasInputToAsk,
  listProperty,
  PAGING_INPUT_FIELDS,
  requiredFilled,
  toViewValues,
} from '../capabilitySchema';

const field = (view: ReturnType<typeof capabilityView>, name: string) =>
  (view.entity.fields as Record<string, { type: string; label: string; validation?: Record<string, unknown>; group?: unknown; editable?: unknown; hint?: string; options?: { fieldSpecific?: { fields: { name: string; type: string; required?: boolean }[] } } }>)[name]!;

const input: JsonSchema = {
  type: 'object',
  properties: {
    language: { type: 'string', title: 'Language', maxLength: 10 },
    answer: { type: 'string', title: 'Answer', maxLength: 4000, description: 'What the bot says' },
    email: { type: 'string', format: 'email' },
    status: { oneOf: [{ const: 'open', title: 'Open' }, { const: 'closed', title: 'Closed' }], title: 'Status' },
    tags: { type: 'array', items: { anyOf: [{ const: 'a', title: 'A' }] } },
    days: { type: 'integer', minimum: 1, maximum: 366, title: 'Days' },
    urgent: { type: 'boolean' },
    retentionDays: { anyOf: [{ type: 'integer', minimum: 1 }, { type: 'null' }], title: 'Retention' },
    approval: { type: 'object', additionalProperties: { oneOf: [{ const: 'auto' }] } },
    actions: {
      type: 'array',
      items: {
        type: 'object',
        properties: { name: { type: 'string', maxLength: 64, title: 'Name' }, arguments: { type: 'object' } },
        required: ['name'],
      },
    },
    limit: { type: 'integer' },
    startAfter: { anyOf: [{ type: 'string' }, { type: 'null' }] },
  },
  required: ['language', 'answer', 'days', 'retentionDays'],
};

describe('capabilityView (input)', () => {
  const view = capabilityView('faqEntrySave', input, 'input', PAGING_INPUT_FIELDS);

  it('maps each schema type onto a framework field type, prefixed, paging left out', () => {
    expect(view.names).toEqual([
      'cap_language', 'cap_answer', 'cap_email', 'cap_status', 'cap_tags', 'cap_days',
      'cap_urgent', 'cap_retentionDays', 'cap_approval', 'cap_actions',
    ]);
    const types = Object.fromEntries(view.names.map((n) => [n, field(view, n).type]));
    expect(types).toEqual({
      cap_language: 'text',
      cap_answer: 'textarea',
      cap_email: 'email',
      cap_status: 'select',
      cap_tags: 'multiselect',
      cap_days: 'number',
      cap_urgent: 'switch',
      cap_retentionDays: 'number',
      cap_approval: 'map',
      cap_actions: 'field-array',
    });
  });

  it('keeps the rules; required unless nullable; editable', () => {
    expect(field(view, 'cap_days').validation).toEqual({ min: 1, max: 366, required: true });
    expect(field(view, 'cap_language').validation).toEqual({ maxLength: 10, required: true });
    expect(field(view, 'cap_retentionDays').validation).toEqual({ min: 1 });
    expect(field(view, 'cap_answer').hint).toBe('What the bot says');
    expect(field(view, 'cap_days').editable).toBe(true);
  });

  it('labels and options are text keys resolved to the schema titles', () => {
    expect(view.texts[field(view, 'cap_days').label]).toBe('Days');
    const options = field(view, 'cap_status').validation!.options as { value: string; label: string }[];
    expect(options.map((o) => [o.value, view.texts[o.label]])).toEqual([['open', 'Open'], ['closed', 'Closed']]);
    expect(Object.keys(view.texts).every((key) => !key.includes(':'))).toBe(true);
  });

  it('an array of objects is a field-array of its mapped sub-fields', () => {
    const sub = field(view, 'cap_actions').options!.fieldSpecific!.fields;
    expect(sub.map((f) => [f.name, f.type, f.required ?? false])).toEqual([
      ['name', 'text', true],
      ['arguments', 'map', false],
    ]);
  });

  it('values in and out: empties left out, or null when the schema accepts it', () => {
    expect(toViewValues(view, { language: 'fr', days: 7 })).toEqual({ cap_language: 'fr', cap_days: 7 });
    expect(fromViewValues(view, { cap_language: 'fr', cap_answer: '', cap_days: 7, cap_retentionDays: undefined })).toEqual({
      language: 'fr',
      days: 7,
      retentionDays: null,
    });
  });
});

const reports = {
  type: 'array',
  title: 'Reports',
  items: {
    type: 'object',
    properties: { reportId: { type: 'string' }, createdAt: { type: 'string', format: 'date-time' } },
  },
};
const output: JsonSchema = {
  type: 'object',
  properties: {
    reports,
    hasMore: { type: 'boolean' },
    lastVisible: { anyOf: [{ type: 'string' }, { type: 'null' }] },
  },
};

describe('capabilityView (output)', () => {
  it('an array of objects is its own table; a nested object a titled group', () => {
    const view = capabilityView('reports', output, 'output');
    expect(view.tables.map((t) => [t.property, t.title, t.view.names])).toEqual([
      ['reports', 'Reports', ['cap_reportId', 'cap_createdAt']],
    ]);
    expect(field(view.tables[0]!.view, 'cap_createdAt').type).toBe('timestamp');

    const settings = capabilityView('botSettings', {
      type: 'object',
      properties: { draft: { type: 'object', title: 'Draft', properties: { retentionDays: { type: 'integer' } } } },
    }, 'output');
    expect(settings.names).toEqual(['cap_draft__retentionDays']);
    expect(field(settings, 'cap_draft__retentionDays').group).toEqual({ name: 'draft', title: 'Draft' });
    expect(field(settings, 'cap_draft__retentionDays').editable).toBe(false);
    expect(toViewValues(settings, { draft: { retentionDays: 30 } })).toEqual({ cap_draft__retentionDays: 30 });
  });
});

describe('list shape and input left to ask', () => {
  it('a list is one array of objects beside hasMore and lastVisible', () => {
    expect(listProperty(output)).toBe('reports');
    expect(listProperty({ type: 'object', properties: { reports } })).toBeNull();
  });

  it('asks the fields neither preset nor paging; calls once the required are set', () => {
    const schema = { type: 'object', properties: { contextId: { type: 'string' }, limit: {}, startAfter: {} }, required: ['contextId'] } as JsonSchema;
    expect(hasInputToAsk(schema, new Set(['contextId']))).toBe(false);
    expect(hasInputToAsk(schema, new Set())).toBe(true);
    expect(requiredFilled(schema, {})).toBe(false);
    expect(requiredFilled(schema, { contextId: 'c1' })).toBe(true);
  });
});
