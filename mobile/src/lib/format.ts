import type { UnidadeMedida } from './types';

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

/** 154.5 → "R$ 154,50" (sempre com espaço comum, mesmo onde o Intl usa espaço fino). */
export const brl = (valor: number) => moeda.format(valor).replace(/\s/g, ' ');

/** 0.4 → "40%" */
export const pct = (fracao: number, casas = 0) => `${(fracao * 100).toFixed(casas).replace('.', ',')}%`;

export const num = (valor: number) => numero.format(valor);

export const siglaUnidade: Record<UnidadeMedida, string> = { Grama: 'g', Mililitro: 'ml', Unidade: 'un' };

/** Lê "8,90" ou "8.90" digitado pela usuária. Retorna NaN se não for número. */
export function lerNumero(texto: string): number {
  const limpo = texto.trim().replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  return limpo === '' ? NaN : Number(limpo);
}

/** Número para mostrar num campo de texto editável: 8.9 → "8,9". */
export const paraCampo = (valor: number) => String(valor).replace('.', ',');

const dataHoje = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
export const hojePorExtenso = () => {
  const t = dataHoje.format(new Date()).replace('-feira', '');
  return t.charAt(0).toUpperCase() + t.slice(1);
};

const doisDigitos = (n: number) => String(n).padStart(2, '0');

/** Data local no formato da API: AAAA-MM-DD. */
export const dataIso = (d: Date) => `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`;

/** Mês no formato da API: AAAA-MM. */
export const mesIso = (d: Date) => `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}`;

/** "2026-12" + 1 → "2027-01" */
export function somarMes(mes: string, delta: number) {
  const [a, m] = mes.split('-').map(Number);
  return mesIso(new Date(a, m - 1 + delta, 1));
}

const nomeMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });
/** "2026-12" → "Dezembro de 2026" */
export function mesPorExtenso(mes: string) {
  const [a, m] = mes.split('-').map(Number);
  const t = nomeMes.format(new Date(a, m - 1, 1));
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** "2026-12-18" → "18/12" (ou "Hoje" / "Ontem"). */
export function dataCurta(iso: string) {
  const hoje = new Date();
  const ontem = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 1);
  if (iso === dataIso(hoje)) return 'Hoje';
  if (iso === dataIso(ontem)) return 'Ontem';
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
}

/** "18/12/2026" ou "18/12" (ano atual) → "2026-12-18"; null se a data não existir. */
export function lerData(texto: string): string | null {
  const partes = texto.trim().split(/[/.-]/).map(Number);
  if (partes.length < 2 || partes.some((p) => !Number.isInteger(p))) return null;
  const [d, m, a = new Date().getFullYear()] = partes;
  const ano = a < 100 ? 2000 + a : a;
  const data = new Date(ano, m - 1, d);
  return data.getDate() === d && data.getMonth() === m - 1 ? dataIso(data) : null;
}
