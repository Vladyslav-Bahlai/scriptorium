import React, { useEffect, useMemo, useState, useSyncExternalStore, useRef } from 'react';
import { Alert, AppState, BackHandler, Modal, PanResponder, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { CormorantGaramond_500Medium, CormorantGaramond_500Medium_Italic, CormorantGaramond_600SemiBold, CormorantGaramond_600SemiBold_Italic, CormorantGaramond_700Bold } from '@expo-google-fonts/cormorant-garamond';
import { Lora_400Regular, Lora_400Regular_Italic } from '@expo-google-fonts/lora';
import { NunitoSans_400Regular, NunitoSans_600SemiBold, NunitoSans_700Bold } from '@expo-google-fonts/nunito-sans';
import { Caveat_500Medium } from '@expo-google-fonts/caveat';
import { Store } from './data/store';
import { openSql } from './data/sqlite';
import { seedDemo } from './data/demo';
import { SyncController } from './sync/controller';
import type { Category } from './data/repo';
import { C, CATEGORY_COLORS, F } from './theme';
import Home, { type Filter } from './screens/Home';
import Editor from './screens/Editor';
import Drawer from './screens/Drawer';
import { SearchPage, SettingsPage, TrashPage } from './screens/Pages';
import SpikeScreen from './screens/SpikeScreen';
import { BottomSheet, PickList } from './ui/Sheet';
import { Btn } from './ui/kit';

SplashScreen.preventAutoHideAsync().catch(() => {});

const sql = openSql();
const store = new Store(sql, 'phone');
seedDemo(store);
const sync = new SyncController(store, sql);
sync.start();

type Screen = { name: 'home' } | { name: 'editor'; id: string } | { name: 'search' } | { name: 'trash' } | { name: 'settings' } | { name: 'spike' };

export default function App() {
  const [fontsLoaded] = useFonts({
    CormorantGaramond_500Medium, CormorantGaramond_500Medium_Italic, CormorantGaramond_600SemiBold,
    CormorantGaramond_600SemiBold_Italic, CormorantGaramond_700Bold, Lora_400Regular, Lora_400Regular_Italic,
    NunitoSans_400Regular, NunitoSans_600SemiBold, NunitoSans_700Bold, Caveat_500Medium,
  });
  useSyncExternalStore(store.subscribe, store.getVersion);
  const syncState = useSyncExternalStore(sync.subscribe, sync.getState);
  const [stack, setStack] = useState<Screen[]>([{ name: 'home' }]);
  const [filter, setFilter] = useState<Filter>({ kind: 'all' });
  const [drawer, setDrawer] = useState(false);
  // Свайп вправо по главной открывает боковую панель (как в Easy Notes).
  const openSwipe = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => g.dx > 24 && Math.abs(g.dy) < g.dx * 0.6,
    onPanResponderRelease: (_e, g) => { if (g.dx > 60 || g.vx > 0.5) setDrawer(true); },
  })).current;
  const [newCat, setNewCat] = useState(false);
  const [catMenu, setCatMenu] = useState<Category | null>(null);
  const screen = stack[stack.length - 1];

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded]);

  // Надёжность: при уходе в фон всё несохранённое пишется немедленно.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => st !== 'active' && store.flushAll());
    return () => sub.remove();
  }, []);

  const push = (s: Screen) => setStack((x) => [...x, s]);
  const pop = () => {
    const cur = stack[stack.length - 1];
    if (cur.name === 'editor') {
      store.flush(cur.id);
      store.dropIfEmpty(cur.id);
    }
    setStack((x) => (x.length > 1 ? x.slice(0, -1) : x));
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 1) { pop(); return true; }
      return false;
    });
    return () => sub.remove();
  });

  const notes = store.all();
  const counts = useMemo(() => {
    const live = notes.filter((n) => !n.trashed);
    const byCat = new Map<string, number>();
    for (const n of live) if (n.category) byCat.set(n.category, (byCat.get(n.category) ?? 0) + 1);
    return { all: live.length, pinned: live.filter((n) => n.pinned).length, trash: notes.length - live.length, byCat };
  }, [notes]);

  if (!fontsLoaded) return null;

  const newNote = (checklist: boolean) => {
    const n = store.create({
      body: checklist ? '- [ ] ' : '',
      category: filter.kind === 'category' ? filter.id : null,
      pinned: filter.kind === 'pinned',
    });
    push({ name: 'editor', id: n.id });
  };

  const trashWithUndo = (id: string) => {
    store.trash(id);
    Alert.alert('Заметка в корзине', 'Её можно вернуть из корзины в течение 30 дней.', [
      { text: 'Отменить', onPress: () => store.restore(id) },
      { text: 'Хорошо' },
    ]);
  };

  let body: React.ReactNode = null;
  if (screen.name === 'home') {
    body = (
      <View style={{ flex: 1 }} {...openSwipe.panHandlers}>
      <Home notes={notes} categories={store.categories()} filter={filter} setFilter={setFilter}
        onOpen={(id) => push({ name: 'editor', id })} onNew={newNote} onMenu={() => setDrawer(true)}
        onSearch={() => push({ name: 'search' })}
        sync={syncState} onSyncPress={() => (syncState.status === 'off' ? push({ name: 'settings' }) : sync.syncNow())}
        onTogglePin={(id) => store.update(id, { pinned: !store.get(id)!.pinned }, { touch: false, immediate: true })}
        onTrash={trashWithUndo} />
      </View>
    );
  } else if (screen.name === 'editor') {
    const n = store.get(screen.id);
    body = n ? (
      <Editor key={n.id} note={n} categories={store.categories()}
        onChange={(patch, opts) => store.update(n.id, patch, opts)}
        onClose={pop}
        onTrash={() => { pop(); trashWithUndo(n.id); }} />
    ) : null;
  } else if (screen.name === 'search') {
    body = <SearchPage notes={notes} onBack={pop} onOpen={(id) => push({ name: 'editor', id })} />;
  } else if (screen.name === 'trash') {
    body = <TrashPage notes={notes} onBack={pop} onRestore={(id) => store.restore(id)} onDelete={(id) => store.deleteForever(id)} onEmpty={() => store.emptyTrash()} />;
  } else if (screen.name === 'settings') {
    body = <SettingsPage onBack={pop} onSpike={() => push({ name: 'spike' })} stats={{ notes: counts.all, trash: counts.trash }} sync={syncState}
      onSignIn={() => sync.signIn().catch((e) => Alert.alert('Вход не удался', String(e?.message ?? e)))} onSignOut={() => sync.signOut()}
      onSyncNow={() => sync.syncNow()} onAuto={(v) => sync.setAuto(v)} />;
  } else if (screen.name === 'spike') {
    body = <SpikeScreen onBack={pop} />;
  }

  return (
    <SafeAreaProvider>
      <StatusBar style={screen.name === 'editor' ? 'dark' : 'light'} />
      <View style={{ flex: 1, backgroundColor: C.ivory }}>{body}</View>
      <Drawer visible={drawer} onClose={() => setDrawer(false)} filter={filter} sync={syncState} categories={store.categories()} counts={counts}
        onFilter={(f) => { setFilter(f); setStack([{ name: 'home' }]); }}
        onSearch={() => push({ name: 'search' })} onTrash={() => push({ name: 'trash' })} onSettings={() => push({ name: 'settings' })}
        onNewCategory={() => setNewCat(true)} onCategoryLong={(c) => setCatMenu(c)} />
      <NewCategoryDialog visible={newCat} onClose={() => setNewCat(false)}
        onCreate={(name) => { store.addCategory(name, CATEGORY_COLORS[store.categories().length % CATEGORY_COLORS.length]); setNewCat(false); }} />
      <BottomSheet visible={!!catMenu} title={catMenu?.name ?? ''} onClose={() => setCatMenu(null)}>
        <PickList items={[{ key: 'delete', label: 'Удалить категорию (заметки останутся)', danger: true }]}
          onPick={() => {
            if (catMenu) {
              store.removeCategory(catMenu.id);
              if (filter.kind === 'category' && filter.id === catMenu.id) setFilter({ kind: 'all' });
            }
            setCatMenu(null);
          }} />
      </BottomSheet>
    </SafeAreaProvider>
  );
}

function NewCategoryDialog({ visible, onClose, onCreate }: { visible: boolean; onClose: () => void; onCreate: (name: string) => void }) {
  const [name, setName] = useState('');
  useEffect(() => { if (visible) setName(''); }, [visible]);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={d.dim} onPress={onClose} />
      <View style={d.box}>
        <Text style={d.title}>Новая категория</Text>
        <TextInput autoFocus value={name} onChangeText={setName} placeholder="Название" placeholderTextColor="#A8977A" style={d.input}
          onSubmitEditing={() => name.trim() && onCreate(name)} />
        <View style={d.row}>
          <Btn label="Отмена" onPress={onClose} />
          <Btn label="Создать" main onPress={() => name.trim() && onCreate(name)} />
        </View>
      </View>
    </Modal>
  );
}

const d = StyleSheet.create({
  dim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(30,20,12,0.45)' },
  box: { position: 'absolute', left: 28, right: 28, top: '30%', backgroundColor: C.paper, borderRadius: 6, borderWidth: 1, borderColor: C.gold2, padding: 18 },
  title: { fontFamily: F.title, fontSize: 24, color: C.cardTitle, marginBottom: 10 },
  input: { borderWidth: 1, borderColor: C.ivory3, borderRadius: 5, paddingHorizontal: 12, height: 44, fontFamily: F.ui, fontSize: 16, color: C.ink, backgroundColor: '#FFFDF8' },
  row: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 14 },
});
