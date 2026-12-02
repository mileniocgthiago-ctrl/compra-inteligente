// Modelo de dados. Todo registro tem id estável (string) e updatedAt, para permitir
// sincronização em nuvem no futuro sem trocar o formato.

export type Unit = 'un' | 'kg' | 'pct' | 'L';
export const UNIT_LABEL: Record<Unit, string> = { un: 'un', kg: 'kg', pct: 'pct', L: 'L' };

export interface Synced {
  id: string;
  updatedAt: number;
}

export interface Product extends Synced {
  name: string;
  categoryId: string;
  unit: Unit;
  /** quantidade padrão por ciclo (planejamento) */
  defaultQty: number;
  /** preço de referência quando não há histórico */
  refPrice: number;
  refPriceSource: 'nfce' | 'estimativa' | 'manual';
  /** 1 essencial, 2 importante, 3 pode cortar */
  priority: 1 | 2 | 3;
  /** códigos de barras / códigos internos que identificam o produto nas notas */
  codes: string[];
  brands: string;
  /** descrições de nota já vistas para este produto (aprendizado) */
  aliases: string[];
  archived?: boolean;
}

export interface Store extends Synced {
  name: string;
  cnpj?: string;
  address?: string;
}

export type PurchaseStatus = 'completa' | 'parcial' | 'so-total';

export interface Purchase extends Synced {
  /** yyyy-mm-dd */
  date: string;
  /** ciclo de abastecimento (yyyy-mm). Compras complementares podem pertencer ao ciclo anterior. */
  cycle: string;
  storeId?: string;
  storeName: string;
  total: number;
  discount: number;
  itemCount?: number;
  source: 'nfce' | 'manual' | 'lista';
  status: PurchaseStatus;
  accessKey?: string;
  number?: string;
  series?: string;
  note?: string;
}

export interface PurchaseItem extends Synced {
  purchaseId: string;
  productId?: string;
  date: string;
  storeId?: string;
  rawName: string;
  code?: string;
  qty: number;
  unit: Unit;
  unitPrice: number;
  total: number;
}

export interface ListItem extends Synced {
  productId: string;
  qty: number;
  /** preço unitário usado no cálculo (último pago, referência ou digitado) */
  price: number;
  priceFromUser: boolean;
  inCart: boolean;
}

export interface StockItem extends Synced {
  productId: string;
  qty: number;
}

export interface Settings {
  monthlyBudget: number;
  familySize: number;
  city: string;
  preferredStore: string;
  /** limites de alerta em fração do orçamento */
  alertLevels: number[];
  categoryBudgets: Record<string, number>;
  currentCycle?: string;
}

export const STORE_NAMES = ['products', 'stores', 'purchases', 'purchaseItems', 'list', 'stock'] as const;
export type StoreName = (typeof STORE_NAMES)[number];

export interface BackupFile {
  app: 'compra-inteligente';
  schemaVersion: number;
  exportedAt: string;
  settings: Settings;
  data: Record<StoreName, Synced[]>;
}
