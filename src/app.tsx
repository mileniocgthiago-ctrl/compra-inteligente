import { useEffect, useState } from 'preact/hooks';
import { useRegisterSW } from 'virtual:pwa-register/preact';
import { AppProvider, useApp } from './state';
import { Toasts, BudgetDock } from './ui';
import { Dashboard } from './screens/Dashboard';
import { ListScreen } from './screens/ListScreen';
import { Receipts } from './screens/Receipts';
import { Products } from './screens/Products';
import { More } from './screens/More';

const ROUTES = [
  { id: 'inicio', label: 'Início', ic: '🏠' },
  { id: 'lista', label: 'Lista', ic: '🛒' },
  { id: 'notas', label: 'Notas', ic: '🧾' },
  { id: 'produtos', label: 'Produtos', ic: '📦' },
  { id: 'mais', label: 'Mais', ic: '⚙️' },
] as const;
type Route = (typeof ROUTES)[number]['id'];

function useRoute(): [Route, string] {
  const parse = (): [Route, string] => {
    const [r, ...rest] = location.hash.replace(/^#\/?/, '').split('/');
    return [(ROUTES.some((x) => x.id === r) ? r : 'inicio') as Route, rest.join('/')];
  };
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const on = () => { setRoute(parse()); scrollTo(0, 0); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return route;
}

function UpdatePrompt() {
  const { toast } = useApp();
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW();
  useEffect(() => {
    if (needRefresh) toast('Nova versão do app disponível. Seus dados ficam guardados.', { label: 'Atualizar', run: () => updateServiceWorker(true) });
  }, [needRefresh]);
  return null;
}

function Shell() {
  const [route, sub] = useRoute();
  const dock = route === 'lista';
  useEffect(() => { document.body.classList.toggle('has-dock', dock); }, [dock]);
  return (
    <>
      <Toasts />
      <UpdatePrompt />
      {route === 'inicio' && <Dashboard />}
      {route === 'lista' && <ListScreen />}
      {route === 'notas' && <Receipts sub={sub} />}
      {route === 'produtos' && <Products sub={sub} />}
      {route === 'mais' && <More sub={sub} />}
      {dock && <BudgetDock />}
      <nav class="bottom">
        {ROUTES.map((r) => (
          <a key={r.id} href={`#/${r.id}`} class={route === r.id ? 'on' : ''} aria-current={route === r.id ? 'page' : undefined}>
            <span class="ic" aria-hidden="true">{r.ic}</span>{r.label}
          </a>
        ))}
      </nav>
    </>
  );
}

export function App() {
  return <AppProvider><Shell /></AppProvider>;
}
