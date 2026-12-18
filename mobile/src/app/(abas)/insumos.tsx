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
import { brl, num, pct, siglaUnidade } from '@/lib/format';
import type { Insumo } from '@/lib/types';

const FILTROS = ['Todos', 'Ingredientes', 'Embalagens'] as const;

export default function Insumos() {
  const { dados, erro, carregando, recarregar } = useDados(api.insumos);
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]>('Todos');

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return (dados ?? []).filter(
      (i) =>
        (filtro === 'Todos' || (filtro === 'Ingredientes') === (i.tipo === 'Ingrediente')) &&
        (!termo || i.nome.toLowerCase().includes(termo)),
    );
  }, [dados, busca, filtro]);

  const comAumento = (dados ?? []).filter((i) => (i.variacaoPreco ?? 0) > 0).length;

  return (
    <Tela fundo="insumos" comBarra atualizando={carregando && !!dados} aoAtualizar={recarregar}>
      <View style={styles.cabecalho}>
        <Texto variante="titulo">Insumos</Texto>
        <Pressable accessibilityRole="button" accessibilityLabel="Novo insumo" onPress={() => router.push('/insumo/novo')}>
          <Bombom sabor="chocolate" tamanho={44}>
            <Icone nome="mais" tamanho={18} cor={cores.creme} espessura={2} />
          </Bombom>
        </Pressable>
      </View>

      <View style={{ gap: 14 }}>
        <Busca
          value={busca}
          onChangeText={setBusca}
          placeholder="Buscar ingrediente ou embalagem"
          accessibilityLabel="Buscar insumo"
        />
        <Opcoes opcoes={FILTROS} valor={filtro} aoMudar={setFiltro} />
        {comAumento > 0 ? (
          <Vidro escuro style={styles.aviso}>
            <Bombom sabor="caramelo" tamanho={36} semSombra />
            <Texto style={{ flex: 1, fontSize: 13, lineHeight: 18, color: cores.textoEscuroSuave }}>
              <Texto style={{ fontFamily: fontes.textoForte, color: cores.creme, fontSize: 13 }}>
                {comAumento === 1 ? '1 insumo subiu de preço.' : `${comAumento} insumos subiram de preço.`}
              </Texto>{' '}
              Revise as receitas para manter suas margens.
            </Texto>
          </Vidro>
        ) : null}
      </View>

      {erro && !dados ? <Erro mensagem={erro} aoTentar={recarregar} /> : null}
      {!dados && !erro ? <Carregando /> : null}

      {dados && dados.length === 0 ? (
        <Vazio
          titulo="Cadastre seus insumos"
          texto="Ingredientes e embalagens com o preço que você paga. O app calcula o custo por grama sozinho."
          acao={<Botao titulo="Novo insumo" aoPressionar={() => router.push('/insumo/novo')} />}
        />
      ) : null}

      {visiveis.length > 0 ? (
        <Vidro style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
          {visiveis.map((i, idx) => (
            <LinhaInsumo key={i.id} insumo={i} ultima={idx === visiveis.length - 1} />
          ))}
        </Vidro>
      ) : dados && dados.length > 0 ? (
        <Texto variante="pequeno" style={{ textAlign: 'center', fontSize: 14 }}>
          Nenhum insumo encontrado.
        </Texto>
      ) : null}
    </Tela>
  );
}

function LinhaInsumo({ insumo, ultima }: { insumo: Insumo; ultima: boolean }) {
  const sigla = siglaUnidade[insumo.unidade];
  const subiu = (insumo.variacaoPreco ?? 0) > 0;
  const custoUnit =
    insumo.unidade === 'Unidade' ? `${brl(insumo.custoPorUnidade)}/un` : `${brl(insumo.custoPorUnidade * 100)}/100${sigla}`;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/insumo/[id]', params: { id: insumo.id } })}
      style={[styles.linha, !ultima && { borderBottomWidth: 1, borderBottomColor: cores.linha }]}>
      <Bombom sabor={insumo.tipo === 'Embalagem' ? 'morango' : saborPara(insumo.nome)} tamanho={30} />
      <View style={{ flex: 1, gap: 2 }}>
        <Texto variante="forte" style={{ fontSize: 14 }}>
          {insumo.nome}
        </Texto>
        <Texto variante="pequeno">
          {num(insumo.quantidadeEmbalagem)} {sigla} · {custoUnit}
        </Texto>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Texto variante="numero" style={{ fontSize: 15 }}>
          {brl(insumo.precoEmbalagem)}
        </Texto>
        <Texto
          style={{ fontSize: 11, fontFamily: fontes.textoForte, color: subiu ? cores.morangoTexto : cores.textoSuave }}>
          {subiu ? `↑ ${pct(insumo.variacaoPreco!)}` : insumo.tipo === 'Embalagem' ? 'embalagem' : 'em dia'}
        </Texto>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  aviso: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingVertical: 10 },
});
