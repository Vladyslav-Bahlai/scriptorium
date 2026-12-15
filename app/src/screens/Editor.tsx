import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, ChevronLeft, Ellipsis, Folder, ListChecks, Palette, Pin, Redo2, Undo2 } from 'lucide-react-native';
import type { Note } from '../note-format';
import { parseBlocks, serializeBlocks, type Block } from '../note-format/blocks';
import type { Category } from '../data/repo';
import { fullDate } from '../text';
import { BACKGROUNDS, C, COLOR_ORDER, F, NOTE_COLORS, NOTE_FONTS } from '../theme';
import { CheckBox, SheetBackground } from '../ui/kit';
import { BottomSheet, PickList, SheetLabel } from '../ui/Sheet';
import { useKeyboardHeight } from '../ui/useKeyboard';
import type { BackgroundKey, ColorKey, FontKey } from '../note-format';

type Props = {
  note: Note;
  categories: Category[];
  onChange: (patch: Partial<Note>, opts?: { touch?: boolean; immediate?: boolean }) => void;
  onClose: () => void;
  onTrash: () => void;
};

type EBlock = Block & { key: string };
type Snap = { title: string; blocks: EBlock[] };
let keySeq = 0;
const withKeys = (bs: Block[]): EBlock[] => bs.map((b) => ({ ...b, key: `b${++keySeq}` }));
const strip = (bs: EBlock[]): Block[] => bs.map(({ key: _k, ...b }) => b as Block);

export default function Editor({ note, categories, onChange, onClose, onTrash }: Props) {
  const ins = useSafeAreaInsets();
  const kb = useKeyboardHeight();
  // Содержимое заканчивается над клавиатурой: так поле ввода с курсором само прокручивается в видимую часть.
  const toolsBottom = kb > 0 ? kb + 8 : ins.bottom + 18; // absolute отсчитывается от низа экрана, а не от padding
  const [title, setTitle] = useState(note.title);
  const [blocks, setBlocks] = useState<EBlock[]>(() => withKeys(parseBlocks(note.body)));
  const [sheet, setSheet] = useState<null | 'style' | 'more' | 'category'>(null);
  const refs = useRef<({ focus: () => void } | null)[]>([]);
  const scrollRef = useRef<{ scrollTo: (o: { y: number; animated?: boolean }) => void; scrollToEnd: (o?: { animated?: boolean }) => void } | null>(null);
  const viewH = useRef(0);
  const scrollY = useRef(0);
  const blockY = useRef<number[]>([]);
  const blockH = useRef<number[]>([]);
  const bodyY = useRef(170);
  /** Держать строку с курсором над нижней панелью инструментов. */
  const keepVisible = (i: number) => {
    if (i >= blocks.length - 1) { scrollRef.current?.scrollToEnd({ animated: true }); return; }
    const y = blockY.current[i], h = blockH.current[i];
    if (y === undefined || !viewH.current) return;
    const bottom = bodyY.current + y + h;
    const visibleBottom = scrollY.current + viewH.current - 100 /* панель */;
    if (bottom > visibleBottom) scrollRef.current?.scrollTo({ y: bottom - viewH.current + 100, animated: true });
  };
  const focusIdx = useRef<number>(-1);
  const pendingFocus = useRef<number | null>(!note.title && note.body.replace(/- \[ \] ?/g, '').trim() === '' ? 0 : null);

  // История для «отменить / вернуть»: снимок пишется не чаще раза в 700 мс набора.
  const past = useRef<Snap[]>([]);
  const future = useRef<Snap[]>([]);
  const lastSnapAt = useRef(0);
  const [, force] = useState(0);

  const commit = (nextTitle: string, nextBlocks: EBlock[]) => {
    const now = Date.now();
    if (now - lastSnapAt.current > 700) {
      past.current.push({ title, blocks });
      if (past.current.length > 100) past.current.shift();
      future.current = [];
      lastSnapAt.current = now;
    }
    setTitle(nextTitle);
    setBlocks(nextBlocks);
    onChange({ title: nextTitle, body: serializeBlocks(strip(nextBlocks)) });
  };

  const restore = (from: React.MutableRefObject<Snap[]>, to: React.MutableRefObject<Snap[]>) => {
    const snap = from.current.pop();
    if (!snap) return;
    to.current.push({ title, blocks });
    lastSnapAt.current = 0;
    setTitle(snap.title);
    setBlocks(snap.blocks);
    onChange({ title: snap.title, body: serializeBlocks(strip(snap.blocks)) });
    force((x) => x + 1);
  };

  useEffect(() => {
    if (pendingFocus.current !== null) {
      refs.current[pendingFocus.current]?.focus();
      pendingFocus.current = null;
    }
  });

  const setBlock = (i: number, b: Block) => commit(title, blocks.map((x, j) => (j === i ? { ...b, key: x.key } : x)));

  const insertCheckAfter = (i: number) => {
    const next = [...blocks];
    next.splice(i + 1, 0, { kind: 'check', text: '', checked: false, key: `b${++keySeq}` });
    pendingFocus.current = i + 1;
    commit(title, next);
  };

  const removeBlock = (i: number) => {
    if (blocks.length <= 1) return;
    const next = blocks.filter((_, j) => j !== i);
    pendingFocus.current = Math.max(0, i - 1);
    commit(title, next);
  };

  /** Кнопка «чек-лист»: новый пункт после текущего места (или в конце). */
  const addCheck = () => {
    const i = focusIdx.current >= 0 ? focusIdx.current : blocks.length - 1;
    const cur = blocks[i];
    if (cur && cur.kind === 'text' && cur.text === '') {
      pendingFocus.current = i;
      return commit(title, blocks.map((x, j) => (j === i ? { kind: 'check', text: '', checked: false, key: x.key } : x)));
    }
    insertCheckAfter(i);
  };

  const close = () => {
    onClose();
  };

  const col = NOTE_COLORS[note.color];
  const font = NOTE_FONTS[note.font];
  const cat = categories.find((c) => c.id === note.category);
  const textStyle = { fontFamily: font.family, fontSize: font.size, lineHeight: Math.round(font.size * 1.75) };

  const share = () => {
    setSheet(null);
    Share.share({ message: [title, serializeBlocks(strip(blocks))].filter(Boolean).join('\n\n') });
  };

  return (
    <View style={{ flex: 1 }}>
      <SheetBackground bg={note.background} color={col.bg} />
      <View style={{ flex: 1, paddingBottom: kb }}>
        <View style={[s.top, { paddingTop: ins.top + 6 }]}>
          <TopBtn onPress={close} label="Назад"><ChevronLeft size={24} color="#4A3222" strokeWidth={2} /></TopBtn>
          <View style={{ width: 8 }} />
          <TopBtn onPress={() => restore(past, future)} disabled={!past.current.length} label="Отменить"><Undo2 size={21} color="#4A3222" strokeWidth={1.7} /></TopBtn>
          <TopBtn onPress={() => restore(future, past)} disabled={!future.current.length} label="Вернуть"><Redo2 size={21} color="#4A3222" strokeWidth={1.7} /></TopBtn>
          <TopBtn onPress={() => onChange({ pinned: !note.pinned }, { touch: false, immediate: true })} on={note.pinned} label="Закрепить">
            <Pin size={20} color={note.pinned ? C.wine : '#4A3222'} strokeWidth={1.9} fill={note.pinned ? 'rgba(123,45,59,0.15)' : 'none'} />
          </TopBtn>
          <Pressable onPress={close} style={s.done}>
            <Check size={19} color={C.goldText} strokeWidth={2.2} />
            <Text style={s.doneText}>Готово</Text>
          </Pressable>
        </View>

        <ScrollView ref={scrollRef as never} contentContainerStyle={{ paddingBottom: 170 + kb }} keyboardShouldPersistTaps="handled"
          onLayout={(e) => (viewH.current = e.nativeEvent.layout.height)}
          onScroll={(e) => (scrollY.current = e.nativeEvent.contentOffset.y)} scrollEventThrottle={32}
          onContentSizeChange={() => { if (focusIdx.current !== null && focusIdx.current >= blocks.length - 1) scrollRef.current?.scrollToEnd({ animated: true }); }}>
          <TextInput
            value={title}
            onChangeText={(t) => commit(t, blocks)}
            placeholder="Заголовок"
            placeholderTextColor="rgba(46,31,21,0.35)"
            style={s.title}
            multiline
            submitBehavior="blurAndSubmit"
            returnKeyType="next"
            underlineColorAndroid="transparent"
            onSubmitEditing={() => refs.current[0]?.focus()}
          />
          <View style={s.meta}>
            <Pressable onPress={() => setSheet('category')} style={s.chip}>
              <Folder size={13} color="#6B5233" strokeWidth={2} />
              <Text style={s.chipText}>{cat ? cat.name : 'Без категории'}</Text>
            </Pressable>
            <View style={s.chip}><Text style={[s.chipText, { fontFamily: F.ui }]}>{fullDate(note.updated)}</Text></View>
          </View>

          <View style={s.body} onLayout={(e) => (bodyY.current = e.nativeEvent.layout.y)}>
            {blocks.map((b, i) =>
              b.kind === 'text' ? (
                <View key={b.key} onLayout={(e) => { blockY.current[i] = e.nativeEvent.layout.y; blockH.current[i] = e.nativeEvent.layout.height; if (focusIdx.current === i) keepVisible(i); }}>
                <TextInput
                  ref={(r) => { refs.current[i] = r; }}
                  value={b.text}
                  onFocus={() => { focusIdx.current = i; setTimeout(() => keepVisible(i), 250); }}
                  onChangeText={(t) => setBlock(i, { ...b, text: t })}
                  placeholder={i === 0 && blocks.length === 1 ? 'Начните писать…' : undefined}
                  placeholderTextColor="rgba(44,36,51,0.35)"
                  multiline
                  underlineColorAndroid="transparent"
                  style={[s.text, textStyle]}
                  onKeyPress={(e) => e.nativeEvent.key === 'Backspace' && b.text === '' && removeBlock(i)}
                />
                </View>
              ) : (
                <View key={b.key} style={s.checkRow} onLayout={(e) => { blockY.current[i] = e.nativeEvent.layout.y; blockH.current[i] = e.nativeEvent.layout.height; if (focusIdx.current === i) keepVisible(i); }}>
                  <CheckBox checked={b.checked} size={21} onPress={() => setBlock(i, { ...b, checked: !b.checked })} />
                  <TextInput
                    ref={(r) => { refs.current[i] = r; }}
                    value={b.text}
                    onFocus={() => { focusIdx.current = i; setTimeout(() => keepVisible(i), 250); }}
                    onChangeText={(t) => setBlock(i, { ...b, text: t })}
                    placeholder="Пункт"
                    placeholderTextColor="rgba(44,36,51,0.3)"
                    style={[s.checkText, textStyle, b.checked && s.checkDone]}
                    submitBehavior="submit"
                    returnKeyType="next"
                    underlineColorAndroid="transparent"
                    onSubmitEditing={() => (b.text === '' ? setBlock(i, { kind: 'text', text: '' }) : insertCheckAfter(i))}
                    onKeyPress={(e) => e.nativeEvent.key === 'Backspace' && b.text === '' && removeBlock(i)}
                  />
                </View>
              ),
            )}
          </View>
        </ScrollView>

        <View style={[s.toolsOuter, { bottom: toolsBottom }]}>
          <View style={s.tools}>
            <Tool onPress={addCheck} label="Добавить пункт чек-листа"><ListChecks size={23} color="#4A3222" strokeWidth={1.8} /></Tool>
            <Tool onPress={() => setSheet('style')} label="Оформление"><Palette size={22} color="#4A3222" strokeWidth={1.7} /></Tool>
            <Tool onPress={() => setSheet('more')} label="Ещё"><Ellipsis size={22} color="#4A3222" strokeWidth={1.7} /></Tool>
          </View>
        </View>
      </View>

      <StyleSheetPanel
        visible={sheet === 'style'} note={note} onClose={() => setSheet(null)}
        onPick={(patch) => onChange(patch, { touch: false, immediate: true })}
      />
      <BottomSheet visible={sheet === 'category'} title="Категория" onClose={() => setSheet(null)}>
        <PickList
          items={[{ key: '', label: 'Без категории' }, ...categories.map((c) => ({ key: c.id, label: c.name, dot: c.color }))]}
          onPick={(k) => { onChange({ category: k || null }, { touch: false, immediate: true }); setSheet(null); }}
        />
      </BottomSheet>
      <BottomSheet visible={sheet === 'more'} title="Ещё" onClose={() => setSheet(null)}>
        <PickList
          items={[
            { key: 'share', label: 'Поделиться текстом' },
            { key: 'pin', label: note.pinned ? 'Открепить' : 'Закрепить' },
            { key: 'trash', label: 'В корзину', danger: true },
          ]}
          onPick={(k) => {
            if (k === 'share') share();
            if (k === 'pin') { onChange({ pinned: !note.pinned }, { touch: false, immediate: true }); setSheet(null); }
            if (k === 'trash') { setSheet(null); onTrash(); }
          }}
        />
      </BottomSheet>
    </View>
  );
}

function TopBtn({ children, onPress, disabled, on, label }: { children: React.ReactNode; onPress: () => void; disabled?: boolean; on?: boolean; label: string }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityLabel={label} accessibilityRole="button" style={[s.eb, disabled && { opacity: 0.4 }, on && { borderColor: C.wine2 }]}>
      {children}
    </Pressable>
  );
}

function Tool({ children, onPress, label }: { children: React.ReactNode; onPress: () => void; label: string }) {
  return <Pressable onPress={onPress} accessibilityLabel={label} accessibilityRole="button" style={({ pressed }) => [s.tool, pressed && { backgroundColor: C.accentSoft }]}>{children}</Pressable>;
}

export function StyleSheetPanel({ visible, note, onClose, onPick }: { visible: boolean; note: Note; onClose: () => void; onPick: (p: Partial<Note>) => void }) {
  return (
    <BottomSheet visible={visible} title="Оформление листа" onClose={onClose}>
      <SheetLabel>Цвет листа</SheetLabel>
      <View style={s.swatches}>
        {COLOR_ORDER.map((k: ColorKey) => (
          <Pressable key={k} onPress={() => onPick({ color: k })}
            style={[s.swatch, { backgroundColor: NOTE_COLORS[k].bg, borderColor: NOTE_COLORS[k].border }, note.color === k && s.on]} />
        ))}
      </View>
      <SheetLabel>Фон</SheetLabel>
      <View style={s.bgs}>
        {BACKGROUNDS.map(({ key, name }) => (
          <Pressable key={key} onPress={() => onPick({ background: key as BackgroundKey })} style={[s.bg, note.background === key && s.on]}>
            <SheetBackground bg={key} color={NOTE_COLORS[note.color].bg} />
            <Text style={s.bgName}>{name}</Text>
          </Pressable>
        ))}
      </View>
      <SheetLabel>Шрифт</SheetLabel>
      <View style={s.fonts}>
        {(Object.keys(NOTE_FONTS) as FontKey[]).map((k) => (
          <Pressable key={k} onPress={() => onPick({ font: k })} style={[s.font, note.font === k && s.fontOn]}>
            <Text style={{ fontFamily: NOTE_FONTS[k].family, fontSize: k === 'hand' ? 25 : k === 'old' ? 23 : 18, color: C.cardTitle }}>{NOTE_FONTS[k].name}</Text>
            <Text style={s.fontHint}>{NOTE_FONTS[k].hint}</Text>
          </Pressable>
        ))}
      </View>
    </BottomSheet>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingBottom: 6 },
  eb: { width: 42, height: 42, borderRadius: 8, backgroundColor: 'rgba(255,253,248,0.8)', borderWidth: 1, borderColor: C.goldLight, alignItems: 'center', justifyContent: 'center' },
  done: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 6, height: 42, paddingHorizontal: 16, borderRadius: 8, backgroundColor: C.brown, borderWidth: 1, borderColor: C.gold },
  doneText: { fontFamily: F.titleItalic, fontSize: 21, color: C.goldText },
  title: { fontFamily: F.title, fontSize: 34, lineHeight: 38, color: C.cardTitle, paddingHorizontal: 22, paddingTop: 14, paddingBottom: 4 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 22, paddingBottom: 10 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,253,248,0.85)', borderWidth: 1, borderColor: 'rgba(180,138,44,0.4)', borderRadius: 4, paddingHorizontal: 8, paddingVertical: 4 },
  chipText: { fontFamily: F.uiSemi, fontSize: 13, color: '#6B5233' },
  body: { paddingHorizontal: 22 },
  text: { color: C.ink, padding: 0, textAlignVertical: 'top' },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  checkText: { flex: 1, color: C.ink, padding: 0 },
  checkDone: { color: '#A89470' },
  toolsOuter: { position: 'absolute', left: 60, right: 60, padding: 3, borderRadius: 13, borderWidth: 1, borderColor: C.goldLight },
  tools: { height: 58, borderRadius: 10, backgroundColor: C.paper, borderWidth: 1, borderColor: C.gold2, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', elevation: 6, shadowColor: '#46301A', shadowOpacity: 0.2, shadowRadius: 10 },
  tool: { width: 46, height: 44, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, paddingHorizontal: 18 },
  swatch: { width: 36, height: 36, borderRadius: 5, borderWidth: 1 },
  on: { borderWidth: 2, borderColor: C.brown },
  bgs: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, paddingHorizontal: 18 },
  bg: { width: '30.5%', height: 64, borderRadius: 5, borderWidth: 1, borderColor: '#DCC58A', overflow: 'hidden', justifyContent: 'flex-end' },
  bgName: { fontFamily: F.uiSemi, fontSize: 11.5, color: '#6B5233', textAlign: 'center', backgroundColor: 'rgba(255,253,248,0.85)', paddingVertical: 1 },
  fonts: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, paddingHorizontal: 18, paddingBottom: 10 },
  font: { width: '48%', height: 60, borderRadius: 5, borderWidth: 1, borderColor: C.ivory3, backgroundColor: C.paper, justifyContent: 'center', paddingHorizontal: 12 },
  fontOn: { borderColor: C.gold, borderWidth: 2 },
  fontHint: { fontFamily: F.uiSemi, fontSize: 11, color: C.inkSoft, marginTop: 1 },
});
