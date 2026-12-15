import { useSafeAreaInsets } from 'react-native-safe-area-context';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BottomSheet, PickList } from '../ui/Sheet';
import { Bell, CloudAlert, CloudCheck, CloudOff, Feather, ListChecks, Lock, Menu, Pin, RefreshCw, Search } from 'lucide-react-native';
import type { SyncState } from '../sync/controller';
import type { Note } from '../note-format';
import { checkItems, previewText } from '../note-format/blocks';
import type { Category } from '../data/repo';
import { humanDate, splitColumns } from '../text';
import { C, F, NOTE_COLORS, NOTE_FONTS } from '../theme';
import { Bar, CheckBox, Seal, SectionTitle, WaxButton } from '../ui/kit';
import { name as APP_NAME } from '../appName.json';

export type Filter = { kind: 'all' } | { kind: 'pinned' } | { kind: 'category'; id: string };

type Props = {
  notes: Note[];
  categories: Category[];
  filter: Filter;
  setFilter: (f: Filter) => void;
  onOpen: (id: string) => void;
  onNew: (checklist: boolean) => void;
  onMenu: () => void;
  onSearch: () => void;
  onTogglePin: (id: string) => void;
  onTrash: (id: string) => void;
  sync: SyncState;
  onSyncPress: () => void;
};

/** Примерная высота карточки — для раскладки в две колонки. */
function estimate(n: Note) {
  const items = checkItems(n.body).length;
  const txt = previewText(n.body).length;
  return 60 + Math.min(items, 5) * 24 + Math.min(Math.ceil(txt / 22), 6) * 20 + (n.title.length > 16 ? 26 : 0);
}

export default function Home(p: Props) {
  const ins = useSafeAreaInsets();
  const live = p.notes.filter((n) => !n.trashed);
  const visible = live.filter((n) =>
    p.filter.kind === 'all' ? true : p.filter.kind === 'pinned' ? n.pinned : n.category === p.filter.id,
  );
  const pinned = p.filter.kind === 'pinned' ? [] : visible.filter((n) => n.pinned);
  const rest = p.filter.kind === 'pinned' ? visible : visible.filter((n) => !n.pinned);
  const catName = (id: string | null) => p.categories.find((c) => c.id === id)?.name;

  const [menuFor, setMenuFor] = useState<Note | null>(null);
  const longPress = (n: Note) => setMenuFor(n);

  const grid = (list: Note[]) => {
    const [a, b] = splitColumns(list, estimate);
    const col = (xs: Note[]) => (
      <View style={s.col}>
        {xs.map((n) => (
          <NoteCard key={n.id} n={n} cat={catName(n.category)} onPress={() => p.onOpen(n.id)} onLongPress={() => longPress(n)} />
        ))}
      </View>
    );
    return <View style={s.grid}>{col(a)}{col(b)}</View>;
  };

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const n of live) if (n.category) m.set(n.category, (m.get(n.category) ?? 0) + 1);
    return m;
  }, [live]);

  return (
    <View style={s.root}>
      <Bar>
        <View style={s.head}>
          <View style={s.brand}>
            <Seal />
            <Text style={s.brandText}>{APP_NAME}</Text>
          </View>
          <Pressable style={s.hbtn} onPress={p.onSyncPress} hitSlop={6} accessibilityLabel="Синхронизация">
            <SyncIcon st={p.sync} />
          </Pressable>
          <Pressable style={s.hbtn} onPress={p.onSearch} hitSlop={6} accessibilityLabel="Поиск"><Search size={23} color="#E9DFCC" strokeWidth={1.7} /></Pressable>
          <Pressable style={s.hbtn} onPress={p.onMenu} hitSlop={6} accessibilityLabel="Меню"><Menu size={24} color="#E9DFCC" strokeWidth={1.7} /></Pressable>
        </View>
      </Bar>

      <ScrollView contentContainerStyle={{ paddingBottom: 130 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.cats}>
          <Chip on={p.filter.kind === 'all'} label="Все" count={live.length} onPress={() => p.setFilter({ kind: 'all' })} />
          {p.categories.map((c) => (
            <Chip key={c.id} on={p.filter.kind === 'category' && p.filter.id === c.id} label={c.name} dot={c.color}
              count={counts.get(c.id)} onPress={() => p.setFilter({ kind: 'category', id: c.id })} />
          ))}
        </ScrollView>

        {visible.length === 0 && (
          <View style={s.empty}>
            <Text style={s.emptyOrn}>❦</Text>
            <Text style={s.emptyText}>Здесь пока пусто</Text>
            <Text style={s.emptyHint}>Нажмите на сургучную печать, чтобы начать первый лист</Text>
          </View>
        )}
        {pinned.length > 0 && <><SectionTitle>Закреплённые</SectionTitle>{grid(pinned)}</>}
        {rest.length > 0 && <><SectionTitle>{p.filter.kind === 'pinned' ? 'Закреплённые' : 'Все заметки'}</SectionTitle>{grid(rest)}</>}
      </ScrollView>

      <Pressable style={[s.fab2, { bottom: 42 + ins.bottom }]} onPress={() => p.onNew(true)} accessibilityLabel="Новый чек-лист">
        <ListChecks size={24} color={C.brown2} strokeWidth={1.8} />
      </Pressable>
      <WaxButton style={[s.fab, { bottom: 34 + ins.bottom }]} onPress={() => p.onNew(false)} size={66} label="Новая заметка">
        <Feather size={30} color="#FFE9D6" strokeWidth={1.7} />
      </WaxButton>
      <BottomSheet visible={!!menuFor} title={menuFor?.title || 'Заметка'} onClose={() => setMenuFor(null)}>
        <PickList
          items={[
            { key: 'pin', label: menuFor?.pinned ? 'Открепить' : 'Закрепить' },
            { key: 'trash', label: 'В корзину', danger: true },
          ]}
          onPick={(k) => {
            const n = menuFor; setMenuFor(null);
            if (!n) return;
            if (k === 'pin') p.onTogglePin(n.id);
            if (k === 'trash') p.onTrash(n.id);
          }}
        />
      </BottomSheet>
    </View>
  );
}

function SyncIcon({ st }: { st: SyncState }) {
  if (st.status === 'syncing') return <RefreshCw size={21} color="#E9CF91" strokeWidth={1.8} />;
  if (st.status === 'error') return <CloudAlert size={23} color="#E58B7A" strokeWidth={1.8} />;
  if (st.status === 'off') return <CloudOff size={22} color="#A8977A" strokeWidth={1.7} />;
  return <CloudCheck size={23} color="#A9CF9A" strokeWidth={1.8} />;
}

function Chip({ label, on, onPress, dot, count }: { label: string; on: boolean; onPress: () => void; dot?: string; count?: number }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, on && s.chipOn]}>
      {dot && <View style={[s.dot, { backgroundColor: dot }]} />}
      <Text style={[s.chipText, on && { color: '#F3E5C2' }]}>{label}</Text>
      {on && count !== undefined && <Text style={s.chipCount}>{count}</Text>}
    </Pressable>
  );
}

export function NoteCard({ n, cat, onPress, onLongPress }: { n: Note; cat?: string; onPress: () => void; onLongPress?: () => void }) {
  const col = NOTE_COLORS[n.color];
  const items = checkItems(n.body);
  const text = previewText(n.body, 6);
  const font = NOTE_FONTS[n.font];
  // Рукописный и старинный шрифты мельче на глаз — масштабируем под «Книжный».
  const fs = Math.round(14 * (font.size / 17));
  const ff = { fontFamily: font.family, fontSize: fs, lineHeight: Math.round(fs * 1.4) };
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} delayLongPress={350}
      style={({ pressed }) => [s.card, { backgroundColor: col.bg, borderColor: col.border }, pressed && { opacity: 0.85 }]}>
      {n.pinned && <View style={s.pin}><Pin size={15} color="#9C7F4A" strokeWidth={1.8} /></View>}
      {n.locked ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Lock size={16} color="#8A5A50" strokeWidth={2} />
            <Text style={s.cardTitle} numberOfLines={2}>{n.title || 'Скрытая заметка'}</Text>
          </View>
          <Text style={s.hidden}>Заметка скрыта</Text>
        </>
      ) : (
        <>
          {!!n.title && <Text style={s.cardTitle} numberOfLines={3}>{n.title}</Text>}
          {items.slice(0, 5).map((it, i) => (
            <View key={i} style={s.ci}>
              <CheckBox checked={it.checked} size={16} />
              <Text style={[s.ciText, ff, it.checked && s.ciDone]} numberOfLines={2}>{it.text}</Text>
            </View>
          ))}
          {items.length > 5 && <Text style={s.more}>и ещё {items.length - 5}</Text>}
          {!!text && <Text style={[s.cardText, ff]} numberOfLines={6}>{text}</Text>}
          {!n.title && !text && !items.length && <Text style={s.hidden}>Пустой лист</Text>}
        </>
      )}
      <View style={s.meta}>
        <Text style={s.metaText}>{humanDate(n.updated)}</Text>
        {n.reminder ? <Bell size={13} color="#6B5233" /> : cat ? <Text style={s.tag} numberOfLines={1}>{cat}</Text> : null}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.ivory },
  head: { flexDirection: 'row', alignItems: 'center', paddingLeft: 18, paddingRight: 10, paddingBottom: 14, gap: 4, minHeight: 56 + 14 },
  brand: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandText: { fontFamily: F.titleItalic, fontSize: 31, color: C.gold2 },
  hbtn: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  cats: { gap: 6, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 2 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 5, borderWidth: 1, borderColor: C.ivory3, backgroundColor: C.paper },
  chipOn: { backgroundColor: C.brown, borderColor: C.gold },
  chipText: { fontFamily: F.uiSemi, fontSize: 15, color: C.ink },
  chipCount: { fontFamily: F.uiSemi, fontSize: 13, color: C.gold2 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  grid: { flexDirection: 'row', gap: 11, paddingHorizontal: 14 },
  col: { flex: 1, gap: 11 },
  card: { borderRadius: 6, borderWidth: 1, padding: 13, paddingBottom: 11, elevation: 1, shadowColor: '#46301A', shadowOpacity: 0.08, shadowRadius: 5, shadowOffset: { width: 0, height: 2 } },
  pin: { position: 'absolute', top: 10, right: 9 },
  cardTitle: { fontFamily: F.title, fontSize: 21, lineHeight: 23, color: C.cardTitle, marginBottom: 5, paddingRight: 16 },
  cardText: { fontSize: 14, lineHeight: 20, color: C.cardText },
  ci: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginVertical: 3 },
  ciText: { flex: 1, fontSize: 14, lineHeight: 19, color: C.cardText },
  ciDone: { color: '#A0907A' },
  more: { fontFamily: F.metaItalic, fontSize: 14, color: C.meta, marginTop: 2 },
  hidden: { fontFamily: F.bodyItalic, fontSize: 14, color: '#A0857C', marginTop: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 9, gap: 6 },
  metaText: { fontFamily: F.metaItalic, fontSize: 15, color: C.meta },
  tag: { fontFamily: F.uiSemi, fontSize: 11.5, color: '#6B5233', backgroundColor: 'rgba(255,253,248,0.75)', borderWidth: 1, borderColor: 'rgba(180,138,44,0.35)', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 1, flexShrink: 1 },
  fab: { position: 'absolute', right: 20, bottom: 34 },
  fab2: { position: 'absolute', right: 98, bottom: 42, width: 50, height: 50, borderRadius: 10, backgroundColor: C.paper, borderWidth: 1, borderColor: C.gold2, alignItems: 'center', justifyContent: 'center', elevation: 4, shadowColor: '#46301A', shadowOpacity: 0.15, shadowRadius: 6 },
  empty: { alignItems: 'center', marginTop: 90, paddingHorizontal: 40 },
  emptyOrn: { fontSize: 34, color: C.gold },
  emptyText: { fontFamily: F.titleItalic, fontSize: 26, color: '#5A4030', marginTop: 6 },
  emptyHint: { fontFamily: F.ui, fontSize: 14, color: C.inkSoft, textAlign: 'center', marginTop: 6 },
});
