import { createContext, type ComponentChildren } from 'preact';
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ListItem, Product, Purchase, PurchaseItem, Settings, Store } from './db/schema';
import { getAll, getSettings, putMany, put, remove, saveSettings, uid } from './db/db';
import { computeStats, planningPrice, type ProductStats } from './domain/insights';
import { snapshot, spentInCycle, type BudgetSnapshot, type AlertLevel } from './domain/budget';
import { cycleOf, todayISO } from './domain/format';
import { CATEGORIES, type CategoryDef } from './data/categories';

export interface Toast { id: number; text: string; action?: { label: string; run: () => void } }

export interface AppState {
  ready: boolean;
  settings: Settings;
  products: Product[];
  pmap: Map<string, Product>;
  stores: Store[];
  purchases: Purchase[];
  items: PurchaseItem[];
  list: ListItem[];
  stats: Map<string, ProductStats>;
  cycle: string;
  categories: CategoryDef[];
  snap: BudgetSnapshot;
  reload: () => Promise<void>;
  saveList: (items: ListItem[]) => Promise<void>;
  updateListItem: (l: ListItem) => Promise<void>;
  removeListItem: (id: string) => Promise<void>;
  addToList: (productId: string, qty?: number) => Promise<void>;
  saveProduct: (p: Product) => Promise<void>;
  setSettings: (s: Settings) => Promise<void>;
  toasts: Toast[];
  toast: (text: string, action?: Toast['action']) => void;
  dismiss: (id: number) => void;
}

const Ctx = createContext<AppState | null>(null);
export const useApp = () => useContext(Ctx)!;

const LEVEL_ORDER: AlertLevel[] = ['ok', 'atencao', 'alerta', 'estouro'];
const LEVEL_MSG: Record<AlertLevel, string> = {
  ok: '',
  atencao: 'Atenção: a compra projetada passou de 70% do orçamento.',
  alerta: 'Alerta: projeção acima de 85% do orçamento. Confira os ajustes sugeridos.',
  estouro: 'Orçamento estourado na projeção. Veja as sugestões de ajuste na lista.',
};

export function AppProvider({ children }: { children: ComponentChildren }) {
  const [ready, setReady] = useState(false);
  const [settings, setSettingsState] = useState<Settings | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [items, setItems] = useState<PurchaseItem[]>([]);
  const [list, setList] = useState<ListItem[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const lastLevel = useRef<AlertLevel | null>(null);

  const toast = useCallback((text: string, action?: Toast['action']) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text, action }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), action ? 8000 : 4500);
  }, []);
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const reload = useCallback(async () => {
    const [s, p, st, pu, it, li] = await Promise.all([
      getSettings(), getAll<Product>('products'), getAll<Store>('stores'), getAll<Purchase>('purchases'),
      getAll<PurchaseItem>('purchaseItems'), getAll<ListItem>('list'),
    ]);
    // aprendizado: itens da lista sem preço digitado acompanham o último preço pago
    const stats = computeStats(p, pu, it);
    const pm = new Map(p.map((x) => [x.id, x]));
    const refreshed = li.filter((l) => {
      const prod = pm.get(l.productId);
      if (!prod || l.priceFromUser) return false;
      const price = planningPrice(prod, stats.get(prod.id));
      if (Math.abs(price - l.price) < 0.001) return false;
      l.price = price;
      return true;
    });
    if (refreshed.length) await putMany('list', refreshed);
    setSettingsState(s); setProducts(p); setStores(st); setPurchases(pu); setItems(it); setList(li);
    setReady(true);
  }, []);

  useEffect(() => { reload(); }, [reload]);

  const pmap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const stats = useMemo(() => computeStats(products, purchases, items), [products, purchases, items]);
  const cycle = settings?.currentCycle ?? cycleOf(todayISO());
  const categories = useMemo(
    () => CATEGORIES.map((c) => ({ ...c, budget: settings?.categoryBudgets[c.id] ?? c.budget })),
    [settings],
  );
  const snap = useMemo(
    () => snapshot(settings?.monthlyBudget ?? 1600, spentInCycle(purchases, cycle), list, pmap, settings?.alertLevels ?? [0.7, 0.85, 1]),
    [settings, purchases, cycle, list, pmap],
  );

  // alertas progressivos: avisa só quando o nível SOBE
  useEffect(() => {
    if (!ready) return;
    const prev = lastLevel.current;
    lastLevel.current = snap.level;
    if (prev === null) return;
    if (LEVEL_ORDER.indexOf(snap.level) > LEVEL_ORDER.indexOf(prev)) {
      toast(LEVEL_MSG[snap.level]);
      try { navigator.vibrate?.(snap.level === 'estouro' ? [120, 60, 120] : 80); } catch { /* sem vibração */ }
    }
  }, [snap.level, ready, toast]);

  const saveList = useCallback(async (next: ListItem[]) => {
    const ids = new Set(next.map((l) => l.id));
    for (const l of list) if (!ids.has(l.id)) await remove('list', l.id);
    await putMany('list', next);
    setList([...next]);
  }, [list]);

  const updateListItem = useCallback(async (l: ListItem) => {
    await put('list', l);
    setList((cur) => cur.map((x) => (x.id === l.id ? { ...l } : x)));
  }, []);

  const removeListItem = useCallback(async (id: string) => {
    await remove('list', id);
    setList((cur) => cur.filter((x) => x.id !== id));
  }, []);

  const addToList = useCallback(async (productId: string, qty?: number) => {
    const prod = pmap.get(productId);
    if (!prod) return;
    const existing = list.find((l) => l.productId === productId);
    if (existing) { toast(`${prod.name} já está na lista.`); return; }
    const s = stats.get(productId);
    const l: ListItem = {
      id: uid('list-'), productId, qty: qty ?? (prod.defaultQty || s?.learnedQty || 1),
      price: planningPrice(prod, s), priceFromUser: false, inCart: false, updatedAt: 0,
    };
    await put('list', l);
    setList((cur) => [...cur, l]);
  }, [pmap, list, stats, toast]);

  const saveProduct = useCallback(async (p: Product) => {
    await put('products', p);
    setProducts((cur) => (cur.some((x) => x.id === p.id) ? cur.map((x) => (x.id === p.id ? { ...p } : x)) : [...cur, p]));
  }, []);

  const setSettings = useCallback(async (s: Settings) => {
    await saveSettings(s);
    setSettingsState({ ...s });
  }, []);

  if (!settings) return <div class="empty">Carregando…</div>;

  const value: AppState = {
    ready, settings, products, pmap, stores, purchases, items, list, stats, cycle, categories, snap,
    reload, saveList, updateListItem, removeListItem, addToList, saveProduct, setSettings, toasts, toast, dismiss,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
