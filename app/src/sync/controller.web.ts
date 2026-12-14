// Веб-версия только для скриншотов: синхронизации нет.
import type { Store } from '../data/store';
import type { Sql } from '../data/repo';
export type SyncStatus = 'off' | 'idle' | 'syncing' | 'error';
export type SyncState = { status: SyncStatus; email: string | null; lastSyncAt: string | null; error: string | null; auto: boolean };
export class SyncController {
  state: SyncState = { status: 'idle', email: 'bahlay.v@gmail.com', lastSyncAt: new Date().toISOString(), error: null, auto: true };
  constructor(_s: Store, _d: Sql) {}
  subscribe = (_l: () => void) => () => {};
  getState = () => this.state;
  async start() {}
  async signIn() { return true; }
  async signOut() {}
  setAuto(_a: boolean) {}
  async syncNow() {}
}
