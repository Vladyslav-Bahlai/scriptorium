// Управление синхронизацией: вход Google, автосинхронизация, кнопка «синхронизировать сейчас», статус.
// Автосинхронизация: при запуске, при возврате в приложение, через 3 с после правки, раз в минуту
// пока приложение открыто. Ошибки — повтор с нарастающей паузой.
import { AppState } from 'react-native';
import { GoogleSignin, isSuccessResponse } from '@react-native-google-signin/google-signin';
import google from '../../config/google.json';
import * as repo from '../data/repo';
import type { Store } from '../data/store';
import { SyncEngine } from './engine';
import { restDrive } from './drive-rest';
import { AuthError } from './drive-api';

export type SyncStatus = 'off' | 'idle' | 'syncing' | 'error';
export type SyncState = { status: SyncStatus; email: string | null; lastSyncAt: string | null; error: string | null; auto: boolean };

const DEBOUNCE = 3000;
const PERIOD = 60000;

export class SyncController {
  state: SyncState;
  private listeners = new Set<() => void>();
  private engine: SyncEngine;
  private debounce: ReturnType<typeof setTimeout> | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private failures = 0;
  private retry: ReturnType<typeof setTimeout> | null = null;

  constructor(private store: Store, private db: repo.Sql) {
    GoogleSignin.configure({ webClientId: google.webClientId, iosClientId: google.iosClientId, scopes: ['https://www.googleapis.com/auth/drive.file'] });
    this.engine = new SyncEngine(store, db, restDrive(() => this.token()), 'phone');
    this.state = {
      status: 'off',
      email: repo.kvGet(db, 'googleEmail'),
      lastSyncAt: repo.kvGet(db, 'lastSyncAt'),
      error: null,
      auto: repo.kvGet(db, 'autoSync') !== '0',
    };
  }

  subscribe = (l: () => void) => { this.listeners.add(l); return () => this.listeners.delete(l); };
  getState = () => this.state;
  private set(p: Partial<SyncState>) { this.state = { ...this.state, ...p }; this.listeners.forEach((l) => l()); }

  private async token() {
    const t = await GoogleSignin.getTokens(); // обновляет токен сам, если истёк
    return t.accessToken;
  }

  /** Запуск приложения: тихий вход, если раньше уже входили. */
  async start() {
    AppState.addEventListener('change', (s) => {
      if (s === 'active') { this.kick(0); this.startTimer(); }
      else { this.stopTimer(); this.kick(0); } // уход в фон — отправить сразу
    });
    this.store.subscribe(() => this.onLocalChange());
    if (!this.state.email) return;
    try {
      const r = await GoogleSignin.signInSilently();
      if (r.type === 'success') {
        this.set({ status: 'idle', email: r.data.user.email });
        this.startTimer();
        this.kick(0);
      } else this.set({ status: 'off' });
    } catch {
      this.set({ status: 'error', error: 'Не удалось войти в Google — откройте Настройки' });
    }
  }

  async signIn() {
    await GoogleSignin.hasPlayServices();
    const r = await GoogleSignin.signIn();
    if (!isSuccessResponse(r)) return false;
    repo.kvSet(this.db, 'googleEmail', r.data.user.email);
    this.set({ status: 'idle', email: r.data.user.email, error: null });
    this.startTimer();
    await this.syncNow();
    return true;
  }

  async signOut() {
    await GoogleSignin.signOut().catch(() => {});
    repo.kvSet(this.db, 'googleEmail', null);
    this.stopTimer();
    this.set({ status: 'off', email: null });
  }

  setAuto(auto: boolean) {
    repo.kvSet(this.db, 'autoSync', auto ? '1' : '0');
    this.set({ auto });
    if (auto) { this.startTimer(); this.kick(0); } else this.stopTimer();
  }

  /** Кнопка «Синхронизировать сейчас». */
  async syncNow() {
    if (this.state.status === 'off') return;
    this.set({ status: 'syncing', error: null });
    try {
      await this.engine.sync();
      this.failures = 0;
      this.set({ status: 'idle', lastSyncAt: repo.kvGet(this.db, 'lastSyncAt'), error: null });
    } catch (e) {
      this.failures++;
      const msg = e instanceof AuthError ? 'Нужно войти в Google заново' : String((e as Error)?.message ?? e);
      this.set({ status: 'error', error: msg });
      if (this.state.auto && !(e instanceof AuthError)) {
        const delay = Math.min(5 * 60000, 2000 * 2 ** this.failures);
        if (this.retry) clearTimeout(this.retry);
        this.retry = setTimeout(() => this.syncNow(), delay);
      }
    }
  }

  private onLocalChange() {
    if (!this.state.auto || this.state.status === 'off' || this.state.status === 'syncing') return;
    if (!this.store.hasPending() && repo.dirtyIds(this.db).length === 0) return; // изменения пришли из Drive
    this.kick(DEBOUNCE);
  }

  private kick(delay: number) {
    if (!this.state.auto || this.state.status === 'off') return;
    if (this.debounce) clearTimeout(this.debounce);
    this.debounce = setTimeout(() => this.syncNow(), delay);
  }
  private startTimer() {
    if (this.timer || !this.state.auto) return;
    this.timer = setInterval(() => this.kick(0), PERIOD);
  }
  private stopTimer() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
