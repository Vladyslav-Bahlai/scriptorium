// Поиск, корзина, настройки — простые страницы с коричневой шапкой.
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ChevronLeft, RotateCcw, Search as SearchIcon, Trash2, FlaskConical } from 'lucide-react-native';
import type { Note } from '../note-format';
import { previewText } from '../note-format/blocks';
import { humanDate, matches, snippet } from '../text';
import { C, F, NOTE_COLORS } from '../theme';
import { Bar, Btn, Toggle, Win } from '../ui/kit';
import type { SyncState } from '../sync/controller';
import { fullDate } from '../text';

function PageBar({ title, onBack, children }: { title: string; onBack: () => void; children?: React.ReactNode }) {
  return (
    <Bar>
      <View style={s.head}>
        <Pressable onPress={onBack} hitSlop={10} style={s.back} accessibilityLabel="Назад"><ChevronLeft size={27} color="#E9DFCC" strokeWidth={2} /></Pressable>
        <Text style={s.headText}>{title}</Text>
      </View>
      {children}
    </Bar>
  );
}

export function SearchPage({ notes, onBack, onOpen }: { notes: Note[]; onBack: () => void; onOpen: (id: string) => void }) {
  const [q, setQ] = useState('');
  const live = notes.filter((n) => !n.trashed && !n.locked);
  const found = q.trim() ? live.filter((n) => matches(n.title + '\n' + n.body, q)) : [];
  return (
    <View style={s.root}>
      <PageBar title="Поиск" onBack={onBack}>
        <View style={s.searchBox}>
          <SearchIcon size={18} color="#9C7F4A" />
          <TextInput autoFocus value={q} onChangeText={setQ} placeholder="Слово или фраза" placeholderTextColor="#A8977A" style={s.searchInput} />
        </View>
      </PageBar>
      <ScrollView contentContainerStyle={{ padding: 14, gap: 10 }} keyboardShouldPersistTaps="handled">
        {q.trim() !== '' && !found.length && <Text style={s.empty}>Ничего не нашлось</Text>}
        {found.map((n) => {
          const sn = snippet(n.body, q) ?? snippet(n.title, q);
          return (
            <Pressable key={n.id} onPress={() => onOpen(n.id)} style={[s.row, { backgroundColor: NOTE_COLORS[n.color].bg, borderColor: NOTE_COLORS[n.color].border }]}>
              <Text style={s.rowTitle} numberOfLines={1}>{n.title || previewText(n.body, 1) || 'Без названия'}</Text>
              {sn && (
                <Text style={s.rowText} numberOfLines={2}>
                  {sn[0]}<Text style={s.hit}>{sn[1]}</Text>{sn[2]}
                </Text>
              )}
              <Text style={s.rowMeta}>{humanDate(n.updated)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function TrashPage({ notes, onBack, onRestore, onDelete, onEmpty }: {
  notes: Note[]; onBack: () => void; onRestore: (id: string) => void; onDelete: (id: string) => void; onEmpty: () => void;
}) {
  const trashed = notes.filter((n) => n.trashed);
  const confirm = (title: string, msg: string, fn: () => void) =>
    Alert.alert(title, msg, [{ text: 'Отмена', style: 'cancel' }, { text: 'Удалить навсегда', style: 'destructive', onPress: fn }]);
  return (
    <View style={s.root}>
      <PageBar title="Корзина" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 14, gap: 10, paddingBottom: 40 }}>
        <Text style={s.note}>Заметки хранятся здесь 30 дней, потом удаляются сами.</Text>
        {!trashed.length && <Text style={s.empty}>Корзина пуста</Text>}
        {trashed.map((n) => (
          <View key={n.id} style={[s.row, { backgroundColor: NOTE_COLORS[n.color].bg, borderColor: NOTE_COLORS[n.color].border }]}>
            <Text style={s.rowTitle} numberOfLines={1}>{n.title || previewText(n.body, 1) || 'Без названия'}</Text>
            <Text style={s.rowText} numberOfLines={2}>{previewText(n.body, 2)}</Text>
            <View style={s.rowBtns}>
              <Btn label="Восстановить" icon={<RotateCcw size={15} color={C.ink} />} onPress={() => onRestore(n.id)} />
              <Btn label="Удалить" icon={<Trash2 size={15} color={C.wine} />} onPress={() => confirm('Удалить навсегда?', 'Заметку нельзя будет вернуть.', () => onDelete(n.id))} />
            </View>
          </View>
        ))}
        {trashed.length > 1 && (
          <Btn label={`Очистить корзину (${trashed.length})`} onPress={() => confirm('Очистить корзину?', `Удалить навсегда ${trashed.length} заметок? Вернуть их будет нельзя.`, onEmpty)} style={{ marginTop: 6 }} />
        )}
      </ScrollView>
    </View>
  );
}

export function SettingsPage({ onBack, onSpike, stats, sync, onSignIn, onSignOut, onSyncNow, onAuto }: {
  onBack: () => void; onSpike: () => void; stats: { notes: number; trash: number }; sync: SyncState;
  onSignIn: () => void; onSignOut: () => void; onSyncNow: () => void; onAuto: (v: boolean) => void;
}) {
  return (
    <View style={s.root}>
      <PageBar title="Настройки" onBack={onBack} />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <Win>
          <Text style={s.winTitle}>Google Drive</Text>
          {sync.status === 'off' ? (
            <>
              <Text style={s.winText}>Сейчас заметки только на этом телефоне ({stats.notes} шт.). Войдите — и копия будет в папке Scriptorium вашего Google Drive, а другие устройства и Claude увидят те же заметки.</Text>
              <Btn label="Войти через Google" main onPress={onSignIn} style={{ marginTop: 10 }} />
            </>
          ) : (
            <>
              <Text style={s.winText}>{sync.email}</Text>
              <Text style={[s.winText, sync.status === 'error' && { color: C.wine }]}>
                {sync.status === 'syncing' ? 'Синхронизация…' : sync.status === 'error' ? `Ошибка: ${sync.error}` : `Всё сохранено${sync.lastSyncAt ? ' · ' + fullDate(sync.lastSyncAt) : ''}`}
              </Text>
              <View style={s.setRow}>
                <Text style={s.rowLabel}>Синхронизировать автоматически</Text>
                <Toggle value={sync.auto} onChange={onAuto} />
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <Btn label="Синхронизировать сейчас" main onPress={onSyncNow} />
                <Btn label="Выйти" onPress={onSignOut} />
              </View>
            </>
          )}
        </Win>
        <Win>
          <Text style={s.winTitle}>Проверки этапа 0</Text>
          <Text style={s.winText}>Виджет и вход Google — тестовый экран, который мы использовали для проверки.</Text>
          <Btn label="Открыть проверки" icon={<FlaskConical size={16} color={C.goldText} />} main onPress={onSpike} style={{ marginTop: 10 }} />
        </Win>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.ivory },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingBottom: 14 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headText: { fontFamily: F.titleItalic, fontSize: 28, color: C.gold2 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginBottom: 14, paddingHorizontal: 12, height: 44, borderRadius: 6, backgroundColor: C.paper, borderWidth: 1, borderColor: C.gold },
  searchInput: { flex: 1, fontFamily: F.ui, fontSize: 16, color: C.ink, padding: 0 },
  empty: { fontFamily: F.titleItalic, fontSize: 20, color: '#7A6650', textAlign: 'center', marginTop: 30 },
  note: { fontFamily: F.ui, fontSize: 13, color: C.inkSoft },
  row: { borderRadius: 6, borderWidth: 1, padding: 12 },
  rowTitle: { fontFamily: F.title, fontSize: 20, color: C.cardTitle },
  rowText: { fontFamily: F.body, fontSize: 14, lineHeight: 20, color: C.cardText, marginTop: 3 },
  hit: { backgroundColor: 'rgba(255,214,90,0.75)' },
  rowMeta: { fontFamily: F.metaItalic, fontSize: 14, color: C.meta, marginTop: 4 },
  rowBtns: { flexDirection: 'row', gap: 8, marginTop: 10 },
  winTitle: { fontFamily: F.title, fontSize: 22, color: C.cardTitle },
  setRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, gap: 10 },
  rowLabel: { flex: 1, fontFamily: F.ui, fontSize: 15, color: C.ink },
  winText: { fontFamily: F.ui, fontSize: 14, lineHeight: 20, color: C.inkSoft, marginTop: 4 },
});
