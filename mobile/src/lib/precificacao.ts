import type { ModoPrecificacao, Precificacao } from './types';

/**
 * Mesma regra da API (api/Services/CalculadoraPreco.cs): preço = custo ÷ (1 − margem).
 * Usada só para a simulação instantânea ao arrastar a margem; o valor salvo vem da API.
 */
export const MARGEM_MAXIMA = 0.95;

const arredondar = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

export function simular(custoTotal: number, margem: number, rendimento: number) {
  const preco = arredondar(custoTotal / (1 - margem));
  return {
    precoSugerido: preco,
    precoPorUnidade: arredondar(preco / (rendimento > 0 ? rendimento : 1)),
    lucro: arredondar(preco - custoTotal),
  };
}

/** Custo que entra no preço em cada modo, a partir do detalhamento que a API devolve. */
export function custoNoModo(p: Precificacao, modo: ModoPrecificacao) {
  const insumos = p.custoIngredientes + p.custoEmbalagens;
  return arredondar(modo === 'Completa' ? insumos + p.custoMaoDeObra + p.custosFixos : insumos);
}

export const NOME_MODO: Record<ModoPrecificacao, string> = {
  Completa: 'Completa',
  Parcial: 'Só insumos',
};
