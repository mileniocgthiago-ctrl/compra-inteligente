import { useState } from 'preact/hooks';
import { useApp } from '../state';
import { money, dateBR, qtyFmt, parseBR } from '../domain/format';
import { categoryById } from '../data/categories';
import { UNIT_LABEL, type Product, type Unit } from '../db/schema';
import { uid } from '../db/db';

const PRIORITY = { 1: 'Essencial', 2: 'Importante', 3: 'Pode cortar' } as const;

export function Products({ sub }: { sub: string }) {
  const { products, stats, categories, list } = useApp();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('todas');
  if (sub) return <ProductDetail id={sub} />;
  const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const inList = new Set(list.map((l) => l.productId));
  const shown = products
    .filter((p) => !p.archived && (cat === 'todas' || p.categoryId === cat))
    .filter((p) => !q || norm(p.name).includes(norm(q)) || p.codes.includes(q.trim()))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <header class="topbar">
        <div><h1>Produtos</h1><div class="sub">{products.length} no catálogo · preços aprendidos das notas</div></div>
        <a class="btn sm primary" href="#/produtos/novo">+ Novo</a>
      </header>
      <main>
        <input type="search" placeholder="Buscar por nome ou código" value={q} onInput={(e) => setQ(e.currentTarget.value)} style="margin-bottom:10px" />
        <div class="tabs">
          <button class={cat === 'todas' ? 'on' : ''} onClick={() => setCat('todas')}>Todas</button>
          {categories.map((c) => <button key={c.id} class={cat === c.id ? 'on' : ''} onClick={() => setCat(c.id)}>{c.icon} {c.name}</button>)}
        </div>
        <div class="card list-card">
          {shown.map((p) => {
            const s = stats.get(p.id);
            const cheaper = s?.minPrice !== undefined && s.lastPrice !== undefined && s.minPrice < s.lastPrice - 0.01;
            return (
              <a class="item" key={p.id} href={`#/produtos/${p.id}`} style="grid-template-columns:1fr auto;color:inherit;text-decoration:none">
                <div class="grow">
                  <div class="name">{p.name} {p.priority === 1 && <span class="ess">ESSENCIAL</span>}</div>
                  <div class="meta">
                    {categoryById(p.categoryId, categories).icon} {s?.timesBought ? `comprado ${s.timesBought}× · último ${dateBR(s.lastDate!)}` : p.refPriceSource === 'estimativa' ? 'preço estimado' : 'sem compra registrada'}
                    {inList.has(p.id) ? ' · na lista' : ''}{cheaper ? ` · já achado por ${money(s!.minPrice!)}` : ''}
                  </div>
                </div>
                <div class="num" style="text-align:right"><b>{money(s?.recentPrice ?? p.refPrice)}</b><br /><small>/{UNIT_LABEL[p.unit]}</small></div>
              </a>
            );
          })}
          {shown.length === 0 && <div class="empty">Nenhum produto.</div>}
        </div>
      </main>
    </>
  );
}

function ProductDetail({ id }: { id: string }) {
  const app = useApp();
  const isNew = id === 'novo';
  const base: Product = app.pmap.get(id) ?? {
    id: uid('prod-'), name: '', categoryId: 'mercearia', unit: 'un', defaultQty: 1, refPrice: 0, refPriceSource: 'manual',
    priority: 2, codes: [], brands: '', aliases: [], updatedAt: 0,
  };
  const [p, setP] = useState<Product>({ ...base, codes: [...base.codes] });
  const [codes, setCodes] = useState(base.codes.join(', '));
  const s = app.stats.get(base.id);
  if (!isNew && !app.pmap.get(id)) return <main><div class="empty">Produto não encontrado. <a href="#/produtos">Voltar</a></div></main>;
  const inList = app.list.some((l) => l.productId === base.id);

  const save = async () => {
    if (!p.name.trim()) { app.toast('Dê um nome ao produto.'); return; }
    await app.saveProduct({ ...p, codes: codes.split(/[,\s]+/).filter(Boolean) });
    app.toast('Produto salvo.');
    if (isNew) location.hash = `#/produtos/${p.id}`;
  };

  return (
    <>
      <header class="topbar">
        <div><a href="#/produtos" class="btn ghost sm" style="padding-left:0">← Produtos</a><h1>{isNew ? 'Novo produto' : base.name}</h1></div>
      </header>
      <main>
        {s && s.history.length > 0 && (
          <section class="card">
            <h3>Preços pagos</h3>
            <div class="grid2" style="margin-bottom:8px">
              <div><div class="label">Última compra (média)</div><b class="num">{money(s.recentPrice!)}</b></div>
              <div><div class="label">Menor</div><b class="num">{money(s.minPrice!)}</b> <small>{s.minStore}</small></div>
              <div><div class="label">Média ponderada</div><b class="num">{money(s.avgPrice!)}</b></div>
              <div><div class="label">Qtd. por ciclo (histórico)</div><b class="num">{qtyFmt(s.learnedQty ?? 0)} {UNIT_LABEL[base.unit]}</b></div>
            </div>
            {s.byStore.length > 0 && (
              <>
                <h3>Por supermercado</h3>
                <table class="simple"><thead><tr><th>Loja</th><th class="r">Último</th><th class="r">Menor</th></tr></thead>
                  <tbody>{[...s.byStore].sort((a, b) => a.lastPrice - b.lastPrice).map((b) => (
                    <tr key={b.storeName}><td>{b.storeName}<br /><small>{dateBR(b.lastDate)}</small></td><td class="r num">{money(b.lastPrice)}</td><td class="r num">{money(b.minPrice)}</td></tr>
                  ))}</tbody></table>
                {s.byStore.length < 2 && <p class="label" style="margin-top:6px">A comparação entre mercados aparece quando houver notas de mais de uma loja.</p>}
              </>
            )}
            <h3 style="margin-top:10px">Histórico</h3>
            <table class="simple"><tbody>{[...s.history].reverse().slice(0, 12).map((h, i) => (
              <tr key={i}><td>{dateBR(h.date)}</td><td>{h.storeName}</td><td class="r num">{qtyFmt(h.qty)}</td><td class="r num">{money(h.unitPrice)}</td></tr>
            ))}</tbody></table>
          </section>
        )}

        <section class="card stack">
          <label class="field"><span>Nome</span><input type="text" value={p.name} onInput={(e) => setP({ ...p, name: e.currentTarget.value })} /></label>
          <div class="grid2">
            <label class="field"><span>Categoria</span>
              <select value={p.categoryId} onChange={(e) => setP({ ...p, categoryId: e.currentTarget.value })}>
                {app.categories.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
              </select>
            </label>
            <label class="field"><span>Unidade</span>
              <select value={p.unit} onChange={(e) => setP({ ...p, unit: e.currentTarget.value as Unit })}>
                {(Object.keys(UNIT_LABEL) as Unit[]).map((u) => <option key={u} value={u}>{UNIT_LABEL[u]}</option>)}
              </select>
            </label>
            <label class="field"><span>Qtd. padrão por ciclo</span>
              <input type="text" inputMode="decimal" value={String(p.defaultQty).replace('.', ',')} onInput={(e) => setP({ ...p, defaultQty: parseBR(e.currentTarget.value) })} />
            </label>
            <label class="field"><span>Preço de referência (R$)</span>
              <input type="text" inputMode="decimal" value={String(p.refPrice).replace('.', ',')} onInput={(e) => setP({ ...p, refPrice: parseBR(e.currentTarget.value), refPriceSource: 'manual' })} />
            </label>
          </div>
          <label class="field"><span>Prioridade</span>
            <select value={p.priority} onChange={(e) => setP({ ...p, priority: Number(e.currentTarget.value) as 1 | 2 | 3 })}>
              {([1, 2, 3] as const).map((v) => <option key={v} value={v}>{PRIORITY[v]}</option>)}
            </select>
          </label>
          <label class="field"><span>Marcas preferidas</span><input type="text" value={p.brands} onInput={(e) => setP({ ...p, brands: e.currentTarget.value })} /></label>
          <label class="field"><span>Códigos de barras / da balança (separados por vírgula)</span><input type="text" value={codes} onInput={(e) => setCodes(e.currentTarget.value)} /></label>
          {p.aliases.length > 0 && <p class="label">Como aparece nas notas: {p.aliases.join(' · ')}</p>}
          <div class="row">
            {!isNew && !inList && <button class="btn" onClick={() => app.addToList(base.id).then(() => app.toast('Adicionado à lista.'))}>Pôr na lista</button>}
            <button class="btn primary grow" onClick={save}>Salvar</button>
          </div>
          {!isNew && (
            <button class="btn ghost danger" onClick={async () => { await app.saveProduct({ ...p, archived: !p.archived }); app.toast(p.archived ? 'Produto reativado.' : 'Produto arquivado (o histórico continua).'); location.hash = '#/produtos'; }}>
              {p.archived ? 'Reativar produto' : 'Arquivar produto'}
            </button>
          )}
        </section>
      </main>
    </>
  );
}
