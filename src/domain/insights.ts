// Aprendizado a partir das compras reais: preço por produto, por loja, quantidade por ciclo.
import type { Product, Purchase, PurchaseItem } from '../db/schema';
import { round2 } from './format';

export interface StorePrice {
  storeName: string;
  lastPrice: number;
  lastDate: string;
  minPrice: number;
}

export interface ProductStats {
  productId: string;
  timesBought: number;
  lastPrice?: number;
  lastDate?: string;
  minPrice?: number;
  minStore?: string;
  avgPrice?: number;
  /** preço médio (ponderado pela quantidade) da compra mais recente; usado no planejamento */
  recentPrice?: number;
  /** quantidade comprada por ciclo, só em ciclos com nota detalhada */
  qtyByCycle: Record<string, number>;
  /** sugestão de quantidade por ciclo aprendida das compras (média dos ciclos detalhados) */
  learnedQty?: number;
  byStore: StorePrice[];
  history: { date: string; unitPrice: number; qty: number; storeName: string }[];
}

export function computeStats(products: Product[], purchases: Purchase[], items: PurchaseItem[]): Map<string, ProductStats> {
  const purchaseById = new Map(purchases.map((p) => [p.id, p]));
  const out = new Map<string, ProductStats>();
  for (const p of products) {
    out.set(p.id, { productId: p.id, timesBought: 0, qtyByCycle: {}, byStore: [], history: [] });
  }
  const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date));
  const detailedCycles = new Set<string>();
  for (const it of sorted) {
    if (!it.productId) continue;
    const s = out.get(it.productId);
    if (!s) continue;
    const pur = purchaseById.get(it.purchaseId);
    const storeName = pur?.storeName ?? 'Loja';
    const cycle = pur?.cycle ?? it.date.slice(0, 7);
    detailedCycles.add(cycle);
    s.history.push({ date: it.date, unitPrice: it.unitPrice, qty: it.qty, storeName });
    s.qtyByCycle[cycle] = round2((s.qtyByCycle[cycle] ?? 0) + it.qty);
    s.lastPrice = it.unitPrice;
    s.lastDate = it.date;
    if (s.minPrice === undefined || it.unitPrice < s.minPrice) {
      s.minPrice = it.unitPrice;
      s.minStore = storeName;
    }
    let sp = s.byStore.find((b) => b.storeName === storeName);
    if (!sp) {
      sp = { storeName, lastPrice: it.unitPrice, lastDate: it.date, minPrice: it.unitPrice };
      s.byStore.push(sp);
    }
    sp.lastPrice = it.unitPrice;
    sp.lastDate = it.date;
    sp.minPrice = Math.min(sp.minPrice, it.unitPrice);
  }
  for (const s of out.values()) {
    if (!s.history.length) continue;
    // conta "vezes comprado" por compra distinta, não por linha da nota
    s.timesBought = new Set(s.history.map((h) => h.date + h.storeName)).size;
    const totalQty = s.history.reduce((a, h) => a + h.qty, 0);
    s.avgPrice = round2(s.history.reduce((a, h) => a + h.unitPrice * h.qty, 0) / (totalQty || 1));
    const recent = s.history.filter((h) => h.date === s.lastDate);
    const rq = recent.reduce((a, h) => a + h.qty, 0);
    s.recentPrice = round2(recent.reduce((a, h) => a + h.unitPrice * h.qty, 0) / (rq || 1));
    const cycles = Object.values(s.qtyByCycle);
    // média sobre todos os ciclos detalhados (ciclo sem compra conta zero)
    s.learnedQty = round2(cycles.reduce((a, b) => a + b, 0) / Math.max(detailedCycles.size, 1));
  }
  return out;
}

/** Preço a usar no planejamento: o da compra mais recente (média se vieram marcas diferentes), senão a referência do catálogo. */
export function planningPrice(p: Product, s?: ProductStats): number {
  return s?.recentPrice ?? p.refPrice;
}
