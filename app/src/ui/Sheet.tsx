// Нижняя шторка в стиле окон Логоториума: коричневая полоса с золотой линией, светлое тело.
import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../theme';

export function BottomSheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  const ins = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={s.dim} onPress={onClose} />
      <View style={[s.sheet, { paddingBottom: ins.bottom + 16 }]}>
        <View style={s.head}>
          <Text style={s.orn}>❦</Text>
          <Text style={s.title}>{title}</Text>
          <Pressable onPress={onClose} hitSlop={12} style={{ marginLeft: 'auto' }}><X size={22} color="#CBB994" /></Pressable>
        </View>
        <ScrollView>{children}</ScrollView>
      </View>
    </Modal>
  );
}

export function SheetLabel({ children }: { children: string }) {
  return (
    <View style={s.label}>
      <Text style={s.labelText}>{children}</Text>
      <View style={s.labelLine} />
    </View>
  );
}

/** Простой список выбора (вместо системного Alert, у которого на Android максимум 3 кнопки). */
export function PickList({ items, onPick }: { items: { key: string; label: string; dot?: string; danger?: boolean }[]; onPick: (key: string) => void }) {
  return (
    <View style={{ paddingVertical: 6 }}>
      {items.map((it) => (
        <Pressable key={it.key} onPress={() => onPick(it.key)} style={({ pressed }) => [s.item, pressed && { backgroundColor: C.ivory2 }]}>
          {it.dot && <View style={[s.dot, { backgroundColor: it.dot }]} />}
          <Text style={[s.itemText, it.danger && { color: C.wine }]}>{it.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  dim: { flex: 1, backgroundColor: 'rgba(40,26,16,0.3)' },
  sheet: { maxHeight: '80%', backgroundColor: '#F8F0DF', borderTopLeftRadius: 12, borderTopRightRadius: 12, overflow: 'hidden' },
  head: { height: 52, backgroundColor: C.brown, borderBottomWidth: 1, borderBottomColor: C.gold, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, gap: 10 },
  orn: { color: C.gold, fontSize: 18 },
  title: { fontFamily: F.titleItalic, fontSize: 23, color: '#E9CF91' },
  label: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 18, marginTop: 14, marginBottom: 8 },
  labelText: { fontFamily: F.titleItalic, fontSize: 18, color: '#5A4030' },
  labelLine: { flex: 1, height: 1, backgroundColor: C.gold2, opacity: 0.6 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 22, paddingVertical: 13 },
  itemText: { fontFamily: F.ui, fontSize: 16.5, color: C.ink },
  dot: { width: 11, height: 11, borderRadius: 6 },
});
