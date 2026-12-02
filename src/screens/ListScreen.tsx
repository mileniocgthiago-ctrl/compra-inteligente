import { useMemo, useState } from 'preact/hooks';
import { useApp } from '../state';
import { Sheet } from '../ui';
import { Scanner } from './Scanner';
import { money, qtyFmt, parseBR, todayISO, dateBR, cycleLabel } from '../domain/format';
import { buildAdjustments, applySuggestion, lineTotal, type Suggestion } from '../domain/budget';
import { categoryById } from '../data/categories';
import { UNIT_LABEL, type ListItem } from '../db/schema';
import { registerCart } from '../db/actions';
import { defaultList } from '../db/seed';

type Filter = 'todos' | 'pendentes' | 'carrinho' | 'essenciais';

export function ListScreen() {
  const app = useApp();
  const { list, pmap, stats, snap, categories, updateListItem } = app;
  const [filter, setFilter] = useState<Filter>('todos');
  const [editing, setEditing] = useState<ListItem | null>(null);
  const [adding, setAdding] = useState(false);
  const [registering, setRegistering] = useState(false);

  const plan = useMemo(() => buildAdjustments(snap, list, pmap, stats, categories), [snap, list, pmap, stats, categories]);

  const visible = list.filter((l) => {
    const p = pmap.get(l.productId);
    if (!p) return false;
    if (filter === 'pendentes') return !l.inCart;
    if (filter === 'carrinho') return l.inCart;
    if (filter === 'essenciais') return p.priority === 1;
    return true;
  });
  const groups = categories
    .map((c) => ({ c, items: visible.filter((l) => pmap.get(l.productId)!.categoryId === c.id) }))
    .concat([{ c: categoryById('outros'), items: visible.filter((l) => !categories.some((c) => c.id === pmap.get(l.productId)!.categoryId)) }])
    .filter((g) => g.items.length);
  for (const g of groups) g.items.sort((a, b) => Number(a.inCart) - Number(b.inCart) || pmap.get(a.productId)!.priority - pmap.get(b.productId)!.priority || pmap.get(a.productId)!.name.localeCompare(pmap.get(b.productId)!.name));

  const applyMany = async (sugs: Suggestion[]) => {
    const by = new Map(sugs.map((s) => [s.listItemId, s]));
    const before = list.map((l) => ({ ...l }));
    const next = list.map((l) => (by.has(l.id) ? applySuggestion(l, by.get(l.id)!) : l)).filter(Boolean) as ListItem[];
    await app.saveList(next);
    app.toast(`${sugs.length} ajuste(s) aplicado(s).`, { label: 'Desfazer', run: () => app.saveList(before) });
  };

  const resetDefault = async () => {
    if (!confirm('Trocar a lista atual pela lista padrão do catálogo? Itens no carrinho também saem.')) return;
    const before = list.map((l) => ({ ...l }));
    const next = defaultList(app.products).map((l) => {
      const s = stats.get(l.productId);
      return { ...l, price: s?.recentPrice ?? l.price };
    });
    await app.saveList(next);
    app.toast('Lista padrão restaurada.', { label: 'Desfazer', run: () => app.saveList(before) });
  };

  const counts = { total: list.length, cart: list.filter((l) => l.inCart).length };

  return (
    <>
      <header class="topbar">
        <div>
          <h1>Lista de compras</h1>
          <div class="sub">{counts.cart} de {counts.total} no carrinho</div>
        </div>
        <div class="row">
          <button class="btn sm" onClick={() => setAdding(true)}>+ Produto</button>
          <button class="btn sm primary" disabled={!counts.cart} onClick={() => setRegistering(true)}>Registrar</button>
        </div>
      </header>
      <main>
        {plan.essentialsExceed && (
          <div class="banner estouro">
            Só os essenciais que faltam ({money(snap.essentialsPending)}) já passam do que resta do orçamento.
            Priorize-os e deixe o restante para depois.
          </div>
        )}
        {plan.over > 0 && (
          <section class="card" data-testid="ajustes">
            <div class="row between">
              <h2 style="margin:0">Ajustes para caber no orçamento</h2>
            </div>
            <p class="muted" style="margin-top:4px">
              Faltam <b>{money(plan.over)}</b>. Os essenciais não são tocados. Plano sugerido economiza <b>{money(plan.planSaving)}</b>
              {plan.covered ? '.' : ', ainda não é suficiente.'}
            </p>
            <div class="stack">
              {plan.plan.map((s) => {
                const p = pmap.get(s.productId)!;
                const l = list.find((x) => x.id === s.listItemId)!;
                const txt = s.kind === 'remover' ? `Tirar ${p.name}`
                  : s.kind === 'reduzir' ? `${p.name}: de ${qtyFmt(l.qty)} para ${qtyFmt(s.newQty!)} ${UNIT_LABEL[p.unit]}`
                    : `${p.name}: buscar por ${money(s.newPrice!)}`;
                return (
                  <div class="row between" key={s.listItemId}>
                    <div class="grow"><div>{txt}</div><small>{s.reason} · economiza {money(s.saving)}</small></div>
                    <button class="btn sm" onClick={() => applyMany([s])}>Aplicar</button>
                  </div>
                );
              })}
            </div>
            {plan.plan.length > 1 && <button class="btn primary block" style="margin-top:10px" onClick={() => applyMany(plan.plan)}>Aplicar todos</button>}
          </section>
        )}

        <div class="tabs" role="tablist">
          {(['todos', 'pendentes', 'carrinho', 'essenciais'] as Filter[]).map((f) => (
            <button key={f} class={filter === f ? 'on' : ''} onClick={() => setFilter(f)} role="tab" aria-selected={filter === f}>
              {{ todos: 'Todos', pendentes: 'Faltam pegar', carrinho: 'No carrinho', essenciais: 'Essenciais' }[f]}
            </button>
          ))}
        </div>

        {groups.length === 0 && <div class="empty">Nada aqui. <button class="btn ghost" onClick={resetDefault}>Restaurar lista padrão</button></div>}

        {groups.map(({ c, items }) => {
          const tot = items.reduce((a, l) => a + lineTotal(l), 0);
          return (
            <section key={c.id}>
              <div class="cat-head"><h3 style="margin:0">{c.icon} {c.name}</h3><small class="num">{money(tot)}</small></div>
              <div class="card list-card">
                {items.map((l) => {
                  const p = pmap.get(l.productId)!;
                  const s = stats.get(p.id);
                  const priceNote = l.priceFromUser ? 'preço digitado'
                    : s?.lastDate ? `pago em ${dateBR(s.lastDate)}` : p.refPriceSource === 'estimativa' ? 'preço estimado' : 'referência';
                  return (
                    <div class={`item ${l.inCart ? 'done' : ''}`} key={l.id}>
                      <button class={`check ${l.inCart ? 'on' : ''}`} aria-label={l.inCart ? 'Tirar do carrinho' : 'Pôr no carrinho'}
                        onClick={() => updateListItem({ ...l, inCart: !l.inCart })}>{l.inCart ? '✓' : ''}</button>
                      <div class="grow" onClick={() => setEditing(l)} style="cursor:pointer">
                        <div class="name">{p.name} {p.priority === 1 && <span class="ess">ESSENCIAL</span>}</div>
                        <div class="meta num">{qtyFmt(l.qty)} {UNIT_LABEL[p.unit]} × {money(l.price)} · {priceNote}</div>
                      </div>
                      <div class="num" style="font-weight:600" onClick={() => setEditing(l)}>{money(lineTotal(l))}</div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
        <div class="row" style="justify-content:center;margin-top:16px">
          <button class="btn ghost sm" onClick={resetDefault}>Restaurar lista padrão</button>
        </div>
      </main>
      {editing && <EditItem item={editing} onClose={() => setEditing(null)} />}
      {adding && <AddProduct onClose={() => setAdding(false)} />}
      {registering && <RegisterSheet onClose={() => setRegistering(false)} />}
    </>
  );
}

function EditItem({ item, onClose }: { item: ListItem; onClose: () => void }) {
  const { pmap, stats, updateListItem, removeListItem, saveProduct, toast } = useApp();
  const p = pmap.get(item.productId)!;
  const s = stats.get(p.id);
  const [qty, setQty] = useState(String(item.qty).replace('.', ','));
  const [price, setPrice] = useState(item.price.toFixed(2).replace('.', ','));
  const step = p.unit === 'kg' || p.unit === 'L' ? 0.5 : 1;
  const q = parseBR(qty), pr = parseBR(price);
  const save = async () => {
    const priceChanged = Math.abs(pr - item.price) > 0.001;
    await updateListItem({ ...item, qty: q, price: pr, priceFromUser: item.priceFromUser || priceChanged });
    onClose();
  };
  return (
    <Sheet title={p.name} onClose={onClose}>
      <div class="stack">
        <div class="grid2">
          <label class="field"><span>Quantidade ({UNIT_LABEL[p.unit]})</span>
            <div class="stepper" style="width:100%">
              <button onClick={() => setQty(String(Math.max(0, +(q - step).toFixed(3))).replace('.', ','))} aria-label="Menos">−</button>
              <input type="text" inputMode="decimal" value={qty} onInput={(e) => setQty(e.currentTarget.value)} style="flex:1" />
              <button onClick={() => setQty(String(+(q + step).toFixed(3)).replace('.', ','))} aria-label="Mais">+</button>
            </div>
          </label>
          <label class="field"><span>Preço por {UNIT_LABEL[p.unit]} (R$)</span>
            <input type="text" inputMode="decimal" value={price} onInput={(e) => setPrice(e.currentTarget.value)} />
          </label>
        </div>
        <div class="card soft num">Total do item: <b>{money(q * pr)}</b></div>
        {s && s.history.length > 0 && (
          <p class="muted" style="font-size:13px">
            Último pago {money(s.lastPrice!)} em {dateBR(s.lastDate!)}. Menor {money(s.minPrice!)} ({s.minStore}).
            {s.learnedQty ? ` Na compra detalhada a família levou ${qtyFmt(s.learnedQty)} ${UNIT_LABEL[p.unit]} por ciclo.` : ''}
          </p>
        )}
        {s?.learnedQty && Math.abs(s.learnedQty - q) > 0.01 && (
          <button class="btn sm" onClick={() => setQty(String(s.learnedQty).replace('.', ','))}>Usar quantidade do histórico ({qtyFmt(s.learnedQty)})</button>
        )}
        <label class="row" style="gap:10px">
          <input type="checkbox" checked={p.priority === 1} style="width:22px;height:22px"
            onChange={async (e) => { await saveProduct({ ...p, priority: e.currentTarget.checked ? 1 : 2 }); toast(e.currentTarget.checked ? 'Marcado como essencial.' : 'Deixou de ser essencial.'); }} />
          <span>Essencial (não pode faltar; nunca entra nos cortes)</span>
        </label>
        <div class="row">
          <button class="btn danger" onClick={async () => { await removeListItem(item.id); onClose(); }}>Tirar da lista</button>
          <button class="btn primary grow" onClick={save}>Salvar</button>
        </div>
      </div>
    </Sheet>
  );
}

function AddProduct({ onClose }: { onClose: () => void }) {
  const { products, list, addToList, stats, categories, toast, updateListItem } = useApp();
  const [q, setQ] = useState('');
  const [scan, setScan] = useState(false);
  const inList = new Set(list.map((l) => l.productId));
  const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const results = products
    .filter((p) => !p.archived && (!q || norm(p.name).includes(norm(q)) || p.codes.includes(q.trim()) || p.aliases.some((a) => norm(a).includes(norm(q)))))
    .sort((a, b) => Number(inList.has(a.id)) - Number(inList.has(b.id)) || a.name.localeCompare(b.name))
    .slice(0, 60);

  const onCode = (code: string) => {
    setScan(false);
    const p = products.find((x) => x.codes.includes(code));
    if (!p) { setQ(code); toast(`Código ${code} ainda não conhecido. Ele será aprendido ao importar uma nota com este produto.`); return; }
    const l = list.find((x) => x.productId === p.id);
    if (l) { updateListItem({ ...l, inCart: true }); toast(`${p.name} marcado no carrinho.`); onClose(); }
    else { addToList(p.id); toast(`${p.name} adicionado à lista.`); }
  };

  return (
    <Sheet title="Adicionar à lista" onClose={onClose}>
      <div class="row" style="margin-bottom:10px">
        <input type="search" placeholder="Buscar produto ou código" value={q} onInput={(e) => setQ(e.currentTarget.value)} autoFocus />
        <button class="btn" onClick={() => setScan((s) => !s)} aria-label="Ler código de barras">📷</button>
      </div>
      {scan && <div style="margin-bottom:10px"><Scanner onCode={onCode} /></div>}
      <div class="card list-card">
        {results.map((p) => {
          const s = stats.get(p.id);
          const c = categoryById(p.categoryId, categories);
          return (
            <div class="item" key={p.id} style="grid-template-columns:1fr auto">
              <div class="grow">
                <div class="name">{p.name} {p.priority === 1 && <span class="ess">ESSENCIAL</span>}</div>
                <div class="meta">{c.icon} {c.name} · {money(s?.recentPrice ?? p.refPrice)}/{UNIT_LABEL[p.unit]}</div>
              </div>
              {inList.has(p.id) ? <span class="pill ok">Na lista</span>
                : <button class="btn sm" onClick={() => addToList(p.id)}>Adicionar</button>}
            </div>
          );
        })}
        {results.length === 0 && <div class="empty">Nenhum produto. Cadastre em Produtos.</div>}
      </div>
    </Sheet>
  );
}

function RegisterSheet({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const cartSum = app.snap.cart;
  const [date, setDate] = useState(todayISO());
  const [store, setStore] = useState(app.settings.preferredStore);
  const [total, setTotal] = useState(cartSum.toFixed(2).replace('.', ','));
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      await registerCart(app.list, app.pmap, { date, storeName: store, cycle: app.cycle, total: parseBR(total) });
      await app.reload();
      app.toast('Compra registrada. Preços e histórico atualizados.');
      onClose();
    } catch (e) { app.toast((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Sheet title="Registrar compra" onClose={onClose}>
      <div class="stack">
        <p class="muted">Os {app.list.filter((l) => l.inCart).length} itens do carrinho viram uma compra do ciclo {cycleLabel(app.cycle)} e saem da lista. Se tiver a NFC-e, prefira importá-la em Notas: fica mais completo.</p>
        <label class="field"><span>Data</span><input type="date" value={date} onInput={(e) => setDate(e.currentTarget.value)} /></label>
        <label class="field"><span>Loja</span><input type="text" value={store} onInput={(e) => setStore(e.currentTarget.value)} /></label>
        <label class="field"><span>Valor pago (R$)</span><input type="text" inputMode="decimal" value={total} onInput={(e) => setTotal(e.currentTarget.value)} /></label>
        <button class="btn primary block" disabled={busy} onClick={go}>Registrar {money(parseBR(total))}</button>
      </div>
    </Sheet>
  );
}
