import React from 'react';
import { Animated, Easing, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NotebookPen, Pin, Plus, Settings, Trash2, Search } from 'lucide-react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { Category } from '../data/repo';
import { C, F } from '../theme';
import { Seal } from '../ui/kit';
import { name as APP_NAME } from '../appName.json';
import type { Filter } from './Home';
import type { SyncState } from '../sync/controller';
import { fullDate } from '../text';

type Props = {
  visible: boolean;
  onClose: () => void;
  filter: Filter;
  categories: Category[];
  counts: { all: number; pinned: number; trash: number; byCat: Map<string, number> };
  onFilter: (f: Filter) => void;
  onSearch: () => void;
  onTrash: () => void;
  onSettings: () => void;
  onNewCategory: () => void;
  onCategoryLong: (c: Category) => void;
  sync: SyncState;
};

export default function Drawer(p: Props) {
  const ins = useSafeAreaInsets();
  const go = (fn: () => void) => () => { p.onClose(); fn(); };
  const ic = '#D9C9A6';
  const closeSwipe = React.useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => g.dx < -24 && Math.abs(g.dy) < -g.dx * 0.6,
    onPanResponderRelease: (_e, g) => { if (g.dx < -60 || g.vx < -0.5) p.onClose(); },
  })).current;
  // Плавное выезжание панели слева и затемнение фона; панель остаётся в дереве до конца анимации закрытия.
  const [mounted, setMounted] = React.useState(p.visible);
  const t = React.useRef(new Animated.Value(p.visible ? 1 : 0)).current;
  React.useEffect(() => {
    if (p.visible) setMounted(true);
    Animated.timing(t, { toValue: p.visible ? 1 : 0, duration: p.visible ? 280 : 220, easing: p.visible ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic), useNativeDriver: true })
      .start(({ finished }) => { if (finished && !p.visible) setMounted(false); });
  }, [p.visible]);
  const slide = t.interpolate({ inputRange: [0, 1], outputRange: [-310, 0] });
  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={p.onClose} statusBarTranslucent>
      <View style={{ flex: 1, flexDirection: 'row' }} {...closeSwipe.panHandlers}>
        <Animated.View style={[s.panel, { paddingTop: ins.top + 6, paddingBottom: ins.bottom + 10, transform: [{ translateX: slide }] }]}>
          <Swirl />
          <View style={s.title}>
            <Seal />
            <Text style={s.titleText}>{APP_NAME}</Text>
          </View>
          <View style={s.prof}>
            <Text style={s.profText}>{p.sync.email ?? 'Заметки только на этом телефоне'}</Text>
            <Text style={s.profHint}>{p.sync.status === 'off' ? 'Войдите в Google в Настройках — появится копия в Drive'
              : p.sync.status === 'error' ? `Ошибка синхронизации: ${p.sync.error}`
              : p.sync.status === 'syncing' ? 'Синхронизация…'
              : `Всё в Google Drive${p.sync.lastSyncAt ? ' · ' + fullDate(p.sync.lastSyncAt) : ''}`}</Text>
          </View>
          <ScrollView>
            <Item icon={<NotebookPen size={20} color={p.filter.kind === 'all' ? '#E9CF91' : ic} strokeWidth={1.7} />} label="Все заметки" n={p.counts.all}
              on={p.filter.kind === 'all'} onPress={go(() => p.onFilter({ kind: 'all' }))} />
            <Item icon={<Pin size={20} color={p.filter.kind === 'pinned' ? '#E9CF91' : ic} strokeWidth={1.7} />} label="Закреплённые" n={p.counts.pinned}
              on={p.filter.kind === 'pinned'} onPress={go(() => p.onFilter({ kind: 'pinned' }))} />
            <Item icon={<Search size={20} color={ic} strokeWidth={1.7} />} label="Поиск" onPress={go(p.onSearch)} />
            <Sec>Категории</Sec>
            {p.categories.map((c) => (
              <Item key={c.id} icon={<View style={[s.dot, { backgroundColor: c.color }]} />} label={c.name} n={p.counts.byCat.get(c.id) ?? 0}
                on={p.filter.kind === 'category' && p.filter.id === c.id}
                onPress={go(() => p.onFilter({ kind: 'category', id: c.id }))} onLongPress={() => p.onCategoryLong(c)} />
            ))}
            <Item icon={<Plus size={20} color="#CFB27A" strokeWidth={1.8} />} label="Новая категория" gold onPress={p.onNewCategory} />
            <Sec>Прочее</Sec>
            <Item icon={<Trash2 size={20} color={ic} strokeWidth={1.7} />} label="Корзина" n={p.counts.trash || undefined} onPress={go(p.onTrash)} />
            <Item icon={<Settings size={20} color={ic} strokeWidth={1.7} />} label="Настройки" onPress={go(p.onSettings)} />
          </ScrollView>
        </Animated.View>
        <Animated.View style={{ flex: 1, opacity: t }}>
          <Pressable style={{ flex: 1, backgroundColor: 'rgba(30,20,12,0.45)' }} onPress={p.onClose} />
        </Animated.View>
      </View>
    </Modal>
  );
}

function Item({ icon, label, n, on, gold, onPress, onLongPress }: { icon: React.ReactNode; label: string; n?: number; on?: boolean; gold?: boolean; onPress: () => void; onLongPress?: () => void }) {
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} style={({ pressed }) => [s.item, on && s.itemOn, pressed && { backgroundColor: 'rgba(255,255,255,0.06)' }]}>
      {on && <View style={s.bar} />}
      <View style={{ width: 22, alignItems: 'center' }}>{icon}</View>
      <Text style={[s.itemText, gold && { color: '#CFB27A' }]}>{label}</Text>
      {n !== undefined && <Text style={s.n}>{n}</Text>}
    </Pressable>
  );
}

function Sec({ children }: { children: string }) {
  return (
    <View style={s.sec}>
      <Text style={s.secText}>{children}</Text>
      <View style={s.secLine} />
    </View>
  );
}

/** Одна завитушка в углу — без зеркальной пары. */
function Swirl() {
  return (
    <Svg width={240} height={240} viewBox="0 0 260 260" style={s.swirl}>
      <Path d="M240 250 C140 240 60 180 70 110 C78 60 130 40 160 70 C185 95 165 130 135 120 C115 113 118 90 135 88" fill="none" stroke="#D9B86A" strokeWidth={3} />
      <Path d="M200 230 C150 200 130 170 140 150" fill="none" stroke="#D9B86A" strokeWidth={2} />
      <Circle cx={135} cy={88} r={5} fill="#D9B86A" />
    </Svg>
  );
}

const s = StyleSheet.create({
  panel: { width: 310, backgroundColor: '#3F2A1D', borderRightWidth: 1, borderRightColor: C.gold, overflow: 'hidden' },
  swirl: { position: 'absolute', right: -40, bottom: 20, opacity: 0.14 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 18, minHeight: 56 },
  titleText: { fontFamily: F.titleItalic, fontSize: 31, color: C.gold2 },
  prof: { margin: 16, marginBottom: 8, padding: 12, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(217,184,106,0.3)' },
  profText: { fontFamily: F.uiSemi, fontSize: 14, color: '#EFE6D6' },
  profHint: { fontFamily: F.ui, fontSize: 12, color: '#BFAE8F', marginTop: 2 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 20, paddingVertical: 11 },
  itemOn: { backgroundColor: 'rgba(217,184,106,0.16)' },
  bar: { position: 'absolute', left: 0, top: 6, bottom: 6, width: 3, backgroundColor: C.gold2 },
  itemText: { flex: 1, fontFamily: F.ui, fontSize: 16.5, color: '#ECE2CF' },
  n: { fontFamily: F.uiSemi, fontSize: 13, color: '#A8977A' },
  dot: { width: 11, height: 11, borderRadius: 6, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)' },
  sec: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 4 },
  secText: { fontFamily: F.titleItalic, fontSize: 18, color: '#CFB27A' },
  secLine: { flex: 1, height: 1, backgroundColor: 'rgba(217,184,106,0.4)' },
});
