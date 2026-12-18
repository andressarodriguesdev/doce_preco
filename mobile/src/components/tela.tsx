import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ALTURA_BARRA, cores, espaco } from '@/constants/theme';

import { Bombom, type Sabor } from './bombom';

type FundoBombom = { sabor: Sabor; tamanho: number; top: number; left?: number; right?: number };

/** Bombons grandes e desfocados atrás do conteúdo: dão profundidade e algo para o vidro desfocar. */
const FUNDOS: Record<string, FundoBombom[]> = {
  inicio: [
    { sabor: 'morango', tamanho: 230, top: -70, right: -80 },
    { sabor: 'caramelo', tamanho: 150, top: 380, left: -70 },
    { sabor: 'chocolate', tamanho: 260, top: 430, right: -150 },
  ],
  receitas: [
    { sabor: 'morango', tamanho: 220, top: 200, right: -110 },
    { sabor: 'chocolate', tamanho: 240, top: 520, left: -120 },
  ],
  insumos: [
    { sabor: 'caramelo', tamanho: 230, top: -60, left: -90 },
    { sabor: 'morango', tamanho: 200, top: 430, right: -100 },
  ],
  calculadora: [
    { sabor: 'caramelo', tamanho: 200, top: 120, right: -90 },
    { sabor: 'morango', tamanho: 190, top: 470, left: -100 },
  ],
  vendas: [
    { sabor: 'leite', tamanho: 210, top: -50, right: -90 },
    { sabor: 'chocolate', tamanho: 230, top: 480, left: -120 },
  ],
  conta: [
    { sabor: 'morango', tamanho: 240, top: -80, right: -100 },
    { sabor: 'caramelo', tamanho: 170, top: 520, left: -80 },
  ],
  perfil: [
    { sabor: 'chocolate', tamanho: 220, top: -40, right: -100 },
    { sabor: 'caramelo', tamanho: 180, top: 460, left: -90 },
  ],
};

type Props = {
  fundo: keyof typeof FUNDOS;
  children: React.ReactNode;
  /** Deixa espaço embaixo para a barra flutuante (telas das abas). */
  comBarra?: boolean;
  atualizando?: boolean;
  aoAtualizar?: () => void;
  rodape?: React.ReactNode;
};

export function Tela({ fundo, children, comBarra, atualizando, aoAtualizar, rodape }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.raiz}>
      {/* Camada própria e recortada: bombons que passam da borda não criam rolagem lateral. */}
      <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none">
        {FUNDOS[fundo].map((b, i) => (
          <Bombom
            key={i}
            sabor={b.sabor}
            tamanho={b.tamanho}
            desfoque={18}
            semSombra
            style={{ position: 'absolute', top: b.top, left: b.left, right: b.right, opacity: 0.7 }}
          />
        ))}
      </View>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 16,
          paddingHorizontal: espaco.tela,
          paddingBottom: (comBarra ? ALTURA_BARRA : 24) + insets.bottom,
          gap: espaco.grande,
        }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          aoAtualizar ? (
            <RefreshControl refreshing={!!atualizando} onRefresh={aoAtualizar} tintColor={cores.chocolate} />
          ) : undefined
        }>
        {children}
      </ScrollView>
      {rodape}
    </View>
  );
}

const styles = StyleSheet.create({
  raiz: { flex: 1, backgroundColor: cores.fundo, overflow: 'hidden' },
});
