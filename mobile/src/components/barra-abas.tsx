import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cores, fontes } from '@/constants/theme';

import { Bombom } from './bombom';
import { Icone, type NomeIcone } from './icones';
import { Texto } from './texto';

const ABAS: Record<string, { rotulo: string; icone: NomeIcone }> = {
  index: { rotulo: 'Início', icone: 'inicio' },
  receitas: { rotulo: 'Receitas', icone: 'bolo' },
  insumos: { rotulo: 'Insumos', icone: 'pote' },
  perfil: { rotulo: 'Perfil', icone: 'perfil' },
};

/** Barra de vidro flutuante com o bombom de chocolate no meio, que abre a calculadora. */
export function BarraAbas({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const rotas = state.routes.filter((r) => ABAS[r.name]);
  const metade = Math.ceil(rotas.length / 2);

  const botao = (rota: (typeof rotas)[number]) => {
    const aba = ABAS[rota.name];
    const ativa = state.routes[state.index]?.key === rota.key;
    const cor = ativa ? cores.chocolate : cores.textoSuave;
    return (
      <Pressable
        key={rota.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: ativa }}
        onPress={() => navigateToTab(rota.key)}
        style={styles.aba}>
        <Icone nome={aba.icone} tamanho={21} cor={cor} espessura={ativa ? 1.8 : 1.5} />
        <Texto style={[styles.rotulo, { color: cor, fontFamily: ativa ? fontes.textoForte : fontes.textoSemi }]}>
          {aba.rotulo}
        </Texto>
      </Pressable>
    );
  };

  return (
    <View
      style={[
        styles.barra,
        {
          bottom: 16 + insets.bottom,
        },
      ]}>
      <View style={[StyleSheet.absoluteFill, styles.vidro]} />
      {rotas.slice(0, metade).map(botao)}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Precificar nova receita"
        // Receita em branco; ao salvar, o formulário leva direto à precificação dela.
        onPress={() => router.push({ pathname: '/receita/[id]', params: { id: 'novo' } })}
        style={styles.central}>
        <Bombom sabor="chocolate" tamanho={58}>
          <Icone nome="mais" tamanho={22} cor={cores.creme} espessura={2} />
        </Bombom>
      </Pressable>
      {rotas.slice(metade).map(botao)}
    </View>
  );
}

const styles = StyleSheet.create({
  barra: {
    position: 'absolute',
    left: 16,
    right: 16,
    height: 68,
    borderRadius: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 6,
  },
  vidro: {
    borderRadius: 34,
    backgroundColor: 'rgba(255,250,246,0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.75)',
    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.9), 0 24px 48px -28px rgba(59,34,24,0.45)',
  },
  aba: { minWidth: 56, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 3 },
  rotulo: { fontSize: 11 },
  central: { marginTop: -30 },
});
