// Адаптер expo-sqlite к интерфейсу Sql.
import * as SQLite from 'expo-sqlite';
import type { Sql } from './repo';

export function openSql(name = 'scriptorium.db'): Sql {
  const db = SQLite.openDatabaseSync(name);
  db.execSync('PRAGMA journal_mode = WAL;');
  return {
    exec: (sql) => db.execSync(sql),
    run: (sql, params = []) => {
      db.runSync(sql, params as SQLite.SQLiteBindValue[]);
    },
    all: <T,>(sql: string, params: unknown[] = []) => db.getAllSync<T>(sql, params as SQLite.SQLiteBindValue[]),
    tx: (fn) => db.withTransactionSync(fn),
  };
}
