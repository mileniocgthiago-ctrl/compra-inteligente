import { useApp } from '../state';
import { BudgetBar, LEVEL_PILL } from '../ui';
import { money, cycleLabel } from '../domain/format';
import { categoryUsage } from '../domain/budget';
import { categoryById } from '../data/categories';

export function Dashboard() {
  const { snap, cycle, purchases, list, pmap, settings, categories, products } = useApp();
  const [cls, label] = LEVEL_PILL[snap.level];

  const byCycle = new Map<string, number>();
  for (const p of purchases) byCycle.set(p.cycle, (byCycle.get(p.cycle) ?? 0) + p.total);
  if (!byCycle.has(cycle)) byCycle.set(cycle, 0);
  const cycles = [...byCycle.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-6);
  const maxV = Math.max(settings.monthlyBudget, snap.projected, ...cycles.map(([, v]) => v)) * 1.08;

  const usage = categoryUsage(list, pmap, settings.categoryBudgets)
    .filter((u) => u.planned > 0 || u.budget > 0)
    .sort((a, b) => categories.findIndex((c) => c.id === a.categoryId) - categories.findIndex((c) => c.id === b.categoryId));

  const pendingPurchases = purchases.filter((p) => p.status !== 'completa');
  const estimates = products.filter((p) => p.refPriceSource === 'estimativa' && list.some((l) => l.productId === p.id));
  const essentialsLeft = list.filter((l) => !l.inCart && pmap.get(l.productId)?.priority === 1);

  return (
    <>
      <header class="topbar">
        <div>
          <h1>Compra Inteligente</h1>
          <div class="sub">Ciclo {cycleLabel(cycle)} · família de {settings.familySize} · {settings.preferredStore}</div>
        </div>
      </header>
      <main>
        {purchases.length === 0 && (
          <section class="card soft" data-testid="primeiro-uso">
            <h2>Primeiro uso</h2>
            <p>Para trazer o histórico de compras da família, abra <b>Mais → Backup</b>, escolha o arquivo de dados em “Restaurar” e toque em <b>Mesclar</b>. Depois, importe cada nova NFC-e em Notas.</p>
            <a class="btn primary" href="#/mais/backup">Abrir backup</a>
          </section>
        )}
        {snap.level !== 'ok' && (
          <a href="#/lista" style="text-decoration:none">
            <div class={`banner ${snap.level}`}>
              {snap.level === 'estouro'
                ? `A projeção passa do orçamento em ${money(-snap.remaining)}. Toque para ver os ajustes sugeridos.`
                : `Projeção em ${Math.round(snap.ratio * 100)}% do orçamento. Toque para revisar a lista.`}
            </div>
          </a>
        )}

        <section class="card">
          <div class="row between">
            <h3 style="margin:0">Orçamento do ciclo</h3>
            <span class={`pill ${cls}`}>{label}</span>
          </div>
          <div class="row between" style="margin:8px 0">
            <div>
              <div class="kpi num">{money(snap.projected)}</div>
              <div class="label">projeção de {money(snap.budget)}</div>
            </div>
            <div style="text-align:right">
              <div class={`kpi small num`} style={{ color: snap.remaining < 0 ? 'var(--danger)' : 'var(--brand)' }}>
                {money(Math.abs(snap.remaining))}
              </div>
              <div class="label">{snap.remaining < 0 ? 'acima do limite' : 'disponível'}</div>
            </div>
          </div>
          <BudgetBar snap={snap} />
          <div class="grid2" style="margin-top:12px">
            <div><div class="label">Já gasto no ciclo</div><b class="num">{money(snap.spent)}</b></div>
            <div><div class="label">Lista planejada</div><b class="num">{money(snap.planned)}</b></div>
            <div><div class="label">No carrinho agora</div><b class="num">{money(snap.cart)}</b></div>
            <div><div class="label">Essenciais pendentes</div><b class="num">{money(snap.essentialsPending)}</b></div>
          </div>
        </section>

        <section class="card">
          <div class="row between">
            <h3 style="margin:0">Essenciais</h3>
            <a class="btn ghost sm" href="#/lista">Abrir lista</a>
          </div>
          {essentialsLeft.length === 0
            ? <p class="muted" style="margin-top:6px">Todos os essenciais da lista já estão no carrinho.</p>
            : <p style="margin-top:6px">{essentialsLeft.length} essenciais ainda não pegos, somando <b>{money(snap.essentialsPending)}</b>:{' '}
                <span class="muted">{essentialsLeft.slice(0, 8).map((l) => pmap.get(l.productId)?.name).join(', ')}{essentialsLeft.length > 8 ? '…' : ''}</span></p>}
        </section>

        <section class="card">
          <h3>Por categoria (lista × meta)</h3>
          <div class="stack">
            {usage.map((u) => {
              const c = categoryById(u.categoryId, categories);
              const over = u.budget > 0 && u.planned > u.budget;
              return (
                <div key={u.categoryId}>
                  <div class="row between" style="font-size:13px">
                    <span>{c.icon} {c.name}</span>
                    <span class="num" style={{ color: over ? 'var(--danger)' : undefined }}>{money(u.planned)} / {money(u.budget)}</span>
                  </div>
                  <div class={`bar ${over ? 'lvl-estouro' : ''}`} style="height:6px;margin-top:3px">
                    <span style={{ width: `${Math.min(100, (u.planned / (u.budget || u.planned || 1)) * 100)}%`, background: over ? 'var(--danger)' : undefined }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section class="card">
          <h3>Gasto por ciclo</h3>
          <div class="chart-wrap">
            <div class="goal" style={{ bottom: `${(settings.monthlyBudget / maxV) * 140 + 18}px` }} title="Meta" />
            <div class="chart" style="height:158px">
              {cycles.map(([c, v]) => {
                const isCur = c === cycle;
                const val = isCur ? Math.max(v, snap.projected) : v;
                return (
                  <div class="col" key={c}>
                    <small class="num">{money(val).replace(',00', '')}</small>
                    <div class={`b ${val > settings.monthlyBudget ? 'over' : ''}`}
                      style={{ height: `${(val / maxV) * 140}px`, opacity: isCur ? 0.55 : 1 }} />
                    <small>{cycleLabel(c)}{isCur ? '*' : ''}</small>
                  </div>
                );
              })}
            </div>
          </div>
          <p class="label" style="margin-top:6px">Linha tracejada: meta de {money(settings.monthlyBudget)}. * ciclo atual (gasto + lista projetada).</p>
        </section>

        {(pendingPurchases.length > 0 || estimates.length > 0) && (
          <section class="card soft">
            <h3>Dados pendentes</h3>
            <ul style="margin:0;padding-left:18px">
              {pendingPurchases.map((p) => (
                <li key={p.id}><a href={`#/notas/${p.id}`}>Compra de {p.date.split('-').reverse().join('/')}</a> ({money(p.total)}): só o total é conhecido. Importe a nota para completar.</li>
              ))}
              {estimates.length > 0 && (
                <li>{estimates.length} produtos da lista usam preço estimado (sem compra real): {estimates.slice(0, 6).map((p) => p.name).join(', ')}{estimates.length > 6 ? '…' : ''}.</li>
              )}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}
