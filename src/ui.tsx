import type { ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';
import { useApp } from './state';
import { money } from './domain/format';
import type { BudgetSnapshot } from './domain/budget';

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ComponentChildren }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [onClose]);
  return (
    <div class="sheet-bg" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="sheet" role="dialog" aria-label={title}>
        <div class="handle" />
        <div class="row between" style="margin-bottom:10px">
          <h2 style="margin:0">{title}</h2>
          <button class="btn ghost" onClick={onClose} aria-label="Fechar">Fechar</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Toasts() {
  const { toasts, dismiss } = useApp();
  return (
    <div class="toast-wrap" aria-live="polite">
      {toasts.map((t) => (
        <div class="toast" key={t.id}>
          <span>{t.text}</span>
          {t.action && <button onClick={() => { t.action!.run(); dismiss(t.id); }}>{t.action.label}</button>}
        </div>
      ))}
    </div>
  );
}

export const LEVEL_PILL: Record<BudgetSnapshot['level'], [string, string]> = {
  ok: ['ok', 'Dentro do orçamento'],
  atencao: ['warn', 'Atenção'],
  alerta: ['alert', 'Alerta'],
  estouro: ['danger', 'Estourado'],
};

export function BudgetBar({ snap }: { snap: BudgetSnapshot }) {
  const pct = (v: number) => `${Math.min(100, (v / (snap.budget || 1)) * 100)}%`;
  return (
    <div class={`lvl-${snap.level}`}>
      <div class="bar" aria-label="Uso do orçamento">
        <span style={{ width: pct(snap.projected) }} />
        <span class="cart" style={{ width: pct(snap.committed) }} />
      </div>
    </div>
  );
}

export function BudgetDock() {
  const { snap } = useApp();
  const [cls, label] = LEVEL_PILL[snap.level];
  return (
    <div class="budget-dock" data-testid="budget-dock">
      <div class="inner">
        <div class="row between" style="margin-bottom:6px">
          <div class="num"><span class="label">Carrinho </span><b>{money(snap.cart)}</b>
            <span class="label"> · Projeção </span><b>{money(snap.projected)}</b></div>
          <span class={`pill ${cls}`}>{label}</span>
        </div>
        <BudgetBar snap={snap} />
        <div class="row between label num" style="margin-top:4px">
          <span>{snap.remaining >= 0 ? `Sobram ${money(snap.remaining)}` : `Passa ${money(-snap.remaining)}`}</span>
          <span>Orçamento {money(snap.budget)}</span>
        </div>
      </div>
    </div>
  );
}

export function download(name: string, content: string, type = 'application/json') {
  const blob = new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
