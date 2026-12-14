import { describe, it, expect } from 'vitest';
import { newNote, parseNote, serializeNote } from '../src/note-format';
import { parseBlocks, serializeBlocks, previewText, checkItems } from '../src/note-format/blocks';

const base = () => newNote('01JF3K9Q2V7X8M4N5P6R7S8T9U', '2026-12-14T10:00:00.000Z', 'test');

describe('формат заметки .md', () => {
  it('круговой тест без потерь: кириллица, ё, эмодзи, пустые строки, --- в тексте', () => {
    const n = { ...base(), title: 'Ёлка: правила 🎄', body: 'Первый ярус\n\n---\nвторой — «ёлочный»\n- [x] гирлянда\n- [ ] звезда\n\n', pinned: true, color: 'sage' as const, category: 'home' };
    const back = parseNote(serializeNote(n));
    expect(back).toEqual(n);
  });
  it('неизвестные поля шапки сохраняются', () => {
    const md = serializeNote(base()).replace('rev: 1', 'rev: 1\nfutureField: 42\nmood: tea');
    const n = parseNote(md);
    expect(n.extra).toEqual({ futureField: 42, mood: 'tea' });
    expect(parseNote(serializeNote(n)).extra).toEqual({ futureField: 42, mood: 'tea' });
  });
  it('незнакомый цвет/фон/шрифт превращается в значение по умолчанию', () => {
    const md = serializeNote(base()).replace('color: ivory', 'color: neon').replace('background: plain', 'background: lava');
    const n = parseNote(md);
    expect(n.color).toBe('ivory');
    expect(n.background).toBe('plain');
  });
  it('по умолчанию фон чистый', () => {
    expect(base().background).toBe('plain');
  });
  it('без id — ошибка', () => {
    expect(() => parseNote('---\ntitle: x\n---\nтекст')).toThrow();
  });
});

describe('блоки тела', () => {
  it('разбирает и собирает абзацы и чек-лист', () => {
    const body = 'Купить:\n- [ ] хлеб\n- [x] сыр\nи всё';
    const b = parseBlocks(body);
    expect(b).toEqual([
      { kind: 'text', text: 'Купить:' },
      { kind: 'check', text: 'хлеб', checked: false },
      { kind: 'check', text: 'сыр', checked: true },
      { kind: 'text', text: 'и всё' },
    ]);
    expect(serializeBlocks(b)).toBe(body);
  });
  it('пустое тело — один пустой абзац', () => {
    expect(parseBlocks('')).toEqual([{ kind: 'text', text: '' }]);
  });
  it('превью без пунктов чек-листа, пункты отдельно', () => {
    const body = 'Заметка\n- [ ] а\n- [x] б';
    expect(previewText(body)).toBe('Заметка');
    expect(checkItems(body)).toEqual([{ text: 'а', checked: false }, { text: 'б', checked: true }]);
  });
});
