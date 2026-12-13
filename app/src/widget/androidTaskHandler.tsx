import React from 'react';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { SpikeAndroidWidget } from './SpikeAndroidWidget';
import { loadWidgetData } from '../widgetText';

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
    case 'WIDGET_CLICK':
      props.renderWidget(<SpikeAndroidWidget data={loadWidgetData()} />);
      break;
    default:
      break;
  }
}
