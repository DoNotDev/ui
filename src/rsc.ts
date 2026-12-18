// packages/ui/src/rsc.ts

/**
 * @fileoverview UI package, React Server Components entry
 * @description `@donotdev/ui/rsc`: resolves only under the `react-server` export
 * condition (Next's RSC graph); anywhere else the import fails to resolve. Server
 * files (an app's `AppFrame`, server headers and footers) import it; `@donotdev/ui`
 * itself stays `index.ts` (client barrel) everywhere. Its modules import
 * `@donotdev/components` (the client barrel), so components they render are client
 * references; the server footer pieces (`footer/*.rsc.tsx`) import
 * `@donotdev/components/rsc` instead.
 *
 * Same exports as `index.ts`, without its `'use client'`: presentational modules
 * (PageContainer…) load as server components, and every interactive module keeps its
 * own per-file `'use client'`, so a server component that renders it gets a client
 * reference (an island). Values exported by a `'use client'` module (hooks, providers,
 * helpers) are client references here: calling them on the server throws, which is
 * the intended fail-loud.
 *
 * Server versions (same name, same HTML, config passed as props): the footer pieces
 * `FooterBranding`, `FooterCopyright`, `FooterLegalLinks` (`footer/*.rsc.tsx`), for
 * an app's server frame (`src/app/AppFrame.tsx`). Their explicit exports take
 * precedence over the client ones of `./components`.
 *
 * Explicit named re-exports, never `export *` at this level: with top-level stars a
 * server component importing ONE name (`import { Link } from '@donotdev/ui/rsc'`) made
 * Next 16 (Turbopack) ship every `'use client'` module reachable through the seven
 * barrels (CapabilityScreen, EntityList, EntityFormRenderer, react-hook-form…) in that
 * page's first-load JS (measured on shopkb home: 2.72 MB raw with stars, 2.57 MB with
 * named exports). Nested barrels may keep their `export *`. The list is the exact
 * export set of the seven barrels minus the shadowed footer names; the entries test
 * (`rsc-explicit-exports.test.ts`) fails on a star or on any missing or extra name.
 *
 * Keep in sync with `index.ts` (the entries test compares both export lists).
 *
 * @version 0.1.0
 * @since 0.3.2
 * @author AMBROISE PARK Consulting
 */

// ai
export {
  CapabilityScreen,
  CapabilityScreens,
  useCapabilityScreens,
} from './ai';
export type {
  CapabilityLink,
  CapabilityScreenProps,
  CapabilityScreensProps,
  CapabilityScreensValue,
} from './ai';

// components
export {
  Announcement,
  AppBranding,
  AppIcon,
  AppTitle,
  AuthHeader,
  AuthMenu,
  Breadcrumbs,
  CacheSettings,
  ConsentBanner,
  DropdownNavigation,
  FeatureCard,
  FeatureDisabled,
  FloatingLanguageSwitcher,
  GameContainer,
  GameFlow,
  GameTitle,
  HeaderMenu,
  HeaderNavigation,
  HeaderPriorityMenu,
  Icon,
  Notifications,
  PageConfig,
  PageContainer,
  RedirectOverlay,
  SettingsMenu,
  TechBento,
  ThemeToggle,
} from './components';
export type {
  AnnouncementItem,
  AnnouncementProps,
  AuthHeaderProps,
  AuthMenuProps,
  CTAButton,
  FeatureCardProps,
  GameContainerProps,
  GameFlowProps,
  HeaderPriorityItem,
  HeaderPriorityMenuProps,
  PageContainerVariant,
  ScreenRegistry,
  TechBentoProps,
} from './components';

// crud
export {
  CrudLoadError,
  EntityCardList,
  EntityDisplayRenderer,
  EntityFormRenderer,
  EntityList,
  EntityRecommendations,
  EntityWorkflow,
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  useFormField,
  useRecordBreadcrumb,
} from './crud';
export type {
  CrudLoadErrorProps,
  EntityCardListProps,
  EntityDisplayRendererProps,
  EntityFormRendererProps,
  EntityListProps,
  EntityRecommendationsProps,
  EntityWorkflowProps,
} from './crud';

// data/techLogos
export {
  techLogos,
} from './data/techLogos';
export type {
  TechKey,
  TechLogo,
} from './data/techLogos';

// routing
export {
  AuthGuard,
  AuthGuardFallback,
  AuthReturnTo,
  DnDevNavigationMenu,
  GoTo,
  GoToInput,
  GoToWrapper,
  Link,
  NotFoundDocument,
  NotFoundPage,
  SignedInRedirect,
  activeNavigationPath,
  createAuthConfig,
  useAuthState,
  useBack,
  useCanNavigate,
  useGoTo,
  useHasRole,
  useIsNotFoundDocument,
  useLocalizedPath,
  useLocation,
  useMatch,
  useNavigableRoutes,
  useNavigate,
  useNavigationItems,
  useNavigationRoute,
  useParams,
  usePrefetch,
  useQueryParams,
  useRedirectGuard,
  useRefresh,
  useRouteParam,
  useRoutePath,
  useSearchParams,
  useUrlLanguage,
  useUserRole,
  withAuth,
} from './routing';
export type {
  DnDevNavigationMenuProps,
  GoToProps,
  LinkProps,
  Navigate,
  NavigateFunction,
  NavigateOptions,
  NavigationItem,
  RedirectGuardOptions,
  RedirectGuardResult,
  SignedInRedirectProps,
} from './routing';

// styles
export {
  allLayoutClasses,
  cssVariables,
  layoutClasses,
  layoutUtilities,
  layoutVariables,
} from './styles';
export type {
  CssVariable,
} from './styles';

// utils
export {
  AssetResolver,
  ChatBot,
  PasswordResetCallback,
  buildProductJsonLd,
  deriveEntitySeo,
  isAuthAvailable,
  isBillingAvailable,
  isChatbotAvailable,
  isCrudAvailable,
  isFormStoreAvailable,
  isOAuthAvailable,
  resolveFaviconSet,
  resolveLogo,
  sanitizeSvg,
  tList,
  useAuthSafe,
  useAuthVisibility,
  useBillingVisibility,
  useCaller,
  useChatbotSafe,
  useCrudSafe,
  useFormStoreSafe,
  useOAuthSafe,
  useStripeBillingSafe,
} from './utils';
export type {
  AssetFormats,
  AuthVisibilityState,
  BillingAuthState,
  BillingVisibilityState,
  EntitySeo,
  EntitySeoRecord,
  FaviconSet,
} from './utils';

// Server footer pieces (shadow the client ones of `./components`)
export { FooterBranding } from './internal/layout/components/footer/FooterBranding.rsc';
export { FooterCopyright } from './internal/layout/components/footer/FooterCopyright.rsc';
export type { FooterCopyrightServerProps } from './internal/layout/components/footer/FooterCopyright.rsc';
export { FooterLegalLinks } from './internal/layout/components/footer/FooterLegalLinks.rsc';
export type { FooterLegalLinksServerProps } from './internal/layout/components/footer/FooterLegalLinks.rsc';
