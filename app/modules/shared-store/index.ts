import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

export type GroupReport = { group: string; container: boolean };

type Native = {
  diagnostics(): GroupReport[];
  write(key: string, value: string): GroupReport[];
};

const native = Platform.OS === 'ios' ? requireOptionalNativeModule<Native>('SharedStore') : null;

/** Записать строку для iOS-виджета. На Android и в вебе — ничего не делает. */
export function writeForWidget(key: string, value: string): GroupReport[] {
  return native ? native.write(key, value) : [];
}

export function appGroupDiagnostics(): GroupReport[] {
  return native ? native.diagnostics() : [];
}
