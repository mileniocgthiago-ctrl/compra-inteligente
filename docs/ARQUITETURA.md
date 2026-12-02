# Arquitetura

## Stack
Vite + TypeScript + Preact, IndexedDB via `idb`, PWA via `vite-plugin-pwa` (Workbox, `registerType: 'prompt'`). Sem backend. Build estático com `base: './'` (funciona em subpasta, ex.: GitHub Pages). Testes com Vitest + `fake-indexeddb`.

## Pastas
| Caminho | Papel |
|---|---|
| `src/db/schema.ts` | Tipos do modelo. Todo registro tem `id` estável e `updatedAt` (base para sync). |
| `src/db/db.ts` | Abertura do banco, **migrações de esquema** (`SCHEMA_STEPS`), configurações, CRUD. |
| `src/db/seed.ts` | **Migrações de dados** (`DATA_MIGRATIONS`, controladas por `meta.dataVersion`). |
| `src/db/actions.ts` | Importar nota, registrar compra, gasto manual, backup/restauração, CSV. |
| `src/domain/` | Regras puras e testadas: `budget.ts`, `insights.ts`, `nfce.ts`, `format.ts`. |
| `src/data/` | Catálogo inicial e categorias/metas (genéricos, sem dados pessoais). |
| `src/state.tsx` | Estado global (contexto Preact), alertas progressivos, recarga. |
| `src/screens/` | Telas: Início, Lista, Notas, Produtos, Mais; leitor de código (`Scanner.tsx`). |
| `tests/` | Testes públicos com dados fictícios. |
| `private/` | (fora do git) dados pessoais e testes com dados reais. |

## Banco (IndexedDB `compra-inteligente`)
Stores: `meta` (settings, dataVersion), `products`, `stores`, `purchases` (índices `date`, `cycle`), `purchaseItems` (índices `purchaseId`, `productId`), `list`, `stock`.

### Como evoluir sem perder dados
- Mudança de estrutura: aumente `SCHEMA_VERSION` e acrescente `SCHEMA_STEPS[n]`.
- Mudança/correção de dados: acrescente `DATA_MIGRATIONS` com `version` maior. Cada passo roda uma vez por aparelho.
- Backup (`BackupFile`) carrega `schemaVersion`; restaurar backup de versão mais nova é recusado.

## Atualização do app
O service worker detecta versão nova e mostra "Atualizar". Os dados ficam no IndexedDB e o app pede `navigator.storage.persist()`.

## Publicação
Endereço fixo: https://mileniocgthiago-ctrl.github.io/compra-inteligente/ (Pages com Source = GitHub Actions).

`.github/workflows/deploy.yml`: a cada push na `main` roda `npm ci`, `npm test`, `npm run build` e publica `dist/` no GitHub Pages (mesmo endereço sempre). Teste falhando = não publica.

## Sincronização em nuvem (planejada)
Formato pronto: ids estáveis e `updatedAt` por registro; a restauração "mesclar" já usa a regra "o mais recente vence". Falta escolher o serviço (exige conta/credencial do usuário).
