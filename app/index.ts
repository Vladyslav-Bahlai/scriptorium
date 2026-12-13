import { registerRootComponent } from 'expo';
import { registerWidgetTaskHandler } from 'react-native-android-widget';
import App from './src/App';
import { widgetTaskHandler } from './src/widget/androidTaskHandler';

registerWidgetTaskHandler(widgetTaskHandler);
registerRootComponent(App);
