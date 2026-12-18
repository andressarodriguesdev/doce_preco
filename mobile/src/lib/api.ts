import Constants from 'expo-constants';
import { Platform } from 'react-native';

import type {
  Configuracao,
  Insumo,
  Painel,
  Precificacao,
  Receita,
  ReceitaResumo,
  SalvarInsumo,
  RegistrarVenda,
  SalvarReceita,
  Venda,
  VendasDoMes,
} from './types';

const PORTA_API = 5215;

/**
 * Endereço da API. Ordem:
 * 1. EXPO_PUBLIC_API_URL, se definido (ex.: produção).
 * 2. Web: localhost.
 * 3. Celular/emulador: o mesmo computador que roda o Expo (hostUri do Metro).
 *    No emulador Android sem hostUri, 10.0.2.2 aponta para o computador.
 */
function descobrirBaseUrl(): string {
  const configurada = process.env.EXPO_PUBLIC_API_URL;
  if (configurada) return configurada.replace(/\/$/, '');
  if (Platform.OS === 'web') return `http://localhost:${PORTA_API}`;
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  if (host) return `http://${host}:${PORTA_API}`;
  return Platform.OS === 'android' ? `http://10.0.2.2:${PORTA_API}` : `http://localhost:${PORTA_API}`;
}

export const API_URL = descobrirBaseUrl();

export class ErroApi extends Error {
  constructor(
    message: string,
    public status: number,
    public campos: Record<string, string[]> = {},
  ) {
    super(message);
  }
}

async function requisicao<T>(caminho: string, init?: RequestInit): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch(`${API_URL}${caminho}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...init?.headers },
    });
  } catch {
    throw new ErroApi('Não foi possível conectar ao servidor. Verifique se a API está rodando.', 0);
  }

  if (resposta.status === 204) return undefined as T;
  const corpo = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    const campos: Record<string, string[]> = corpo?.errors ?? {};
    const primeiro = Object.values(campos)[0]?.[0];
    throw new ErroApi(primeiro ?? corpo?.detail ?? corpo?.title ?? 'Algo deu errado.', resposta.status, campos);
  }
  return corpo as T;
}

const json = (body: unknown) => JSON.stringify(body);

export const api = {
  painel: () => requisicao<Painel>('/api/painel'),

  insumos: () => requisicao<Insumo[]>('/api/insumos'),
  insumo: (id: number) => requisicao<Insumo>(`/api/insumos/${id}`),
  criarInsumo: (dados: SalvarInsumo) => requisicao<Insumo>('/api/insumos', { method: 'POST', body: json(dados) }),
  atualizarInsumo: (id: number, dados: SalvarInsumo) =>
    requisicao<Insumo>(`/api/insumos/${id}`, { method: 'PUT', body: json(dados) }),
  excluirInsumo: (id: number) => requisicao<void>(`/api/insumos/${id}`, { method: 'DELETE' }),

  receitas: () => requisicao<ReceitaResumo[]>('/api/receitas'),
  receita: (id: number) => requisicao<Receita>(`/api/receitas/${id}`),
  precificar: (id: number, margem?: number) =>
    requisicao<Precificacao>(`/api/receitas/${id}/precificacao${margem == null ? '' : `?margem=${margem}`}`),
  criarReceita: (dados: SalvarReceita) => requisicao<Receita>('/api/receitas', { method: 'POST', body: json(dados) }),
  atualizarReceita: (id: number, dados: SalvarReceita) =>
    requisicao<Receita>(`/api/receitas/${id}`, { method: 'PUT', body: json(dados) }),
  excluirReceita: (id: number) => requisicao<void>(`/api/receitas/${id}`, { method: 'DELETE' }),

  /** mes = "AAAA-MM" */
  vendas: (mes: string) => requisicao<VendasDoMes>(`/api/vendas?mes=${mes}`),
  registrarVenda: (dados: RegistrarVenda) => requisicao<Venda>('/api/vendas', { method: 'POST', body: json(dados) }),
  excluirVenda: (id: number) => requisicao<void>(`/api/vendas/${id}`, { method: 'DELETE' }),

  configuracao: () => requisicao<Configuracao>('/api/configuracao'),
  salvarConfiguracao: (dados: Configuracao) =>
    requisicao<Configuracao>('/api/configuracao', { method: 'PUT', body: json(dados) }),
};
