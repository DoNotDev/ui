// packages/ui/src/crud/components/__tests__/EntityFormRenderer.test.tsx

import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { BaseSyntheticEvent, ReactNode } from 'react';
import { useForm, useFormContext } from 'react-hook-form';
import type { FieldErrors, UseFormHandleSubmit } from 'react-hook-form';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';

import { Sheet } from '@donotdev/components';
import type { AnyEntity } from '@donotdev/core';

import { FormNavigationProvider } from '../../../../../features/crud/src/forms/FormNavigation';
import { useEntityForm as useProductionEntityForm } from '../../../../../features/crud/src/forms/hooks/useEntityForm';
import { useFieldConditions } from '../../../../../features/crud/src/hooks/useFieldConditions';

import { useFormError, useFormStore } from '../../../../../features/crud/src/stores/FormStore';
import { translateFieldLabel } from '../../../../../features/crud/src/forms/utils/translateFieldLabel';

const state = vi.hoisted(() => ({
  errors: {} as FieldErrors,
  realHook: false,
  mountField: true,
  disabledField: false,
  hiddenField: false,
  translatedField: false,
  navigate: vi.fn(),
  reset: vi.fn(),
}));

const messages: Record<string, string> = {
  'form.error': 'Unable to save',
  'form.validationFailed': 'Please check this form',
  'form.submit': 'Save',
  'form.saved': 'Saved',
  'product.name': 'Product name',
  'company.cgvRequired': 'Accept the terms before continuing',
  'server.unavailable': 'Service unavailable. Please try again',
  'server.root': 'The server rejected this record',
};
const translate = (key: string, options?: Record<string, unknown>) =>
  key === 'form.fixFields'
    ? `Correct: ${options?.fields}`
    : key === 'crud:form.translatedLabel'
      ? `${String(options?.label)} (${String(options?.language)})`
      : messages[key] ?? key;

vi.mock('@donotdev/core', async (orig) => ({
  ...(await orig<object>()),
  useTranslation: () => ({ t: translate }),
}));
vi.mock('../../../routing', () => ({ useNavigate: () => state.navigate }));
vi.mock('../../../utils/useAuthSafe', () => ({
  useAuthSafe: (key: string) => (key === 'userRole' ? 'admin' : key === 'userTier' ? 'free' : null),
}));
vi.mock('../useRecordBreadcrumb', () => ({ useRecordBreadcrumb: () => {} }));
vi.mock('../../crudImports', () => ({
  isCrudModuleAvailable: true,
  DisplayFieldRenderer: ({ name, value }: { name: string; value: unknown }) => (
    <output data-testid={`display-${name}`}>{value === undefined ? '' : String(value)}</output>
  ),
  FormFieldRenderer: ({ name, config, t }: { name: string; config: { label: string; validation?: { required?: boolean } }; t: (key: string) => string }) => {
    const form = useFormContext();
    return state.mountField ? (
      <input aria-label={name} title={t(config.label)} required={config.validation?.required === true} type={state.hiddenField ? 'hidden' : 'text'} disabled={state.disabledField} {...form.register(name)} />
    ) : null;
  },
  UploadProvider: ({ children }: { children?: ReactNode }) => <>{children}</>,
  // Model only the orchestrator contract: the real RHF methods + real FormStore.
  // Submission failure must reach the store and rethrow BEFORE the DOM catches it.
  useEntityForm: (entity: AnyEntity, options: Parameters<typeof useProductionEntityForm>[1]) => {
    if (state.realHook) return useProductionEntityForm(entity, options);
    const formId = options?.formId ?? '';
    const form = useForm({
      defaultValues: { name: 'Retained draft' },
      mode: 'onBlur',
      shouldFocusError: false,
      resolver: async (values) => ({
        values: Object.keys(state.errors).length ? {} : values,
        errors: state.errors,
      }),
    });
    const status = useFormStore((store) => store.forms[formId]?.status ?? 'idle');
    // Like the hook: resolves onValid's result (undefined when not reached).
    const handleSubmit = ((onValid, onInvalid) => async (submitEvent?: BaseSyntheticEvent) => {
      let result: unknown;
      await form.handleSubmit(async (data, event) => {
        const store = useFormStore.getState();
        store.setSubmitting(formId);
        try {
          result = await onValid(data, event);
          state.reset();
          store.setSuccess(formId);
        } catch (error) {
          store.setError(formId, error instanceof Error ? error.message : String(error));
          throw error;
        }
      }, (errors, event) => {
        // Like the hook, focus a mounted actionable control, not a hidden ref.
        const target = event?.target;
        if (target instanceof HTMLFormElement) {
          for (const input of target.querySelectorAll<HTMLInputElement>('input:not([type="hidden"]):not(:disabled)')) {
            if (!errors[input.name] || input.getClientRects().length === 0) continue;
            input.focus();
            break;
          }
        }
        onInvalid?.(errors, event);
      })(submitEvent);
      return result;
    }) as UseFormHandleSubmit<{ name: string }>;
    return {
      ...form,
      handleSubmit,
      fields: [{
        name: 'name',
        config: { name: 'name', label: 'product.name', type: 'text', visibility: 'admin', validation: { required: state.translatedField }, i18n: state.translatedField },
        editable: true,
        written: true,
      }],
      formStatus: status,
      uploadProgress: 0,
      isDirty: false,
      hasUserInteracted: false,
      resetForm: state.reset,
    };
  },
  useFormStore,
  useFormError,
  translateFieldLabel,
  useFieldConditions,
}));

import { EntityFormRenderer } from '../EntityFormRenderer';
import { formAddressEntity, formProductEntity as entity, ledgerEntity, optionalFlagsEntity, requiredFlagsEntity, writableModesEntity } from '@dndev/test-entities';

const formId = 'test-product-form';
const PREVIEW = /visibility\.preview/;

beforeEach(() => {
  state.errors = {};
  state.realHook = false;
  state.mountField = true;
  state.disabledField = false;
  state.hiddenField = false;
  state.translatedField = false;
  vi.clearAllMocks();
  vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(() => {});
  // happy-dom has no layout. Model a mounted control with a visible rect.
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(() => ({
    length: 1,
    item: () => new DOMRect(),
    [Symbol.iterator]: function* () { yield new DOMRect(); },
  }));
});
afterEach(() => {
  cleanup();
  for (const id of Object.keys(useFormStore.getState().forms)) {
    useFormStore.getState().cleanup(id);
  }
  for (const key of Object.keys(useFormStore.getState().drafts)) {
    useFormStore.getState().clearDraft(key);
  }
  vi.restoreAllMocks();
});

function submit() {
  const form = document.getElementById(formId);
  if (!(form instanceof HTMLFormElement)) throw new Error('Missing test form');
  fireEvent.submit(form);
}

// hideVisibilityInfo must hide BOTH the field badges and the View-As selector.
describe('EntityFormRenderer View-As selector', () => {
  it('shows the View-As selector and badge to an admin by default', () => {
    render(<EntityFormRenderer entity={entity} operation="create" onSubmit={vi.fn()} />);
    expect(screen.queryByText(PREVIEW)).not.toBeNull();
    expect(screen.queryByText('Admin', { selector: 'span' })).not.toBeNull();
  });

  it('hides the selector and badge with hideVisibilityInfo', () => {
    render(<EntityFormRenderer entity={entity} operation="create" onSubmit={vi.fn()} hideVisibilityInfo />);
    expect(screen.queryByText(PREVIEW)).toBeNull();
    expect(screen.queryByText('Admin', { selector: 'span' })).toBeNull();
  });
});

// In the layout's main, a `bottom: 0` sticky row stopped at main's padding edge (the chat-launcher
// reserve), floating that far above the screen bottom with fields showing under it.
describe('EntityFormRenderer sticky button row', () => {
  it('sticks at the main offset (screen bottom), 0 outside main', () => {
    render(<EntityFormRenderer entity={entity} operation="create" onSubmit={vi.fn()} />);
    const row = screen.getByRole('button', { name: 'Save' }).parentElement;
    expect(row?.getAttribute('style')).toMatch(/position: sticky/);
    expect(row?.getAttribute('style')).toMatch(/bottom: var\(--main-sticky-block-end, 0px\)/);
  });

  // Stuck to the screen bottom, the row's end sat under the chat launcher (bottom-end Floating).
  it('keeps its buttons clear of a bottom Floating control (inline padding from main)', () => {
    render(<EntityFormRenderer entity={entity} operation="create" onSubmit={vi.fn()} />);
    const style = screen.getByRole('button', { name: 'Save' }).parentElement?.getAttribute('style');
    expect(style).toMatch(/padding-inline-end: var\(--main-sticky-inline-end, 0px\)/);
    expect(style).toMatch(/padding-inline-start: var\(--main-sticky-inline-start, 0px\)/);
  });
});

describe('EntityFormRenderer conditional required flags', () => {
  it.each([true, false])('overrides static required=%s in both live directions', async (required) => {
    state.realHook = true;
    const conditional = required ? requiredFlagsEntity : optionalFlagsEntity;
    render(<EntityFormRenderer entity={conditional} formId={formId} operation="create" onSubmit={vi.fn()} hideVisibilityInfo />);
    expect(screen.getByLabelText<HTMLInputElement>('name').required).toBe(false);
    fireEvent.change(screen.getByLabelText('toggle'), { target: { value: 'yes' } });
    await waitFor(() => expect(screen.getByLabelText<HTMLInputElement>('name').required).toBe(true));
    // Having other conditions must not erase the static flag.
    expect(screen.getByLabelText<HTMLInputElement>('static').required).toBe(true);
    fireEvent.change(screen.getByLabelText('toggle'), { target: { value: 'no' } });
    await waitFor(() => expect(screen.getByLabelText<HTMLInputElement>('name').required).toBe(false));
  });
});

describe('EntityFormRenderer error feedback', () => {
  it.each([false, true])('does not steal focus for blur validation (previous submit=%s)', async (previousSubmit) => {
    render(<>
      <input aria-label="Next control" />
      <EntityFormRenderer entity={entity} formId={formId} operation="create" onSubmit={vi.fn()} hideVisibilityInfo />
    </>);
    if (previousSubmit) {
      state.errors = { name: { type: 'required', message: 'Required' } };
      submit();
      await screen.findByRole('alert');
    }
    vi.mocked(HTMLElement.prototype.scrollIntoView).mockClear();
    state.errors = { name: { type: 'validate', message: 'Changed blur error' } };
    // A zero-rect control cannot accept orchestrator focus. Even then, ordinary
    // blur must not redirect the user's focus to the fallback summary.
    vi.spyOn(screen.getByLabelText('name'), 'getClientRects').mockReturnValue({ length: 0, item: () => null, [Symbol.iterator]: function* () {} });
    const next = screen.getByLabelText('Next control');
    next.focus();
    await act(async () => { fireEvent.blur(screen.getByLabelText('name')); });
    await screen.findByText('Correct: Product name');
    expect(document.activeElement).toBe(next);
    expect(HTMLElement.prototype.scrollIntoView).not.toHaveBeenCalled();
  });

  it('shows translated labels and lets a later mounted invalid field keep focus', async () => {
    state.errors = {
      unmounted: { type: 'required', message: 'Required' },
      name: { type: 'required', message: 'Required' },
    };
    const onSubmit = vi.fn();
    render(<EntityFormRenderer entity={entity} formId={formId} operation="create" onSubmit={onSubmit} t={translate} hideVisibilityInfo />);
    submit();
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Correct: unmounted, Product name')).toBeTruthy();
    expect(alert.closest('form')?.id).toBe(formId);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('textbox')));
    expect(HTMLElement.prototype.scrollIntoView).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it.each(['unmounted', 'disabled', 'hidden', 'zero-rect'] as const)('focuses and scrolls the summary in a Sheet for a %s invalid field', async (kind) => {
    state.errors = { name: { type: 'required', message: 'Required' } };
    state.mountField = kind !== 'unmounted';
    state.disabledField = kind === 'disabled';
    state.hiddenField = kind === 'hidden';
    render(
      <Sheet open title="Edit product" noSwipe>
        <EntityFormRenderer entity={entity} formId={formId} operation="create" onSubmit={vi.fn()} t={translate} hideVisibilityInfo />
      </Sheet>
    );
    if (kind === 'zero-rect') {
      vi.spyOn(screen.getByLabelText('name'), 'getClientRects').mockReturnValue({ length: 0, item: () => null, [Symbol.iterator]: function* () {} });
    }
    submit();
    const alert = await screen.findByRole('alert');
    await waitFor(() => expect(document.activeElement).toBe(alert.parentElement));
    expect(alert.closest('.dndev-sheet-body')).not.toBeNull();
    expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalledWith({ block: 'center', behavior: 'smooth' });
  });

  it('renders translated RHF root errors and focuses the summary', async () => {
    state.errors = { root: { server: { type: 'server', message: 'server.root' } } };
    render(<EntityFormRenderer entity={entity} formId={formId} operation="create" onSubmit={vi.fn()} t={translate} hideVisibilityInfo />);
    submit();
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('The server rejected this record')).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(alert.parentElement));
  });

  it('uses production orchestration for DOM rejection, persisted draft and successful retry inside a Sheet', async () => {
    state.realHook = true;
    const draftKey = `product-form-draft-${formId}`;
    const clearDraft = vi.spyOn(useFormStore.getState(), 'clearDraft');
    const success = vi.spyOn(useFormStore.getState(), 'setSuccess');
    const unhandled = vi.fn();
    window.addEventListener('unhandledrejection', unhandled);
    const onSubmit = vi.fn()
      .mockRejectedValueOnce(new Error(translate('company.cgvRequired')))
      .mockRejectedValueOnce(new Error('server.unavailable'))
      .mockResolvedValueOnce(undefined);
    try {
      render(
        <FormNavigationProvider value={{ navigate: state.navigate, currentPath: () => '/products/new', parentPath: () => '/products' }}>
          <Sheet open title="Edit product" noSwipe>
            <EntityFormRenderer entity={entity} formId={formId} operation="create" onSubmit={onSubmit} t={translate} successPath="/saved" hideVisibilityInfo />
          </Sheet>
        </FormNavigationProvider>
      );
      fireEvent.change(screen.getByLabelText('name'), { target: { value: 'Keep this value' } });
      await waitFor(() => expect(useFormStore.getState().loadDraft(draftKey)?.data.name).toBe('Keep this value'), { timeout: 4000 });
      submit();
      await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
      const alert = await screen.findByRole('alert');
      expect(within(alert).getByText('Accept the terms before continuing')).toBeTruthy();
      expect(useFormStore.getState().getError(formId)).toBe('Accept the terms before continuing');
      expect(useFormStore.getState().getStatus(formId)).toBe('error');
      expect(clearDraft).not.toHaveBeenCalled();
      expect(success).not.toHaveBeenCalled();
      expect(screen.queryByText('Saved')).toBeNull();
      expect(useFormStore.getState().getIsDirty(formId)).toBe(true);
      expect(useFormStore.getState().loadDraft(draftKey)?.data.name).toBe('Keep this value');
      // Left optimistically, then returned to the form on rejection.
      expect(state.navigate.mock.calls).toEqual([['/saved'], ['/products/new']]);
      expect(screen.getByLabelText<HTMLInputElement>('name').value).toBe('Keep this value');
      await waitFor(() => expect(document.activeElement).toBe(alert.parentElement));
      expect(alert.closest('.dndev-sheet-body')).not.toBeNull();

      submit();
      expect(await screen.findByText('Service unavailable. Please try again')).toBeTruthy();
      expect(screen.queryByText('Accept the terms before continuing')).toBeNull();
      expect(clearDraft).not.toHaveBeenCalled();
      expect(success).not.toHaveBeenCalled();
      expect(useFormStore.getState().loadDraft(draftKey)?.data.name).toBe('Keep this value');
      submit();
      await waitFor(() => expect(useFormStore.getState().getStatus(formId)).toBe('success'));
      expect(screen.queryByRole('alert')).toBeNull();
      expect(clearDraft).toHaveBeenCalledWith(draftKey);
      expect(success).toHaveBeenCalledOnce();
      expect(useFormStore.getState().loadDraft(draftKey)).toBeNull();
      expect(screen.getByRole('button', { name: 'Saved' })).toBeTruthy();
      expect(state.navigate).toHaveBeenLastCalledWith('/saved');
      expect(onSubmit).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'Keep this value' }));
      // Flush remaining event microtasks; Vitest also fails on unhandled rejections.
      await act(async () => {});
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener('unhandledrejection', unhandled);
    }
  });

  it('does not consult or focus invalid controls belonging to another form', async () => {
    state.mountField = false;
    state.errors = { name: { type: 'required', message: 'Required' } };
    render(<>
      <form><input name="name" aria-invalid="true" aria-label="Other name" /></form>
      <EntityFormRenderer entity={entity} formId={formId} operation="create" onSubmit={vi.fn()} t={translate} hideVisibilityInfo />
    </>);
    submit();
    const alert = await screen.findByRole('alert');
    await waitFor(() => expect(document.activeElement).toBe(alert.parentElement));
  });
});

// Regression (design 3.6): read-only fields the form does not write are not in form
// state; they display from form.record. Computed fields display from form state.
describe('EntityFormRenderer read-only display', () => {
  const ledger = ledgerEntity;

  it('shows editable: false fields from the stored row, computed from form state, never technical fields', () => {
    state.realHook = true;
    render(
      <EntityFormRenderer
        entity={ledger}
        formId="ledger-display"
        operation="edit"
        defaultValues={{ id: 'l1', name: 'N', code: 'C-1', total: 5, status: 'available', createdAt: '2026-11-17' }}
        onSubmit={vi.fn()}
        t={translate}
        hideVisibilityInfo
      />
    );
    expect(screen.getByTestId('display-code').textContent).toBe('C-1');
    expect(screen.getByTestId('display-total').textContent).toBe('5');
    // Technical (S29c): internal values are not form content, not even read-only
    expect(screen.queryByTestId('display-createdAt')).toBeNull();
  });

  it('keeps a technical field the role may edit as an input, never the read-only ones', () => {
    state.realHook = true;
    render(
      <EntityFormRenderer
        entity={writableModesEntity}
        formId="audit-display"
        operation="edit"
        defaultValues={{ id: 'w1', title: 'T', audit: 'checked', companyId: 'c1', status: 'available' }}
        onSubmit={vi.fn()}
        hideVisibilityInfo
      />
    );
    expect(screen.getByLabelText('audit')).toBeTruthy();
    expect(screen.queryByTestId('display-companyId')).toBeNull();
    expect(screen.queryByTestId('display-id')).toBeNull();
  });
});

const address = { id: 'a1', userId: 'u1', company: 'Salon', line1: '49 rue de Ponthieu', remote: 'no', postalCode: '75008', city: 'Paris' };

function renderAddress(props: Partial<Parameters<typeof EntityFormRenderer>[0]> = {}) {
  state.realHook = true;
  return render(
    <EntityFormRenderer
      entity={formAddressEntity}
      formId="address-form"
      operation="edit"
      defaultValues={address}
      onSubmit={vi.fn()}
      hideVisibilityInfo
      {...props}
    />
  );
}

// S29c: forms ran 1330px wide; postal code and city could not share a line.
describe('EntityFormRenderer layout', () => {
  it('keeps every item at the readable width (fields, buttons)', () => {
    renderAddress();
    expect(screen.getByLabelText('company').parentElement?.getAttribute('style')).toMatch(/max-inline-size: var\(--content-width-narrow\)/);
    expect(screen.getByRole('button', { name: 'Save' }).parentElement?.getAttribute('style')).toMatch(/max-inline-size: var\(--content-width-narrow\)/);
    expect(screen.queryByTestId('display-userId')).toBeNull();
  });

  it('puts the fields of a row on one line, in their grow shares, stacked on phones', () => {
    renderAddress();
    const line = screen.getByLabelText('postalCode').closest('.dndev-grid-component');
    expect(line).not.toBeNull();
    expect(line!.contains(screen.getByLabelText('city'))).toBe(true);
    expect(line!.contains(screen.getByLabelText('line1'))).toBe(false);
    const style = line!.getAttribute('style') ?? '';
    expect(style).toMatch(/--grid-tpl-mobile: 1fr/);
    expect(style).toMatch(/--grid-tpl-tablet: minmax\(0, 1fr\) minmax\(0, 2fr\)/);
  });

  it('gives the line to the field left when a condition hides the other', async () => {
    renderAddress();
    fireEvent.change(screen.getByLabelText('remote'), { target: { value: 'yes' } });
    await waitFor(() => expect(screen.queryByLabelText('city')).toBeNull());
    expect(screen.getByLabelText('postalCode').closest('.dndev-grid-component')).toBeNull();
  });

  it('renders only the listed fields, in their order, skipping the ones a form never renders', () => {
    renderAddress({ fields: ['line1', 'company', 'userId'] });
    const inputs = screen.getAllByRole('textbox').map((input) => input.getAttribute('aria-label'));
    expect(inputs).toEqual(['line1', 'company']);
  });

  it('throws on a listed field the entity does not declare', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderAddress({ fields: ['company', 'nope'] })).toThrow(/fields lists 'nope'/);
  });

  it('keeps the buttons in place without the sticky bar (stickyActions={false})', () => {
    renderAddress({ stickyActions: false });
    const style = screen.getByRole('button', { name: 'Save' }).parentElement?.getAttribute('style') ?? '';
    expect(style).not.toMatch(/sticky/);
    expect(style).not.toMatch(/background/);
    expect(style).toMatch(/max-inline-size: var\(--content-width-narrow\)/);
  });
});

describe('EntityFormRenderer onSaved', () => {
  it('runs once the save succeeded', async () => {
    const onSaved = vi.fn();
    render(<EntityFormRenderer entity={entity} formId={formId} operation="create" onSubmit={vi.fn(async () => {})} onSaved={onSaved} hideVisibilityInfo />);
    submit();
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  });

  it('does not run when the save rejects or the form is invalid', async () => {
    const onSaved = vi.fn();
    const onSubmit = vi.fn(async () => { throw new Error('server.unavailable'); });
    render(<EntityFormRenderer entity={entity} formId={formId} operation="create" onSubmit={onSubmit} onSaved={onSaved} t={translate} hideVisibilityInfo />);
    submit();
    await screen.findByText('Service unavailable. Please try again');
    state.errors = { name: { type: 'required', message: 'Required' } };
    submit();
    await screen.findByText('Correct: Product name');
    expect(onSaved).not.toHaveBeenCalled();
  });
});

// A translated field (i18n: true) is edited in every app language.
describe('EntityFormRenderer translated field', () => {
  const previousConfig = globalThis._DNDEV_CONFIG_;
  beforeEach(() => {
    // why: only the i18n keys getLanguageRouting reads
    globalThis._DNDEV_CONFIG_ = {
      i18n: { languages: ['en', 'fr'], fallback: 'fr', eager: [], mapping: {} },
    } as unknown as typeof globalThis._DNDEV_CONFIG_;
  });
  afterEach(() => {
    globalThis._DNDEV_CONFIG_ = previousConfig;
  });

  it('shows one input per language, labelled with it, translations optional, all submitted', async () => {
    state.translatedField = true;
    const onSubmit = vi.fn();
    render(<EntityFormRenderer entity={entity} formId={formId} operation="create" onSubmit={onSubmit} t={translate} hideVisibilityInfo />);
    const fr = screen.getByLabelText('name');
    const en = screen.getByLabelText('nameI18n.en');
    expect(fr.title).toBe('Product name (Français)');
    expect(en.title).toBe('Product name (English)');
    expect((fr as HTMLInputElement).required).toBe(true);
    expect((en as HTMLInputElement).required).toBe(false);
    fireEvent.change(en, { target: { value: 'Golden Weave' } });
    submit();
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0]![0]).toMatchObject({ name: 'Retained draft', nameI18n: { en: 'Golden Weave' } });
  });

  it('keeps one input for an untranslated field', () => {
    render(<EntityFormRenderer entity={entity} formId={formId} operation="create" onSubmit={vi.fn()} t={translate} hideVisibilityInfo />);
    expect(screen.getByLabelText('name').title).toBe('Product name');
    expect(screen.queryByLabelText('nameI18n.en')).toBeNull();
  });
});
