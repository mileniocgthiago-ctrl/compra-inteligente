import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { CATALOG } from '../src/data/catalog';
import { CATEGORIES } from '../src/data/categories';
import { seedProducts, defaultList } from '../src/db/seed';
import { parseSefazText, accessKeyFrom, infoFromKey } from '../src/domain/nfce';
import { snapshot, buildAdjustments, applySuggestion, levelFor } from '../src/domain/budget';
import { computeStats, planningPrice } from '../src/domain/insights';
import { parseBR, round2 } from '../src/domain/format';
import { getDB, getAll } from '../src/db/db';
import { exportBackup, importReceipt, restoreBackup, validateBackup, addManualPurchase } from '../src/db/actions';
import type { Product, Purchase, PurchaseItem, ListItem } from '../src/db/schema';
import { sefazText, SAMPLE, SAMPLE_HEAD, SAMPLE_KEY, freshDB } from './helpers';

describe('catálogo', () => {
  it('ids únicos, categorias válidas, metas somam R$ 1.600', () => {
    const ids = CATALOG.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    const cats = new Set(CATEGORIES.map((c) => c.id));
    expect(CATALOG.filter((c) => !cats.has(c.categoryId))).toEqual([]);
    expect(CATEGORIES.reduce((a, c) => a + c.budget, 0)).toBe(1600);
  });
  it('nenhum código de barras pertence a dois produtos', () => {
    const seen = new Map<string, string>();
    for (const c of CATALOG) for (const code of c.codes) {
      expect(seen.get(code), `${code} em ${seen.get(code)} e ${c.id}`).toBeUndefined();
      seen.set(code, c.id);
    }
  });
  it('lista padrão fica perto do orçamento', () => {
    const total = round2(defaultList(seedProducts()).reduce((a, x) => a + x.qty * x.price, 0));
    expect(total).toBeGreaterThan(1300);
    expect(total).toBeLessThan(1700);
  });
});

describe('leitura de NFC-e', () => {
  it('lê o texto da consulta da SEFAZ-MS', () => {
    const r = parseSefazText(sefazText());
    expect(r.lines).toHaveLength(5);
    expect(r).toMatchObject({ paid: 123.9, discount: 1, gross: 124.9, number: '12345', series: '101', date: '2026-12-01', accessKey: SAMPLE_KEY, issuer: 'MERCADO EXEMPLO LTDA' });
    expect(r.warnings).toEqual([]);
    expect(r.lines.find((l) => l.code === '210')).toMatchObject({ qty: 2.415, unit: 'kg', unitPrice: 6.49, total: 15.67 });
  });
  it('avisa quando falta parte do texto', () => {
    expect(parseSefazText(sefazText(SAMPLE.slice(0, 3))).warnings.length).toBeGreaterThan(0);
  });
  it('extrai a chave do link do QR Code', () => {
    const k = accessKeyFrom(`https://www.dfe.ms.gov.br/nfce/qrcode/?p=${SAMPLE_KEY}|2|1|1|ABC`);
    expect(k).toBe(SAMPLE_KEY);
    expect(infoFromKey(k!)).toMatchObject({ yearMonth: '2026-12', series: '101', number: '12345', cnpj: '00.000.000/0001-91' });
  });
  it('números no formato brasileiro', () => {
    expect(parseBR('1.721,85')).toBe(1721.85);
    expect(parseBR('2,415')).toBe(2.415);
    expect(parseBR('85')).toBe(85);
  });
});

describe('orçamento e ajustes', () => {
  const products = seedProducts();
  const pmap = new Map(products.map((p) => [p.id, p]));
  const L = [0.7, 0.85, 1];
  it('total considera quantidade × preço', () => {
    const list: ListItem[] = [{ id: 'a', productId: 'frango-coxa', qty: 5, price: 10, priceFromUser: true, inCart: true, updatedAt: 0 }];
    const s = snapshot(1600, 0, list, pmap, L);
    expect(s.planned).toBe(50);
    expect(s.cart).toBe(50);
  });
  it('níveis de alerta', () => {
    expect(levelFor(0.5, L)).toBe('ok');
    expect(levelFor(0.72, L)).toBe('atencao');
    expect(levelFor(0.9, L)).toBe('alerta');
    expect(levelFor(1, L)).toBe('alerta');
    expect(levelFor(1.01, L)).toBe('estouro');
  });
  it('plano de ajuste cobre o estouro sem tocar nos essenciais', () => {
    const list = defaultList(products);
    const stats = computeStats(products, [], []);
    const snap = snapshot(1600, 300, list, pmap, L);
    const plan = buildAdjustments(snap, list, pmap, stats);
    expect(plan.covered).toBe(true);
    expect(plan.plan.every((s) => pmap.get(s.productId)!.priority !== 1)).toBe(true);
    const byId = new Map(plan.plan.map((s) => [s.listItemId, s]));
    const after = list.map((l) => (byId.has(l.id) ? applySuggestion(l, byId.get(l.id)!) : l)).filter(Boolean) as ListItem[];
    expect(snapshot(1600, 300, after, pmap, L).projected).toBeLessThanOrEqual(1600);
    expect(plan.plan.slice(0, 3).map((s) => pmap.get(s.productId)!.categoryId)).not.toContain('proteinas');
  });
  it('avisa quando só os essenciais já estouram', () => {
    const list = defaultList(products);
    expect(buildAdjustments(snapshot(1600, 1500, list, pmap, L), list, pmap, computeStats(products, [], [])).essentialsExceed).toBe(true);
  });
  it('preço de planejamento é a média da compra mais recente', () => {
    const items = [
      { id: '1', purchaseId: 'p', productId: 'desodorante', date: '2026-12-01', rawName: 'A', qty: 1, unit: 'un', unitPrice: 10, total: 10, updatedAt: 0 },
      { id: '2', purchaseId: 'p', productId: 'desodorante', date: '2026-12-01', rawName: 'B', qty: 1, unit: 'un', unitPrice: 20, total: 20, updatedAt: 0 },
    ] as PurchaseItem[];
    const st = computeStats(products, [], items).get('desodorante');
    expect(planningPrice(pmap.get('desodorante')!, st)).toBe(15);
    expect(st!.minPrice).toBe(10);
  });
});

describe('banco local', () => {
  beforeEach(freshDB);
  it('semeia catálogo e lista uma vez, sem dados pessoais', async () => {
    await getDB();
    expect((await getAll<Product>('products')).length).toBe(CATALOG.length);
    expect((await getAll<Purchase>('purchases')).length).toBe(0);
    const { _resetConnection } = await import('../src/db/db');
    await _resetConnection();
    await getDB();
    expect((await getAll<Product>('products')).length).toBe(CATALOG.length);
  });
  it('importa nota, reconhece por código, aprende produto novo e recusa repetir', async () => {
    await getDB();
    const res = await importReceipt(parseSefazText(sefazText()));
    expect(res.matched).toBe(4);
    expect(res.newProducts).toBe(1);
    expect((await getAll<PurchaseItem>('purchaseItems')).length).toBe(5);
    await expect(importReceipt(parseSefazText(sefazText()))).rejects.toThrow(/já foi importada/);
    // o produto novo agora é reconhecido
    const prods = await getAll<Product>('products');
    expect(prods.find((p) => p.codes.includes('7890000000001'))?.aliases).toContain('PRODUTO NOVO QUALQUER');
  });
  it('nota detalhada substitui o registro "só total" correspondente', async () => {
    await getDB();
    const manual = await addManualPurchase({ date: '2026-12-01', cycle: '2026-12', storeName: 'X', total: 123.9 });
    const res = await importReceipt(parseSefazText(sefazText(SAMPLE, { ...SAMPLE_HEAD, key: undefined, num: '999' })));
    expect(res.replaced).toBe(manual.id);
    expect((await getAll<Purchase>('purchases')).length).toBe(1);
  });
  it('backup e restauração preservam tudo', async () => {
    await getDB();
    await importReceipt(parseSefazText(sefazText()));
    const b = validateBackup(JSON.parse(JSON.stringify(await exportBackup())));
    await restoreBackup({ ...b, data: { ...b.data, purchases: [] } }, 'substituir');
    expect((await getAll<Purchase>('purchases')).length).toBe(0);
    await restoreBackup(b, 'mesclar');
    expect((await getAll<Purchase>('purchases')).length).toBe(1);
    expect(() => validateBackup({ foo: 1 })).toThrow();
  });
});
