import type { IDBPDatabase } from 'idb';
import type { ListItem, Product } from './schema';
import { CATALOG } from '../data/catalog';

// Os dados de compras da família NÃO ficam no código (o repositório é público).
// Eles entram pelo arquivo de dados da família, restaurado em Mais → Backup → Mesclar.

type DB = IDBPDatabase<unknown>;

export interface DataMigration {
  version: number;
  description: string;
  run: (db: DB) => Promise<void>;
}

export function seedProducts(now = Date.now()): Product[] {
  return CATALOG.map((c) => ({ ...c, codes: [...c.codes], aliases: [], updatedAt: now }));
}

export function defaultList(products: Product[], now = Date.now()): ListItem[] {
  return products
    .filter((p) => p.defaultQty > 0 && !p.archived)
    .map((p) => ({
      id: `list-${p.id}`, productId: p.id, qty: p.defaultQty, price: p.refPrice,
      priceFromUser: false, inCart: false, updatedAt: now,
    }));
}

export const DATA_MIGRATIONS: DataMigration[] = [
  {
    version: 1,
    description: 'Catálogo inicial e lista padrão.',
    async run(db) {
      // Só semeia se o banco estiver vazio (ex.: uma restauração de backup antes da semente).
      if ((await db.count('products')) > 0) return;
      const now = Date.now();
      const products = seedProducts(now);
      const tx = db.transaction(['products', 'list'], 'readwrite');
      for (const p of products) tx.objectStore('products').put(p);
      for (const l of defaultList(products, now)) tx.objectStore('list').put(l);
      await tx.done;
    },
  },
];
