// packages/ui/src/components/layout/components/header/headerMenuPanel.ts

/**
 * @fileoverview Header burger panel rules
 * @description Shared by HeaderMenu and HeaderPriorityMenu: when a click inside the burger panel
 * closes it.
 *
 * @version 0.1.0
 * @since 0.3.8
 * @author AMBROISE PARK Consulting
 */

import type { MouseEvent } from 'react';

/**
 * Whether a click inside the burger panel ends the interaction.
 *
 * The panel renders its own copy of the controls, so closing it unmounts any popup they opened.
 * It stays open for a popup trigger (`aria-expanded`: DropdownMenu, Dialog, Popover, Select
 * triggers) and for clicks inside a nested dialog, which is portaled outside the panel. Any other
 * click (a plain control, a nested menu choice) closes it, as a menu item does.
 */
export function endsInteraction({
  target,
  currentTarget,
}: MouseEvent<HTMLElement>): boolean {
  if (!(target instanceof Element) || target.closest('[aria-expanded]')) {
    return false;
  }
  if (currentTarget.contains(target)) return true;
  return !target.closest('[role="dialog"], [role="alertdialog"]');
}
