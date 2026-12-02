import { useMemo, useState } from 'preact/hooks';
import { useApp } from '../state';
import { Sheet } from '../ui';
import { Scanner, scannerSupported } from './Scanner';
import { money, dateBR, cycleLabel, cycleOf, parseBR, todayISO, qtyFmt } from '../domain/format';
import { parseSefazText, parseNfeXml, accessKeyFrom, type ParsedReceipt } from '../domain/nfce';
import { importReceipt, addManualPurchase, deletePurchase, findExisting } from '../db/actions';
import type { Purchase } from '../db/schema';

const STATUS: Record<Purchase['status'], [string, string]> = {
  completa: ['ok', 'Completa'],
  parcial: ['warn', 'Parcial'],
  'so-total': ['alert', 'Só total'],
};

export function Receipts({ sub }: { sub: string }) {
  const { purchases } = useApp();
  const [importing, setImporting] = useState(false);
  const [manual, setManual] = useState(false);
  if (sub) return <PurchaseDetail id={sub} />;

  const byCycle = new Map<string, Purchase[]>();
  for (const p of [...purchases].sort((a, b) => b.date.localeCompare(a.date))) {
    byCycle.set(p.cycle, [...(byCycle.get(p.cycle) ?? []), p]);
  }
  const cycles = [...byCycle.keys()].sort().reverse();

  return (
    <>
      <header class="topbar">
        <div><h1>Notas e compras</h1><div class="sub">{purchases.length} compras registradas</div></div>
        <div class="row">
          <button class="btn sm" onClick={() => setManual(true)}>+ Gasto</button>
          <button class="btn sm primary" onClick={() => setImporting(true)}>Importar nota</button>
        </div>
      </header>
      <main>
        {cycles.map((c) => {
          const ps = byCycle.get(c)!;
          const tot = ps.reduce((a, p) => a + p.total, 0);
          return (
            <section key={c}>
              <div class="cat-head"><h3 style="margin:0">Ciclo {cycleLabel(c)}</h3><b class="num">{money(tot)}</b></div>
              <div class="card list-card">
                {ps.map((p) => {
                  const [cls, label] = STATUS[p.status];
                  return (
                    <a class="item" key={p.id} href={`#/notas/${p.id}`} style="grid-template-columns:1fr auto;color:inherit;text-decoration:none">
                      <div class="grow">
                        <div class="name">{dateBR(p.date)} · {p.storeName}</div>
                        <div class="meta">{p.itemCount ? `${p.itemCount} itens · ` : ''}{p.number ? `NFC-e ${p.number} · ` : ''}<span class={`pill ${cls}`}>{label}</span></div>
                      </div>
                      <b class="num">{money(p.total)}</b>
                    </a>
                  );
                })}
              </div>
            </section>
          );
        })}
        {cycles.length === 0 && <div class="empty">Nenhuma compra ainda.</div>}
      </main>
      {importing && <ImportSheet onClose={() => setImporting(false)} />}
      {manual && <ManualSheet onClose={() => setManual(false)} />}
    </>
  );
}

function PurchaseDetail({ id }: { id: string }) {
  const app = useApp();
  const p = app.purchases.find((x) => x.id === id);
  const items = useMemo(() => app.items.filter((i) => i.purchaseId === id).sort((a, b) => b.total - a.total), [app.items, id]);
  if (!p) return <main><div class="empty">Compra não encontrada. <a href="#/notas">Voltar</a></div></main>;
  const [cls, label] = STATUS[p.status];
  const sum = items.reduce((a, i) => a + i.total, 0);
  return (
    <>
      <header class="topbar">
        <div><a href="#/notas" class="btn ghost sm" style="padding-left:0">← Notas</a><h1>{dateBR(p.date)} · {p.storeName}</h1></div>
      </header>
      <main>
        <section class="card">
          <div class="row between"><span class={`pill ${cls}`}>{label}</span><b class="kpi small num">{money(p.total)}</b></div>
          <table class="simple" style="margin-top:8px">
            <tbody>
              <tr><td>Ciclo</td><td class="r">{cycleLabel(p.cycle)}</td></tr>
              {p.number && <tr><td>NFC-e</td><td class="r">{p.number}{p.series ? ` · série ${p.series}` : ''}</td></tr>}
              {p.itemCount !== undefined && <tr><td>Itens na nota</td><td class="r">{p.itemCount}</td></tr>}
              {items.length > 0 && <tr><td>Soma dos produtos</td><td class="r num">{money(sum)}</td></tr>}
              {p.discount > 0 && <tr><td>Desconto</td><td class="r num">−{money(p.discount)}</td></tr>}
              {p.accessKey && <tr><td>Chave</td><td class="r" style="font-size:11px;word-break:break-all">{p.accessKey}</td></tr>}
            </tbody>
          </table>
          {p.note && <p class="muted" style="margin-top:8px">{p.note}</p>}
          <label class="field" style="margin-top:8px"><span>Ciclo de abastecimento desta compra</span>
            <input type="month" value={p.cycle} onChange={async (e) => {
              const v = e.currentTarget.value; if (!v) return;
              const { put } = await import('../db/db');
              await put('purchases', { ...p, cycle: v }); await app.reload(); app.toast('Ciclo atualizado.');
            }} />
          </label>
        </section>
        {items.length > 0 ? (
          <section class="card">
            <h3>Produtos ({items.length} linhas)</h3>
            <table class="simple">
              <thead><tr><th>Produto</th><th class="r">Qtd</th><th class="r">Unit.</th><th class="r">Total</th></tr></thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id}>
                    <td>{i.productId ? <a href={`#/produtos/${i.productId}`}>{app.pmap.get(i.productId)?.name ?? i.rawName}</a> : i.rawName}<br /><small>{i.rawName}</small></td>
                    <td class="r num">{qtyFmt(i.qty)} {i.unit}</td>
                    <td class="r num">{money(i.unitPrice)}</td>
                    <td class="r num">{money(i.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ) : (
          <div class="banner info">Os produtos desta compra ainda não foram registrados. Use “Importar nota” com o texto ou o XML da NFC-e: a compra será completada no lugar deste registro.</div>
        )}
        <button class="btn danger block" onClick={async () => {
          if (!confirm('Excluir esta compra e seus itens? Isso não pode ser desfeito (a não ser por um backup).')) return;
          await deletePurchase(p.id); await app.reload(); location.hash = '#/notas'; app.toast('Compra excluída.');
        }}>Excluir compra</button>
      </main>
    </>
  );
}

function ImportSheet({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const [mode, setMode] = useState<'texto' | 'xml' | 'link'>('link');
  const [text, setText] = useState('');
  const [link, setLink] = useState('');
  const [scan, setScan] = useState(false);
  const [parsed, setParsed] = useState<ParsedReceipt | null>(null);
  const [err, setErr] = useState('');
  const [cycle, setCycle] = useState('');
  const [busy, setBusy] = useState(false);

  const parse = (src: string, xml = false) => {
    setErr('');
    try {
      const r = xml ? parseNfeXml(src) : parseSefazText(src);
      if (!r.lines.length) { setErr(r.warnings[0] ?? 'Nada reconhecido.'); setParsed(null); return; }
      setParsed(r);
      setCycle(cycleOf(r.date ?? todayISO()));
    } catch (e) { setErr((e as Error).message); setParsed(null); }
  };

  const known = parsed ? parsed.lines.filter((l) => app.products.some((p) => p.codes.includes(l.code))).length : 0;
  const existing = parsed ? findExisting(app.purchases, parsed) : undefined;
  const alreadyImported = existing?.status === 'completa' && existing.source === 'nfce';
  const prevCycle = (c: string) => { const [y, m] = c.split('-').map(Number); const d = new Date(y, m - 2, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

  const doImport = async () => {
    if (!parsed) return;
    setBusy(true);
    try {
      const res = await importReceipt(parsed, { cycle });
      await app.reload();
      app.toast(`Nota importada: ${res.matched} itens reconhecidos, ${res.newProducts} produtos novos${res.replaced ? ', compra anterior completada' : ''}.`);
      onClose();
      location.hash = `#/notas/${res.purchase.id}`;
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <Sheet title="Importar NFC-e" onClose={onClose}>
      {!parsed && (
        <>
          <div class="tabs">
            <button class={mode === 'link' ? 'on' : ''} onClick={() => setMode('link')}>QR Code / link</button>
            <button class={mode === 'texto' ? 'on' : ''} onClick={() => setMode('texto')}>Colar texto</button>
            <button class={mode === 'xml' ? 'on' : ''} onClick={() => setMode('xml')}>Arquivo XML</button>
          </div>
          {mode === 'link' && (
            <div class="stack">
              <p class="muted">Leia o QR Code da nota ou cole o link. A consulta abre no site da SEFAZ-MS; lá, use <b>Selecionar tudo → Copiar</b> e volte aqui em “Colar texto”. (O site da SEFAZ não permite que o app leia a página direto.)</p>
              {scannerSupported() && <button class="btn" onClick={() => setScan((s) => !s)}>📷 Ler QR Code</button>}
              {scan && <Scanner formats={['qr_code']} onCode={(c) => { setScan(false); setLink(c); }} />}
              <input type="text" placeholder="https://www.dfe.ms.gov.br/nfce/qrcode/?p=…" value={link} onInput={(e) => setLink(e.currentTarget.value)} />
              {link && accessKeyFrom(link) && <small>Chave reconhecida: {accessKeyFrom(link)}</small>}
              <button class="btn primary" disabled={!/^https:\/\//.test(link)} onClick={() => { window.open(link, '_blank', 'noopener'); setMode('texto'); }}>Abrir consulta da nota</button>
            </div>
          )}
          {mode === 'texto' && (
            <div class="stack">
              <textarea placeholder="Cole aqui o texto da página da consulta da NFC-e" value={text} onInput={(e) => setText(e.currentTarget.value)} data-testid="nfce-text" />
              <div class="row">
                <button class="btn" onClick={async () => { try { setText(await navigator.clipboard.readText()); } catch { setErr('Não foi possível ler a área de transferência. Cole manualmente.'); } }}>Colar</button>
                <button class="btn primary grow" disabled={!text.trim()} onClick={() => parse(text)}>Ler nota</button>
              </div>
            </div>
          )}
          {mode === 'xml' && (
            <div class="stack">
              <p class="muted">Arquivo .xml da NFC-e/NF-e (por exemplo, baixado do e-mail ou do site da SEFAZ).</p>
              <input type="file" accept=".xml,text/xml,application/xml" onChange={async (e) => {
                const f = e.currentTarget.files?.[0]; if (f) parse(await f.text(), true);
              }} />
            </div>
          )}
          <p class="label" style="margin-top:10px">PDF e foto da nota ainda não são lidos automaticamente; registre o total em “+ Gasto” enquanto isso.</p>
        </>
      )}
      {err && <div class="banner estouro" style="margin-top:10px">{err}</div>}
      {parsed && (
        <div class="stack" data-testid="nfce-preview">
          <section class="card">
            <div class="row between"><b>{parsed.issuer ?? 'Loja'}</b><b class="num">{money(parsed.paid ?? 0)}</b></div>
            <div class="muted" style="font-size:13px">{parsed.date ? dateBR(parsed.date) : 'sem data'} · {parsed.lines.length} linhas · NFC-e {parsed.number ?? '?'}{parsed.discount ? ` · desconto ${money(parsed.discount)}` : ''}</div>
            <div style="margin-top:6px"><span class="pill ok">{known} reconhecidos</span> <span class="pill">{parsed.lines.length - known} novos</span></div>
          </section>
          {parsed.warnings.map((w) => <div class="banner atencao" key={w}>{w}</div>)}
          {existing && (alreadyImported
            ? <div class="banner estouro">Esta nota já foi importada (compra de {dateBR(existing.date)}).</div>
            : <div class="banner info">Esta nota completa a compra de {dateBR(existing.date)} ({money(existing.total)}) já registrada.</div>)}
          <label class="field"><span>Ciclo de abastecimento</span>
            <select value={cycle} onChange={(e) => setCycle(e.currentTarget.value)}>
              {[cycleOf(parsed.date ?? todayISO()), prevCycle(cycleOf(parsed.date ?? todayISO()))].map((c) => <option key={c} value={c}>{cycleLabel(c)}</option>)}
            </select>
          </label>
          <div class="row">
            <button class="btn" onClick={() => setParsed(null)}>Voltar</button>
            <button class="btn primary grow" disabled={busy || alreadyImported} onClick={doImport}>Importar</button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

function ManualSheet({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const [date, setDate] = useState(todayISO());
  const [store, setStore] = useState(app.settings.preferredStore);
  const [total, setTotal] = useState('');
  const [note, setNote] = useState('');
  const [cycle, setCycle] = useState(app.cycle);
  return (
    <Sheet title="Registrar gasto" onClose={onClose}>
      <div class="stack">
        <p class="muted">Para compras sem nota detalhada (padaria, feira, complemento). Entra no orçamento do ciclo.</p>
        <label class="field"><span>Data</span><input type="date" value={date} onInput={(e) => setDate(e.currentTarget.value)} /></label>
        <label class="field"><span>Loja</span><input type="text" value={store} onInput={(e) => setStore(e.currentTarget.value)} /></label>
        <label class="field"><span>Valor (R$)</span><input type="text" inputMode="decimal" value={total} onInput={(e) => setTotal(e.currentTarget.value)} /></label>
        <label class="field"><span>Ciclo</span><input type="month" value={cycle} onInput={(e) => setCycle(e.currentTarget.value)} /></label>
        <label class="field"><span>Observação</span><input type="text" value={note} onInput={(e) => setNote(e.currentTarget.value)} /></label>
        <button class="btn primary block" disabled={parseBR(total) <= 0} onClick={async () => {
          await addManualPurchase({ date, storeName: store, total: parseBR(total), cycle, note });
          await app.reload(); app.toast('Gasto registrado.'); onClose();
        }}>Salvar</button>
      </div>
    </Sheet>
  );
}
