// Catálogo inicial de planejamento.
// - price: preço de referência por unidade de compra. src 'nfce' = preço visto em nota fiscal real no Assaí;
//   src 'estimativa' = valor herdado da V10 ou estimado, ainda SEM compra real que confirme.
// - qty: quantidade sugerida por ciclo mensal (suposição inicial; o app ajusta com as compras reais).
// - codes: códigos da nota (EAN ou código interno de balança do Assaí) usados para reconhecer o produto.
// - priority: 1 essencial (nunca é cortado), 2 importante, 3 pode cortar primeiro.
import type { Unit } from '../db/schema';

type Row = [
  id: string, name: string, cat: string, unit: Unit, qty: number, price: number,
  src: 'nfce' | 'estimativa', priority: 1 | 2 | 3, codes: string[], brands: string,
];

const ROWS: Row[] = [
  // Proteínas
  ['frango-coxa', 'Coxa e sobrecoxa de frango', 'proteinas', 'kg', 6, 6.85, 'nfce', 1, ['916'], 'Congelado Assaí'],
  ['frango-peito', 'Peito de frango', 'proteinas', 'kg', 3, 11.49, 'nfce', 1, ['917'], 'Congelado Assaí'],
  ['carne-moida', 'Carne moída (coxão duro)', 'proteinas', 'kg', 1.5, 39.89, 'nfce', 1, ['6607'], 'Açougue Assaí'],
  ['patinho', 'Patinho', 'proteinas', 'kg', 1, 49.89, 'nfce', 2, ['8422'], 'Açougue Assaí'],
  ['alcatra', 'Alcatra (bife)', 'proteinas', 'kg', 0, 57.89, 'nfce', 3, ['3546'], 'Açougue Assaí'],
  ['suina', 'Carne suína com osso', 'proteinas', 'kg', 1.5, 15.89, 'nfce', 2, ['1271'], ''],
  ['linguica', 'Linguiça calabresa 400 g', 'proteinas', 'un', 1, 14.9, 'nfce', 2, ['7894904009862'], 'Seara'],
  ['ovos', 'Ovos (bandeja 30)', 'proteinas', 'un', 2, 20.9, 'nfce', 1, ['7897390000320'], 'Camva'],
  ['sardinha', 'Sardinha em lata', 'proteinas', 'un', 0, 7, 'estimativa', 3, [], 'Gomes da Costa / Coqueiro'],

  // Mercearia
  ['arroz', 'Arroz 5 kg', 'mercearia', 'pct', 3, 17.49, 'nfce', 1, ['7896423701883'], 'Dallas'],
  ['feijao', 'Feijão carioca 1 kg', 'mercearia', 'pct', 5, 6.89, 'nfce', 1, ['7898069920024'], 'Bem Te Vi'],
  ['feijao-preto', 'Feijão preto 1 kg', 'mercearia', 'pct', 0, 9, 'estimativa', 2, [], ''],
  ['macarrao', 'Macarrão 500 g', 'mercearia', 'pct', 6, 3.39, 'nfce', 1,
    ['7896080820293', '7896080820989', '7896423704495', '7896423701005'], 'Liane / Dallas'],
  ['miojo', 'Macarrão instantâneo 85 g', 'mercearia', 'un', 4, 1.99, 'nfce', 3,
    ['7891079014028', '7891079014301', '7891079001011', '7891079001028', '7891079000229'], 'Nissin'],
  ['molho-tomate', 'Molho de tomate 240 g', 'mercearia', 'un', 6, 1.99, 'nfce', 2, ['7896102503661'], 'Quero'],
  ['extrato-tomate', 'Extrato de tomate', 'mercearia', 'un', 1, 7.19, 'nfce', 3, ['7896036001349', '7896036099803'], 'Elefante'],
  ['oleo', 'Óleo de soja 900 ml', 'mercearia', 'un', 4, 6.49, 'nfce', 1, ['7898247780075'], 'Concord'],
  ['azeite', 'Azeite 500 ml', 'mercearia', 'un', 0, 28.9, 'nfce', 3, ['602883849105'], 'Sta Tavola'],
  ['acucar', 'Açúcar cristal 2 kg', 'mercearia', 'pct', 2, 4.89, 'nfce', 1, ['7899549400012'], 'Sonora'],
  ['sal', 'Sal 1 kg', 'mercearia', 'pct', 1, 4, 'estimativa', 1, [], 'Cisne'],
  ['farinha-trigo', 'Farinha de trigo 1 kg', 'mercearia', 'pct', 2, 3.79, 'nfce', 2, ['7896423700015'], 'Dallas'],
  ['farofa', 'Farofa / farinha de mandioca', 'mercearia', 'pct', 1, 7.99, 'nfce', 3, ['7891095911486'], 'Yoki'],
  ['amido', 'Amido de milho 200 g', 'mercearia', 'un', 0, 3.99, 'nfce', 3, ['7896490288812'], 'Kimimo'],
  ['bicarbonato', 'Bicarbonato 80 g', 'mercearia', 'un', 0, 5.99, 'nfce', 3, ['7891095604753'], 'Kitano'],
  ['cafe-po', 'Café 500 g', 'mercearia', 'pct', 3, 29.89, 'nfce', 1, ['7896005801529'], '3 Corações'],
  ['milho-verde', 'Milho verde em lata', 'mercearia', 'un', 2, 3.49, 'nfce', 3, ['7897517209544'], 'Fugini'],
  ['creme-leite', 'Creme de leite 200 g', 'mercearia', 'un', 4, 3.29, 'nfce', 2, ['7898215151784'], 'Piracanjuba'],
  ['leite-condensado', 'Leite condensado 395 g', 'mercearia', 'un', 2, 6.79, 'nfce', 3, ['7898215152002'], 'Piracanjuba'],
  ['mistura-lactea', 'Mistura láctea condensada 395 g', 'mercearia', 'un', 0, 3.29, 'nfce', 3, ['7896434920778'], 'Triângulo'],
  ['biscoito', 'Biscoito', 'mercearia', 'pct', 4, 6.99, 'nfce', 2, ['7896003740226'], 'Marilan'],
  ['cereal', 'Cereal matinal 800 g', 'mercearia', 'un', 0, 24.59, 'nfce', 3, ['7891000249611'], 'Nestlé'],
  ['pipoca', 'Milho de pipoca 400 g', 'mercearia', 'pct', 1, 3.59, 'nfce', 3, ['7891095911356', '7891095911349'], 'Yoki'],
  ['gelatina', 'Gelatina', 'mercearia', 'un', 2, 1.99, 'nfce', 3, ['7622300859817', '7891048050682'], 'Oetker / Royal'],
  ['tapioca', 'Massa pronta de tapioca', 'mercearia', 'un', 0, 6.89, 'nfce', 3, ['7898994081623'], ''],
  ['massa-pastel', 'Massa de pastel 1 kg', 'mercearia', 'un', 0, 12.99, 'nfce', 3, ['7898928046087'], 'Douro'],

  // Café da manhã e laticínios
  ['leite', 'Leite integral 1 L', 'cafe', 'un', 12, 5.99, 'nfce', 1, ['7898080640611'], 'Italac'],
  ['margarina', 'Margarina 500 g', 'cafe', 'un', 2, 8.99, 'nfce', 2, ['7893000394209'], 'Qualy'],
  ['mucarela', 'Muçarela 1 kg', 'cafe', 'un', 1, 45.98, 'nfce', 2, ['7898156910266'], 'Burity'],
  ['requeijao', 'Requeijão 400 g', 'cafe', 'un', 1, 18.59, 'nfce', 3, ['7896625211401'], 'Vigor'],
  ['frios', 'Frios (mortadela, salame, presunto)', 'cafe', 'un', 1, 8.99, 'nfce', 3, ['7891515434311', '7894904211210'], 'Perdigão / Seara'],
  ['iogurte', 'Iogurte / bebida láctea', 'cafe', 'un', 2, 8.99, 'nfce', 3, ['7891000261026', '7896862003364', '7896691104690'], 'Ninho / Frutap / Carolina'],
  ['pao-forma', 'Pão de forma', 'cafe', 'pct', 4, 11.99, 'nfce', 2, ['7896002360326', '7896002360234'], 'Pullman'],
  ['pao-arabe', 'Pão árabe', 'cafe', 'pct', 0, 8.98, 'nfce', 3, ['7898147220022'], 'Salma'],
  ['achocolatado', 'Achocolatado', 'cafe', 'pct', 1, 12, 'estimativa', 3, [], 'Toddy / Nescau'],

  // Hortifruti
  ['banana', 'Banana', 'hortifruti', 'kg', 4, 6.49, 'nfce', 1, ['210'], ''],
  ['batata', 'Batata', 'hortifruti', 'kg', 4, 5.99, 'nfce', 1, ['279'], ''],
  ['tomate', 'Tomate', 'hortifruti', 'kg', 2, 6.99, 'nfce', 1, ['246'], ''],
  ['cebola', 'Cebola', 'hortifruti', 'kg', 2, 6.99, 'nfce', 1, ['218'], ''],
  ['alho', 'Alho', 'hortifruti', 'kg', 0.25, 25.89, 'nfce', 2, ['4904'], ''],
  ['cenoura', 'Cenoura', 'hortifruti', 'kg', 1.5, 8.99, 'nfce', 2, ['219'], ''],
  ['maca', 'Maçã', 'hortifruti', 'kg', 1.5, 8.49, 'nfce', 2, ['243'], ''],
  ['laranja', 'Laranja (pacote 3 kg)', 'hortifruti', 'pct', 1, 11.85, 'nfce', 2, ['7898343640037'], 'Ellos'],
  ['melao', 'Melão', 'hortifruti', 'kg', 1.5, 5.99, 'nfce', 3, ['229', '5880'], ''],
  ['repolho', 'Repolho', 'hortifruti', 'kg', 1, 5.89, 'nfce', 2, ['244'], ''],
  ['pepino', 'Pepino japonês', 'hortifruti', 'kg', 0.5, 12.89, 'nfce', 3, ['10'], ''],
  ['chuchu', 'Chuchu', 'hortifruti', 'kg', 0.8, 4.99, 'nfce', 3, ['222'], ''],
  ['uva', 'Uva 500 g', 'hortifruti', 'un', 0, 12.99, 'nfce', 3, ['7898036431348'], ''],
  ['alface', 'Alface', 'hortifruti', 'un', 2, 4, 'estimativa', 2, [], ''],
  ['cheiro-verde', 'Cheiro-verde', 'hortifruti', 'un', 2, 3, 'estimativa', 3, [], ''],

  // Limpeza
  ['sabao-po', 'Sabão em pó 8 kg', 'limpeza', 'un', 1, 85, 'nfce', 1, ['7891150091306'], 'Brilhante'],
  ['amaciante', 'Amaciante 1,6 L', 'limpeza', 'un', 1, 38.89, 'nfce', 3, ['7500435241120'], 'Downy'],
  ['agua-sanitaria', 'Água sanitária 5 L', 'limpeza', 'un', 1, 15.89, 'nfce', 2, ['7896105500902'], 'Candura'],
  ['desinfetante', 'Desinfetante 2 L', 'limpeza', 'un', 1, 10.99, 'nfce', 2, ['7891242810266'], 'UAU'],
  ['detergente', 'Detergente 500 ml', 'limpeza', 'un', 8, 2.19, 'nfce', 1, ['7897664130043', '7897664130036'], 'Minuano'],
  ['esponja', 'Esponja (pacote 4)', 'limpeza', 'pct', 1, 7.99, 'nfce', 2, ['7896001045446'], 'Esfrebom'],
  ['saco-lixo', 'Saco de lixo (rolo)', 'limpeza', 'un', 2, 15.9, 'nfce', 2, ['7898293130169'], 'Pryma extraforte'],
  ['soda', 'Soda cáustica 1 kg', 'limpeza', 'un', 0, 26.89, 'nfce', 3, ['7896745800745'], 'Sodabel'],
  ['aromatizador', 'Aromatizador de ambiente', 'limpeza', 'un', 0, 17.89, 'nfce', 3, ['7897744505174', '7891035918315'], 'Coala / Bom Ar'],
  ['multiuso', 'Multiuso', 'limpeza', 'un', 2, 8, 'estimativa', 3, [], 'Veja / Ypê'],
  ['papel-toalha', 'Papel-toalha (2 rolos)', 'limpeza', 'pct', 2, 6, 'estimativa', 1, [], 'Snob / Scala'],
  ['sacola', 'Sacola plástica', 'limpeza', 'un', 0, 0.39, 'nfce', 3, ['7898415556136'], ''],

  // Higiene
  ['papel-higienico', 'Papel higiênico (24 rolos)', 'higiene', 'pct', 1, 41.9, 'nfce', 1, ['7896914001898'], 'Cotton'],
  ['sabonete', 'Sabonete', 'higiene', 'un', 10, 2.5, 'estimativa', 1, [], ''],
  ['creme-dental', 'Creme dental', 'higiene', 'un', 4, 4, 'estimativa', 1, [], ''],
  ['shampoo', 'Shampoo / condicionador', 'higiene', 'un', 2, 17.89, 'nfce', 2, ['7891024171233', '7899706188302'], 'Palmolive / Elseve'],
  ['desodorante', 'Desodorante', 'higiene', 'un', 2, 15.9, 'nfce', 2,
    ['7891150068797', '7891150068803', '7891150064300', '7500435129374'], 'Dove / Rexona / Secret'],
  ['absorvente', 'Absorvente', 'higiene', 'pct', 1, 28.9, 'nfce', 1, ['7506339325263'], 'Always'],
  ['fio-dental', 'Fio dental', 'higiene', 'un', 0, 13.29, 'nfce', 3, ['7891024183007'], 'Colgate'],

  // Temperos e molhos
  ['tempero', 'Tempero pronto', 'temperos', 'un', 1, 5.99, 'nfce', 3, ['7891132019281', '7898270963377'], 'Sazon'],
  ['vinagre', 'Vinagre 750 ml', 'temperos', 'un', 1, 2.59, 'nfce', 2, ['7896048284631'], 'Vitalia'],
  ['maionese', 'Maionese', 'temperos', 'un', 1, 11.89, 'nfce', 3, ['7891150089501'], 'Hellmann’s'],
  ['ketchup', 'Ketchup 1 kg', 'temperos', 'un', 0, 19.99, 'nfce', 3, ['7896102000122'], 'Heinz'],
  ['conserva', 'Pepino em conserva', 'temperos', 'un', 0, 22.89, 'nfce', 3, ['7891031112120'], 'Hemmer'],

  // Bebidas e extras
  ['cerveja', 'Cerveja lata 269 ml', 'bebidas', 'un', 12, 4.29, 'nfce', 2, ['7896045506415'], 'Amstel'],
  ['agua-gas', 'Água com gás', 'bebidas', 'un', 12, 2.5, 'estimativa', 2, [], 'Melhor preço por litro'],
  ['agua-mineral', 'Água mineral 500 ml', 'bebidas', 'un', 0, 1.39, 'nfce', 3, ['7898942053368'], 'Hidratar'],
  ['refrigerante', 'Refrigerante 2 L', 'bebidas', 'un', 1, 10.89, 'nfce', 3, ['7894900701517'], 'Coca-Cola'],
  ['suco-kids', 'Suco infantil 150 ml', 'bebidas', 'un', 6, 0.99, 'nfce', 3,
    ['7896000597250', '7896000597281', '7896000597267', '7896000597274'], 'Maguary Fruit Shoot'],

  // Lanches, doces e congelados
  ['batata-palito', 'Batata palito congelada 2 kg', 'lanches', 'un', 0, 29.9, 'nfce', 3, ['7894904827138'], 'Seara'],
  ['empanado', 'Empanado de frango 1 kg', 'lanches', 'un', 0, 24.94, 'nfce', 3, ['7891515544041'], 'Perdigão Mini Chicken'],
  ['tekitos', 'Salgadinho / Tekitos', 'lanches', 'un', 0, 9.9, 'nfce', 3, ['7894904607204'], 'Seara'],
  ['balas', 'Balas e doces', 'lanches', 'un', 2, 3.69, 'nfce', 3,
    ['7896058500233', '7896058500196', '7896058500226', '6936756280059', '7908228801672'], 'Dori / Fini'],
];

export interface CatalogSeed {
  id: string; name: string; categoryId: string; unit: Unit; defaultQty: number;
  refPrice: number; refPriceSource: 'nfce' | 'estimativa'; priority: 1 | 2 | 3;
  codes: string[]; brands: string;
}

export const CATALOG: CatalogSeed[] = ROWS.map(([id, name, categoryId, unit, defaultQty, refPrice, refPriceSource, priority, codes, brands]) => ({
  id, name, categoryId, unit, defaultQty, refPrice, refPriceSource, priority, codes, brands,
}));
