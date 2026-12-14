// Мелкие утилиты: id, поиск, даты по-русски.

const ULID_CHARS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** ULID: 10 символов времени + 16 случайных. Сортируется по времени создания. */
export function ulid(now = Date.now(), rnd: () => number = Math.random): string {
  let t = now;
  let time = '';
  for (let i = 0; i < 10; i++) {
    time = ULID_CHARS[t % 32] + time;
    t = Math.floor(t / 32);
  }
  let r = '';
  for (let i = 0; i < 16; i++) r += ULID_CHARS[Math.floor(rnd() * 32)];
  return time + r;
}

/** Нормализация для поиска: регистр и «ё». */
export const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е');

export function matches(hay: string, query: string): boolean {
  const q = norm(query).trim();
  if (!q) return true;
  const h = norm(hay);
  return q.split(/\s+/).every((w) => h.includes(w));
}

/** Фрагмент вокруг первого совпадения: [до, совпадение, после]. */
export function snippet(text: string, query: string, radius = 40): [string, string, string] | null {
  const w = norm(query).trim().split(/\s+/)[0];
  if (!w) return null;
  const i = norm(text).indexOf(w);
  if (i < 0) return null;
  const a = Math.max(0, i - radius);
  const b = Math.min(text.length, i + w.length + radius);
  return [(a > 0 ? '…' : '') + text.slice(a, i), text.slice(i, i + w.length), text.slice(i + w.length, b) + (b < text.length ? '…' : '')];
}

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export function humanDate(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const diff = Math.round((dayStart(now) - dayStart(d)) / 86400000);
  if (diff === 0) return 'сегодня';
  if (diff === 1) return 'вчера';
  const base = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return d.getFullYear() === now.getFullYear() ? base : `${base} ${d.getFullYear()}`;
}

export function fullDate(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${hh}:${mm}`;
}

/** Раскладка карточек в две колонки по примерной высоте (кладём в более короткую). */
export function splitColumns<T>(items: T[], height: (t: T) => number): [T[], T[]] {
  const cols: [T[], T[]] = [[], []];
  const h = [0, 0];
  for (const it of items) {
    const c = h[0] <= h[1] ? 0 : 1;
    cols[c].push(it);
    h[c] += height(it);
  }
  return cols;
}
