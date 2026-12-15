import { describe, it, expect } from 'vitest';
import * as mcp from '../src/note-format';
import * as mcpBlocks from '../src/blocks';
import * as app from '../../app/src/note-format';
import * as appBlocks from '../../app/src/note-format/blocks';

const SAMPLE = `---
id: 01TEST
created: 2026-12-14T10:00:00.000Z
updated: 2026-12-15T10:00:00.000Z
rev: 3
color: ivory
font: book
background: plain
about: правила ёлки
---

# Ёлка

Три яруса.
- [ ] гирлянда
- [x] шары
`;

describe('формат заметки: сервер MCP и приложение понимают его одинаково', () => {
  it('разбор даёт одни и те же поля', () => {
    const a = app.parseNote(SAMPLE), m = mcp.parseNote(SAMPLE);
    expect(m.id).toBe(a.id);
    expect(m.title).toBe(a.title);
    expect(m.body).toBe(a.body);
    expect(m.color).toBe(a.color);
  });
  it('запись сервера читается приложением без потерь, неизвестные поля сохраняются', () => {
    const m = mcp.parseNote(SAMPLE);
    const back = app.parseNote(mcp.serializeNote({ ...m, body: m.body + '\n- [ ] свечи' }));
    expect(back.body).toContain('свечи');
    expect(mcp.serializeNote(back)).toContain('about');
  });
  it('чек-листы разбираются одинаково', () => {
    const body = 'текст\n- [ ] раз\n- [x] два\nещё';
    expect(mcpBlocks.parseBlocks(body)).toEqual(appBlocks.parseBlocks(body));
    expect(mcpBlocks.serializeBlocks(mcpBlocks.parseBlocks(body))).toBe(appBlocks.serializeBlocks(appBlocks.parseBlocks(body)));
  });
});
