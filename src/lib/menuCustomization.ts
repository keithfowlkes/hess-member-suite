/** Admin-chosen names and order for the side menu, saved in system_settings under MENU_CUSTOMIZATION_KEY. */
export const MENU_CUSTOMIZATION_KEY = 'menu_customization';
export const MAX_MENU_LABEL_LENGTH = 40;

export type MenuKind = 'admin' | 'member';

export interface MenuItemDefinition {
  id: string;
  title: string;
  /** Who sees the item when it is not shown to everyone using that menu. */
  note?: string;
}

/** Every item each menu can show, in its built-in order. Ids are permanent; titles are the built-in names. */
export const MENU_DEFAULTS: Record<MenuKind, MenuItemDefinition[]> = {
  admin: [
    { id: 'dashboard', title: 'Master Dashboard' },
    { id: 'members', title: 'Member Organizations' },
    { id: 'user-messages', title: 'User Messages' },
    { id: 'board', title: 'Board of Directors', note: 'Shown only to board members' },
    { id: 'analytics', title: 'Member Analytics' },
    { id: 'security', title: 'Member Security' },
    { id: 'surveys', title: 'Surveys' },
    { id: 'partners', title: 'Business Partners' },
    { id: 'fees', title: 'Membership Fees' },
    { id: 'profile', title: 'Organization Profile' },
    { id: 'settings', title: 'Settings' },
  ],
  member: [
    { id: 'dashboard', title: 'Dashboard' },
    { id: 'member-info', title: 'HESS Member Information' },
    { id: 'analytics', title: 'Member Analytics' },
    { id: 'security', title: 'Member Security' },
    { id: 'partners', title: 'Business Partners' },
    { id: 'map', title: 'Member Map' },
    { id: 'surveys', title: 'Surveys' },
    { id: 'invoices', title: 'My Invoices', note: 'Shown only when online payments are on' },
    { id: 'board', title: 'Board of Directors', note: 'Shown only to board members' },
  ],
};

export interface MenuSettings {
  order: string[];
  labels: Record<string, string>;
}
export type MenuCustomization = Record<MenuKind, MenuSettings>;

const emptySettings = (): MenuSettings => ({ order: [], labels: {} });

/** Reads the saved setting, ignoring anything malformed so a bad value can never break the menu. */
export function parseMenuCustomization(raw: string | null | undefined): MenuCustomization {
  const result: MenuCustomization = { admin: emptySettings(), member: emptySettings() };
  if (!raw) return result;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return result;
  }
  if (!parsed || typeof parsed !== 'object') return result;

  for (const kind of ['admin', 'member'] as MenuKind[]) {
    const saved = (parsed as Record<string, unknown>)[kind] as Partial<MenuSettings> | undefined;
    if (!saved || typeof saved !== 'object') continue;
    const known = new Set(MENU_DEFAULTS[kind].map((item) => item.id));
    if (Array.isArray(saved.order)) {
      result[kind].order = [...new Set(saved.order.filter((id): id is string => typeof id === 'string' && known.has(id)))];
    }
    if (saved.labels && typeof saved.labels === 'object') {
      for (const [id, label] of Object.entries(saved.labels)) {
        const clean = typeof label === 'string' ? label.trim().slice(0, MAX_MENU_LABEL_LENGTH) : '';
        if (known.has(id) && clean) result[kind].labels[id] = clean;
      }
    }
  }
  return result;
}

/**
 * Applies the saved order and names to a menu. Items without a saved position
 * (for example ones added to the portal later) follow in their built-in order;
 * a blank name falls back to the built-in title. No item is ever dropped.
 */
export function applyMenuCustomization<T extends { id: string; title: string }>(items: T[], settings: MenuSettings): T[] {
  const position = new Map(settings.order.map((id, index) => [id, index]));
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const pa = position.get(a.item.id);
      const pb = position.get(b.item.id);
      if (pa !== undefined && pb !== undefined) return pa - pb;
      if (pa !== undefined) return -1;
      if (pb !== undefined) return 1;
      return a.index - b.index;
    })
    .map(({ item }) => ({ ...item, title: settings.labels[item.id] || item.title }));
}

/** Builds the value to save from the editor's ordered rows; names equal to the built-in title are not stored. */
export function buildMenuSettings(kind: MenuKind, rows: Array<{ id: string; label: string }>): MenuSettings {
  const defaults = new Map(MENU_DEFAULTS[kind].map((item) => [item.id, item.title]));
  const labels: Record<string, string> = {};
  for (const row of rows) {
    const clean = row.label.trim().slice(0, MAX_MENU_LABEL_LENGTH);
    if (clean && clean !== defaults.get(row.id)) labels[row.id] = clean;
  }
  return { order: rows.map((row) => row.id), labels };
}
