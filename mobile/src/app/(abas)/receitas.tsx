import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Bombom, saborPara } from '@/components/bombom';
import { Carregando, Erro, Vazio } from '@/components/estado';
import { Botao, Busca, Opcoes } from '@/components/formulario';
import { Icone } from '@/components/icones';
import { Tela } from '@/components/tela';
import { Texto } from '@/components/texto';
import { Vidro } from '@/components/vidro';
import { cores, fontes } from '@/constants/theme';
import { useDados } from '@/hooks/use-dados';
import { api } from '@/lib/api';
import { brl, pct } from '@/lib/format';
import type { ReceitaResumo } from '@/lib/types';

const TODAS = 'Todas';

export default function Receitas() {
  const { dados, erro, carregando, recarregar } = useDados(api.receitas);
  const [busca, setBusca] = useState('');
  const [categoria, setCategoria] = useState(TODAS);

  const categorias = useMemo(
    () => [TODAS, ...new Set((dados ?? []).map((r) => r.categoria).filter(Boolean))],
    [dados],
  );
  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return (dados ?? []).filter(
      (r) => (categoria === TODAS || r.categoria === categoria) && (!termo || r.nome.toLowerCase().includes(termo)),
    );
  }, [dados, busca, categoria]);

  return (
    <Tela fundo="receitas" comBarra atualizando={carregando && !!dados} aoAtualizar={recarregar}>
      <View style={styles.cabecalho}>
        <Texto variante="titulo">Receitas</Texto>
        <Pressable accessibilityRole="button" accessibilityLabel="Nova receita" onPress={() => router.push('/receita/novo')}>
          <Bombom sabor="chocolate" tamanho={44}>
            <Icone nome="mais" tamanho={18} cor={cores.creme} espessura={2} />
          </Bombom>
        </Pressable>
      </View>

      <View style={{ gap: 14 }}>
        <Busca value={busca} onChangeText={setBusca} placeholder="Buscar receita" accessibilityLabel="Buscar receita" />
        {categorias.length > 1 ? <Opcoes opcoes={categorias} valor={categoria} aoMudar={setCategoria} /> : null}
      </View>

      {erro && !dados ? <Erro mensagem={erro} aoTentar={recarregar} /> : null}
      {!dados && !erro ? <Carregando /> : null}

      {dados && dados.length === 0 ? (
        <Vazio
          titulo="Sua primeira receita"
          texto="Monte a ficha técnica com os insumos e o app calcula o preço justo."
          acao={<Botao titulo="Nova receita" aoPressionar={() => router.push('/receita/novo')} />}
        />
      ) : null}
      {dados && dados.length > 0 && visiveis.length === 0 ? (
        <Texto variante="pequeno" style={{ textAlign: 'center', fontSize: 14 }}>
          Nenhuma receita encontrada.
        </Texto>
      ) : null}

      <View style={styles.grade}>
        {visiveis.map((r) => (
          <CartaoReceita key={r.id} receita={r} />
        ))}
      </View>
    </Tela>
  );
}

function CartaoReceita({ receita }: { receita: ReceitaResumo }) {
  const porUnidade = receita.rendimento > 1;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/precificar', params: { receita: receita.id } })}
      style={styles.celula}>
      <Vidro style={{ height: 172 }}>
        <View style={styles.vitrine}>
          <View style={styles.sombraChao} />
          <Bombom sabor={saborPara(receita.nome)} tamanho={58} style={{ top: -4 }} />
          <View style={styles.selo} accessibilityLabel={`${pct(receita.margem)} de lucro`}>
            <Texto style={styles.margem}>{pct(receita.margem)}</Texto>
            <Texto style={styles.margemRotulo}>lucro</Texto>
          </View>
        </View>
        <View style={{ paddingHorizontal: 14, gap: 2 }}>
          <Texto variante="forte" numberOfLines={1} style={{ fontSize: 14 }}>
            {receita.nome}
          </Texto>
          <Texto variante="pequeno" numberOfLines={1}>
            Custo {brl(receita.custoTotal)}
          </Texto>
          <Texto style={styles.preco} numberOfLines={1}>
            {porUnidade ? `${brl(receita.precoPorUnidade)}/un` : brl(receita.precoSugerido)}
          </Texto>
        </View>
      </Vidro>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  celula: { width: '48%', flexGrow: 1 },
  vitrine: { height: 86, alignItems: 'center', justifyContent: 'center' },
  sombraChao: {
    position: 'absolute',
    bottom: 10,
    width: 52,
    height: 8,
    borderRadius: 26,
    backgroundColor: 'rgba(59,34,24,0.18)',
  },
  selo: { position: 'absolute', top: 10, right: 12, alignItems: 'flex-end' },
  margem: { fontSize: 12, lineHeight: 14, fontFamily: fontes.textoForte, color: cores.sucesso },
  margemRotulo: { fontSize: 10, lineHeight: 12, fontFamily: fontes.textoSemi, color: cores.sucesso },
  preco: { fontFamily: fontes.tituloForte, fontSize: 18, color: cores.morangoTexto },
});
