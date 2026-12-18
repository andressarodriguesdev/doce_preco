import * as SecureStore from 'expo-secure-store';
import { createContext, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { api, definirToken, quandoSessaoExpirar } from './api';
import type { Sessao, Usuario } from './types';

const CHAVE = 'doce-preco.sessao';

/**
 * Onde o token fica guardado entre aberturas do app.
 * Celular: SecureStore (Keychain no iPhone, Keystore no Android), criptografado.
 * Web (só para desenvolvimento): localStorage, que não tem cofre equivalente.
 */
const cofre = {
  ler: async () => (Platform.OS === 'web' ? (globalThis.localStorage?.getItem(CHAVE) ?? null) : SecureStore.getItemAsync(CHAVE)),
  gravar: async (valor: string) =>
    Platform.OS === 'web' ? globalThis.localStorage?.setItem(CHAVE, valor) : SecureStore.setItemAsync(CHAVE, valor),
  apagar: async () => (Platform.OS === 'web' ? globalThis.localStorage?.removeItem(CHAVE) : SecureStore.deleteItemAsync(CHAVE)),
};

type ValorSessao = {
  /** null = ninguém conectado. */
  usuario: Usuario | null;
  /** true enquanto lê o cofre ao abrir o app. */
  carregando: boolean;
  entrar: (email: string, senha: string) => Promise<void>;
  cadastrar: (nome: string, email: string, senha: string) => Promise<void>;
  sair: () => Promise<void>;
};

const Contexto = createContext<ValorSessao | null>(null);

export function ProvedorSessao({ children }: { children: React.ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [carregando, setCarregando] = useState(true);

  async function sair() {
    definirToken(null);
    setUsuario(null);
    await cofre.apagar();
  }

  async function iniciar(sessao: Sessao) {
    definirToken(sessao.token);
    setUsuario(sessao.usuario);
    await cofre.gravar(JSON.stringify(sessao));
  }

  // Ao abrir o app: restaura a sessão guardada, se ainda não venceu.
  useEffect(() => {
    let ativo = true;
    cofre
      .ler()
      .then((guardada) => {
        if (!ativo || !guardada) return;
        const sessao = JSON.parse(guardada) as Sessao;
        if (new Date(sessao.expiraEm) > new Date()) {
          definirToken(sessao.token);
          setUsuario(sessao.usuario);
        } else {
          void cofre.apagar();
        }
      })
      .catch(() => cofre.apagar())
      .finally(() => ativo && setCarregando(false));
    return () => {
      ativo = false;
    };
  }, []);

  // Se a API recusar o token no meio do uso, volta para a tela de entrar.
  useEffect(() => {
    quandoSessaoExpirar(() => {
      definirToken(null);
      setUsuario(null);
      void cofre.apagar();
    });
    return () => quandoSessaoExpirar(null);
  }, []);

  const valor: ValorSessao = {
    usuario,
    carregando,
    entrar: async (email, senha) => iniciar(await api.entrar({ email, senha })),
    cadastrar: async (nome, email, senha) => iniciar(await api.cadastrar({ nome, email, senha })),
    sair,
  };

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSessao() {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useSessao precisa estar dentro de <ProvedorSessao>.');
  return valor;
}
