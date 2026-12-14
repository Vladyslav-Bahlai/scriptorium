import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { widgetTaskHandler } from './androidTaskHandler';
export function registerWidgets() {
  registerWidgetTaskHandler(widgetTaskHandler);
}
