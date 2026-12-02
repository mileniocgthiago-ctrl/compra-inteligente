import { useEffect, useState } from 'preact/hooks';
import { useApp } from '../state';
import { download } from '../ui';
import { money, parseBR, todayISO, cycleLabel, round2 } from '../domain/format';
import { exportBackup, restoreBackup, validateBackup, toCSV } from '../db/actions';
import type { BackupFile } from '../db/schema';
import { SCHEMA_VERSION } from '../db/db';

export function More({ sub }: { sub: string }) {
  const tab = sub || 'ferramentas';
  return (
    <>
      <header class="topbar"><h1>Mais</h1></header>
      <main>
        <div class="tabs">
          {[['ferramentas', 'Calculadora'], ['orcamento', 'Orçamento'], ['backup', 'Backup'], ['sobre', 'Sobre']].map(([id, l]) => (
            <button key={id} class={tab === id ? 'on' : ''} onClick={() => { location.hash = `#/mais/${id}`; }}>{l}</button>
          ))}
        </div>
        {tab === 'ferramentas' && <><Calculator /><UnitCompare /></>}
        {tab === 'orcamento' && <BudgetSettings />}
        {tab === 'backup' && <Backup />}
        {tab === 'sobre' && <About />}
      </main>
    </>
  );
}

/** Avaliador seguro de expressões (+ − × ÷ %, parênteses). Sem eval. */
export function evaluate(expr: string): number {
  const s = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/,/g, '.').replace(/\s+/g, '');
  let i = 0;
  const peek = () => s[i];
  const num = (): number => {
    if (peek() === '(') { i++; const v = add(); if (s[i] === ')') i++; return pct(v); }
    if (peek() === '-') { i++; return -num(); }
    const m = /^\d*\.?\d+/.exec(s.slice(i));
    if (!m) throw new Error('expressão');
    i += m[0].length;
    return pct(parseFloat(m[0]));
  };
  const pct = (v: number) => { if (peek() === '%') { i++; return v / 100; } return v; };
  const mul = (): number => { let v = num(); while (peek() === '*' || peek() === '/') { const op = s[i++]; const r = num(); v = op === '*' ? v * r : v / r; } return v; };
  const add = (): number => { let v = mul(); while (peek() === '+' || peek() === '-') { const op = s[i++]; const r = mul(); v = op === '+' ? v + r : v - r; } return v; };
  const v = add();
  if (i < s.length) throw new Error('expressão');
  return v;
}

function Calculator() {
  const { snap } = useApp();
  const [expr, setExpr] = useState('');
  const [last, setLast] = useState('');
  let preview = '';
  try { preview = expr ? String(round2(evaluate(expr))).replace('.', ',') : '0'; } catch { preview = '…'; }
  const press = (k: string) => {
    if (k === 'C') { setExpr(''); setLast(''); return; }
    if (k === '⌫') { setExpr((e) => e.slice(0, -1)); return; }
    if (k === '=') { try { const v = String(round2(evaluate(expr))).replace('.', ','); setLast(expr + ' ='); setExpr(v); } catch { /* ignora */ } return; }
    setExpr((e) => e + k);
  };
  const keys = ['C', '(', ')', '÷', '7', '8', '9', '×', '4', '5', '6', '-', '1', '2', '3', '+', '%', '0', ',', '='];
  return (
    <section class="card">
      <h3>Calculadora</h3>
      <div class="calc-expr">{last || expr}</div>
      <div class="calc-display num" data-testid="calc-display">{preview}</div>
      <div class="calc">
        {keys.map((k) => <button key={k} class={k === '=' ? 'eq' : /[÷×+\-%()C]/.test(k) ? 'op' : ''} onClick={() => press(k)}>{k}</button>)}
      </div>
      <div class="row" style="margin-top:8px">
        <button class="btn sm" onClick={() => press('⌫')}>⌫ Apagar</button>
        <button class="btn sm" onClick={() => setExpr((e) => e + String(Math.max(0, snap.remaining)).replace('.', ','))}>Inserir saldo ({money(Math.max(0, snap.remaining))})</button>
      </div>
    </section>
  );
}

function UnitCompare() {
  const [a, setA] = useState({ price: '', size: '' });
  const [b, setB] = useState({ price: '', size: '' });
  const per = (x: { price: string; size: string }) => { const s = parseBR(x.size); return s > 0 ? parseBR(x.price) / s : 0; };
  const pa = per(a), pb = per(b);
  const best = pa && pb ? (pa < pb ? 'A' : pb < pa ? 'B' : '=') : '';
  const Field = ({ v, set, label }: { v: typeof a; set: (x: typeof a) => void; label: string }) => (
    <div class="card soft">
      <b>Opção {label}</b>
      <div class="grid2" style="margin-top:6px">
        <label class="field"><span>Preço (R$)</span><input type="text" inputMode="decimal" value={v.price} onInput={(e) => set({ ...v, price: e.currentTarget.value })} /></label>
        <label class="field"><span>Tamanho (kg, L ou un)</span><input type="text" inputMode="decimal" value={v.size} onInput={(e) => set({ ...v, size: e.currentTarget.value })} /></label>
      </div>
      {per(v) > 0 && <div class="num" style="margin-top:4px">{money(per(v))} por unidade de medida</div>}
    </div>
  );
  return (
    <section class="card">
      <h3>Qual compensa mais?</h3>
      <p class="muted" style="font-size:13px">Ex.: sabão 8 kg por R$ 85 contra 4 kg por R$ 46. Use a mesma medida nos dois.</p>
      <div class="stack">
        {Field({ v: a, set: setA, label: 'A' })}
        {Field({ v: b, set: setB, label: 'B' })}
      </div>
      {best && <div class="banner info" style="margin-top:10px">{best === '=' ? 'Mesmo preço por unidade.' : `Opção ${best} sai ${Math.round(Math.abs(1 - Math.min(pa, pb) / Math.max(pa, pb)) * 100)}% mais barata por unidade.`}</div>}
    </section>
  );
}

function BudgetSettings() {
  const { settings, setSettings, categories, toast, cycle } = useApp();
  const [budget, setBudget] = useState(String(settings.monthlyBudget).replace('.', ','));
  const [cats, setCats] = useState<Record<string, string>>(Object.fromEntries(categories.map((c) => [c.id, String(c.budget)])));
  const [levels, setLevels] = useState(settings.alertLevels.map((l) => String(Math.round(l * 100))));
  const [cyc, setCyc] = useState(settings.currentCycle ?? '');
  const sumCats = Object.values(cats).reduce((a, v) => a + parseBR(v), 0);
  const save = async () => {
    await setSettings({
      ...settings, monthlyBudget: parseBR(budget), currentCycle: cyc || undefined,
      categoryBudgets: Object.fromEntries(Object.entries(cats).map(([k, v]) => [k, parseBR(v)])),
      alertLevels: levels.map((l) => parseBR(l) / 100).sort((x, y) => x - y),
    });
    toast('Orçamento salvo.');
  };
  return (
    <section class="card stack">
      <label class="field"><span>Orçamento por ciclo (R$)</span><input type="text" inputMode="decimal" value={budget} onInput={(e) => setBudget(e.currentTarget.value)} /></label>
      <label class="field"><span>Ciclo atual (vazio = mês corrente). Agora: {cycleLabel(cycle)}</span>
        <input type="month" value={cyc} onInput={(e) => setCyc(e.currentTarget.value)} />
      </label>
      <div>
        <h3>Alertas progressivos (% do orçamento)</h3>
        <div class="grid2" style="grid-template-columns:1fr 1fr 1fr">
          {['Atenção', 'Alerta', 'Limite'].map((l, i) => (
            <label class="field" key={l}><span>{l}</span><input type="text" inputMode="numeric" value={levels[i]} onInput={(e) => setLevels(levels.map((x, j) => (j === i ? e.currentTarget.value : x)))} /></label>
          ))}
        </div>
      </div>
      <div>
        <h3>Metas por categoria</h3>
        <div class="stack">
          {categories.map((c) => (
            <label class="row" key={c.id}><span class="grow">{c.icon} {c.name}</span>
              <input type="text" inputMode="decimal" style="width:110px" value={cats[c.id]} onInput={(e) => setCats({ ...cats, [c.id]: e.currentTarget.value })} />
            </label>
          ))}
        </div>
        <p class="label num" style="margin-top:6px">Soma das metas: {money(sumCats)} {Math.abs(sumCats - parseBR(budget)) > 0.5 ? `(diferente do orçamento de ${money(parseBR(budget))})` : ''}</p>
      </div>
      <button class="btn primary block" onClick={save}>Salvar</button>
    </section>
  );
}

function Backup() {
  const app = useApp();
  const [file, setFile] = useState<BackupFile | null>(null);
  const [err, setErr] = useState('');
  const exportJSON = async () => {
    const b = await exportBackup();
    download(`compra-inteligente-backup-${todayISO()}.json`, JSON.stringify(b, null, 1));
    localStorage.setItem('lastBackup', new Date().toISOString());
    app.toast('Backup baixado. Guarde no Drive ou envie para você.');
  };
  const exportCSV = () => {
    const rows: (string | number | undefined)[][] = [['data', 'ciclo', 'loja', 'produto', 'descricao_nota', 'codigo', 'qtd', 'unidade', 'preco_unit', 'total']];
    const pur = new Map(app.purchases.map((p) => [p.id, p]));
    for (const i of [...app.items].sort((a, b) => a.date.localeCompare(b.date))) {
      const p = pur.get(i.purchaseId);
      rows.push([i.date, p?.cycle, p?.storeName, app.pmap.get(i.productId ?? '')?.name, i.rawName, i.code, i.qty, i.unit, i.unitPrice, i.total]);
    }
    download(`compra-inteligente-itens-${todayISO()}.csv`, '﻿' + toCSV(rows), 'text/csv');
  };
  const restore = async (mode: 'substituir' | 'mesclar') => {
    if (!file) return;
    if (mode === 'substituir' && !confirm('Substituir TODOS os dados deste aparelho pelo backup?')) return;
    await restoreBackup(file, mode);
    await app.reload();
    setFile(null);
    app.toast('Backup restaurado.');
  };
  const last = (() => { try { return localStorage.getItem('lastBackup'); } catch { return null; } })();
  return (
    <>
      <section class="card stack">
        <h3>Exportar</h3>
        <p class="muted" style="font-size:13px">Os dados ficam só neste aparelho até a sincronização em nuvem ser ligada. Faça backup depois de cada compra.{last ? ` Último backup: ${new Date(last).toLocaleString('pt-BR')}.` : ' Nenhum backup feito ainda.'}</p>
        <button class="btn primary" onClick={exportJSON}>Baixar backup completo (.json)</button>
        <button class="btn" onClick={exportCSV}>Exportar itens comprados (.csv para planilha)</button>
      </section>
      <section class="card stack">
        <h3>Restaurar</h3>
        <input type="file" accept=".json,application/json" onChange={async (e) => {
          setErr(''); setFile(null);
          const f = e.currentTarget.files?.[0]; if (!f) return;
          try { setFile(validateBackup(JSON.parse(await f.text()))); } catch (x) { setErr((x as Error).message); }
        }} />
        {err && <div class="banner estouro">{err}</div>}
        {file && (
          <>
            <div class="banner info">Backup de {new Date(file.exportedAt).toLocaleString('pt-BR')}: {file.data.purchases.length} compras, {file.data.products.length} produtos, {file.data.list.length} itens na lista.</div>
            <button class="btn" onClick={() => restore('mesclar')}>Mesclar (mantém o mais recente de cada registro)</button>
            <button class="btn danger" onClick={() => restore('substituir')}>Substituir tudo</button>
          </>
        )}
      </section>
    </>
  );
}

interface BIP extends Event { prompt: () => Promise<void> }

function About() {
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [usage, setUsage] = useState('');
  const [bip, setBip] = useState<BIP | null>((window as unknown as { __bip?: BIP }).__bip ?? null);
  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => undefined);
    navigator.storage?.estimate?.().then((e) => setUsage(`${((e.usage ?? 0) / 1024 / 1024).toFixed(1)} MB usados`)).catch(() => undefined);
    const on = (e: Event) => { e.preventDefault(); setBip(e as BIP); };
    addEventListener('beforeinstallprompt', on);
    return () => removeEventListener('beforeinstallprompt', on);
  }, []);
  const standalone = matchMedia('(display-mode: standalone)').matches;
  return (
    <section class="card stack">
      <div><b>Compra Inteligente</b> · versão {__APP_VERSION__} · banco v{SCHEMA_VERSION}</div>
      <p class="muted" style="font-size:13px">Funciona sem internet. As atualizações do app não apagam os dados: o banco local tem migrações versionadas.</p>
      <div>Armazenamento: {persisted === null ? '…' : persisted ? 'protegido contra limpeza automática' : 'comum (faça backups)'} {usage && `· ${usage}`}</div>
      {standalone ? <div class="pill ok">App instalado</div>
        : bip ? <button class="btn primary" onClick={() => bip.prompt()}>Instalar no celular</button>
          : <p class="muted" style="font-size:13px">Para instalar: no Android (Chrome) use o menu ⋮ → “Instalar app”; no iPhone (Safari) use Compartilhar → “Adicionar à Tela de Início”.</p>}
      <h3 style="margin-top:8px">Dados iniciais</h3>
      <p class="muted" style="font-size:13px">O app já vem com um catálogo de produtos e preços de referência. Preços marcados como “estimado” ainda não foram confirmados por nota. O histórico de compras da família entra pelo arquivo de dados (Backup → Restaurar → Mesclar) e pelas notas importadas.</p>
    </section>
  );
}
