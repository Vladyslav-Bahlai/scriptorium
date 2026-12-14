// Формат заметки: один файл .md = YAML-шапка + тело в Markdown.
// Этот же код позже будет использовать MCP-сервер, поэтому здесь нет зависимостей от React Native.
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';

export type ColorKey = 'parchment' | 'sage' | 'rose' | 'lavender' | 'sky' | 'peach' | 'mint' | 'ivory';
export type BackgroundKey = 'plain' | 'lines' | 'grid' | 'dots' | 'snow' | 'stars';
export type FontKey = 'book' | 'old' | 'hand' | 'plain';

export interface Note {
  id: string;
  title: string;
  body: string;
  created: string; // ISO
  updated: string; // ISO
  updatedBy: string;
  category: string | null;
  color: ColorKey;
  background: BackgroundKey;
  font: FontKey;
  pinned: boolean;
  locked: boolean;
  trashed: boolean;
  trashedAt: string | null;
  reminder: string | null;
  source: string | null;
  rev: number;
  /** Неизвестные поля шапки — сохраняются как есть (вперёд-совместимость). */
  extra: Record<string, unknown>;
}

export const DEFAULTS = {
  color: 'ivory' as ColorKey,
  background: 'plain' as BackgroundKey,
  font: 'book' as FontKey,
};

const KNOWN = [
  'id', 'title', 'created', 'updated', 'updatedBy', 'category', 'color', 'background', 'font',
  'pinned', 'locked', 'trashed', 'trashedAt', 'reminder', 'source', 'rev',
] as const;

const COLORS: ColorKey[] = ['parchment', 'sage', 'rose', 'lavender', 'sky', 'peach', 'mint', 'ivory'];
const BGS: BackgroundKey[] = ['plain', 'lines', 'grid', 'dots', 'snow', 'stars'];
const FONTS: FontKey[] = ['book', 'old', 'hand', 'plain'];

const pick = <T extends string>(v: unknown, allowed: T[], def: T): T =>
  typeof v === 'string' && (allowed as string[]).includes(v) ? (v as T) : def;

const str = (v: unknown): string | null => (v === null || v === undefined || v === '' ? null : String(v));

export function newNote(id: string, now: string, device: string, patch: Partial<Note> = {}): Note {
  return {
    id, title: '', body: '', created: now, updated: now, updatedBy: device, category: null,
    ...DEFAULTS, pinned: false, locked: false, trashed: false, trashedAt: null, reminder: null,
    source: null, rev: 1, extra: {}, ...patch,
  };
}

const FM = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

export function parseNote(md: string): Note {
  const m = md.match(FM);
  const head = (m ? parseYaml(m[1]) : {}) ?? {};
  const body = m ? md.slice(m[0].length) : md;
  if (typeof head !== 'object' || Array.isArray(head)) throw new Error('Шапка заметки не является объектом');
  const h = head as Record<string, unknown>;
  if (!h.id) throw new Error('В заметке нет id');
  const extra: Record<string, unknown> = {};
  for (const k of Object.keys(h)) if (!(KNOWN as readonly string[]).includes(k)) extra[k] = h[k];
  const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : String(v ?? ''));
  return {
    id: String(h.id),
    title: h.title == null ? '' : String(h.title),
    body,
    created: iso(h.created),
    updated: iso(h.updated ?? h.created),
    updatedBy: String(h.updatedBy ?? ''),
    category: str(h.category),
    color: pick(h.color, COLORS, DEFAULTS.color),
    background: pick(h.background, BGS, DEFAULTS.background),
    font: pick(h.font, FONTS, DEFAULTS.font),
    pinned: h.pinned === true,
    locked: h.locked === true,
    trashed: h.trashed === true,
    trashedAt: str(h.trashedAt === undefined ? null : iso(h.trashedAt)),
    reminder: str(h.reminder === undefined ? null : iso(h.reminder)),
    source: str(h.source),
    rev: Number(h.rev) || 1,
    extra,
  };
}

export function serializeNote(n: Note): string {
  const head: Record<string, unknown> = {
    id: n.id, title: n.title, created: n.created, updated: n.updated, updatedBy: n.updatedBy,
    category: n.category, color: n.color, background: n.background, font: n.font,
    pinned: n.pinned, locked: n.locked, trashed: n.trashed, trashedAt: n.trashedAt,
    reminder: n.reminder, source: n.source, rev: n.rev, ...n.extra,
  };
  // Строки дат держим строками (без автопревращения YAML в Date).
  const y = stringifyYaml(head, { lineWidth: 0 });
  return `---\n${y}---\n${n.body}`;
}
