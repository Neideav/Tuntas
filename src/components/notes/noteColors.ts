export interface NoteColorOption {
  labelKey: string;
  hex: string;
  darkHex: string;
}

export const DEFAULT_NOTE_COLOR = '#ffffff';

export const NOTE_COLORS: readonly NoteColorOption[] = [
  { labelKey: 'notes.colors.white', hex: '#ffffff', darkHex: '#202020' },
  { labelKey: 'notes.colors.yellow', hex: '#fef9c3', darkHex: '#262317' },
  { labelKey: 'notes.colors.green', hex: '#dcfce7', darkHex: '#16261d' },
  { labelKey: 'notes.colors.blue', hex: '#e0f2fe', darkHex: '#15222e' },
  { labelKey: 'notes.colors.pink', hex: '#fce7f3', darkHex: '#2a1923' },
  { labelKey: 'notes.colors.purple', hex: '#f3e8ff', darkHex: '#22192d' },
  { labelKey: 'notes.colors.gray', hex: '#f1f5f9', darkHex: '#1d2024' },
] as const;

const COLOR_MAP = new Map<string, NoteColorOption>(
  NOTE_COLORS.map((c) => [c.hex.toLowerCase(), c])
);

/**
 * Normalize an arbitrary note color string safely.
 * Falls back to neutral default '#ffffff' if missing, malformed, or unsupported.
 */
export function normalizeNoteColor(rawColor: string | null | undefined): string {
  if (!rawColor || typeof rawColor !== 'string') return DEFAULT_NOTE_COLOR;
  const lower = rawColor.trim().toLowerCase();
  if (COLOR_MAP.has(lower)) {
    return lower;
  }
  return DEFAULT_NOTE_COLOR;
}

/**
 * Resolve theme-appropriate surface background style for notes cards and modal body.
 * Returns undefined for the default neutral color so standard CSS theme tokens apply.
 */
export function getNoteSurfaceBackground(
  rawColor: string | null | undefined,
  isDark: boolean
): string | undefined {
  const normalized = normalizeNoteColor(rawColor);
  if (normalized === DEFAULT_NOTE_COLOR) {
    return undefined;
  }
  const entry = COLOR_MAP.get(normalized);
  if (!entry) return undefined;
  return isDark ? entry.darkHex : entry.hex;
}
