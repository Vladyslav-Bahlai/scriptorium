import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GoogleSignin, isSuccessResponse } from '@react-native-google-signin/google-signin';
import { requestWidgetUpdate } from 'react-native-android-widget';
import google from '../../config/google.json';
import { name as APP_NAME } from '../appName.json';
import { writeForWidget, appGroupDiagnostics } from '../../modules/shared-store';
import { saveWidgetData } from '../widgetText';
import { SpikeAndroidWidget } from '../widget/SpikeAndroidWidget';
import { findOrCreateFolder, writeSpikeFile, FOLDER_NAME } from '../drive';
import { C } from '../theme';

const googleReady = !google.webClientId.startsWith('REPLACE_ME');
if (googleReady) {
  GoogleSignin.configure({
    webClientId: google.webClientId,
    iosClientId: google.iosClientId,
    scopes: ['https://www.googleapis.com/auth/drive.file'],
  });
}

const now = () => new Date().toLocaleString('ru-RU');

export default function SpikeScreen({ onBack }: { onBack?: () => void }) {
  const [text, setText] = useState('К Новому году: мандарины, подарок маме');
  const [log, setLog] = useState<string[]>([]);
  const add = (s: string) => setLog((l) => [`${new Date().toLocaleTimeString('ru-RU')}  ${s}`, ...l].slice(0, 40));

  async function toWidget() {
    try {
      const data = { text, at: now() };
      saveWidgetData(data);
      if (Platform.OS === 'android') {
        await requestWidgetUpdate({
          widgetName: 'Spike',
          renderWidget: () => <SpikeAndroidWidget data={data} />,
          widgetNotFound: () => add('Виджет ещё не добавлен на экран'),
        });
        add('Android: виджет обновлён');
      } else if (Platform.OS === 'ios') {
        const rep = writeForWidget('spike.text', text);
        add('iOS: ' + (rep.map((r) => `${r.container ? '✓' : '✗'} ${r.group}`).join(', ') || 'нет групп'));
      }
    } catch (e) {
      add('Ошибка виджета: ' + String(e));
    }
  }

  async function toDrive() {
    if (!googleReady) return add('Google ещё не настроен: заполните config/google.json');
    try {
      await GoogleSignin.hasPlayServices();
      const r = await GoogleSignin.signIn();
      if (!isSuccessResponse(r)) return add('Вход отменён');
      add('Вошли: ' + r.data.user.email);
      const { accessToken } = await GoogleSignin.getTokens();
      const folder = await findOrCreateFolder(accessToken);
      add(`Папка «${FOLDER_NAME}»: ${folder}`);
      const id = await writeSpikeFile(accessToken, folder, `# Проверка\n\n${text}\n\nЗаписано с ${Platform.OS}, ${now()}\n`);
      add('Файл spike.md записан: ' + id);
    } catch (e) {
      add('Ошибка Google: ' + String(e));
    }
  }

  const diag = appGroupDiagnostics();

  return (
    <View style={s.root}>
      <StatusBar style="light" />
      <View style={s.bar}>
        {onBack && <Pressable onPress={onBack} hitSlop={12}><Text style={s.sub}>‹ назад</Text></Pressable>}
        <Text style={s.brand}>{APP_NAME}</Text>
        <Text style={s.sub}>проверка этапа 0: виджет и Google Drive</Text>
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={s.win}>
          <Text style={s.h}>Виджет</Text>
          <TextInput style={s.input} value={text} onChangeText={setText} multiline />
          <Btn label="Отправить в виджет" onPress={toWidget} main />
          {Platform.OS === 'ios' && (
            <Text style={s.small}>
              App Group: {diag.map((d) => `${d.container ? '✓' : '✗'} ${d.group}`).join('\n') || 'не найдено'}
            </Text>
          )}
        </View>
        <View style={s.win}>
          <Text style={s.h}>Google Drive</Text>
          <Text style={s.small}>Войти и записать spike.md в папку «{FOLDER_NAME}»</Text>
          <Btn label="Войти и записать" onPress={toDrive} main />
        </View>
        <View style={s.win}>
          <Text style={s.h}>Журнал</Text>
          {log.length === 0 ? <Text style={s.small}>пока пусто</Text> : log.map((l, i) => <Text key={i} style={s.log}>{l}</Text>)}
        </View>
      </ScrollView>
    </View>
  );
}

function Btn({ label, onPress, main }: { label: string; onPress: () => void; main?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.btn, main && s.btnMain, pressed && { opacity: 0.8 }]}>
      <Text style={[s.btnText, main && { color: C.goldText }]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.ivory },
  bar: { backgroundColor: C.brown, paddingTop: 54, paddingBottom: 14, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: C.gold },
  brand: { fontFamily: Platform.select({ ios: 'Georgia', default: 'serif' }), fontStyle: 'italic', fontSize: 30, color: C.gold2 },
  sub: { color: '#cbb994', fontSize: 13, marginTop: 2 },
  win: { margin: 14, marginBottom: 0, padding: 14, backgroundColor: C.paper, borderWidth: 1, borderColor: C.gold2, borderRadius: 5 },
  h: { fontFamily: Platform.select({ ios: 'Georgia', default: 'serif' }), fontSize: 22, fontWeight: '700', color: C.ink, marginBottom: 8 },
  input: { borderWidth: 1, borderColor: C.ivory3, backgroundColor: '#fff2cc', borderRadius: 5, padding: 10, fontSize: 16, color: C.ink, minHeight: 70 },
  btn: { marginTop: 10, height: 42, borderRadius: 6, borderWidth: 1, borderColor: C.ivory3, alignItems: 'center', justifyContent: 'center', backgroundColor: C.paper },
  btnMain: { backgroundColor: C.brown, borderColor: C.gold },
  btnText: { fontSize: 15, fontWeight: '600', color: C.ink },
  small: { fontSize: 12.5, color: C.inkSoft, marginTop: 6 },
  log: { fontSize: 12, color: C.ink, fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), marginTop: 3 },
});
