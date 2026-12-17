'use client';
// packages/ui/src/ai/CapabilityScreen.tsx

/**
 * @fileoverview The capability screen: one generic renderer for any capability
 * @description A capability's screen is generated from its schemas, the same ones MCP and
 * OpenAPI publish (`list` card: localized `inputSchema` / `outputSchema`, titles, descriptions and
 * option titles from the texts `describe` publishes), mapped onto the framework's field types
 * (`capabilitySchema.ts`) and rendered by the CRUD renderers:
 * - a read capability (`readOnlyHint`): its input fields left to ask (not preset, not paging) as
 *   a form (`EntityFormRenderer`), then the result: a list when the output is the CRUD paging
 *   shape (one array of rows, `hasMore`, `lastVisible`; `DataTable` with the `EntityList`
 *   columns, « Load more » sends `startAfter`), a row opening in a sheet; else a detail
 *   (`EntityDisplayRenderer` of the output, each array of objects its own table). The read goes
 *   through the query layer (`useQuery`, one key per capability, arguments and pages read, under
 *   the provider's prefix): the overlay spinner until the first answer, the current rows kept
 *   while other arguments or the next page load, `CrudLoadError` with a retry when it fails;
 * - a write capability: its input as a form whose submit calls it (`useMutation`, never retried)
 *   with one idempotency key per press (kept when no server answered, so a retry is the same
 *   press), then its output; a completed write reads the provider's screens again.
 * Links (`actions`, `rowActions`) offer other capabilities: their screen opens in a sheet, the
 * `fixed` fields taken from the record (not asked), the `prefill` ones prefilled from it.
 * A capability the caller may not use now (absent from `list`) renders nothing. No rule here:
 * the server checks every call.
 *
 * @version 0.2.0
 * @since 0.5.0
 * @author AMBROISE PARK Consulting
 */

import { useCallback, useMemo, useRef, useState } from 'react';

import {
  Alert,
  Button,
  DataTable,
  Section,
  Sheet,
  Spinner,
  Stack,
  Text,
} from '@donotdev/components';
import {
  AI_ERROR,
  DoNotDevError,
  generateUUID,
  guestCaller,
  useMutation,
  useQuery,
  useQueryClient,
  useTranslation,
} from '@donotdev/core';
import type { CapabilityCard, CapabilityResult, Caller } from '@donotdev/core';

import { CrudLoadError } from '../crud/components/CrudLoadError';
import { EntityDisplayRenderer } from '../crud/components/EntityDisplayRenderer';
import { EntityFormRenderer } from '../crud/components/EntityFormRenderer';
import { entityColumns } from '../crud/components/EntityList';
import {
  capabilityView,
  fromViewValues,
  hasInputToAsk,
  listProperty,
  PAGING_INPUT_FIELDS,
  requiredFilled,
  toViewValues,
} from './capabilitySchema';
import type { CapabilityView } from './capabilitySchema';
import { useCapabilityReadKey, useCapabilityScreens } from './CapabilityScreens';

type Data = Readonly<Record<string, unknown>>;

/** No preset arguments (one object: the views keyed on them stay memoized). */
const NONE: Data = Object.freeze({});
/** Capability screens render their view entity as a guest (the server answered for the caller). */
const GUEST: Caller = guestCaller();
type Translate = (key: string, options?: Record<string, unknown>) => string;

/**
 * Another capability offered from a screen: its screen opens in a sheet. `fixed`: its input
 * fields taken from the record as they are, never asked (the row's id...). `prefill`: its input
 * fields prefilled from the record of the same name (asked, editable), read in the record's
 * `from` property when set (the bot settings' `draft`).
 */
export interface CapabilityLink {
  name: string;
  fixed?: readonly string[];
  prefill?: readonly string[];
  from?: string;
}

/** Props of {@link CapabilityScreen}. */
export interface CapabilityScreenProps {
  /** The capability. */
  name: string;
  /** Input fields set by the screen: sent as they are, never asked. */
  arguments?: Data;
  /** Values prefilling the form (asked, editable). */
  defaults?: Data;
  /** Capabilities offered with the screen (its record, or its arguments, feed their fields). */
  actions?: readonly CapabilityLink[];
  /** Capabilities offered on each row of a list (the row feeds their fields). */
  rowActions?: readonly CapabilityLink[];
  /** The screen's heading (the capability's title). Off where a tab or sheet already names it. */
  heading?: boolean;
  /** A write completed (its result is shown below the form). */
  onDone?: () => void;
}

/** The screen's translator: the schema's texts first, then the `ai` and `crud` namespaces. */
function useScreenT(texts: Readonly<Record<string, string>>): { t: Translate; language: string } {
  const { t, language } = useTranslation(['ai', 'crud']);
  const screenT = useCallback<Translate>((key, options) => texts[key] ?? t(key, options), [texts, t]);
  return { t: screenT, language };
}

function isRecord(value: unknown): value is Data {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** What the server answered: `DoNotDevError.details.serverCode`; none when no server answered. */
function serverCodeOf(error: unknown): string | null {
  if (!(error instanceof DoNotDevError)) throw error;
  const code: unknown = error.details?.serverCode;
  return typeof code === 'string' ? code : null;
}

/** A link's arguments (`fixed`, from the record) and form defaults (`prefill`, from `from`). */
function linkInput(link: CapabilityLink, record: Data): { arguments: Data; defaults: Data } {
  const source = link.from ? record[link.from] : record;
  const data = isRecord(source) ? source : {};
  const pick = (from: Data, keys: readonly string[] = []) =>
    Object.fromEntries(keys.filter((key) => from[key] !== undefined).map((key) => [key, from[key]]));
  return { arguments: pick(record, link.fixed), defaults: pick(data, link.prefill) };
}

/**
 * One capability's screen, generated from its schemas (see the file description). Renders
 * inside {@link CapabilityScreens}; nothing when the caller may not use the capability now.
 *
 * @example
 * ```tsx
 * <CapabilityScreen
 *   name="parcels"
 *   actions={[{ name: 'parcelCreate' }]}
 *   rowActions={[{ name: 'parcelLabel', fixed: ['parcelId'], prefill: ['weight'] }]}
 * />
 * ```
 *
 * @param props - Capability, preset arguments, defaults, links, heading
 * @returns The screen, or null
 */
export function CapabilityScreen(props: CapabilityScreenProps) {
  const card = useCapabilityScreens().card(props.name);
  if (!card) return null;
  const screen = card.annotations.readOnlyHint ? (
    <ReadScreen card={card} {...props} />
  ) : (
    <WriteScreen card={card} {...props} />
  );
  if (props.heading === false) return screen;
  return (
    <Section title={card.title} titleVariant="heading" textAlign="start">
      {screen}
    </Section>
  );
}

type ScreenProps = CapabilityScreenProps & { card: CapabilityCard };

/** The form of a capability's input fields left to ask; `onSubmit` receives the arguments. */
function InputForm({
  card,
  preset,
  defaults,
  submitText,
  onSubmit,
}: {
  card: CapabilityCard;
  preset: Data;
  defaults?: Data;
  submitText?: string;
  onSubmit: (args: Record<string, unknown>) => Promise<void>;
}) {
  // the preset's field names key the view: a link's record is rebuilt on every render
  const presetNames = Object.keys(preset).sort().join(',');
  const view = useMemo(
    () =>
      capabilityView(
        card.name,
        card.inputSchema,
        'input',
        new Set([...presetNames.split(','), ...PAGING_INPUT_FIELDS])
      ),
    [card, presetNames]
  );
  const { t } = useScreenT(view.texts);
  const formId = `capability-${card.name}-${JSON.stringify(preset)}`;
  return (
    <EntityFormRenderer
      entity={view.entity}
      formId={formId}
      instanceKey={formId}
      operation="create"
      viewerRole="guest"
      hideVisibilityInfo
      stickyActions={false}
      successPath={null}
      cancelText={null}
      t={t}
      submitText={submitText}
      defaultValues={defaults ? toViewValues(view, defaults) : undefined}
      onSubmit={(values) => onSubmit({ ...preset, ...fromViewValues(view, values as Data) })}
    />
  );
}

/** Rows as a table: the `EntityList` columns of the rows' fields. */
function RowsTable({
  view,
  rows,
  onOpen,
}: {
  view: CapabilityView;
  rows: readonly Data[];
  onOpen?: (index: number) => void;
}) {
  const { t, language } = useScreenT(view.texts);
  const columns = useMemo(
    () =>
      entityColumns(view.entity, [...view.names], {
        t,
        language,
        caller: GUEST,
        referenceData: {},
        editing: false,
        interactive: true,
      }),
    [view, t, language]
  );
  const data = useMemo(
    () => rows.map((row, index) => ({ ...toViewValues(view, row), id: String(index) })),
    [view, rows]
  );
  return (
    <DataTable
      data={data}
      columns={columns}
      getRowId={(row) => row.id}
      emptyState={t('chatbotAdmin.empty')}
      // the rows read so far: the next page is the server's (« Load more »)
      pagination={false}
      {...(onOpen
        ? { onRowOpen: (row: { id: string }) => onOpen(Number(row.id)), openLabel: t('actions.open') }
        : {})}
    />
  );
}

/** A record: its fields (`EntityDisplayRenderer`), then each array of objects as a table. */
function RecordView({ view, record }: { view: CapabilityView; record: Data }) {
  const { t } = useScreenT(view.texts);
  return (
    <Stack gap="large">
      {view.names.length > 0 ? (
        <EntityDisplayRenderer
          entity={view.entity}
          preview={toViewValues(view, record)}
          viewerRole="guest"
          hideActions
          t={t}
        />
      ) : null}
      {view.tables.map((table) => {
        const rows = record[table.property];
        return (
          <Stack key={table.property} gap="tight">
            <Text as="h3" level="h4">
              {table.title}
            </Text>
            <RowsTable view={table.view} rows={Array.isArray(rows) ? rows.filter(isRecord) : []} />
          </Stack>
        );
      })}
    </Stack>
  );
}

/**
 * Buttons of the links the caller may use now; the pressed one's screen in a sheet, closed when
 * its write completes (the write itself reads the screens again).
 */
function Links({
  links,
  record,
  onDone,
}: {
  links: readonly CapabilityLink[];
  record: Data;
  onDone?: () => void;
}) {
  const { card } = useCapabilityScreens();
  // the pressed link with its input, taken from the record when pressed
  const [open, setOpen] = useState<{ link: CapabilityLink; arguments: Data; defaults: Data } | null>(null);
  const shown = links.filter((link) => card(link.name));
  if (shown.length === 0) return null;
  const openCard = open && card(open.link.name);
  return (
    <Stack direction="row" gap="tight" wrap="wrap">
      {shown.map((link) => (
        <Button key={link.name} variant="outline" onClick={() => setOpen({ link, ...linkInput(link, record) })}>
          {card(link.name)!.title}
        </Button>
      ))}
      {open && openCard ? (
        <Sheet
          open
          onOpenChange={(next) => (next ? undefined : setOpen(null))}
          title={openCard.title}
        >
          <CapabilityScreen
            name={open.link.name}
            heading={false}
            arguments={open.arguments}
            defaults={open.defaults}
            onDone={() => {
              setOpen(null);
              onDone?.();
            }}
          />
        </Sheet>
      ) : null}
    </Stack>
  );
}

/** The pages of a read read so far: its last answer, the rows of every page, the next page's cursor. */
interface ReadPages {
  result: Data;
  rows: readonly Data[];
  cursor: string | null;
}

/** What a read shows: its arguments and how many pages (« Load more » adds one). */
interface ReadRequest {
  args: Data;
  pages: number;
}

/** A read capability: what is left to ask, then its list or detail. */
function ReadScreen({ card, arguments: preset = NONE, defaults, actions = [], rowActions = [] }: ScreenProps) {
  const { t } = useTranslation(['ai', 'crud']);
  const { call } = useCapabilityScreens();
  const queryClient = useQueryClient();
  const readKey = useCapabilityReadKey();
  const rowsProperty = listProperty(card.outputSchema ?? NONE);
  const outputView = useMemo(() => capabilityView(card.name, card.outputSchema ?? NONE, 'output'), [card]);
  const rowsView = rowsProperty ? outputView.tables.find((table) => table.property === rowsProperty)!.view : null;
  const asks = hasInputToAsk(card.inputSchema, new Set(Object.keys(preset)));

  const [request, setRequest] = useState<ReadRequest | null>(() =>
    requiredFilled(card.inputSchema, preset) ? { args: preset, pages: 1 } : null
  );
  const [openRow, setOpenRow] = useState<number | null>(null);

  const keyOf = ({ args, pages }: ReadRequest) => [...readKey, card.name, args, pages];

  /**
   * Reads the given pages: the ones before from the cache (read again when stale: after a
   * write), then the last one after their cursor (`startAfter`). A detail is one page.
   */
  const readPages = async (current: ReadRequest): Promise<ReadPages> => {
    const before =
      current.pages > 1
        ? await queryClient.fetchQuery<ReadPages>({
            queryKey: keyOf({ args: current.args, pages: current.pages - 1 }),
            queryFn: () => readPages({ args: current.args, pages: current.pages - 1 }),
            // the pages already read stay until a write invalidates them
            staleTime: Infinity,
          })
        : null;
    if (before && before.cursor === null) return before;
    const answer: CapabilityResult = await call(
      card.name,
      before ? { ...current.args, startAfter: before.cursor } : current.args
    );
    if (answer.resultType !== 'complete' || 'isError' in answer || !isRecord(answer.structuredContent)) {
      throw new Error(`[ui] The read capability ${card.name} answered no record (${answer.resultType})`);
    }
    const content = answer.structuredContent;
    if (!rowsProperty) return { result: content, rows: [], cursor: null };
    const rows = content[rowsProperty];
    return {
      result: content,
      rows: [...(before?.rows ?? []), ...(Array.isArray(rows) ? rows.filter(isRecord) : [])],
      cursor: content.hasMore === true && typeof content.lastVisible === 'string' ? content.lastVisible : null,
    };
  };

  const read = useQuery<ReadPages>({
    queryKey: request ? keyOf(request) : [...readKey, card.name, null],
    // why: enabled only with a request
    queryFn: () => readPages(request!),
    enabled: request !== null,
    // other arguments or the next page: the current rows stay while they load
    placeholderData: (previous) => previous,
    // a screen shows the server's data now: read on every mount (the cached answer shows meanwhile)
    refetchOnMount: 'always',
  });

  // a failed « Load more »: the pages already read stay (cached by the failed read), the error with them
  const earlier =
    read.error && request && request.pages > 1
      ? queryClient.getQueryData<ReadPages>(keyOf({ args: request.args, pages: request.pages - 1 }))
      : undefined;
  const data = read.data ?? earlier;
  const result = data?.result ?? null;
  const rows = data?.rows ?? [];
  const record: Data = { ...preset, ...(rowsProperty ? {} : (result ?? {})) };
  const row = openRow === null ? null : rows[openRow];

  return (
    <Stack gap="medium">
      {read.isLoading ? <Spinner overlay /> : null}
      {card.description ? <Text variant="muted">{card.description}</Text> : null}
      <Links links={actions} record={record} />
      {asks ? (
        <InputForm
          card={card}
          preset={preset}
          defaults={defaults}
          submitText={t('chatbotAdmin.show')}
          onSubmit={async (next) => {
            setRequest({ args: next, pages: 1 });
          }}
        />
      ) : null}
      {read.error ? (
        <CrudLoadError error={read.error} entity={card.title} onRetry={() => read.refetch()} />
      ) : null}
      {result && rowsView ? (
        <Stack gap="medium">
          <RowsTable view={rowsView} rows={rows} onOpen={setOpenRow} />
          {data?.cursor && !read.error ? (
            <Stack direction="row">
              <Button
                variant="outline"
                loading={read.isFetching}
                onClick={() => setRequest((current) => current && { args: current.args, pages: current.pages + 1 })}
              >
                {t('chatbotAdmin.more')}
              </Button>
            </Stack>
          ) : null}
        </Stack>
      ) : null}
      {result && !rowsView ? <RecordView view={outputView} record={result} /> : null}
      {row ? (
        <Sheet
          open
          onOpenChange={(next) => (next ? undefined : setOpenRow(null))}
          title={card.title}
        >
          <Stack gap="large">
            <RecordView view={rowsView!} record={row} />
            <Links links={rowActions} record={{ ...preset, ...row }} onDone={() => setOpenRow(null)} />
          </Stack>
        </Sheet>
      ) : null}
    </Stack>
  );
}

/** A write capability: its form, one idempotency key per press, then its result. */
function WriteScreen({ card, arguments: preset = NONE, defaults, actions = [], onDone }: ScreenProps) {
  const { t } = useTranslation(['ai', 'crud']);
  const { call } = useCapabilityScreens();
  const queryClient = useQueryClient();
  const readKey = useCapabilityReadKey();
  const outputView = useMemo(() => capabilityView(card.name, card.outputSchema ?? NONE, 'output'), [card]);
  // The key of the last press, kept until a server answers: a retry is the same press
  const key = useRef<string | null>(null);
  const [done, setDone] = useState<{ record: Data | null; text: string } | null>(null);
  const write = useMutation<CapabilityResult, unknown, { args: Data; idempotencyKey: string }>({
    mutationFn: ({ args, idempotencyKey }) => call(card.name, args, idempotencyKey),
    // a repeated write is the server's to refuse (same key), never the client's to send
    retry: false,
    onSuccess: (answer) => {
      // a completed or queued write changes what the screens read: read them again
      if (answer.resultType === 'task' || (answer.resultType === 'complete' && !('isError' in answer))) {
        void queryClient.invalidateQueries({ queryKey: readKey });
      }
    },
  });

  const submit = async (args: Record<string, unknown>) => {
    setDone(null);
    key.current ??= generateUUID();
    let answer: CapabilityResult;
    try {
      answer = await write.mutateAsync({ args, idempotencyKey: key.current });
    } catch (error) {
      const code = serverCodeOf(error);
      // no server answered, or the first press still runs: the next press retries it
      if (code !== null && code !== AI_ERROR.IN_PROGRESS) key.current = null;
      throw new Error(t('chatbotAdmin.failed'));
    }
    key.current = null;
    if (answer.resultType === 'complete' && 'isError' in answer) {
      throw new Error(answer.issues.map((issue) => (issue.path ? `${issue.path}: ${issue.message}` : issue.message)).join('\n'));
    }
    if (answer.resultType === 'task') {
      setDone({ record: null, text: t('chatbot.task') });
    } else if (answer.resultType === 'complete') {
      const content = answer.structuredContent;
      setDone({ record: isRecord(content) ? content : null, text: card.doneText ?? t('chatbotAdmin.done') });
    } else {
      // a write asking the server's choices (`input_required`) is the chat's flow, not a screen's
      throw new Error(t('chatbotAdmin.failed'));
    }
    onDone?.();
  };

  return (
    <Stack gap="medium">
      {card.description ? <Text variant="muted">{card.description}</Text> : null}
      <Links links={actions} record={preset} />
      <InputForm card={card} preset={preset} defaults={defaults} submitText={card.title} onSubmit={submit} />
      {done ? (
        <Stack gap="medium">
          <Alert variant="success" title={done.text} />
          {done.record ? <RecordView view={outputView} record={done.record} /> : null}
        </Stack>
      ) : null}
    </Stack>
  );
}
