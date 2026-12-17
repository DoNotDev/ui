// packages/ui/src/crud/crudImports.ts

/**
 * @fileoverview Safe import hub for @donotdev/crud
 * @description Named imports of `@donotdev/crud`, re-exported. Named (not `import * as`):
 * a namespace import keeps the whole crud barrel, field editors included, in every first
 * load; a named import lets the bundler keep only what is used. When crud is not installed,
 * the bundler aliases it to an empty module (Next: `empty.cjs`; Vite: a stand-in exporting
 * `OPTIONAL_STAND_INS['@donotdev/crud']` as `undefined`, packages/core/config/utils/optionalStandIns.js) — every name is `undefined`.
 * This is immutable: the decision is made once at module load. Every name imported here
 * must be in `OPTIONAL_STAND_INS['@donotdev/crud']` (a unit test scans for it).
 *
 * Components import from here instead of directly from '@donotdev/crud'.
 * Type-only imports (`import type`) can still go directly to '@donotdev/crud'.
 *
 * @see useCrudSafe.ts — same pattern, proven in production
 * @version 0.2.0
 * @since 0.0.25
 * @author AMBROISE PARK Consulting
 */

import {
  useEntityForm,
  useFormStore,
  FormNavigationProvider,
  useFormError,
  useFieldConditions,
  useCrud,
  useCrudList,
  useCrudDoc,
  useCrudCardList,
  useEntityFavorites,
  useCrudFilters,
  useCrudPageSize,
  useEntityWorkflow,
  useReferenceResolver,
  useChildRows,
  useJoinedForm,
  DisplayFieldRenderer,
  FormFieldRenderer,
  UploadProvider,
  EntityFilters,
  CrudCard,
  DisplayThumbnail,
  translateFieldLabel,
  formatValue,
  translateLabel,
  applyFilters,
  applySearch,
  callerMay,
  preloadFieldEditorsOnIntent,
  useIdleAppFieldEditors,
} from '@donotdev/crud';

export { isCrudModuleAvailable } from './crudAvailable';

// --- Hooks ---
export { useEntityForm };
export { useFormStore };
/** Router placeholder for useEntityForm's leave-on-save (filled by UIProviders). */
export { FormNavigationProvider };
/** Subscribe to the existing submission error without duplicating form state. */
export { useFormError };
export { useFieldConditions };
export { useCrud };
export { useCrudList };
export { useCrudDoc };
export { useCrudCardList };
export { useEntityFavorites };
export { useCrudFilters };
export { useCrudPageSize };
export { useEntityWorkflow };
export { useReferenceResolver };
/** Child rows of a record, joined to the form open on it (EntityList with `parent`). */
export { useChildRows };
/** The edit form open on a parent record that its child rows join, or null. */
export { useJoinedForm };

// --- Components ---
export { DisplayFieldRenderer };
export { FormFieldRenderer };
export { UploadProvider };
export { EntityFilters };
export { CrudCard };
/** First-picture thumbnail (string, Picture or Picture[]): detail header image. */
export { DisplayThumbnail };

// --- Utils ---
export { translateFieldLabel };
export { formatValue };
export { translateLabel };
export { applyFilters };
export { applySearch };
export { callerMay };

// --- Field editors (lazy chunks, loaded ahead of the form) ---
/** Props for a control that opens a form on an entity: its editors start loading on intent. */
export { preloadFieldEditorsOnIntent };
/** Queue the editors of the app's entity field types for when the browser is idle. */
export { useIdleAppFieldEditors };
