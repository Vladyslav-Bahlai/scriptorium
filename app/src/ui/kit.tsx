import React from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle, type StyleProp } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Pattern, Rect, Stop, Text as SvgText, RadialGradient } from 'react-native-svg';
import { Check } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../theme';
import type { BackgroundKey } from '../note-format';

/** Золотой листик — знак приложения. */
export function Leaf({ size = 26 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Defs>
        <LinearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#F1D892" />
          <Stop offset="1" stopColor="#B48A2C" />
        </LinearGradient>
      </Defs>
      <Path d="M7 25 C6 15 12 7 25 6 C26 18 19 25 9 25 Z" fill="url(#lg)" stroke="#7A5A1C" strokeWidth={0.8} />
      <Path d="M8 24 C12 19 16 15 22 10" fill="none" stroke="#7A5A1C" strokeWidth={1} />
      <Path d="M12 20 L11 16 M15 17 L14.5 13 M18 14 L18.5 11 M12 20 L16 20.5 M15 17 L19 17.2" stroke="#7A5A1C" strokeWidth={0.6} fill="none" />
    </Svg>
  );
}

export function Seal({ size = 36 }: { size?: number }) {
  return (
    <View style={[st.seal, { width: size, height: size }]}>
      <Leaf size={size * 0.72} />
    </View>
  );
}

/** Редкие золотые снежинки на коричневой шапке (зимний мотив Логоториума). Не зеркальные. */
const FLAKES = [[24, 8, 9], [112, 30, 7], [180, 6, 11], [236, 44, 8], [300, 14, 9], [352, 52, 7], [70, 58, 8], [206, 70, 7]];
export function Flakes() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {FLAKES.map(([x, y, s], i) => (
        <Text key={i} style={{ position: 'absolute', left: x, top: y, fontSize: s, color: 'rgba(217,184,106,0.22)' }}>
          {i % 3 === 0 ? '✻' : i % 3 === 1 ? '✦' : '•'}
        </Text>
      ))}
    </View>
  );
}

/** Коричневая шапка с золотой линией. */
export function Bar({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const ins = useSafeAreaInsets();
  return (
    <View style={[st.bar, { paddingTop: ins.top + 6 }, style]}>
      <Flakes />
      {children}
      <View style={st.goldLine} />
    </View>
  );
}

export function SectionTitle({ children }: { children: string }) {
  return (
    <View style={st.sect}>
      <Text style={st.orn}>❦</Text>
      <Text style={st.sectText}>{children}</Text>
      <View style={st.sectLine} />
    </View>
  );
}

export function CheckBox({ checked, size = 16, onPress }: { checked: boolean; size?: number; onPress?: () => void }) {
  const box = (
    <View style={[st.box, { width: size, height: size }, checked && st.boxOn]}>
      {checked && <Check size={size - 4} color="#FFFDF8" strokeWidth={3} />}
    </View>
  );
  return onPress ? <Pressable onPress={onPress} hitSlop={10}>{box}</Pressable> : box;
}

/** Сургучная печать (главная кнопка). */
export function WaxButton({ onPress, children, size = 64, style, label }: { onPress: () => void; children: React.ReactNode; size?: number; style?: StyleProp<ViewStyle>; label?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityLabel={label} accessibilityRole="button" style={({ pressed }) => [{ width: size, height: size, opacity: pressed ? 0.85 : 1 }, st.waxShadow, style]}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="wax" cx="35%" cy="30%" r="75%">
            <Stop offset="0" stopColor="#B0505F" />
            <Stop offset="0.6" stopColor="#7B2D3B" />
            <Stop offset="1" stopColor="#5C1F2B" />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill="url(#wax)" />
        <Circle cx={size / 2} cy={size / 2} r={size / 2 - 6} fill="none" stroke="rgba(255,220,200,0.35)" strokeWidth={1.5} strokeDasharray="3 3" />
      </Svg>
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>{children}</View>
    </Pressable>
  );
}

/** Окно с тонкой двойной золотой каймой. */
export function Win({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[st.winOuter, style]}>
      <View style={st.win}>{children}</View>
    </View>
  );
}

export function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable onPress={() => onChange(!value)} hitSlop={8} style={[st.tg, value && st.tgOn]}>
      <View style={[st.knob, value && st.knobOn]} />
    </Pressable>
  );
}

export function Btn({ label, onPress, main, icon, style }: { label: string; onPress: () => void; main?: boolean; icon?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [st.btn, main && st.btnMain, pressed && { opacity: 0.8 }, style]}>
      {icon}
      <Text style={[st.btnText, main && { color: C.goldText }]}>{label}</Text>
    </Pressable>
  );
}

/** Фон листа заметки: цвет + узор. Узор — слой под текстом, текст не трогает. */
export function SheetBackground({ bg, color }: { bg: BackgroundKey; color: string }) {
  const line = 'rgba(180,138,44,0.22)';
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
      <Defs>
        <Pattern id="lines" width="32" height="32" patternUnits="userSpaceOnUse">
          <Rect y="31" width="32" height="1" fill={line} />
        </Pattern>
        <Pattern id="grid" width="22" height="22" patternUnits="userSpaceOnUse">
          <Rect width="22" height="1" fill={line} />
          <Rect width="1" height="22" fill={line} />
        </Pattern>
        <Pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse">
          <Circle cx="9" cy="9" r="1.3" fill="rgba(180,138,44,0.35)" />
        </Pattern>
        <Pattern id="snow" width="70" height="70" patternUnits="userSpaceOnUse">
          <SvgText x="8" y="20" fontSize="14" fill="rgba(140,165,190,0.35)">✻</SvgText>
          <SvgText x="44" y="55" fontSize="11" fill="rgba(140,165,190,0.3)">❄</SvgText>
        </Pattern>
        <Pattern id="stars" width="60" height="60" patternUnits="userSpaceOnUse">
          <SvgText x="6" y="16" fontSize="11" fill="rgba(180,138,44,0.35)">✦</SvgText>
          <SvgText x="38" y="46" fontSize="8" fill="rgba(180,138,44,0.3)">✧</SvgText>
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={color} />
      {bg !== 'plain' && <Rect width="100%" height="100%" fill={`url(#${bg})`} />}
    </Svg>
  );
}

export const st = StyleSheet.create({
  bar: { backgroundColor: C.brown, position: 'relative', overflow: 'hidden' },
  goldLine: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 1, backgroundColor: C.gold, opacity: 0.8 },
  seal: {
    borderRadius: 7, backgroundColor: '#4E3323', borderWidth: 1, borderColor: C.gold,
    alignItems: 'center', justifyContent: 'center',
  },
  sect: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16, marginBottom: 9, marginHorizontal: 18 },
  orn: { color: C.gold, fontSize: 16 },
  sectText: { fontFamily: F.titleItalic, fontSize: 20, color: '#5A4030' },
  sectLine: { flex: 1, height: 1, backgroundColor: C.gold2, opacity: 0.6 },
  box: { borderWidth: 1.4, borderColor: '#9C7F4A', borderRadius: 3, backgroundColor: 'rgba(255,253,248,0.7)', alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: C.brown2, borderColor: C.brown2 },
  waxShadow: { borderRadius: 999, elevation: 8, shadowColor: '#5C1F2B', shadowOpacity: 0.45, shadowRadius: 10, shadowOffset: { width: 0, height: 5 } },
  winOuter: { marginHorizontal: 14, marginTop: 14, padding: 3, borderWidth: 1, borderColor: C.goldLight, borderRadius: 7 },
  win: { backgroundColor: C.paper, borderWidth: 1, borderColor: C.gold2, borderRadius: 5, padding: 14 },
  tg: { width: 44, height: 26, borderRadius: 13, backgroundColor: C.ivory3, borderWidth: 1, borderColor: '#D4C39D', justifyContent: 'center' },
  tgOn: { backgroundColor: C.brown, borderColor: C.gold },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff', marginLeft: 2, elevation: 2 },
  knobOn: { marginLeft: 20, backgroundColor: '#D9AE52' },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, height: 40, paddingHorizontal: 14, borderRadius: 6, borderWidth: 1, borderColor: C.ivory3, backgroundColor: C.paper },
  btnMain: { backgroundColor: C.brown, borderColor: C.gold },
  btnText: { fontFamily: F.uiSemi, fontSize: 14.5, color: C.ink },
});
