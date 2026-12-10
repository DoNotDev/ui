// packages/ui/src/ai/capabilitySchema.ts

/**
 * @fileoverview A capability's JSON Schema as framework entity fields
 * @description The capability screens render no field of their own: a capability's localized
 * schema (`list` card: `inputSchema`, `outputSchema`, the texts `describe` publishes) becomes an
 * entity (`defineEntity`) whose fields are the framework's field types, rendered by the CRUD
 * renderers (`EntityFormRenderer`, `EntityDisplayRenderer`, the `EntityList` columns over
 * `DataTable`).
 *
 * Mapping (JSON Schema 2020-12, as `@valibot/to-json-schema` emits it; nullable = `anyOf` with
 * `{ type: 'null' }`):
 * - titled enum (`oneOf` of `const`) or `enum` → `select`; an array of them → `multiselect`;
 * - string: format `email` → `email`, `uri` → `url`, `date` → `date`, `date-time` → `timestamp`;
 *   else up to `AI_LIMITS.TEXT_MAX` characters → `text`, longer or unbounded → `textarea`
 *   (`minLength`, `maxLength`, `pattern` kept);
 * - number / integer → `number` (`minimum`, `maximum`); boolean → `switch`;
 * - array of strings → `array`; array of objects → `field-array` in a form (sub-fields mapped
 *   the same way), its own table in an output;
 * - an object with properties in an output → its fields, flattened under a titled group; any
 *   other object, record or untyped value → `map` (JSON).
 * Field labels and option labels are text keys (`<capability>.<path>`, no `:`) that the screen's
 * translator resolves to the schema's titles. Field names are prefixed (`cap_`) so that no
 * schema field meets an entity's own (`id`, `status`, `createdAt`...); nested ones join with
 * `__`. The paging fields (`limit`, `startAfter`, `hasMore`, `lastVisible`) are the screen's.
 *
 * @version 0.1.0
 * @since 0.5.0
 * @author AMBROISE PARK Consulting
 */

import { AI_LIMITS, defineEntity } from '@donotdev/core';
import type { AnyEntity, EntityField, FieldType, JsonSchema } from '@donotdev/core';

/** Prefix of every field the schema maps to. */
const FIELD_PREFIX = 'cap_';

/** Joins a nested output field to its parent's name. */
const NEST = '__';

/** The paging fields of a list capability's input (the CRUD contract: `QueryOptions`). */
export const PAGING_INPUT_FIELDS: ReadonlySet<string> = new Set(['limit', 'startAfter']);

/** The paging fields of a list capability's output (`PaginatedQueryResult`). */
export const PAGING_OUTPUT_FIELDS: ReadonlySet<string> = new Set(['hasMore', 'lastVisible']);

type Schema = Readonly<Record<string, unknown>>;

/** A field of the view: its entity name and its path in the capability's data. */
interface ViewField {
  name: string;
  path: readonly string[];
  /** The schema accepts null (an empty input is sent as null, not left out). */
  nullable: boolean;
}

/** An array of objects in an output: shown as its own table. */
export interface CapabilityTable {
  /** Property of the output holding the rows. */
  property: string;
  /** Its title (the schema's). */
  title: string;
  /** The rows' fields. */
  view: CapabilityView;
}

/** A capability schema as an entity, with what the screen needs to move data in and out. */
export interface CapabilityView {
  /** The entity whose fields the schema maps to (every field `guest`: the server gates). */
  entity: AnyEntity;
  /** Entity field names, in schema order. */
  names: readonly string[];
  /** Arrays of objects (outputs only), each its own table. */
  tables: readonly CapabilityTable[];
  /** Label and option-label keys → the schema's titles. */
  texts: Readonly<Record<string, string>>;
  /** @internal Fields and their data paths. */
  fields: readonly ViewField[];
}

function isRecord(value: unknown): value is Schema {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The value schema of a property (a nullable union unwrapped), and whether null is accepted. */
function unwrap(raw: Schema): { schema: Schema; nullable: boolean } {
  if (Array.isArray(raw.anyOf)) {
    const members = raw.anyOf.filter(isRecord);
    const value = members.filter((m) => m.type !== 'null');
    if (value.length === 1 && value.length < members.length) {
      const { anyOf: _anyOf, ...field } = raw;
      return { schema: { ...value[0], ...field }, nullable: true };
    }
  }
  if (Array.isArray(raw.type) && raw.type.includes('null')) {
    const types = raw.type.filter((t) => t !== 'null');
    return { schema: { ...raw, type: types.length === 1 ? types[0] : types }, nullable: true };
  }
  return { schema: raw, nullable: false };
}

/** Enum values with their titles: `oneOf` / `anyOf` of `const` (titled) or `enum`. */
function enumOptions(schema: Schema): { value: string; title: string }[] | null {
  const titled = Array.isArray(schema.oneOf) ? schema.oneOf : Array.isArray(schema.anyOf) ? schema.anyOf : null;
  if (titled && titled.length > 0 && titled.every((o) => isRecord(o) && 'const' in o)) {
    return titled.filter(isRecord).map((o) => ({
      value: String(o.const),
      title: typeof o.title === 'string' ? o.title : String(o.const),
    }));
  }
  if (Array.isArray(schema.enum)) return schema.enum.map((v) => ({ value: String(v), title: String(v) }));
  return null;
}

function titleOf(schema: Schema, fallback: string): string {
  return typeof schema.title === 'string' ? schema.title : fallback;
}

function num(schema: Schema, key: string): number | undefined {
  const value = schema[key];
  return typeof value === 'number' ? value : undefined;
}

/** Collects the texts of one view while its fields are mapped. */
class Texts {
  readonly map: Record<string, string> = {};
  label(key: string, title: string): string {
    this.map[key] = title;
    return key;
  }
  options(key: string, options: { value: string; title: string }[]): { value: string; label: string }[] {
    return options.map((o) => ({ value: o.value, label: this.label(`${key}.options.${o.value}`, o.title) }));
  }
}

/** String length and pattern rules of a schema. */
function stringRules(schema: Schema): Record<string, unknown> {
  const minLength = num(schema, 'minLength');
  const maxLength = num(schema, 'maxLength');
  return {
    ...(minLength !== undefined ? { minLength } : {}),
    ...(maxLength !== undefined ? { maxLength } : {}),
    ...(typeof schema.pattern === 'string' ? { pattern: schema.pattern } : {}),
  };
}

/** The field type and rules of a scalar, enum, array or opaque value (no own group or table). */
function typeOf(
  schema: Schema,
  key: string,
  texts: Texts,
  input: boolean
): { type: FieldType; validation: Record<string, unknown>; fieldSpecific?: Record<string, unknown> } {
  const options = enumOptions(schema);
  if (options) return { type: 'select', validation: { options: texts.options(key, options) } };
  switch (schema.type) {
    case 'string': {
      const format = schema.format;
      if (format === 'email') return { type: 'email', validation: stringRules(schema) };
      if (format === 'uri' || format === 'url') return { type: 'url', validation: stringRules(schema) };
      if (format === 'date') return { type: 'date', validation: {} };
      if (format === 'date-time') return { type: 'timestamp', validation: {} };
      const maxLength = num(schema, 'maxLength');
      const long = maxLength === undefined || maxLength > AI_LIMITS.TEXT_MAX;
      return { type: long ? 'textarea' : 'text', validation: stringRules(schema) };
    }
    case 'number':
    case 'integer': {
      const min = num(schema, 'minimum');
      const max = num(schema, 'maximum');
      return {
        type: 'number',
        validation: { ...(min !== undefined ? { min } : {}), ...(max !== undefined ? { max } : {}) },
      };
    }
    case 'boolean':
      return { type: 'switch', validation: {} };
    case 'array': {
      const items = isRecord(schema.items) ? schema.items : {};
      const itemOptions = enumOptions(items);
      if (itemOptions) return { type: 'multiselect', validation: { options: texts.options(key, itemOptions) } };
      if (items.type === 'string') return { type: 'array', validation: {} };
      if (input && isRecord(items.properties)) {
        const required = new Set(Array.isArray(items.required) ? items.required : []);
        const fields = Object.entries(items.properties)
          .filter((entry): entry is [string, Schema] => isRecord(entry[1]))
          .map(([name, raw]) => {
            const { schema: sub } = unwrap(raw);
            const subKey = `${key}.fields.${name}`;
            const mapped = typeOf(sub, subKey, texts, input);
            return {
              name,
              type: mapped.type,
              label: texts.label(subKey, titleOf(sub, name)),
              ...(required.has(name) ? { required: true } : {}),
              validation: mapped.validation,
            };
          });
        return { type: 'field-array', validation: {}, fieldSpecific: { fields } };
      }
      return { type: 'map', validation: {} };
    }
    default:
      return { type: 'map', validation: {} };
  }
}

/**
 * The view of a capability's input or output schema.
 *
 * @param capability - Capability name (entity name and text key root)
 * @param schema - Its localized `inputSchema` or `outputSchema`
 * @param mode - `input` (a form: writable fields) or `output` (read-only display)
 * @param skip - Top-level properties left out (paging, preset arguments)
 * @returns The view
 */
export function capabilityView(
  capability: string,
  schema: JsonSchema,
  mode: 'input' | 'output',
  skip: ReadonlySet<string> = new Set()
): CapabilityView {
  const texts = new Texts();
  const fields: ViewField[] = [];
  const entityFields: Record<string, EntityField> = {};
  const tables: CapabilityTable[] = [];
  const input = mode === 'input';

  const walk = (
    object: Schema,
    path: readonly string[],
    group: { name: string; title: string } | undefined
  ) => {
    const required = new Set(Array.isArray(object.required) ? object.required : []);
    const properties = isRecord(object.properties) ? object.properties : {};
    for (const [property, raw] of Object.entries(properties)) {
      if ((path.length === 0 && skip.has(property)) || !isRecord(raw)) continue;
      const { schema: value, nullable } = unwrap(raw);
      const at = [...path, property];
      const key = `${capability}.${at.join('.')}`;
      const title = titleOf(value, property);
      const items = isRecord(value.items) ? value.items : null;
      if (!input && value.type === 'array' && items && isRecord(items.properties)) {
        tables.push({
          property: at.join('.'),
          title,
          view: capabilityView(`${capability}.${at.join('.')}`, items, 'output'),
        });
        continue;
      }
      if (!input && value.type === 'object' && isRecord(value.properties)) {
        walk(value, at, { name: at.join('.'), title });
        continue;
      }
      const name = `${FIELD_PREFIX}${at.join(NEST)}`;
      const mapped = typeOf(value, key, texts, input);
      const isRequired = input && required.has(property) && !nullable;
      entityFields[name] = {
        name,
        type: mapped.type,
        label: texts.label(key, title),
        ...(typeof value.description === 'string' ? { hint: value.description } : {}),
        visibility: 'guest',
        editable: input,
        validation: { ...mapped.validation, ...(isRequired ? { required: true } : {}) },
        ...(mapped.fieldSpecific ? { options: { fieldSpecific: mapped.fieldSpecific } } : {}),
        ...(group ? { group } : {}),
      } as EntityField;
      fields.push({ name, path: at, nullable });
    }
  };
  walk(schema, [], undefined);

  // why: the fields are built at run time from a schema; defineEntity's literal-type checks
  // (value shapes per field type) apply to hand-written entities
  const entity = defineEntity({
    name: `capability-${capability}-${mode}`,
    collection: `capability_${capability.replace(/\W/g, '_')}_${mode}`,
    namespace: 'ai',
    fields: entityFields,
    // the screen titles itself: no record name in a detail header
    seo: { title: () => null },
  } as never) as unknown as AnyEntity;

  return { entity, names: fields.map((f) => f.name), tables, texts: texts.map, fields };
}

function valueAt(data: Readonly<Record<string, unknown>>, path: readonly string[]): unknown {
  let value: unknown = data;
  for (const step of path) {
    if (!isRecord(value)) return undefined;
    value = value[step];
  }
  return value;
}

/**
 * A capability record (arguments, output, a row) as the view's entity record.
 *
 * @param view - The view
 * @param data - Capability data
 * @returns Values by entity field name
 */
export function toViewValues(
  view: CapabilityView,
  data: Readonly<Record<string, unknown>>
): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const field of view.fields) {
    const value = valueAt(data, field.path);
    if (value !== undefined) values[field.name] = value;
  }
  return values;
}

/**
 * A form's values as capability arguments: an empty value (`undefined`, `null`, `''`) is left
 * out, or sent as null when the schema accepts null.
 *
 * @param view - An input view
 * @param values - The form's values by entity field name
 * @returns Arguments
 */
export function fromViewValues(
  view: CapabilityView,
  values: Readonly<Record<string, unknown>>
): Record<string, unknown> {
  const args: Record<string, unknown> = {};
  for (const field of view.fields) {
    const value = values[field.name];
    const empty = value === undefined || value === null || value === '';
    const property = field.path[0]!;
    if (!empty) args[property] = value;
    else if (field.nullable) args[property] = null;
  }
  return args;
}

/**
 * The input fields the screen asks: the input schema's, without the paging fields and those a
 * screen sets itself (`fixed`).
 *
 * @param schema - Input schema
 * @param fixed - Properties the screen sets
 * @returns Whether some field is left to ask
 */
export function hasInputToAsk(schema: JsonSchema, fixed: ReadonlySet<string>): boolean {
  const properties = isRecord(schema.properties) ? Object.keys(schema.properties) : [];
  return properties.some((p) => !fixed.has(p) && !PAGING_INPUT_FIELDS.has(p));
}

/**
 * Whether every required input field is set (the screen can call without asking).
 *
 * @param schema - Input schema
 * @param args - Arguments set
 * @returns True when nothing required is missing
 */
export function requiredFilled(schema: JsonSchema, args: Readonly<Record<string, unknown>>): boolean {
  const required = Array.isArray(schema.required) ? schema.required : [];
  return required.every((r) => typeof r !== 'string' || args[r] !== undefined);
}

/**
 * The rows property of a list capability's output: the one array of objects beside `hasMore`
 * and `lastVisible` (the CRUD paging contract); null for any other output (a detail).
 *
 * @param schema - Output schema
 * @returns The rows property, or null
 */
export function listProperty(schema: JsonSchema): string | null {
  const properties = isRecord(schema.properties) ? schema.properties : {};
  if (![...PAGING_OUTPUT_FIELDS].every((p) => p in properties)) return null;
  const arrays = Object.entries(properties).filter(
    ([, raw]) => isRecord(raw) && raw.type === 'array' && isRecord(raw.items) && isRecord(raw.items.properties)
  );
  return arrays.length === 1 ? arrays[0]![0] : null;
}
