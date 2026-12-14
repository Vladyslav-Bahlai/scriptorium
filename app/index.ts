import { registerRootComponent } from 'expo';
import App from './src/App';
import { registerWidgets } from './src/widget/register';

registerWidgets();
registerRootComponent(App);
