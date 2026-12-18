// packages/ui/src/components/layout/components/index.ts

/**
 * @fileoverview Layout Components Barrel Exports
 * @description Barrel exports for layout component modules
 *
 * @version 0.1.0
 * @since 0.0.1
 * @author AMBROISE PARK Consulting
 */

export { default as Announcement } from './Announcement';
export type { AnnouncementItem, AnnouncementProps } from './Announcement';
export { default as AppBranding } from './header/AppBranding';
export { default as AppIcon } from './header/AppIcon';
export { default as AppTitle } from './header/AppTitle';
export { default as Breadcrumbs } from './Breadcrumbs';
export { GameTitle } from './header/GameTitle';
export { default as CacheSettings } from './header/CacheSettings';
export { default as DropdownNavigation } from './DropdownNavigation';
export { default as FloatingLanguageSwitcher } from './FloatingLanguageSwitcher';
export { default as HeaderMenu } from './header/HeaderMenu';
export { default as HeaderPriorityMenu } from './header/HeaderPriorityMenu';
export type {
  HeaderPriorityItem,
  HeaderPriorityMenuProps,
} from './header/HeaderPriorityMenu';
export { default as HeaderNavigation } from './header/HeaderNavigation';
export { default as Notifications } from './Notifications';
export { default as SettingsMenu } from './header/SettingsMenu';
export { default as ThemeToggle } from './header/ThemeToggle';
export { FooterBranding } from '../../../internal/layout/components/footer/FooterBranding';
export { FooterCopyright } from '../../../internal/layout/components/footer/FooterCopyright';
export { FooterLegalLinks } from '../../../internal/layout/components/footer/FooterLegalLinks';
