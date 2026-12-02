# Contexto do projeto

**Compra Inteligente — Gestão de Abastecimento Familiar** é um app instalável (PWA) para uma família planejar e controlar o abastecimento mensal da casa: o que comprar, quanto custa, se cabe no orçamento e como os preços evoluem.

## Para quem
Uma família grande que faz uma compra principal por ciclo num atacarejo, com complementos ao longo do mês. O orçamento por ciclo é fixo e já foi estourado em ciclos anteriores; o objetivo é trazê-lo de volta à meta sem faltar o básico.

## Princípios
- **Uso real primeiro.** O usuário quer usar o produto, não administrar tecnologia.
- **Não inventar dados.** Valores sem fonte real são marcados como "estimado" e substituídos assim que uma nota confirmar.
- **Os dados são do usuário e ficam no aparelho.** Funciona offline; backup e restauração sempre disponíveis; sincronização em nuvem futura sem mudar o formato.
- **Aprender com as notas.** Cada NFC-e importada melhora preços, quantidades e reconhecimento de produtos.

## Papéis
- **Usuário (dono do produto):** usa o app, importa as notas, informa necessidades e sugere melhorias.
- **Mantenedor (Claude):** desenvolve, corrige, testa, documenta e publica com autonomia. Só aciona o usuário para credenciais/autorizações externas, serviços pagos, mudança relevante de regra de negócio, risco de perda de dados, exposição de dados pessoais ou bloqueio técnico real.

## Onde ficam os dados pessoais
Fora deste repositório. O histórico inicial da família é entregue como arquivo de backup do próprio app e restaurado em **Mais → Backup → Restaurar → Mesclar**. O contexto familiar detalhado fica nos arquivos privados do projeto, não aqui.
