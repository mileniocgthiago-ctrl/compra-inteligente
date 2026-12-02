export type Line = [string, string, number, string, number, number];

// Nota de exemplo (fictícia) no mesmo layout da consulta pública da SEFAZ-MS.
export const SAMPLE: Line[] = [
  ['ARROZ DALLAS 5KG', '7896423701883', 1, 'UN', 17.49, 17.49],
  ['ARROZ DALLAS 5KG', '7896423701883', 1, 'UN', 17.49, 17.49],
  ['BANANA NANICA KG', '210', 2.415, 'KG', 6.49, 15.67],
  ['CERV AMSTEL 269ML S GL', '7896045506415', 15, 'UN', 4.29, 64.35],
  ['PRODUTO NOVO QUALQUER', '7890000000001', 1, 'UN', 9.9, 9.9],
];
export const SAMPLE_KEY = '50261200000000000191651010000123451000000017';

export interface Head { num: string; serie: string; data: string; gross: string; desc: string; paid: string; itens: string; key?: string; issuer?: string; cnpj?: string }
export const SAMPLE_HEAD: Head = { num: '12345', serie: '101', data: '01/12/2026', gross: '124,90', desc: '1,00', paid: '123,90', itens: '19', key: SAMPLE_KEY };

export function sefazText(lines: Line[] = SAMPLE, h: Head = SAMPLE_HEAD) {
  const body = lines.map(([n, c, q, u, p, t]) =>
    `${n} (Código: ${c} )\nQtde.:${String(q).replace('.', ',')}UN: ${u}Vl. Unit.:   ${String(p).replace('.', ',')}\tVl. Total\n${t.toFixed(2).replace('.', ',')}`).join('\n');
  const key = h.key ? `Chave de acesso:\n${h.key.replace(/(\d{4})/g, '$1 ').trim()}\n` : '';
  return `DOCUMENTO AUXILIAR\n\n${h.issuer ?? 'MERCADO EXEMPLO LTDA'}\nCNPJ: ${h.cnpj ?? '00.000.000/0001-91'}\nrua exemplo , 100\n${body}\nQtd. total de itens:\n${h.itens}\nValor total R$:\n${h.gross}\nDescontos R$:\n${h.desc}\nValor a pagar R$:\n${h.paid}\nNúmero: ${h.num} Série: ${h.serie} Emissão: ${h.data} 19:59:47 - Via Consumidor\n${key}`;
}

export async function freshDB() {
  const { _resetConnection, DB_NAME } = await import('../src/db/db');
  await _resetConnection();
  await new Promise<void>((res) => { const r = indexedDB.deleteDatabase(DB_NAME); r.onsuccess = () => res(); r.onerror = () => res(); });
}
