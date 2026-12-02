# Regras de negócio

## Orçamento e ciclo
- O orçamento é **por ciclo de abastecimento** (padrão R$ 1.600). Ciclo = mês `aaaa-mm`; uma compra complementar pode ser lançada no ciclo anterior (escolha na importação ou no detalhe da compra).
- **Gasto do ciclo** = soma das compras registradas naquele ciclo.
- **Lista planejada** = Σ (quantidade × preço unitário) dos itens da lista. Nunca somar só o preço unitário.
- **Carrinho** = itens da lista marcados como pegos.
- **Projeção** = gasto do ciclo + lista planejada. **Comprometido** = gasto + carrinho.

## Alertas progressivos
- Níveis sobre projeção ÷ orçamento: **Atenção ≥ 70%**, **Alerta ≥ 85%**, **Estouro > 100%** (configuráveis em Mais → Orçamento).
- Aviso (toast + vibração) só quando o nível **sobe**; nada de `alert()` bloqueante.

## Prioridades e essenciais
- Cada produto tem prioridade: **1 Essencial** (nunca cortado), **2 Importante** (pode reduzir), **3 Pode cortar**.
- Essenciais padrão: frango (coxa e peito), carne moída, ovos, arroz, feijão, macarrão, óleo, açúcar, sal, café, leite, banana, batata, tomate, cebola, sabão em pó, detergente, papel-toalha, papel higiênico, sabonete, creme dental, absorvente.
- Cerveja e água com gás são desejos explícitos da família: prioridade 2 (reduz antes de cortar).

## Ajustes quando a projeção passa do orçamento
1. Nunca mexer em essenciais nem em itens já no carrinho.
2. Ordem de corte por categoria (cortar primeiro): Lanches/doces → Bebidas/extras → Temperos → Limpeza → Café/laticínios e Higiene → Proteínas e Hortifruti → Mercearia.
3. Dentro disso, prioridade 3 antes de 2; maior economia primeiro.
4. Uma ação por item: **trocar** pelo menor preço já pago (se houver), **reduzir** pela metade (prioridade 2, arredondado de forma prática) ou **remover** (prioridade 3).
5. Parar quando a economia cobrir o excesso. Se só os essenciais pendentes já passam do saldo, avisar explicitamente.
6. Todo ajuste aplicado pode ser desfeito.

## Preços e aprendizado
- Preço de planejamento = média ponderada da compra mais recente do produto; sem histórico, o preço de referência do catálogo.
- Preço digitado pelo usuário na lista prevalece até ele mudar.
- Quantidade aprendida = média por ciclo detalhado (ciclos sem compra do produto contam zero).
- Comparação entre mercados = último e menor preço por loja.

## Notas fiscais
- Produto é reconhecido pelo código (EAN ou código interno de balança) e, depois, pela descrição já vista. Produto desconhecido vira produto novo (prioridade 3, categoria por palpite) e passa a ser reconhecido.
- Nota já importada por completo não é importada de novo. Nota que corresponde a uma compra "só total" (mesmo número/série ou mesma data e valor) **completa** esse registro em vez de duplicar.
- Desconto da nota é registrado na compra (não é rateado entre itens).
- A consulta da SEFAZ-MS não pode ser lida direto pelo app (bloqueio do site): o usuário abre o link do QR Code, copia o texto e cola.
