# Compra Inteligente — Gestão de Abastecimento Familiar

**App no ar:** https://mileniocgthiago-ctrl.github.io/compra-inteligente/

App instalável (PWA) para planejar e controlar as compras da família: lista inteligente, orçamento em tempo real com alertas, essenciais protegidos, sugestões de ajuste, histórico de preços a partir das NFC-e e backup.

## Como rodar
```bash
npm install
npm run dev      # desenvolvimento
npm test         # testes das regras (orçamento, ajustes, leitura de NFC-e, banco, backup)
npm run build    # gera dist/ para publicar em qualquer hospedagem HTTPS estática
```
O `dist/` usa caminhos relativos, então funciona na raiz de um domínio ou numa subpasta (GitHub Pages, Netlify, Cloudflare Pages).

## Estrutura
- `src/db/schema.ts` modelo de dados (todo registro tem `id` estável e `updatedAt`, pronto para sincronização).
- `src/db/db.ts` IndexedDB com **migrações de esquema versionadas** (`SCHEMA_STEPS`) — nunca edite um passo antigo; acrescente um novo.
- `src/db/seed.ts` **migrações de dados** (rodam uma vez por aparelho, controladas por `dataVersion`).
- `src/db/actions.ts` importação de nota, registro de compra, backup/restauração.
- `src/domain/` regras puras: `budget.ts` (orçamento, alertas, plano de ajuste), `insights.ts` (aprendizado de preços e quantidades), `nfce.ts` (leitura do texto da consulta SEFAZ-MS e do XML).
- `src/data/` catálogo inicial e categorias/metas. Dados de compras da família não ficam no repositório: entram pelo arquivo de dados (Backup → Mesclar) e pelas notas importadas.
- `src/screens/` telas.

## Atualizações sem perder dados
O service worker avisa quando há versão nova ("Atualizar"). Os dados ficam no IndexedDB do aparelho e só mudam por migração. Faça backup em Mais → Backup.

## Pendências conhecidas
- Leitura automática de PDF e foto da nota.
- Sincronização em nuvem (o formato dos dados já está pronto).
- Controle de estoque doméstico e planejamento por frequência de reposição (precisam de mais de uma nota detalhada).
