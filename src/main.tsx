import { render } from 'preact';
import { App } from './app';
import './styles.css';

render(<App />, document.getElementById('app')!);

// pede ao navegador para não apagar os dados locais sob pouco espaço
navigator.storage?.persist?.().catch(() => undefined);

// guarda o convite de instalação para a tela "Sobre"
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  (window as unknown as { __bip?: Event }).__bip = e;
});
