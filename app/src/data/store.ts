// Состояние приложения в памяти + запись в SQLite.
// Правило надёжности: каждая правка попадает в базу не позже чем через SAVE_DELAY мс,
// а при уходе приложения в фон/закрытии редактора — немедленно (flushAll).
import { newNote, type Note } from '../note-format';
import { ulid } from '../text';
import * as repo from './repo';
import type { Category, Sql } from './repo';

export const SAVE_DELAY = 300;

type Listener = () => void;

export class Store {
  private notes = new Map<string, Note>();
  private cats: Category[] = [];
  private pending = new Map<string, ReturnType<typeof setTimeout>>();
  private listeners = new Set<Listener>();
  version = 0;

  constructor(private db: Sql, private device: string, private now: () => Date = () => new Date()) {
    repo.migrate(db);
    repo.purgeTrash(db, this.now());
    for (const n of repo.listNotes(db)) this.notes.set(n.id, n);
    this.cats = repo.listCategories(db);
  }

  subscribe = (l: Listener) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };
  getVersion = () => this.version;
  private emit() {
    this.version++;
    this.listeners.forEach((l) => l());
  }

  all(): Note[] {
    return [...this.notes.values()].sort((a, b) => b.updated.localeCompare(a.updated));
  }
  get(id: string) {
    return this.notes.get(id);
  }
  categories() {
    return this.cats;
  }

  create(patch: Partial<Note> = {}): Note {
    const iso = this.now().toISOString();
    const n = newNote(ulid(this.now().getTime()), iso, this.device, patch);
    this.notes.set(n.id, n);
    repo.saveNote(this.db, n); // новая заметка — сразу в базу
    this.emit();
    return n;
  }

  /** Правка заметки. touch=false — не менять дату (например, закрепление). */
  update(id: string, patch: Partial<Note>, opts: { touch?: boolean; immediate?: boolean } = {}) {
    const cur = this.notes.get(id);
    if (!cur) return;
    const next: Note = {
      ...cur, ...patch,
      updated: opts.touch === false ? cur.updated : this.now().toISOString(),
      updatedBy: this.device,
      rev: cur.rev + 1,
    };
    this.notes.set(id, next);
    this.schedule(id, opts.immediate);
    this.emit();
  }

  private schedule(id: string, immediate?: boolean) {
    const t = this.pending.get(id);
    if (t) clearTimeout(t);
    if (immediate) return this.flush(id);
    this.pending.set(id, setTimeout(() => this.flush(id), SAVE_DELAY));
  }

  flush(id: string) {
    const t = this.pending.get(id);
    if (t) clearTimeout(t);
    this.pending.delete(id);
    const n = this.notes.get(id);
    if (n) repo.saveNote(this.db, n);
  }

  flushAll() {
    for (const id of [...this.pending.keys()]) this.flush(id);
  }

  hasPending() {
    return this.pending.size > 0;
  }

  /** Пустую заметку без текста не храним (открыли «+» и сразу вышли). */
  dropIfEmpty(id: string) {
    const n = this.notes.get(id);
    if (n && !n.title.trim() && !n.body.trim()) this.deleteForever(id);
  }

  trash(id: string) {
    this.update(id, { trashed: true, trashedAt: this.now().toISOString(), pinned: false }, { touch: false, immediate: true });
  }
  restore(id: string) {
    this.update(id, { trashed: false, trashedAt: null }, { touch: false, immediate: true });
  }
  deleteForever(id: string) {
    const t = this.pending.get(id);
    if (t) clearTimeout(t);
    this.pending.delete(id);
    this.notes.delete(id);
    repo.deleteNote(this.db, id);
    this.emit();
  }
  emptyTrash() {
    for (const n of this.all()) if (n.trashed) this.deleteForever(n.id);
  }

  // ---------- для синхронизации ----------
  /** Записать пришедшую из Drive версию как есть (без изменения rev/даты). */
  putRemote(n: Note) {
    const t = this.pending.get(n.id);
    if (t) clearTimeout(t);
    this.pending.delete(n.id);
    this.notes.set(n.id, n);
    repo.saveNote(this.db, n);
    this.emit();
  }
  /** Удалена в Drive: убрать локально без «надгробия» (чтобы не удалять в Drive повторно). */
  removeRemote(id: string) {
    const t = this.pending.get(id);
    if (t) clearTimeout(t);
    this.pending.delete(id);
    this.notes.delete(id);
    this.db.run(`DELETE FROM notes WHERE id=?`, [id]);
    this.emit();
  }
  /** Копия заметки с новым id (проигравшая сторона конфликта). */
  createCopy(src: Note, title: string): Note {
    const { id: _id, rev: _rev, created: _c, ...rest } = src;
    return this.create({ ...rest, title, pinned: false });
  }

  addCategory(name: string, color: string): Category {
    const c: Category = { id: ulid(this.now().getTime()), name: name.trim(), color, ord: this.cats.length + 1 };
    repo.saveCategory(this.db, c);
    this.cats = repo.listCategories(this.db);
    this.emit();
    return c;
  }
  removeCategory(id: string) {
    repo.deleteCategory(this.db, id);
    this.cats = repo.listCategories(this.db);
    for (const n of this.notes.values()) if (n.category === id) this.notes.set(n.id, { ...n, category: null });
    this.emit();
  }
}
