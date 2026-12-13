import { File, Paths } from 'expo-file-system';

// Текст для Android-виджета храним в файле: обработчик виджета может запуститься при закрытом приложении.
const file = () => new File(Paths.document, 'widget-spike.json');

export type WidgetData = { text: string; at: string };

export function saveWidgetData(d: WidgetData) {
  const f = file();
  if (!f.exists) f.create();
  f.write(JSON.stringify(d));
}

export function loadWidgetData(): WidgetData | null {
  try {
    const f = file();
    return f.exists ? (JSON.parse(f.textSync()) as WidgetData) : null;
  } catch {
    return null;
  }
}
