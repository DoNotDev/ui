'use client';
// packages/ui/src/components/common/iconByName.tsx

/**
 * @fileoverview Lucide icon component from an icon name string
 * @description Resolves `"Sun"` / `"Gem"` to a renderable icon component without the
 * lucide-react namespace (which would put all ~1,600 icons in every bundle). Only icons
 * registered at build time resolve; the server renders them, nothing loads at runtime:
 * 1. Theme icons (`--theme-icon` in the app's CSS) come from the build-time registry
 *    `_DNDEV_CONFIG_.themes.icons` (named imports in the generated theme module).
 * 2. Route icons (`PageMeta.icon: <Home />`) come from the build-time registry
 *    `_DNDEV_CONFIG_.routes.icons` (named imports in the generated route module).
 * Any other name throws (no lazy loading, no placeholder, no fallback icon): pass the
 * component instead (`icon={Rocket}`, imported from `lucide-react`).
 * Internal to @donotdev/ui (not re-exported).
 *
 * @version 0.2.0
 * @since 0.3.2
 * @author AMBROISE PARK Consulting
 */

import type { LucideProps } from 'lucide-react';
import type { ComponentType } from 'react';

import { getDndevConfig } from '@donotdev/core';

/** A renderable Lucide-style icon component. */
export type NamedIconComponent = ComponentType<LucideProps>;

/**
 * Icon component for a registered Lucide icon name (`"Sun"`; quotes from a CSS value are
 * ignored).
 *
 * @param name - Lucide export name declared by a theme (`--theme-icon`) or a route (`PageMeta.icon`)
 * @returns The registered theme or route icon
 * @throws {Error} When the name is in neither build-time registry
 *
 * @version 0.2.0
 * @since 0.3.2
 * @author AMBROISE PARK Consulting
 */
export function iconByName(name: string): NamedIconComponent {
  const cleanName = name.replace(/['"]/g, '');
  const config = getDndevConfig();
  const registered =
    config?.themes?.icons?.[cleanName] ?? config?.routes?.icons?.[cleanName];
  if (registered) return registered;
  throw new Error(
    `[Icon] "${cleanName}" is not a registered icon name. Icon name strings resolve only for icons a theme (--theme-icon) or a route (PageMeta.icon) declares. Pass the component instead: icon={${cleanName}} with \`import { ${cleanName} } from 'lucide-react'\`.`
  );
}
