# Funcionalidades implementadas

| Área | O que faz |
|---|---|
| Início | Orçamento do ciclo (projeção, gasto, lista, carrinho, saldo), essenciais pendentes, lista × meta por categoria, gasto por ciclo com linha da meta, dados pendentes, guia de primeiro uso. |
| Lista | Itens por categoria com quantidade × preço, marcar no carrinho, editar quantidade/preço/essencial, filtros (faltam pegar, carrinho, essenciais), barra fixa de orçamento em tempo real, plano de ajustes com aplicar/desfazer, restaurar lista padrão, registrar compra do carrinho. |
| Alertas | Níveis 70/85/100% configuráveis, aviso e vibração quando o nível sobe. |
| Notas | Histórico por ciclo; importar NFC-e por link/QR (abre consulta), texto colado da SEFAZ-MS ou XML; reconhece produtos por código; completa compras "só total"; gasto manual; detalhe com itens; mudar ciclo; excluir. |
| Produtos | Catálogo com busca e categorias; preço da última compra, menor preço, média, quantidade por ciclo; comparação por supermercado; histórico; edição (categoria, unidade, prioridade, marcas, códigos); arquivar. |
| Código de barras | Câmera (BarcodeDetector, Chrome/Android) para achar produto e marcar no carrinho, e para ler o QR da nota. |
| Ferramentas | Calculadora (sem `eval`) com atalho do saldo; comparador de preço por unidade. |
| Backup | Exportar JSON completo e CSV de itens; restaurar com "mesclar" ou "substituir"; validação de arquivo. |
| PWA | Instalável, offline, aviso de nova versão, armazenamento persistente. |
