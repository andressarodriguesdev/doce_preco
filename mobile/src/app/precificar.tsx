import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Bombom, saborPara, type Sabor } from '@/components/bombom';
import { Carregando, Erro, Vazio } from '@/components/estado';
import { Botao, BotaoIcone, Opcoes } from '@/components/formulario';
import { Regua } from '@/components/regua';
import { Tela } from '@/components/tela';
import { Texto } from '@/components/texto';
import { Vidro } from '@/components/vidro';
import { cores, fontes } from '@/constants/theme';
import { useDados } from '@/hooks/use-dados';
import { api } from '@/lib/api';
import { brl } from '@/lib/format';
import { custoNoModo, NOME_MODO, simular } from '@/lib/precificacao';
import type { Receita, ReceitaResumo } from '@/lib/types';

const ATALHOS_MARGEM = [30, 40, 50, 60] as const;

function voltar() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export default function Precificar() {
  const params = useLocalSearchParams<{ receita?: string }>();
  const lista = useDados(api.receitas);
  const [escolhida, setEscolhida] = useState<number | null>(params.receita ? Number(params.receita) : null);

  // Sem receita indicada, abre a última editada.
  const recente = useMemo(
    () => [...(lista.dados ?? [])].sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm))[0],
    [lista.dados],
  );
  const idAtual = escolhida ?? recente?.id ?? null;

  return (
    <Tela fundo="calculadora">
      <View style={styles.cabecalho}>
        <BotaoIcone icone="voltar" rotulo="Voltar" aoPressionar={voltar} />
        <Texto variante="titulo" style={{ fontSize: 28 }}>
          Precificar
        </Texto>
      </View>

      {lista.erro && !lista.dados ? <Erro mensagem={lista.erro} aoTentar={lista.recarregar} /> : null}
      {lista.dados?.length === 0 ? (
        <Vazio
          titulo="Nada para precificar ainda"
          texto="Crie uma receita com os insumos que ela usa."
          acao={<Botao titulo="Nova receita" aoPressionar={() => router.replace('/receita/novo')} />}
        />
      ) : null}
      {!lista.dados && !lista.erro ? <Carregando /> : null}

      {idAtual != null && lista.dados ? (
        <Detalhe key={idAtual} id={idAtual} receitas={lista.dados} aoEscolher={setEscolhida} />
      ) : null}
    </Tela>
  );
}

function Detalhe({ id, receitas, aoEscolher }: { id: number; receitas: ReceitaResumo[]; aoEscolher: (id: number) => void }) {
  const buscar = useCallback(() => api.receita(id), [id]);
  const { dados, erro, recarregar } = useDados(buscar);

  if (erro && !dados) return <Erro mensagem={erro} aoTentar={recarregar} />;
  if (!dados) return <Carregando />;
  return <Calculadora inicial={dados} receitas={receitas} aoEscolher={aoEscolher} />;
}

function Calculadora({
  inicial,
  receitas,
  aoEscolher,
}: {
  inicial: Receita;
  receitas: ReceitaResumo[];
  aoEscolher: (id: number) => void;
}) {
  const [receita, setReceita] = useState(inicial);
  // Começa na margem em vigor: a própria da receita ou, se não houver, a meta do perfil.
  const [margem, setMargem] = useState(Math.round(inicial.precificacao.margem * 100));
  const [trocando, setTrocando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const p = receita.precificacao;
  const resultado = simular(p.custoTotal, margem / 100, receita.rendimento);
  const meta = Math.round(receita.metaMargem * 100);
  const propria = receita.margemPropria == null ? null : Math.round(receita.margemPropria * 100);
  // Escolher o mesmo valor da meta volta a receita a seguir a meta (e acompanhar mudanças nela).
  const alvo = margem === meta ? null : margem;
  const alterada = alvo !== propria;
  const parcial = p.modo === 'Parcial';
  // A outra linha de raciocínio, para comparar: quanto daria cobrando (ou não) hora e contas.
  const outroModo = parcial ? 'Completa' : 'Parcial';
  const comparacao = simular(custoNoModo(p, outroModo), margem / 100, receita.rendimento);

  async function salvarMargem(novaPropria: number | null) {
    setSalvando(true);
    try {
      const atualizada = await api.atualizarReceita(receita.id, {
        nome: receita.nome,
        categoria: receita.categoria,
        rendimento: receita.rendimento,
        unidadeRendimento: receita.unidadeRendimento,
        tempoPreparoHoras: receita.tempoPreparoHoras,
        margemPropria: novaPropria == null ? null : novaPropria / 100,
        itens: receita.itens.map((i) => ({ insumoId: i.insumoId, quantidade: i.quantidade })),
      });
      setReceita(atualizada);
      setMargem(Math.round(atualizada.precificacao.margem * 100));
      setAviso(
        novaPropria == null
          ? `Esta receita voltou a seguir sua meta. Preço: ${brl(atualizada.precificacao.precoSugerido)}`
          : `Margem de ${novaPropria}% salva só nesta receita. Preço: ${brl(atualizada.precificacao.precoSugerido)}`,
      );
    } catch (e) {
      setAviso(e instanceof Error ? e.message : 'Não foi possível salvar.');
    } finally {
      setSalvando(false);
    }
  }

  const custos: { nome: string; valor: number; sabor: Sabor; cor: string; cobrado: boolean }[] = [
    { nome: 'Ingredientes', valor: p.custoIngredientes, sabor: 'chocolate', cor: cores.chocolate, cobrado: true },
    { nome: 'Embalagens', valor: p.custoEmbalagens, sabor: 'morango', cor: cores.glace, cobrado: true },
    {
      nome: `Mão de obra (${String(receita.tempoPreparoHoras).replace('.', ',')}h)`,
      valor: p.custoMaoDeObra,
      sabor: 'caramelo',
      cor: cores.caramelo,
      cobrado: !parcial,
    },
    { nome: 'Contas fixas', valor: p.custosFixos, sabor: 'leite', cor: cores.leite, cobrado: !parcial },
  ];

  return (
    <>
      <Vidro style={styles.receita}>
        <Bombom sabor={saborPara(receita.nome)} tamanho={50} />
        <View style={{ flex: 1, gap: 2 }}>
          <Texto style={{ fontFamily: fontes.tituloForte, fontSize: 18, color: cores.chocolate }}>{receita.nome}</Texto>
          <Texto variante="pequeno">
            Rende {receita.rendimento} {receita.unidadeRendimento}
          </Texto>
        </View>
        <Pressable accessibilityRole="button" onPress={() => setTrocando((t) => !t)} style={styles.trocar}>
          <Texto style={{ fontFamily: fontes.textoForte, fontSize: 12 }}>{trocando ? 'Fechar' : 'Trocar'}</Texto>
        </Pressable>
      </Vidro>

      {trocando ? (
        <Vidro style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
          {receitas.map((r, i) => (
            <Pressable
              key={r.id}
              accessibilityRole="button"
              onPress={() => {
                setTrocando(false);
                aoEscolher(r.id);
              }}
              style={[styles.opcaoReceita, i < receitas.length - 1 && { borderBottomWidth: 1, borderBottomColor: cores.linha }]}>
              <Bombom sabor={saborPara(r.nome)} tamanho={26} />
              <Texto variante="forte" style={{ flex: 1, fontSize: 14 }}>
                {r.nome}
              </Texto>
              {r.id === receita.id ? <Texto variante="pequeno">atual</Texto> : null}
            </Pressable>
          ))}
        </Vidro>
      ) : null}

      <Vidro style={{ paddingHorizontal: 18, paddingVertical: 16, gap: 2 }}>
        <View style={styles.composicaoTopo}>
          <Texto variante="rotulo">Composição do custo</Texto>
          <Pressable
            accessibilityRole="link"
            accessibilityHint="Abre o perfil para mudar a forma de precificar"
            onPress={() => router.push('/perfil')}
            style={styles.selo}>
            <Texto style={{ fontFamily: fontes.textoForte, fontSize: 11, color: cores.chocolate }}>
              {NOME_MODO[p.modo]}
            </Texto>
          </Pressable>
        </View>
        {custos.map((c) => (
          <View key={c.nome} style={[styles.custo, !c.cobrado && { opacity: 0.45 }]}>
            <Bombom sabor={c.sabor} tamanho={14} semSombra />
            <Texto style={{ flex: 1 }}>{c.nome}</Texto>
            {c.cobrado ? (
              <Texto style={{ fontFamily: fontes.textoSemi }}>{brl(c.valor)}</Texto>
            ) : (
              <Texto variante="pequeno" accessibilityLabel={`${brl(c.valor)}, não cobrado`}>
                <Text style={{ textDecorationLine: 'line-through' }}>{brl(c.valor)}</Text>{' '}
                não cobrado
              </Texto>
            )}
          </View>
        ))}
        <View style={styles.barraCustos}>
          {custos
            .filter((c) => c.cobrado && c.valor > 0)
            .map((c) => (
              <View key={c.nome} style={{ flex: p.custoTotal > 0 ? c.valor / p.custoTotal : 1, backgroundColor: c.cor }} />
            ))}
        </View>
        <View style={styles.total}>
          <Texto style={{ fontFamily: fontes.textoSemi }}>Custo total</Texto>
          <Texto variante="numero" style={{ fontSize: 24 }}>
            {brl(p.custoTotal)}
          </Texto>
        </View>
      </Vidro>

      <View style={{ gap: 10 }}>
        <View style={styles.margemTopo}>
          <Texto style={{ fontFamily: fontes.textoSemi, fontSize: 15 }}>Margem de lucro</Texto>
          <Texto style={{ fontFamily: fontes.tituloItalico, fontSize: 26, color: cores.morangoTexto }}>{margem}%</Texto>
        </View>
        <Texto variante="pequeno" style={{ marginTop: -6 }}>
          {propria == null
            ? `Seguindo sua meta de ${meta}% do perfil`
            : `Margem própria desta receita · sua meta é ${meta}%`}
        </Texto>
        <Regua
          valor={margem}
          minimo={Math.min(10, meta)}
          maximo={Math.max(70, meta)}
          aoMudar={setMargem}
          rotulo="Margem de lucro"
        />
        <Opcoes
          opcoes={ATALHOS_MARGEM}
          valor={(ATALHOS_MARGEM as readonly number[]).includes(margem) ? (margem as (typeof ATALHOS_MARGEM)[number]) : null}
          aoMudar={setMargem}
          rotulo={(v) => `${v}%`}
          preencher
        />
      </View>

      <View>
        <Vidro escuro raio={28} style={{ paddingHorizontal: 22, paddingVertical: 20, gap: 12 }}>
          <Texto variante="rotulo" style={{ color: cores.rotuloEscuro }}>
            Preço sugerido
          </Texto>
          <Texto style={styles.preco}>{brl(resultado.precoSugerido)}</Texto>
          <View style={styles.detalhes}>
            {receita.rendimento > 1 ? (
              <View style={{ gap: 2 }}>
                <Texto style={{ fontSize: 12, color: cores.rotuloEscuro }}>
                  Por {receita.unidadeRendimento.replace(/s$/, '')}
                </Texto>
                <Texto style={{ fontSize: 16, fontFamily: fontes.textoForte, color: cores.creme }}>
                  {brl(resultado.precoPorUnidade)}
                </Texto>
              </View>
            ) : null}
            <View style={{ gap: 2 }}>
              <Texto style={{ fontSize: 12, color: cores.rotuloEscuro }}>Seu lucro</Texto>
              <Texto style={{ fontSize: 16, fontFamily: fontes.textoForte, color: cores.glaceClaro }}>
                {brl(resultado.lucro)}
              </Texto>
            </View>
          </View>
          <Texto style={{ fontSize: 12, lineHeight: 17, color: cores.rotuloEscuro }}>
            {parcial ? 'Cobrando também sua hora e as contas: ' : 'Cobrando só os insumos: '}
            <Text style={{ fontFamily: fontes.textoForte, color: cores.creme }}>{brl(comparacao.precoSugerido)}</Text>
          </Texto>
        </Vidro>
        <Bombom sabor="morango" tamanho={74} style={{ position: 'absolute', top: -30, right: 16 }} />
        <Bombom sabor="leite" tamanho={40} style={{ position: 'absolute', top: 30, right: -6 }} />
      </View>

      {aviso ? <Texto style={{ textAlign: 'center' }}>{aviso}</Texto> : null}
      <Botao
        titulo={
          !alterada
            ? propria == null
              ? `Seguindo sua meta de ${meta}%`
              : 'Margem própria salva'
            : alvo == null
              ? `Voltar para a meta de ${meta}%`
              : `Salvar ${margem}% só nesta receita`
        }
        aoPressionar={() => salvarMargem(alvo)}
        carregando={salvando}
        desativado={!alterada}
      />
      {propria != null && !alterada ? (
        <Botao titulo={`Usar a meta de ${meta}%`} tipo="vidro" aoPressionar={() => salvarMargem(null)} carregando={salvando} />
      ) : null}
      <Botao
        titulo="Registrar venda"
        tipo="escuro"
        aoPressionar={() => router.push({ pathname: '/venda/nova', params: { receita: receita.id } })}
      />
      <Botao
        titulo="Editar receita"
        tipo="vidro"
        aoPressionar={() => router.push({ pathname: '/receita/[id]', params: { id: receita.id } })}
      />
    </>
  );
}

const styles = StyleSheet.create({
  cabecalho: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  receita: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, paddingLeft: 14 },
  trocar: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  opcaoReceita: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  composicaoTopo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  selo: {
    paddingHorizontal: 10,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    backgroundColor: 'rgba(59,34,24,0.07)',
  },
  custo: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 30 },
  barraCustos: { height: 6, borderRadius: 3, overflow: 'hidden', flexDirection: 'row', gap: 2, marginTop: 10, marginBottom: 8 },
  total: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    borderTopWidth: 1,
    borderTopColor: 'rgba(59,34,24,0.1)',
    paddingTop: 10,
  },
  margemTopo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  preco: { fontFamily: fontes.titulo, fontSize: 46, lineHeight: 50, letterSpacing: -1, color: cores.creme },
  detalhes: {
    flexDirection: 'row',
    gap: 24,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
    paddingTop: 12,
  },
});
