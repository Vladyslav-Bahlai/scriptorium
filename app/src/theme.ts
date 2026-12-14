// Оформление в духе Логоториума: коричневая шапка с золотой линией, слоновая кость, золото, бордовый сургуч.
import type { BackgroundKey, ColorKey, FontKey } from './note-format';

export const C = {
  paper: '#FFFDF8', ivory: '#F8F2E6', ivory2: '#EFE5D1', ivory3: '#E6D9BD',
  ink: '#2C2433', inkSoft: '#6C6170', inkFaint: '#9B9099',
  gold: '#B48A2C', gold2: '#D9B86A', goldLight: '#E8D9B5', goldText: '#F0DCA8',
  brown: '#3E2A1E', brown2: '#5A3D2B', wine: '#7B2D3B', wine2: '#95404F',
  accent: '#2F4A7A', accentSoft: '#E2E8F3', cardTitle: '#2E1F15', cardText: '#3F3428', meta: '#7A6650',
  sheet: '#FFF2CC',
};

/** Цвета листочков: фон / кайма. */
export const NOTE_COLORS: Record<ColorKey, { bg: string; border: string; name: string }> = {
  ivory: { bg: '#FFFDF8', border: '#E3D5B5', name: 'Слоновая кость' },
  parchment: { bg: '#FBF0CF', border: '#DCC58A', name: 'Пергамент' },
  sage: { bg: '#E7EED9', border: '#B7C79A', name: 'Шалфей' },
  rose: { bg: '#F7E3DE', border: '#DDB1A6', name: 'Роза' },
  lavender: { bg: '#ECE6F1', border: '#C3B5D3', name: 'Лаванда' },
  sky: { bg: '#E2EBF2', border: '#A9BFD2', name: 'Небо' },
  peach: { bg: '#F9E6D4', border: '#E0B993', name: 'Персик' },
  mint: { bg: '#DFEFE5', border: '#A8CDB6', name: 'Мята' },
};
export const COLOR_ORDER: ColorKey[] = ['ivory', 'parchment', 'sage', 'rose', 'lavender', 'sky', 'peach', 'mint'];

export const BACKGROUNDS: { key: BackgroundKey; name: string }[] = [
  { key: 'plain', name: 'Чистый' },
  { key: 'lines', name: 'Линейка' },
  { key: 'grid', name: 'Клетка' },
  { key: 'dots', name: 'Точки' },
  { key: 'snow', name: 'Снежинки' },
  { key: 'stars', name: 'Звёзды' },
];

/** Названия семейств — ключи из useFonts в App.tsx. */
export const F = {
  title: 'CormorantGaramond_700Bold',
  titleSemi: 'CormorantGaramond_600SemiBold',
  titleItalic: 'CormorantGaramond_600SemiBold_Italic',
  metaItalic: 'CormorantGaramond_500Medium_Italic',
  body: 'Lora_400Regular',
  bodyItalic: 'Lora_400Regular_Italic',
  ui: 'NunitoSans_400Regular',
  uiSemi: 'NunitoSans_600SemiBold',
  uiBold: 'NunitoSans_700Bold',
  hand: 'Caveat_500Medium',
};

export const NOTE_FONTS: Record<FontKey, { family: string; name: string; hint: string; size: number }> = {
  book: { family: F.body, name: 'Книжный', hint: 'для чтения', size: 17 },
  old: { family: 'CormorantGaramond_500Medium', name: 'Старинный', hint: 'как в Логоториуме', size: 20 },
  hand: { family: F.hand, name: 'Рукописный', hint: 'как от руки', size: 24 },
  plain: { family: F.ui, name: 'Простой', hint: 'без засечек', size: 17 },
};

export const CATEGORY_COLORS = ['#B7C79A', '#C3B5D3', '#E0B993', '#A9BFD2', '#DDB1A6', '#DCC58A', '#A8CDB6'];
