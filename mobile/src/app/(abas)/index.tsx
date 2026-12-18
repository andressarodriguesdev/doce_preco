import { Link, router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Bombom, saborPara } from '@/components/bombom';
import { Carregando, Erro, Vazio } from '@/components/estado';
import { Botao, BotaoIcone } from '@/components/formulario';
import { Icone, type NomeIcone } from '@/components/icones';
import { Tela } from '@/components/tela';
import { Texto } from '@/components/texto';
import { Vidro } from '@/components/vidro';
import { cores, fontes } from '@/constants/theme';
import { useDados } from '@/hooks/use-dados';
import { api } from '@/lib/api';
import { brl, hojePorExtenso, mesPorExtenso, pct } from '@/lib/format';
import type { ReceitaResumo, ResumoVendas } from '@/lib/types';

const ATALHOS: { rotulo: string; icone: NomeIcone; destino: '/receitas' | '/insumos' | '/perfil' | '/vendas' }[] = [
  { rotulo: 'Receitas', icone: 'bolo', destino: '/receitas' },
  { rotulo: 'Insumos', icone: 'pote', destino: '/insumos' },
  { rotulo: 'Custos', icone: 'casa', destino: '/perfil' },
  { rotulo: 'Vendas', icone: 'caixa', destino: '/vendas' },
];

export default function Inicio() {
  const { dados: painel, erro, carregando, recarregar } = useDados(api.painel);

  return (
    <Tela fundo="inicio" comBarra atualizando={carregando && !!painel} aoAtualizar={recarregar}>
      <View style={styles.cabecalho}>
        <View style={{ gap: 6, flex: 1 }}>
          <Texto variante="rotulo">{hojePorExtenso()}</Texto>
          <Texto variante="titulo">
            Olá, <Text style={{ fontFamily: fontes.tituloItalico, color: cores.morangoTexto }}>confeiteira</Text>
          </Texto>
        </View>
        {painel && painel.insumosComAumento > 0 ? (
          <BotaoIcone icone="sino" rotulo="Avisos de preço" aoPressionar={() => router.navigate('/insumos')} />
        ) : null}
      </View>

      {erro && !painel ? <Erro mensagem={erro} aoTentar={recarregar} /> : null}
      {!painel && !erro ? <Carregando /> : null}

      {painel ? (
        <>
          <View style={{ marginTop: 26 }}>
            <Vidro escuro raio={28} style={styles.destaque}>
              <CartaoMargem media={painel.margemMedia} meta={painel.metaMargem} total={painel.totalReceitas} />
              <Link href={{ pathname: "/receita/[id]", params: { id: "novo" } }} asChild>
                <Pressable accessibilityRole="button" style={styles.cta}>
                  <Texto style={{ fontFamily: fontes.textoForte, fontSize: 15 }}>Precificar nova receita</Texto>
                  <View style={styles.ctaSeta}>
                    <Icone nome="seta" tamanho={16} cor={cores.creme} espessura={2} />
                  </View>
                </Pressable>
              </Link>
            </Vidro>
            <Bombom sabor="chocolate" tamanho={96} style={{ position: 'absolute', top: -44, right: 18 }} />
            <Bombom sabor="morango" tamanho={58} style={{ position: 'absolute', top: -26, right: 100 }} />
            <Bombom sabor="caramelo" tamanho={38} style={{ position: 'absolute', top: 34, right: 4 }} />
          </View>

          <View style={styles.atalhos}>
            {ATALHOS.map((a) => (
              <Pressable
                key={a.rotulo}
                accessibilityRole="button"
                onPress={() => router.navigate(a.destino)}
                style={{ flex: 1 }}>
                <Vidro raio={22} style={styles.atalho}>
                  <Icone nome={a.icone} tamanho={22} espessura={1.5} />
                  <Texto style={{ fontSize: 12, fontFamily: fontes.textoSemi }}>{a.rotulo}</Texto>
                </Vidro>
              </Pressable>
            ))}
          </View>

          <CartaoVendas resumo={painel.vendasDoMes} />

          <View style={{ gap: 12 }}>
            <View style={styles.tituloSecao}>
              <Texto variante="subtitulo">Receitas recentes</Texto>
              <Link href="/receitas">
                <Texto variante="link">Ver todas</Texto>
              </Link>
            </View>
            {painel.receitasRecentes.length === 0 ? (
              <Vazio
                titulo="Nenhuma receita ainda"
                texto="Cadastre seus insumos e monte a primeira receita para ver o preço sugerido."
                acao={<Botao titulo="Nova receita" aoPressionar={() => router.push('/receita/novo')} />}
              />
            ) : (
              <Vidro style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
                {painel.receitasRecentes.map((r, i) => (
                  <LinhaReceita key={r.id} receita={r} ultima={i === painel.receitasRecentes.length - 1} />
                ))}
              </Vidro>
            )}
          </View>
        </>
      ) : null}
    </Tela>
  );
}

/**
 * Margem = a parte do preço que vira lucro. O número sozinho parecia "vendeu 46%",
 * por isso o cartão diz em reais o que ele significa e compara com a meta em pontos.
 */
function CartaoMargem({ media, meta, total }: { media: number; meta: number; total: number }) {
  const m = Math.round(media * 100);
  const alvo = Math.round(meta * 100);
  const diferenca = m - alvo;
  const situacao =
    total === 0
      ? `Sua meta é ${alvo}%. Cadastre uma receita para comparar.`
      : diferenca > 0
        ? `${diferenca} ${diferenca === 1 ? 'ponto' : 'pontos'} acima da sua meta de ${alvo}%`
        : diferenca < 0
          ? `Faltam ${-diferenca} ${diferenca === -1 ? 'ponto' : 'pontos'} para a sua meta de ${alvo}%`
          : `Exatamente na sua meta de ${alvo}%`;

  // Escala com folga acima da meta, para a barra mostrar quando passa dela.
  const escala = Math.max(alvo, m, 1) * 1.25;
  const largura = (v: number) => `${Math.min(100, (v / escala) * 100)}%` as const;
  const abaixo = total > 0 && diferenca < 0;

  return (
    <View style={{ gap: 10 }} accessible accessibilityLabel={`Lucro médio nos seus preços: ${m}%. ${situacao}.`}>
      <Texto variante="rotulo" style={{ color: cores.rotuloEscuro }}>
        Seu lucro médio
      </Texto>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Texto style={styles.margem}>
          {m}
          <Texto style={styles.margemPct}>%</Texto>
        </Texto>
        <Texto style={{ flex: 1, fontSize: 13, lineHeight: 18, color: cores.creme, fontFamily: fontes.texto }}>
          De cada <Text style={{ fontFamily: fontes.textoForte }}>R$ 100</Text> que você cobra, em média{' '}
          <Text style={{ fontFamily: fontes.textoForte, color: cores.glaceClaro }}>R$ {m}</Text> são lucro.
        </Texto>
      </View>
      <View style={styles.trilho}>
        <View style={[styles.progresso, { width: largura(m), backgroundColor: abaixo ? cores.glace : cores.caramelo }]} />
        <View style={[styles.marcaMeta, { left: largura(alvo) }]} />
      </View>
      <Texto style={{ fontSize: 12, color: cores.rotuloEscuro, fontFamily: fontes.textoSemi }}>{situacao}</Texto>
    </View>
  );
}

function CartaoVendas({ resumo }: { resumo: ResumoVendas }) {
  const nomeMes = mesPorExtenso(resumo.mes).split(' ')[0].toLowerCase();
  return (
    <View style={{ gap: 12 }}>
      <View style={styles.tituloSecao}>
        <Texto variante="subtitulo">Vendas de {nomeMes}</Texto>
        <Link href="/vendas">
          <Texto variante="link">Ver vendas</Texto>
        </Link>
      </View>
      <Vidro style={{ padding: 18, gap: 14 }}>
        {resumo.quantidadeVendas === 0 ? (
          <Texto variante="pequeno" style={{ fontSize: 14, lineHeight: 20 }}>
            Nenhuma venda registrada ainda. Registre o que vender para ver quanto entrou e quanto sobrou de lucro.
          </Texto>
        ) : (
          <View style={styles.vendasNumeros}>
            <View style={{ gap: 2, flex: 1 }}>
              <Texto variante="pequeno">Você recebeu</Texto>
              <Texto variante="numero" style={{ fontSize: 22 }}>
                {brl(resumo.faturamento)}
              </Texto>
              <Texto variante="pequeno">
                {resumo.quantidadeVendas} {resumo.quantidadeVendas === 1 ? 'venda' : 'vendas'}
              </Texto>
            </View>
            <View style={{ gap: 2, flex: 1 }}>
              <Texto variante="pequeno">Seu lucro</Texto>
              <Texto variante="numero" style={{ fontSize: 22, color: resumo.lucro >= 0 ? cores.sucesso : cores.morangoTexto }}>
                {brl(resumo.lucro)}
              </Texto>
              <Texto variante="pequeno">{pct(resumo.lucroMedio)} do que entrou</Texto>
            </View>
          </View>
        )}
        <Botao titulo="Registrar venda" tipo="escuro" aoPressionar={() => router.push('/venda/nova')} />
      </Vidro>
    </View>
  );
}

function LinhaReceita({ receita, ultima }: { receita: ReceitaResumo; ultima: boolean }) {
  const porUnidade = receita.rendimento > 1;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/precificar', params: { receita: receita.id } })}
      style={[styles.linha, !ultima && { borderBottomWidth: 1, borderBottomColor: cores.linha }]}>
      <Bombom sabor={saborPara(receita.nome)} tamanho={38} />
      <View style={{ flex: 1, gap: 2 }}>
        <Texto variante="forte">{receita.nome}</Texto>
        <Texto variante="pequeno">
          Rende {receita.rendimento} {receita.unidadeRendimento}
        </Texto>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Texto variante="numero">{porUnidade ? `${brl(receita.precoPorUnidade)}/un` : brl(receita.precoSugerido)}</Texto>
        <Texto style={{ fontSize: 11, fontFamily: fontes.textoForte, color: cores.sucesso }}>
          {pct(receita.margem)} de lucro
        </Texto>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cabecalho: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  destaque: { paddingHorizontal: 22, paddingTop: 24, paddingBottom: 22, gap: 14 },
  margem: { fontFamily: fontes.titulo, fontSize: 64, lineHeight: 64, letterSpacing: -2, color: cores.creme },
  margemPct: { fontFamily: fontes.titulo, fontSize: 34, color: cores.glace },
  trilho: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.14)', marginTop: 4 },
  progresso: { height: 6, borderRadius: 3 },
  // Risquinho que marca onde fica a meta na barra.
  marcaMeta: { position: 'absolute', top: -4, width: 2, height: 14, marginLeft: -1, borderRadius: 1, backgroundColor: cores.creme },
  cta: {
    marginTop: 4,
    height: 50,
    borderRadius: 25,
    backgroundColor: cores.creme,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 20,
    paddingRight: 8,
  },
  ctaSeta: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: cores.chocolate,
    alignItems: 'center',
    justifyContent: 'center',
  },
  atalhos: { flexDirection: 'row', gap: 10 },
  atalho: { height: 80, alignItems: 'center', justifyContent: 'center', gap: 8 },
  tituloSecao: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  vendasNumeros: { flexDirection: 'row', gap: 16 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 66, paddingVertical: 10 },
});
