# Instruções para quem mantém este projeto

Leia, nesta ordem, antes de qualquer trabalho:
1. `docs/CONTEXTO.md` — objetivo do produto e papel do mantenedor.
2. `docs/REGRAS-DE-NEGOCIO.md` — regras que o app deve respeitar.
3. `docs/ARQUITETURA.md` — como o código e o banco estão organizados.
4. `docs/PENDENCIAS.md` — o que falta e as próximas evoluções.
5. `docs/CHANGELOG.md` — histórico de versões.

## Regras inegociáveis
- **Repositório público.** Nunca commitar notas fiscais, CPF, dados familiares, histórico de compras, credenciais ou qualquer dado pessoal. Dados pessoais ficam fora do repositório (pasta `private/` está no `.gitignore`).
- **Nunca editar um passo antigo de migração** (`SCHEMA_STEPS` em `src/db/db.ts`, `DATA_MIGRATIONS` em `src/db/seed.ts`). Acrescente um novo passo com versão maior. Atualizar o app nunca pode apagar dados do usuário.
- Antes de publicar: `npm test`, `npm run build` e teste no navegador (fluxo da lista, importação de nota, backup). Marque a versão estável anterior com tag `vX.Y.Z` antes de mudanças grandes.
- Ao terminar uma mudança: atualize `docs/CHANGELOG.md`, `docs/FUNCIONALIDADES.md` e `docs/PENDENCIAS.md`, e suba a versão em `package.json`.
- Interface e textos em português do Brasil.

## Comandos
```bash
npm ci && npm test && npm run build   # o deploy (GitHub Pages) roda isso a cada push na main
```
