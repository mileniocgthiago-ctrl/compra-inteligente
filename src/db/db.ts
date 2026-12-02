import { openDB, type IDBPDatabase } from 'idb';
import type { Settings, StoreName } from './schema';
import { CATEGORIES } from '../data/categories';
import { DATA_MIGRATIONS } from './seed';

export const DB_NAME = 'compra-inteligente';
/**
 * Versão do esquema do IndexedDB. Para mudar a estrutura, aumente o número e acrescente
 * um passo em SCHEMA_STEPS. Os passos antigos nunca são editados: um aparelho que esteja
 * na versão 1 roda todos os passos seguintes, em ordem, sem perder dados.
 */
export const SCHEMA_VERSION = 1;

type DB = IDBPDatabase<unknown>;

const SCHEMA_STEPS: Record<number, (db: DB) => void> = {
  1: (db) => {
    db.createObjectStore('meta');
    const products = db.createObjectStore('products', { keyPath: 'id' });
    products.createIndex('categoryId', 'categoryId');
    db.createObjectStore('stores', { keyPath: 'id' });
    const purchases = db.createObjectStore('purchases', { keyPath: 'id' });
    purchases.createIndex('date', 'date');
    purchases.createIndex('cycle', 'cycle');
    const items = db.createObjectStore('purchaseItems', { keyPath: 'id' });
    items.createIndex('purchaseId', 'purchaseId');
    items.createIndex('productId', 'productId');
    db.createObjectStore('list', { keyPath: 'id' });
    db.createObjectStore('stock', { keyPath: 'id' });
  },
};

export const DEFAULT_SETTINGS: Settings = {
  monthlyBudget: 1600,
  familySize: 4,
  city: '',
  preferredStore: 'Assaí',
  alertLevels: [0.7, 0.85, 1],
  categoryBudgets: Object.fromEntries(CATEGORIES.map((c) => [c.id, c.budget])),
};

let dbPromise: Promise<DB> | null = null;

export function getDB(): Promise<DB> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, SCHEMA_VERSION, {
      upgrade(db, oldVersion, newVersion) {
        for (let v = oldVersion + 1; v <= (newVersion ?? SCHEMA_VERSION); v++) SCHEMA_STEPS[v]?.(db);
      },
      blocked() {
        console.warn('Atualização do banco aguardando outra aba fechar.');
      },
    }).then(async (db) => {
      await runDataMigrations(db);
      return db;
    });
  }
  return dbPromise;
}

/** Migrações de dados (sementes e correções). Cada uma roda uma única vez por aparelho. */
async function runDataMigrations(db: DB) {
  const current = ((await db.get('meta', 'dataVersion')) as number | undefined) ?? 0;
  for (const m of DATA_MIGRATIONS) {
    if (m.version <= current) continue;
    await m.run(db);
    await db.put('meta', m.version, 'dataVersion');
  }
}

export async function getSettings(): Promise<Settings> {
  const db = await getDB();
  const s = (await db.get('meta', 'settings')) as Settings | undefined;
  return { ...DEFAULT_SETTINGS, ...s, categoryBudgets: { ...DEFAULT_SETTINGS.categoryBudgets, ...s?.categoryBudgets } };
}

export async function saveSettings(s: Settings) {
  const db = await getDB();
  await db.put('meta', s, 'settings');
}

export async function getAll<T>(store: StoreName): Promise<T[]> {
  const db = await getDB();
  return (await db.getAll(store)) as T[];
}

export async function put<T extends { id: string; updatedAt: number }>(store: StoreName, value: T) {
  const db = await getDB();
  value.updatedAt = Date.now();
  await db.put(store, value);
}

export async function putMany<T extends { id: string; updatedAt: number }>(store: StoreName, values: T[]) {
  const db = await getDB();
  const tx = db.transaction(store, 'readwrite');
  const now = Date.now();
  for (const v of values) {
    v.updatedAt = now;
    tx.store.put(v);
  }
  await tx.done;
}

export async function remove(store: StoreName, id: string) {
  const db = await getDB();
  await db.delete(store, id);
}

export async function removeMany(store: StoreName, ids: string[]) {
  const db = await getDB();
  const tx = db.transaction(store, 'readwrite');
  for (const id of ids) tx.store.delete(id);
  await tx.done;
}

export function uid(prefix = ''): string {
  const r = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
  return prefix + r;
}

/** Para testes: fecha e esquece a conexão. */
export async function _resetConnection() {
  if (dbPromise) (await dbPromise).close();
  dbPromise = null;
}
