// Platform differences in keyboard handling and shortcut labels (macOS uses Cmd where
// Windows uses Ctrl, and its "delete" key sends Backspace).

export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** The shortcut modifier: Cmd on macOS, Ctrl elsewhere. Ctrl is still accepted on macOS. */
export const modKey = (e: KeyboardEvent | MouseEvent): boolean => e.ctrlKey || (isMac && e.metaKey);

/** Shortcut text for labels and tooltips: "Ctrl+Shift+S" reads "⇧⌘S" on macOS. */
export function keyLabel(text: string): string {
  if (!isMac) return text;
  return text.replace(/Ctrl\+Shift\+/g, '⇧⌘').replace(/Ctrl\+/g, '⌘');
}
