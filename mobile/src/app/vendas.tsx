import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Bombom, saborPara } from '@/components/bombom';
import { Carregando, Erro, Vazio } from '@/components/estado';
import { Botao, BotaoIcone } from '@/components/formulario';
import { Icone } from '@/components/icones';
import { Tela } from '@/components/tela';
import { Texto } from '@/components/texto';
import { Vidro } from '@/components/vidro';
import { cores, fontes } from '@/constants/theme';
import { useDados } from '@/hooks/use-dados';
import { api } from '@/lib/api';
import { brl, dataCurta, mesIso, mesPorExtenso, num, pct, somarMes } from '@/lib/format';
import type { ResumoVendas, Venda } from '@/lib/types';

function voltar() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export default function Vendas() {
  const params = useLocalSearchParams<{ mes?: string }>();
  const [mes, setMes] = useState(params.mes ?? mesIso(new Date()));
  const buscar = useCallback(() => api.vendas(mes), [mes]);
  const { dados, erro, carregando, recarregar } = useDados(buscar);
  const mesAtual = mesIso(new Date());

  async function apagar(id: number) {
    await api.excluirVenda(id);
    await recarregar();
  }

  return (
    <Tela fundo="vendas" atualizando={carregando && !!dados} aoAtualizar={recarregar}>
      <View style={styles.cabecalho}>
        <BotaoIcone icone="voltar" rotulo="Voltar" aoPressionar={voltar} />
        <Texto variante="titulo" style={{ fontSize: 28, flex: 1 }}>
          Vendas
        </Texto>
        <BotaoIcone icone="mais" rotulo="Registrar venda" aoPressionar={() => router.push('/venda/nova')} />
      </View>

      <View style={styles.mes}>
        <BotaoIcone icone="voltar" rotulo="Mês anterior" aoPressionar={() => setMes((m) => somarMes(m, -1))} />
        <Texto style={{ fontFamily: fontes.tituloForte, fontSize: 18, color: cores.chocolate }}>{mesPorExtenso(mes)}</Texto>
        {mes < mesAtual ? (
          <BotaoIcone icone="avancar" rotulo="Próximo mês" aoPressionar={() => setMes((m) => somarMes(m, 1))} />
        ) : (
          <View style={{ width: 44 }} />
        )}
      </View>

      {erro && !dados ? <Erro mensagem={erro} aoTentar={recarregar} /> : null}
      {!dados && !erro ? <Carregando /> : null}

      {dados && dados.vendas.length === 0 ? (
        <Vazio
          titulo="Nenhuma venda neste mês"
          texto="Registre cada venda para ver quanto você faturou e quanto lucrou de verdade."
          acao={<Botao titulo="Registrar venda" aoPressionar={() => router.push('/venda/nova')} />}
        />
      ) : null}

      {dados && dados.vendas.length > 0 ? (
        <>
          <Resumo resumo={dados.resumo} />

          <View style={{ gap: 12 }}>
            <Texto variante="subtitulo">O que mais deu lucro</Texto>
            <Vidro style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
              {dados.resumo.porReceita.map((r, i) => (
                <View
                  key={`${r.receitaId}-${r.nomeReceita}`}
                  style={[styles.linha, i < dados.resumo.porReceita.length - 1 && styles.divisoria]}>
                  <Bombom sabor={saborPara(r.nomeReceita)} tamanho={32} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Texto variante="forte" style={{ fontSize: 15 }}>
                      {r.nomeReceita}
                    </Texto>
                    <Texto variante="pequeno">
                      {num(r.quantidade)} {r.unidadeRendimento} · {brl(r.faturamento)}
                    </Texto>
                  </View>
                  <Texto variante="numero" style={{ fontSize: 17, color: r.lucro >= 0 ? cores.sucesso : cores.morangoTexto }}>
                    {brl(r.lucro)}
                  </Texto>
                </View>
              ))}
            </Vidro>
          </View>

          <View style={{ gap: 12 }}>
            <Texto variante="subtitulo">Vendas do mês</Texto>
            <Vidro style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
              {dados.vendas.map((v, i) => (
                <LinhaVenda key={v.id} venda={v} ultima={i === dados.vendas.length - 1} aoApagar={() => apagar(v.id)} />
              ))}
            </Vidro>
          </View>
        </>
      ) : null}
    </Tela>
  );
}

function Resumo({ resumo }: { resumo: ResumoVendas }) {
  return (
    <View>
      <Vidro escuro raio={28} style={{ paddingHorizontal: 22, paddingVertical: 20, gap: 14 }}>
        <View style={{ gap: 2 }}>
          <Texto variante="rotulo" style={{ color: cores.rotuloEscuro }}>
            Você recebeu
          </Texto>
          <Texto style={styles.valorGrande}>{brl(resumo.faturamento)}</Texto>
          <Texto style={{ fontSize: 12, color: cores.rotuloEscuro }}>
            em {resumo.quantidadeVendas} {resumo.quantidadeVendas === 1 ? 'venda' : 'vendas'}
          </Texto>
        </View>
        <View style={styles.numeros}>
          <View style={{ gap: 2 }}>
            <Texto style={{ fontSize: 12, color: cores.rotuloEscuro }}>Seu lucro</Texto>
            <Texto style={{ fontSize: 18, fontFamily: fontes.textoForte, color: cores.glaceClaro }}>{brl(resumo.lucro)}</Texto>
          </View>
          <View style={{ gap: 2 }}>
            <Texto style={{ fontSize: 12, color: cores.rotuloEscuro }}>Gastou com custos</Texto>
            <Texto style={{ fontSize: 18, fontFamily: fontes.textoForte, color: cores.creme }}>{brl(resumo.custo)}</Texto>
          </View>
        </View>
        <Texto style={{ fontSize: 12, lineHeight: 17, color: cores.rotuloEscuro }}>
          De cada R$ 100 que você recebeu, R$ {Math.round(resumo.lucroMedio * 100)} foram lucro ({pct(resumo.lucroMedio)}).
        </Texto>
      </Vidro>
      <Bombom sabor="caramelo" tamanho={62} style={{ position: 'absolute', top: -22, right: 18 }} />

      {resumo.deixouDeGanhar > 0 ? (
        <Vidro style={styles.aviso}>
          <Icone nome="alta" tamanho={18} cor={cores.morangoTexto} />
          <Texto style={{ flex: 1, fontSize: 13, lineHeight: 18 }}>
            Em {resumo.vendasAbaixoDoSugerido} {resumo.vendasAbaixoDoSugerido === 1 ? 'venda' : 'vendas'} você cobrou menos
            que o sugerido e deixou de ganhar{' '}
            <Text style={{ fontFamily: fontes.textoForte }}>{brl(resumo.deixouDeGanhar)}</Text>.
          </Texto>
        </Vidro>
      ) : null}
    </View>
  );
}

function LinhaVenda({ venda, ultima, aoApagar }: { venda: Venda; ultima: boolean; aoApagar: () => void }) {
  const [armado, setArmado] = useState(false);
  useEffect(() => {
    if (!armado) return;
    const t = setTimeout(() => setArmado(false), 4000);
    return () => clearTimeout(t);
  }, [armado]);

  const abaixo = venda.valorRecebido < venda.valorSugerido;
  return (
    <View style={[styles.linha, !ultima && styles.divisoria]}>
      <View style={{ width: 44 }}>
        <Texto variante="pequeno" style={{ fontFamily: fontes.textoSemi }}>
          {dataCurta(venda.data)}
        </Texto>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Texto variante="forte" style={{ fontSize: 14 }}>
          {venda.nomeReceita}
        </Texto>
        <Texto variante="pequeno">
          {num(venda.quantidade)} {venda.unidadeRendimento} · lucro {brl(venda.lucro)}
        </Texto>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Texto variante="numero" style={{ fontSize: 16 }}>
          {brl(venda.valorRecebido)}
        </Texto>
        {abaixo ? (
          <Texto style={{ fontSize: 11, color: cores.morangoTexto, fontFamily: fontes.textoSemi }}>abaixo do sugerido</Texto>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={armado ? 'Toque de novo para apagar a venda' : `Apagar venda de ${venda.nomeReceita}`}
        onPress={() => (armado ? aoApagar() : setArmado(true))}
        style={[styles.apagar, armado && { backgroundColor: cores.morango, width: 64 }]}>
        {armado ? (
          <Texto style={{ fontSize: 11, color: '#FFFFFF', fontFamily: fontes.textoForte }}>Apagar</Texto>
        ) : (
          <Icone nome="lixo" tamanho={15} cor={cores.textoSuave} espessura={1.6} />
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  cabecalho: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mes: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  valorGrande: { fontFamily: fontes.titulo, fontSize: 42, lineHeight: 48, letterSpacing: -1, color: cores.creme },
  numeros: {
    flexDirection: 'row',
    gap: 28,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
    paddingTop: 12,
  },
  aviso: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, marginTop: 12 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 10 },
  divisoria: { borderBottomWidth: 1, borderBottomColor: cores.linha },
  apagar: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
