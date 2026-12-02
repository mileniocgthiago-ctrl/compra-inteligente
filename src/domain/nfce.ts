// Leitura de NFC-e: texto copiado da consulta pública da SEFAZ-MS e XML da nota.
import { parseBR, round2 } from './format';

export interface ParsedLine {
  name: string;
  code: string;
  qty: number;
  unit: 'un' | 'kg';
  unitPrice: number;
  total: number;
}

export interface ParsedReceipt {
  issuer?: string;
  cnpj?: string;
  address?: string;
  number?: string;
  series?: string;
  date?: string; // yyyy-mm-dd
  accessKey?: string;
  itemCount?: number;
  gross?: number;
  discount: number;
  paid?: number;
  lines: ParsedLine[];
  warnings: string[];
}

const LINE_RE =
  /^[ \t]*(.+?)\s*\(\s*C[óo]digo:\s*([\w-]+)\s*\)\s*Qtde\.?:\s*([\d.,]+)\s*UN:\s*([A-Za-z]+)\s*Vl\.\s*Unit\.?:\s*([\d.,]+)\s*Vl\.\s*Total\s*([\d.,]+)/gim;

/** Extrai a chave de acesso (44 dígitos) de um link de QR Code ou texto. */
export function accessKeyFrom(text: string): string | undefined {
  const fromParam = /[?&]p=(\d{44})/.exec(text);
  if (fromParam) return fromParam[1];
  const spaced = /((?:\d[ .]?){44})/.exec(text.replace(/\n/g, ' '));
  if (spaced) {
    const d = spaced[1].replace(/\D/g, '');
    if (d.length === 44) return d;
  }
  return undefined;
}

/** Na chave: posições 3-4 = AA, 5-6 = MM de emissão; 7-20 CNPJ; 23-25 série; 26-34 número. */
export function infoFromKey(key: string) {
  return {
    yearMonth: `20${key.slice(2, 4)}-${key.slice(4, 6)}`,
    cnpj: key.slice(6, 20).replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5'),
    series: String(Number(key.slice(22, 25))),
    number: String(Number(key.slice(25, 34))),
  };
}

export function parseSefazText(text: string): ParsedReceipt {
  const t = text.replace(/\r/g, '').replace(/\u00a0/g, ' ');
  const lines: ParsedLine[] = [];
  for (const m of t.matchAll(LINE_RE)) {
    const qty = parseBR(m[3]);
    const unitPrice = parseBR(m[5]);
    lines.push({
      name: m[1].replace(/\s+/g, ' ').trim(),
      code: m[2],
      qty,
      unit: m[4].toUpperCase() === 'KG' ? 'kg' : 'un',
      unitPrice,
      total: parseBR(m[6]) || round2(qty * unitPrice),
    });
  }
  const get = (re: RegExp) => re.exec(t)?.[1];
  const r: ParsedReceipt = {
    cnpj: get(/CNPJ:\s*([\d./-]{14,18})/i),
    number: get(/N[úu]mero:\s*(\d+)/i),
    series: get(/S[ée]rie:\s*(\d+)/i),
    accessKey: accessKeyFrom(get(/Chave de acesso:\s*([\d .]{44,60})/i) ?? '') ?? accessKeyFrom(t),
    itemCount: Number(get(/Qtd\.?\s*total de itens:\s*(\d+)/i)) || undefined,
    gross: parseBR(get(/Valor total R\$:?\s*([\d.,]+)/i)) || undefined,
    discount: parseBR(get(/Descontos R\$:?\s*([\d.,]+)/i)),
    paid: parseBR(get(/Valor a pagar R\$:?\s*([\d.,]+)/i)) || undefined,
    lines,
    warnings: [],
  };
  const em = /Emiss[ãa]o:\s*(\d{2})\/(\d{2})\/(\d{4})/i.exec(t);
  if (em) r.date = `${em[3]}-${em[2]}-${em[1]}`;
  // emitente: a linha imediatamente antes de "CNPJ:"
  const rows = t.split('\n').map((s) => s.trim()).filter(Boolean);
  const ci = rows.findIndex((s) => /^CNPJ:/i.test(s));
  if (ci > 0) {
    r.issuer = rows[ci - 1];
    if (rows[ci + 1] && !/\(C[óo]digo:/i.test(rows[ci + 1])) r.address = rows[ci + 1];
  }
  validate(r);
  return r;
}

/** XML da NFC-e/NF-e (nfeProc ou NFe). Usa DOMParser, disponível no navegador. */
export function parseNfeXml(xml: string): ParsedReceipt {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('XML inválido');
  const first = (parent: Element | Document, tag: string) => parent.getElementsByTagName(tag)[0]?.textContent?.trim();
  const lines: ParsedLine[] = [];
  for (const det of Array.from(doc.getElementsByTagName('det'))) {
    const prod = det.getElementsByTagName('prod')[0];
    if (!prod) continue;
    const ean = first(prod, 'cEAN');
    const qty = parseBR(first(prod, 'qCom'));
    const unitPrice = parseBR(first(prod, 'vUnCom'));
    lines.push({
      name: first(prod, 'xProd') ?? '',
      code: ean && /^\d{8,14}$/.test(ean) ? ean : first(prod, 'cProd') ?? '',
      qty,
      unit: (first(prod, 'uCom') ?? '').toUpperCase().startsWith('KG') ? 'kg' : 'un',
      unitPrice,
      total: parseBR(first(prod, 'vProd')) || round2(qty * unitPrice),
    });
  }
  const inf = doc.getElementsByTagName('infNFe')[0];
  const emit = doc.getElementsByTagName('emit')[0];
  const tot = doc.getElementsByTagName('ICMSTot')[0];
  const cnpj = emit ? first(emit, 'CNPJ') : undefined;
  const r: ParsedReceipt = {
    issuer: emit ? first(emit, 'xNome') : undefined,
    cnpj: cnpj?.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5'),
    number: first(doc, 'nNF'),
    series: first(doc, 'serie'),
    date: (first(doc, 'dhEmi') ?? first(doc, 'dEmi'))?.slice(0, 10),
    accessKey: inf?.getAttribute('Id')?.replace(/^NFe/, '') || first(doc, 'chNFe'),
    itemCount: lines.length,
    gross: tot ? parseBR(first(tot, 'vProd')) : undefined,
    discount: tot ? parseBR(first(tot, 'vDesc')) : 0,
    paid: tot ? parseBR(first(tot, 'vNF')) : undefined,
    lines,
    warnings: [],
  };
  validate(r);
  return r;
}

function validate(r: ParsedReceipt) {
  if (!r.lines.length) {
    r.warnings.push('Nenhum produto reconhecido. Copie a página inteira da consulta (Selecionar tudo → Copiar).');
    return;
  }
  const sum = round2(r.lines.reduce((a, l) => a + l.total, 0));
  if (r.gross !== undefined && Math.abs(sum - r.gross) > 0.02) {
    r.warnings.push(`A soma dos produtos (${sum.toFixed(2)}) não bate com o total da nota (${r.gross.toFixed(2)}). Pode faltar parte do texto.`);
  }
  const units = round2(r.lines.reduce((a, l) => a + (l.unit === 'kg' ? 1 : l.qty), 0));
  if (r.itemCount !== undefined && Math.abs(units - r.itemCount) > 0.01 && r.lines.length !== r.itemCount) {
    r.warnings.push(`A nota informa ${r.itemCount} itens e foram lidas ${r.lines.length} linhas.`);
  }
  if (r.paid === undefined) r.paid = round2(sum - r.discount);
  if (r.gross === undefined) r.gross = sum;
}

/** Palpite de categoria para produto novo, pela descrição da nota. */
const CATEGORY_HINTS: [RegExp, string][] = [
  [/CERV|REFRIG|AGUA MIN|AGUA C\/? ?GAS|SUCO|SHOOT|NECTAR|ENERG/i, 'bebidas'],
  [/FGO|FRANGO|CARNE|BOV|SUIN|PATINHO|ALCATRA|ACEM|MUSCULO|COXAO|LING|OVOS|SARDINHA|PEIXE|TILAPIA/i, 'proteinas'],
  [/LEITE(?! COND)|QJO|QUEIJO|MUSS|REQUEIJ|IOG|MARG|MANTEIGA|PAO|PRESUNTO|MORTADELA|SALAME|BEB LAC|ACHOC/i, 'cafe'],
  [/ KG$|BANANA|BATATA(?! PALITO)|TOMATE|CEBOLA|ALHO|CENOURA|MACA|LARANJA|MELAO|REPOLHO|ALFACE|UVA|MAMAO|LIMAO|CHUCHU|PEPINO JAP/i, 'hortifruti'],
  [/SABAO|LAVA ROUP|LAV LOU|DETERG|AMAC|SANIT|DESINF|DEINF|MULTIUSO|ESPONJA|LIXO|ALCOOL|LIMP|AROMAT|PURIF|SODA|PAPEL TOALHA|SACOLA/i, 'limpeza'],
  [/SH |SHAMP|COND|D A |DESOD|SABONETE|SAB |CREME DENT|DENTAL|ABS |ABSORV|PH |PAPEL HIG|FRALDA|ESCOVA/i, 'higiene'],
  [/TEMP|SAZON|SAL |VINAGRE|MAION|KETCHUP|MOSTARDA|PIMENTA|OREGANO|CONS$|CONSERVA/i, 'temperos'],
  [/BALA|CHOC|BISC RECH|SALGAD|TEKITO|CONG|PALITO|SORVETE|PIRULITO|TUBES/i, 'lanches'],
];

export function guessCategory(name: string): string {
  for (const [re, cat] of CATEGORY_HINTS) if (re.test(name)) return cat;
  return 'mercearia';
}
