// Тело заметки как список блоков для редактора: абзацы текста и пункты чек-листа.
export type Block =
  | { kind: 'text'; text: string }
  | { kind: 'check'; text: string; checked: boolean };

const CHECK = /^\s*[-*] \[( |x|X)\] ?(.*)$/;

export function parseBlocks(body: string): Block[] {
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  const out: Block[] = [];
  let buf: string[] = [];
  const flush = () => {
    if (buf.length) out.push({ kind: 'text', text: buf.join('\n') });
    buf = [];
  };
  for (const line of lines) {
    const m = line.match(CHECK);
    if (m) {
      flush();
      out.push({ kind: 'check', checked: m[1] !== ' ', text: m[2] });
    } else buf.push(line);
  }
  flush();
  // Хвостовой пустой абзац от завершающего \n не нужен
  if (out.length > 1) {
    const last = out[out.length - 1];
    if (last.kind === 'text' && last.text === '') out.pop();
  }
  if (!out.length) out.push({ kind: 'text', text: '' });
  return out;
}

export function serializeBlocks(blocks: Block[]): string {
  return blocks
    .map((b) => (b.kind === 'check' ? `- [${b.checked ? 'x' : ' '}] ${b.text}` : b.text))
    .join('\n');
}

/** Короткий превью-текст для карточки: без разметки, первые строки. */
export function previewText(body: string, maxLines = 6): string {
  return body
    .split('\n')
    .filter((l) => !CHECK.test(l))
    .map((l) => l.replace(/\*\*|==|\*/g, ''))
    .join('\n')
    .trim()
    .split('\n')
    .slice(0, maxLines)
    .join('\n');
}

export function checkItems(body: string): { text: string; checked: boolean }[] {
  return parseBlocks(body).flatMap((b) => (b.kind === 'check' ? [{ text: b.text, checked: b.checked }] : []));
}
