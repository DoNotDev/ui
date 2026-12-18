# UI Components Reference

**Check JSDoc in your IDE** - Hover over any component import to see props, types, and examples.

**Import from:** `@donotdev/ui` (layout/composition components)

---

## Layout Components

- **PageContainer** - Page wrapper with width constraints, spacing, and density system.
- **GameContainer** - Game preset container with fixed header/footer layout.
- **GameFlow** - Game flow component for step-by-step game interfaces.

---

## Layout Sub-Components

- **AppBranding** - App branding display with logo and name.
- **AppIcon** - App icon component.
- **AppTitle** - App title display component.
- **GameTitle** - Game title component for game preset.
- **Breadcrumbs** - Breadcrumb navigation component. Auto-generated from the route, or `items` (`{ label, href? }`, the last one is the current page, not a link), `showHome`. Wraps on narrow screens; flush with the content edge in page content (the layout's breadcrumb bar insets it).
- **HeaderNavigation** - Header navigation menu component. `path`: one route as a single link (label from the page's `<namespace>:title`, icon from its PageMeta, active on the route and its child routes, nothing rendered if the user may not see it); with `badge` (a count, `0` = none) the count shows on the icon and is added to the link's accessible name ("Orders (3)"). `badge` `true` shows the accent dot instead (no number, no width: "something new here"), and the name gets the `navigation.new` string ("Brands (New)"). Works in a header row or a sidebar: active is an `--accent` underline in the header and its burger panel, the fill elsewhere (sidebar, dropdowns).
- **DropdownNavigation** - Dropdown navigation menu.
- **HeaderMenu** - Header controls inline from 1024px up, behind a hamburger below (CSS switch, no hydration swap). Popups inside it (DropdownMenu, Dialog) work from the burger panel.
- **HeaderPriorityMenu** - Header controls in priority order (Priority+): `pinned` (always in the row, e.g. the cart), then `items` (`{ key, node, mark? }[]`) as many as fit, the rest in a burger with `menu` (always in the burger). Without `menu` there is no burger while every item fits (owner 2026-12-01): put controls that should stay in the row when there is room (language, sign-out) last in `items`. Works at every width; the server HTML already shows the items that fit (wrapping clipped row), no jump on hydration. `equalWidth`: every item in the row as wide as the widest, its control filling it (applied once the browser has measured). `mark` on an item (one that shows the `badge` dot): while it sits in the burger, the burger button shows the same dot and its accessible name adds `navigation.new`; no width change, and none before the browser has measured (every item is in the row). Place it last in the header row.
- **SettingsMenu** - Settings menu component.
- **ThemeToggle** - Theme toggle button component.
- **CacheSettings** - Cache settings component.
- **Announcement** - Site-wide messages (a shipping pause, a sale, maintenance) floating under the header, in the layout's `announcement` slot. `items: { id, message, icon?, variant? }[]` (`AnnouncementItem`; `variant` colours the card as a floating surface, e.g. `accent`). Takes no space (no layout shift), renders nothing on the server. Each message is dismissible and shrinks to a round button showing its icon, which opens it again. Dismissals live in the theme store (`useLayout('dismissedAnnouncements')`, `dismissAnnouncement(id)`, `restoreAnnouncement(id)`; persisted in the browser), so an app with its own look reuses them. Labels: `dndev` keys `announcement.label` / `.dismiss` / `.show`.
- **Notifications** - Notifications component.
- **FloatingLanguageSwitcher** - Floating language selector component.

---

## Auth Components

- **AuthHeader** - Header component with authentication UI (sign in/out, user menu).
- **AuthMenu** - Authentication menu component.

---

## Helpers

- **tList(t, key, count, icon?, size?)** - Translated array as List. Default: CheckCircle icon. Pass `null` for no icon (use with emoji labels).

---

## Common Components

- **FeatureDisabled** - Component shown when features are disabled.
- **Icon** - Icon component wrapper. `icon`: Lucide component (`{Rocket}`, static), emoji, ReactNode, or Lucide name string (`"Gem"`): only icons a theme (`--theme-icon`) or a route (`PageMeta.icon`) declares resolve, from the build-time registry (server-rendered, nothing loads at runtime); any other name throws, pass the component instead (`icon={Rocket}`).
- **FeatureCard** - Feature showcase card component.
- **TechBento** - Tech stack showcase component.

---

## Routing Components

- **Link** - Platform-agnostic link component (works in Vite + Next.js). Internal paths render `next/link` on Next.js (route prefetch by default, in full for signed-in visitors; `prefetch={false}` disables it) and a react-router `<a href>` on Vite. `preserveScroll` keeps the scroll position. See ROUTING.md.
- **AuthGuard** - Route guard component for protected routes.
- **AuthGuardFallback** - Fallback component for auth-guarded routes.
- **GoTo** - Programmatic navigation component.
- **GoToWrapper** - Wrapper for GoTo navigation.
- **GoToInput** - Input component for GoTo navigation.
- **GoToDialog** - Dialog for GoTo navigation.
- **DnDevNavigationMenu** - Framework navigation menu component.
- **NotFoundPage** - 404 page component.

---

## Routing Hooks

- **useNavigate** - Navigate to routes programmatically.
- **useBack** - `useBack(fallback = '/')`: back to the previous page when it is a page of this app, otherwise to `fallback` (direct landing: link from elsewhere, typed URL, new tab). Never leaves the app. Same as `navigate('back', { fallback })`.
- **useRefresh** - Refresh current route.
- **usePrefetch** - Prefetch route data.
- **useLocation** - Get current location (reads the query string).
- **useRoutePath** - Current route path only (safe in cached Next pages).
- **useParams** - Get route parameters.
- **useSearchParams** - Get URL search parameters. Returns `URLSearchParams` directly (NOT a tuple). Use `.get('key')` to read values.
- **useMatch** - Match current route pattern.
- **useQueryParams** - Get and set query parameters.
- **useRedirectGuard** - Guard against redirects.
- **useNavigation** - Navigation state and methods.
- **useGoTo** - GoTo navigation hook.
- **useRouteDiscovery** - Route discovery hook.

---

## Cookie Consent

- **CookieConsent** - Cookie consent management component.
- **ConsentBanner** - Cookie consent banner component. Renders nothing when the app sets only strictly necessary cookies (`features.requiredCookies` has no `functional`/`analytics`/`marketing`); the `#cookie-settings` footer link is then hidden too.

---

## Platform-Specific Providers

- **ViteAppProviders** - App providers for Vite (import from `@donotdev/ui/vite`).
- **NextJsAppProviders** - App providers for Next.js (import from `@donotdev/ui/next`).

---

## CRUD Display Components (from @donotdev/ui)

- **DisplayFieldRenderer** - Renders read-only field displays.
- **EntityDisplayRenderer** - Detail page of one record: header (thumbnail, record name, status badge, Edit / Delete for viewers with the entity's update / delete role; `basePath`, `hideActions`), fields in a label | value grid grouped by `field.group`, references by label, empty fields as "—".
- **TextFieldDisplay** - Text field display component.
- **BadgeFieldDisplay** - Badge field display component.
- **AvatarFieldDisplay** - Avatar field display component.
- **LinkFieldDisplay** - Link field display component.
- **DateFieldDisplay** - Date field display component.
- **NumberFieldDisplay** - Number field display component.
- **PhoneNumberDisplay** - Phone number display component.
- **TextAreaDisplay** - Textarea display component.
- **CheckboxFieldDisplay** - Checkbox display component.
- **DropdownDisplay** - Dropdown display component.
- **MultiDropdownDisplay** - Multi-select dropdown display component.
- **MultiInputTextFieldDisplay** - Multi-input text field display component.
- **RadioFieldDisplay** - Radio field display component.
- **RangeFieldDisplay** - Range field display component.
- **FileFieldDisplay** - File field display component.
- **ImageFieldDisplay** - Image field display component.
- **GeoPointFieldDisplay** - GeoPoint field display component.
- **MapFieldDisplay** - Map field display component.
- **ReferenceFieldDisplay** - Reference field display component.
- **TimestampFieldDisplay** - Timestamp field display component.
- **HiddenFieldDisplay** - Hidden field display component.
- **ButtonFieldDisplay** - Button field display component.

---

**For MVP:** Only `PageContainer` is needed. All other components are optional.

**All props documented in JSDoc** - Hover in IDE for complete reference.
