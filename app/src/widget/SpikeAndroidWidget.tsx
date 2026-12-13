import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import type { WidgetData } from '../widgetText';

export function SpikeAndroidWidget({ data }: { data: WidgetData | null }) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#FBF0CF',
        borderRadius: 18,
        borderWidth: 1,
        borderColor: '#DCC58A',
        padding: 14,
        flexDirection: 'column',
      }}
    >
      <TextWidget text="Scriptorium" style={{ fontSize: 15, fontStyle: 'italic', color: '#5A4030', fontFamily: 'serif' }} />
      <TextWidget
        text={data?.text ?? 'Пока пусто — нажмите «Отправить в виджет» в приложении'}
        maxLines={4}
        style={{ fontSize: 15, color: '#2C2433', marginTop: 6, fontFamily: 'serif' }}
      />
      <TextWidget text={data ? `записано ${data.at}` : ''} style={{ fontSize: 10, color: '#9B9099', marginTop: 6 }} />
    </FlexWidget>
  );
}
