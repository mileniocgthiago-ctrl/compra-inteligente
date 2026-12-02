import type { BackupFile, ListItem, Product, Purchase, PurchaseItem, Settings, Store, StoreName, Synced } from './schema';
import { STORE_NAMES } from './schema';
import { getAll, getDB, getSettings, putMany, put, removeMany, saveSettings, uid, SCHEMA_VERSION } from './db';
import type { ParsedReceipt } from '../domain/nfce';
import { guessCategory } from '../domain/nfce';
import { cycleOf, round2 } from '../domain/format';
import { lineTotal } from '../domain/budget';

export interface ImportResult {
  purchase: Purchase;
  matched: number;
  newProducts: number;
  replaced?: string;
}

/** Encontra uma compra já registrada que corresponde a esta nota (mesma chave, ou mesmo número/série, ou "só total" na mesma data e valor). */
export function findExisting(purchases: Purchase[], r: ParsedReceipt): Purchase | undefined {
  return purchases.find((p) =>
    (r.accessKey && p.accessKey === r.accessKey) ||
    (r.number && p.number === r.number && (!r.series || !p.series || p.series === r.series)) ||
    (p.status === 'so-total' && r.date === p.date && r.paid !== undefined && Math.abs(p.total - r.paid) < 0.01));
}

export async function importReceipt(r: ParsedReceipt, opts: { cycle?: string; storeName?: string } = {}): Promise<ImportResult> {
  const [products, stores, purchases] = await Promise.all([
    getAll<Product>('products'), getAll<Store>('stores'), getAll<Purchase>('purchases'),
  ]);
  const existing = findExisting(purchases, r);
  if (existing && existing.status === 'completa' && existing.source === 'nfce') {
    throw new Error(`Esta nota já foi importada (compra de ${existing.date}).`);
  }
  const date = r.date ?? new Date().toISOString().slice(0, 10);

  // loja
  let store = stores.find((s) => r.cnpj && s.cnpj === r.cnpj);
  if (!store && (r.cnpj || r.issuer)) {
    store = { id: uid('store-'), name: opts.storeName || r.issuer || 'Loja', cnpj: r.cnpj, address: r.address, updatedAt: 0 };
    await put('stores', store);
  }
  const storeName = opts.storeName || store?.name || r.issuer || 'Loja';

  // produtos: por código, depois por descrição já vista
  const byCode = new Map<string, Product>();
  const byAlias = new Map<string, Product>();
  for (const p of products) {
    for (const c of p.codes) byCode.set(c, p);
    for (const a of p.aliases) byAlias.set(a.toUpperCase(), p);
  }
  const touched = new Map<string, Product>();
  let matched = 0, created = 0;
  const purchaseId = existing?.id ?? uid('purchase-');
  const items: PurchaseItem[] = r.lines.map((l) => {
    let p = byCode.get(l.code) ?? byAlias.get(l.name.toUpperCase());
    if (p) matched++;
    else {
      p = {
        id: uid('prod-'), name: prettyName(l.name), categoryId: guessCategory(l.name), unit: l.unit,
        defaultQty: 0, refPrice: l.unitPrice, refPriceSource: 'nfce', priority: 3,
        codes: l.code ? [l.code] : [], brands: '', aliases: [], updatedAt: 0,
      };
      created++;
      byCode.set(l.code, p);
    }
    if (!p.aliases.includes(l.name)) p.aliases.push(l.name);
    if (l.code && !p.codes.includes(l.code)) p.codes.push(l.code);
    touched.set(p.id, p);
    return {
      id: uid('item-'), purchaseId, productId: p.id, date, storeId: store?.id, rawName: l.name, code: l.code,
      qty: l.qty, unit: l.unit, unitPrice: l.unitPrice, total: l.total, updatedAt: 0,
    };
  });

  const purchase: Purchase = {
    id: purchaseId, date, cycle: opts.cycle ?? existing?.cycle ?? cycleOf(date), storeId: store?.id, storeName,
    total: r.paid ?? round2(items.reduce((a, i) => a + i.total, 0) - r.discount), discount: r.discount,
    itemCount: r.itemCount ?? items.length, source: 'nfce', status: r.warnings.length ? 'parcial' : 'completa',
    accessKey: r.accessKey, number: r.number, series: r.series,
    note: r.warnings.length ? r.warnings.join(' ') : 'Importada da NFC-e.', updatedAt: 0,
  };

  const db = await getDB();
  if (existing) {
    const old = (await db.getAllFromIndex('purchaseItems', 'purchaseId', existing.id)) as PurchaseItem[];
    await removeMany('purchaseItems', old.map((o) => o.id));
  }
  await putMany('products', [...touched.values()]);
  await put('purchases', purchase);
  await putMany('purchaseItems', items);
  return { purchase, matched, newProducts: created, replaced: existing?.id };
}

function prettyName(s: string): string {
  return s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
}

/** Registra o que está no carrinho como uma compra e tira esses itens da lista. */
export async function registerCart(list: ListItem[], products: Map<string, Product>, opts: { date: string; storeName: string; cycle: string; total?: number }) {
  const inCart = list.filter((l) => l.inCart);
  if (!inCart.length) throw new Error('Nenhum item marcado no carrinho.');
  const purchaseId = uid('purchase-');
  const items: PurchaseItem[] = inCart.map((l) => ({
    id: uid('item-'), purchaseId, productId: l.productId, date: opts.date, rawName: products.get(l.productId)?.name ?? '',
    qty: l.qty, unit: products.get(l.productId)?.unit ?? 'un', unitPrice: l.price, total: lineTotal(l), updatedAt: 0,
  }));
  const sum = round2(items.reduce((a, i) => a + i.total, 0));
  const purchase: Purchase = {
    id: purchaseId, date: opts.date, cycle: opts.cycle, storeName: opts.storeName, total: opts.total ?? sum,
    discount: opts.total !== undefined ? round2(sum - opts.total) : 0, itemCount: items.length,
    source: 'lista', status: 'completa', note: 'Registrada a partir da lista do app.', updatedAt: 0,
  };
  await put('purchases', purchase);
  await putMany('purchaseItems', items);
  await removeMany('list', inCart.map((l) => l.id));
  return purchase;
}

export async function addManualPurchase(p: { date: string; cycle: string; storeName: string; total: number; note?: string }) {
  const purchase: Purchase = { id: uid('purchase-'), ...p, discount: 0, source: 'manual', status: 'so-total', updatedAt: 0 };
  await put('purchases', purchase);
  return purchase;
}

export async function deletePurchase(id: string) {
  const db = await getDB();
  const old = (await db.getAllFromIndex('purchaseItems', 'purchaseId', id)) as PurchaseItem[];
  await removeMany('purchaseItems', old.map((o) => o.id));
  await removeMany('purchases', [id]);
}

// ---------- Backup ----------

export async function exportBackup(): Promise<BackupFile> {
  const data = {} as Record<StoreName, Synced[]>;
  for (const s of STORE_NAMES) data[s] = await getAll<Synced>(s);
  return { app: 'compra-inteligente', schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), settings: await getSettings(), data };
}

export function validateBackup(x: unknown): BackupFile {
  const b = x as BackupFile;
  if (!b || b.app !== 'compra-inteligente' || typeof b.data !== 'object') throw new Error('Arquivo não é um backup do Compra Inteligente.');
  if (b.schemaVersion > SCHEMA_VERSION) throw new Error('Backup feito numa versão mais nova do app. Atualize o app antes de restaurar.');
  for (const s of STORE_NAMES) {
    const arr = b.data[s] ?? [];
    if (!Array.isArray(arr) || arr.some((r) => !r || typeof r.id !== 'string')) throw new Error(`Backup corrompido em "${s}".`);
  }
  return b;
}

/** Restaura: 'substituir' apaga tudo antes; 'mesclar' mantém o registro mais recente de cada id. */
export async function restoreBackup(b: BackupFile, mode: 'substituir' | 'mesclar') {
  const db = await getDB();
  const tx = db.transaction([...STORE_NAMES, 'meta'], 'readwrite');
  for (const s of STORE_NAMES) {
    const store = tx.objectStore(s);
    if (mode === 'substituir') await store.clear();
    for (const rec of b.data[s] ?? []) {
      if (mode === 'mesclar') {
        const cur = (await store.get(rec.id)) as Synced | undefined;
        if (cur && cur.updatedAt > rec.updatedAt) continue;
      }
      await store.put(rec);
    }
  }
  if (mode === 'substituir' || !(await tx.objectStore('meta').get('settings'))) {
    await tx.objectStore('meta').put(b.settings, 'settings');
  }
  await tx.done;
}

export async function updateSettings(s: Settings) {
  await saveSettings(s);
}

export function toCSV(rows: (string | number | undefined)[][]): string {
  return rows.map((r) => r.map((v) => {
    const s = v === undefined ? '' : typeof v === 'number' ? String(v).replace('.', ',') : v;
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(';')).join('\n');
}
