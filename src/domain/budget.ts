// Orçamento em tempo real, alertas progressivos e sugestões de ajuste.
import type { ListItem, Product, Purchase, Unit } from '../db/schema';
import { categoryById, type CategoryDef } from '../data/categories';
import type { ProductStats } from './insights';
import { round2 } from './format';

export type AlertLevel = 'ok' | 'atencao' | 'alerta' | 'estouro';

export interface BudgetSnapshot {
  budget: number;
  spent: number;
  planned: number;
  cart: number;
  projected: number;
  committed: number;
  remaining: number;
  ratio: number;
  level: AlertLevel;
  essentialsPlanned: number;
  essentialsPending: number;
}

export const lineTotal = (l: Pick<ListItem, 'qty' | 'price'>) => round2(l.qty * l.price);

export function spentInCycle(purchases: Purchase[], cycle: string): number {
  return round2(purchases.filter((p) => p.cycle === cycle).reduce((a, p) => a + p.total, 0));
}

export function levelFor(ratio: number, levels: number[]): AlertLevel {
  const [a = 0.7, b = 0.85, c = 1] = levels;
  if (ratio > c + 1e-9) return 'estouro';
  if (ratio >= b) return 'alerta';
  if (ratio >= a) return 'atencao';
  return 'ok';
}

export function snapshot(
  budget: number, spent: number, list: ListItem[], products: Map<string, Product>, levels: number[],
): BudgetSnapshot {
  let planned = 0, cart = 0, essentialsPlanned = 0, essentialsPending = 0;
  for (const l of list) {
    const t = lineTotal(l);
    planned += t;
    if (l.inCart) cart += t;
    if (products.get(l.productId)?.priority === 1) {
      essentialsPlanned += t;
      if (!l.inCart) essentialsPending += t;
    }
  }
  const projected = round2(spent + planned);
  const ratio = budget > 0 ? projected / budget : 0;
  return {
    budget, spent, planned: round2(planned), cart: round2(cart), projected,
    committed: round2(spent + cart), remaining: round2(budget - projected), ratio,
    level: levelFor(ratio, levels),
    essentialsPlanned: round2(essentialsPlanned), essentialsPending: round2(essentialsPending),
  };
}

export type SuggestionKind = 'remover' | 'reduzir' | 'trocar';

export interface Suggestion {
  listItemId: string;
  productId: string;
  kind: SuggestionKind;
  newQty?: number;
  newPrice?: number;
  saving: number;
  reason: string;
}

export interface AdjustmentPlan {
  over: number;
  plan: Suggestion[];
  planSaving: number;
  covered: boolean;
  /** só os essenciais (já gastos + pendentes) já passam do orçamento */
  essentialsExceed: boolean;
  essentialsPending: { listItemId: string; productId: string; total: number }[];
}

/** Arredonda uma quantidade reduzida de forma prática para a unidade. */
export function practicalQty(q: number, unit: Unit): number {
  if (unit === 'kg' || unit === 'L') return Math.max(0.5, Math.round(q * 2) / 2);
  return Math.max(1, Math.floor(q));
}

/**
 * Monta um plano para caber no orçamento sem tocar nos essenciais (prioridade 1)
 * nem no que já está no carrinho. Ordem de corte: categorias menos básicas primeiro
 * (bebidas, lanches, temperos...), itens de prioridade 3 antes dos de prioridade 2.
 * Para cada item escolhe UMA ação: trocar por preço menor já visto, reduzir ou remover.
 */
export function buildAdjustments(
  snap: BudgetSnapshot, list: ListItem[], products: Map<string, Product>,
  stats: Map<string, ProductStats>, categories?: CategoryDef[],
): AdjustmentPlan {
  const over = round2(snap.projected - snap.budget);
  const essentialsPending = list
    .filter((l) => !l.inCart && products.get(l.productId)?.priority === 1)
    .map((l) => ({ listItemId: l.id, productId: l.productId, total: lineTotal(l) }))
    .sort((a, b) => b.total - a.total);
  const essentialsExceed = snap.spent + snap.cart + snap.essentialsPending > snap.budget + 1e-9;
  if (over <= 0) return { over, plan: [], planSaving: 0, covered: true, essentialsExceed, essentialsPending };

  const options: (Suggestion & { order: number })[] = [];
  for (const l of list) {
    const p = products.get(l.productId);
    if (!p || l.inCart || p.priority === 1 || l.qty <= 0) continue;
    const cat = categoryById(p.categoryId, categories);
    const total = lineTotal(l);
    const s = stats.get(p.id);
    const order = cat.cutOrder * 10 + p.priority * 3;
    let best: Suggestion | null = null;

    if (p.priority === 3) {
      best = { listItemId: l.id, productId: p.id, kind: 'remover', saving: total, reason: 'Item dispensável neste ciclo' };
    } else {
      const newQty = practicalQty(l.qty / 2, p.unit);
      if (newQty < l.qty) {
        const saving = round2(total - newQty * l.price);
        best = { listItemId: l.id, productId: p.id, kind: 'reduzir', newQty, saving, reason: 'Levar metade e repor no próximo ciclo' };
      }
    }
    if (s?.minPrice !== undefined && s.minPrice < l.price - 0.01) {
      const saving = round2((l.price - s.minPrice) * l.qty);
      if (!best || (p.priority === 2 && saving >= best.saving * 0.5)) {
        best = {
          listItemId: l.id, productId: p.id, kind: 'trocar', newPrice: s.minPrice, saving,
          reason: `Menor preço já pago: ${s.minStore ?? 'outra loja'}`,
        };
      }
    }
    if (best && best.saving > 0) options.push({ ...best, order });
  }

  options.sort((a, b) => b.order - a.order || b.saving - a.saving);
  const plan: Suggestion[] = [];
  let acc = 0;
  for (const o of options) {
    if (acc >= over) break;
    const { order: _o, ...sug } = o;
    plan.push(sug);
    acc += o.saving;
  }
  return { over, plan, planSaving: round2(acc), covered: acc >= over - 0.005, essentialsExceed, essentialsPending };
}

export function applySuggestion(l: ListItem, s: Suggestion): ListItem | null {
  if (s.kind === 'remover') return null;
  if (s.kind === 'reduzir') return { ...l, qty: s.newQty ?? l.qty };
  return { ...l, price: s.newPrice ?? l.price, priceFromUser: true };
}

export interface CategoryUsage {
  categoryId: string;
  planned: number;
  budget: number;
}

export function categoryUsage(list: ListItem[], products: Map<string, Product>, budgets: Record<string, number>): CategoryUsage[] {
  const acc = new Map<string, number>();
  for (const l of list) {
    const cat = products.get(l.productId)?.categoryId ?? 'outros';
    acc.set(cat, (acc.get(cat) ?? 0) + lineTotal(l));
  }
  const ids = new Set([...Object.keys(budgets), ...acc.keys()]);
  return [...ids].map((id) => ({ categoryId: id, planned: round2(acc.get(id) ?? 0), budget: budgets[id] ?? 0 }));
}
