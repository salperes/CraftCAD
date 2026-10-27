// Shares the clipboard between CraftCAD windows and tabs of the same origin through
// localStorage, so objects copied in one drawing can be pasted into another.

import type { ClipData } from '../core/clipboard.ts';

const KEY = 'craftcad.clipboard.v1';

function parse(json: string | null): ClipData | null {
  if (!json) return null;
  try {
    const c = JSON.parse(json) as ClipData;
    const ok = Array.isArray(c?.ents) && Array.isArray(c.layers) && Array.isArray(c.linetypes) && Array.isArray(c.blocks) &&
      typeof c.base?.x === 'number' && typeof c.base?.y === 'number';
    return ok ? c : null;
  } catch {
    return null;
  }
}

/** Publishes the clipboard to other windows; false when it does not fit in storage. */
export function shareClip(c: ClipData): boolean {
  try {
    localStorage.removeItem(KEY);
    localStorage.setItem(KEY, JSON.stringify(c));
    return true;
  } catch {
    return false;
  }
}

export function loadSharedClip(): ClipData | null {
  try { return parse(localStorage.getItem(KEY)); } catch { return null; }
}

/** Calls `cb` whenever another window copies something. */
export function watchSharedClip(cb: (c: ClipData) => void): void {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    const c = parse(e.newValue);
    if (c) cb(c);
  });
}
