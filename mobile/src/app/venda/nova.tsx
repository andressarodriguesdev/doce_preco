import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Bombom, saborPara } from '@/components/bombom';
import { Carregando, Erro, Vazio } from '@/components/estado';
import { Botao, BotaoIcone, Campo, Opcoes } from '@/components/formulario';
import { Tela } from '@/components/tela';
import { Texto } from '@/components/texto';
import { Vidro } from '@/components/vidro';
import { cores, fontes } from '@/constants/theme';
import { useDados } from '@/hooks/use-dados';
import { api, ErroApi } from '@/lib/api';
import { brl, dataIso, lerData, lerNumero, num } from '@/lib/format';
import type { ReceitaResumo } from '@/lib/types';

const arredondar = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

type Valor = 'sugerido' | 'outro';
type Quando = 'Hoje' | 'Ontem' | 'Outro dia';

function voltar() {
  if (router.canGoBack()) router.back();
  else router.replace('/vendas');
}

export default function NovaVenda() {
  const params = useLocalSearchParams<{ receita?: string }>();
  const { dados: receitas, erro, recarregar } = useDados(api.receitas);
  const [escolhida, setEscolhida] = useState<number | null>(params.receita ? Number(params.receita) : null);

  const receita = receitas?.find((r) => r.id === escolhida) ?? null;

  return (
    <Tela fundo="vendas">
      <View style={styles.cabecalho}>
        <BotaoIcone icone="voltar" rotulo="Voltar" aoPressionar={voltar} />
        <Texto variante="titulo" style={{ fontSize: 28 }}>
          Registrar venda
        </Texto>
      </View>

      {erro && !receitas ? <Erro mensagem={erro} aoTentar={recarregar} /> : null}
      {!receitas && !erro ? <Carregando /> : null}
      {receitas?.length === 0 ? (
        <Vazio
          titulo="Nenhuma receita ainda"
          texto="Cadastre a receita primeiro para registrar a venda dela."
          acao={<Botao titulo="Nova receita" aoPressionar={() => router.replace('/receita/novo')} />}
        />
      ) : null}

      {receitas && receitas.length > 0 && !receita ? (
        <EscolherReceita receitas={receitas} aoEscolher={setEscolhida} />
      ) : null}
      {receita ? <FormVenda key={receita.id} receita={receita} aoTrocar={() => setEscolhida(null)} /> : null}
    </Tela>
  );
}

function EscolherReceita({ receitas, aoEscolher }: { receitas: ReceitaResumo[]; aoEscolher: (id: number) => void }) {
  return (
    <View style={{ gap: 10 }}>
      <Texto variante="rotulo">O que você vendeu?</Texto>
      <Vidro style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
        {receitas.map((r, i) => (
          <Pressable
            key={r.id}
            accessibilityRole="button"
            onPress={() => aoEscolher(r.id)}
            style={[styles.opcaoReceita, i < receitas.length - 1 && { borderBottomWidth: 1, borderBottomColor: cores.linha }]}>
            <Bombom sabor={saborPara(r.nome)} tamanho={32} />
            <View style={{ flex: 1, gap: 2 }}>
              <Texto variante="forte" style={{ fontSize: 15 }}>
                {r.nome}
              </Texto>
              <Texto variante="pequeno">
                Rende {num(r.rendimento)} {r.unidadeRendimento}
              </Texto>
            </View>
          </Pressable>
        ))}
      </Vidro>
    </View>
  );
}

function FormVenda({ receita, aoTrocar }: { receita: ReceitaResumo; aoTrocar: () => void }) {
  const [quantidade, setQuantidade] = useState('');
  const [valor, setValor] = useState<Valor>('sugerido');
  const [valorOutro, setValorOutro] = useState('');
  const [quando, setQuando] = useState<Quando>('Hoje');
  const [outraData, setOutraData] = useState('');
  const [erros, setErros] = useState<Record<string, string>>({});
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState<string | null>(null);

  const unidade = receita.unidadeRendimento;
  const qtd = lerNumero(quantidade);
  const qtdOk = qtd > 0;
  // Mesma conta da API: preço e custo da receita inteira, proporcionais ao que foi vendido.
  const fracao = qtdOk ? qtd / receita.rendimento : 0;
  const sugerido = arredondar(receita.precoSugerido * fracao);
  const custo = arredondar(receita.custoTotal * fracao);
  const outro = lerNumero(valorOutro);
  const recebido = valor === 'sugerido' ? sugerido : outro >= 0 ? arredondar(outro) : NaN;
  const lucro = recebido - custo;
  const abaixo = qtdOk && recebido >= 0 && recebido < sugerido ? arredondar(sugerido - recebido) : 0;

  async function registrar() {
    const novos: Record<string, string> = {};
    if (!qtdOk) novos.quantidade = `Quantas ${unidade} você vendeu?`;
    if (valor === 'outro' && !(outro >= 0)) novos.valor = 'Quanto você cobrou?';
    let data: string | null = dataIso(new Date());
    if (quando === 'Ontem') {
      const d = new Date();
      d.setDate(d.getDate() - 1);
      data = dataIso(d);
    } else if (quando === 'Outro dia') {
      data = lerData(outraData);
      if (!data) novos.data = 'Use dia/mês/ano, ex.: 15/12/2026.';
    }
    setErros(novos);
    if (Object.keys(novos).length) return;

    setSalvando(true);
    setMensagem(null);
    try {
      await api.registrarVenda({
        receitaId: receita.id,
        quantidade: qtd,
        valorRecebido: valor === 'sugerido' ? null : arredondar(outro),
        data,
      });
      router.replace({ pathname: '/vendas', params: { mes: data!.slice(0, 7) } });
    } catch (e) {
      setMensagem(e instanceof ErroApi ? e.message : 'Não foi possível registrar.');
      setSalvando(false);
    }
  }

  return (
    <>
      <Vidro style={styles.receita}>
        <Bombom sabor={saborPara(receita.nome)} tamanho={46} />
        <View style={{ flex: 1, gap: 2 }}>
          <Texto style={{ fontFamily: fontes.tituloForte, fontSize: 18, color: cores.chocolate }}>{receita.nome}</Texto>
          <Texto variante="pequeno">
            Receita inteira: {num(receita.rendimento)} {unidade} por {brl(receita.precoSugerido)}
          </Texto>
        </View>
        <Pressable accessibilityRole="button" onPress={aoTrocar} style={styles.trocar}>
          <Texto style={{ fontFamily: fontes.textoForte, fontSize: 12 }}>Trocar</Texto>
        </Pressable>
      </Vidro>

      <Vidro style={{ padding: 18, gap: 16 }}>
        <View style={{ gap: 10 }}>
          <Campo
            rotulo={`Quantas ${unidade} você vendeu?`}
            value={quantidade}
            onChangeText={setQuantidade}
            keyboardType="decimal-pad"
            placeholder="Ex.: 5"
            sufixo={unidade}
            erro={erros.quantidade}
          />
          {receita.rendimento > 1 ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setQuantidade(String(receita.rendimento).replace('.', ','))}
              style={styles.atalho}>
              <Texto style={{ fontFamily: fontes.textoSemi, fontSize: 13 }}>
                Vendi a receita inteira ({num(receita.rendimento)} {unidade})
              </Texto>
            </Pressable>
          ) : null}
        </View>

        <View style={{ gap: 10 }}>
          <Texto variante="rotulo">Quanto você cobrou?</Texto>
          <Opcoes
            opcoes={['sugerido', 'outro'] as const}
            valor={valor}
            aoMudar={setValor}
            rotulo={(v) => (v === 'sugerido' ? (qtdOk ? `O sugerido: ${brl(sugerido)}` : 'O preço sugerido') : 'Outro valor')}
          />
          {valor === 'outro' ? (
            <Campo
              rotulo="Valor recebido pela venda toda"
              value={valorOutro}
              onChangeText={setValorOutro}
              keyboardType="decimal-pad"
              placeholder="Ex.: 35,00"
              sufixo="R$"
              erro={erros.valor}
            />
          ) : null}
        </View>

        <View style={{ gap: 10 }}>
          <Texto variante="rotulo">Quando?</Texto>
          <Opcoes opcoes={['Hoje', 'Ontem', 'Outro dia'] as const} valor={quando} aoMudar={setQuando} preencher />
          {quando === 'Outro dia' ? (
            <Campo
              rotulo="Data da venda"
              value={outraData}
              onChangeText={setOutraData}
              keyboardType="numbers-and-punctuation"
              placeholder="Ex.: 15/12/2026"
              erro={erros.data}
            />
          ) : null}
        </View>
      </Vidro>

      {qtdOk && recebido >= 0 ? (
        <Vidro escuro raio={28} style={{ paddingHorizontal: 22, paddingVertical: 20, gap: 12 }}>
          <Texto variante="rotulo" style={{ color: cores.rotuloEscuro }}>
            Nesta venda
          </Texto>
          <View style={styles.resumo}>
            <View style={{ gap: 2 }}>
              <Texto style={{ fontSize: 12, color: cores.rotuloEscuro }}>Você recebe</Texto>
              <Texto variante="numero" style={{ color: cores.creme, fontSize: 24 }}>
                {brl(recebido)}
              </Texto>
            </View>
            <View style={{ gap: 2 }}>
              <Texto style={{ fontSize: 12, color: cores.rotuloEscuro }}>Seu lucro</Texto>
              <Texto variante="numero" style={{ color: lucro >= 0 ? cores.glaceClaro : cores.glace, fontSize: 24 }}>
                {brl(lucro)}
              </Texto>
            </View>
          </View>
          <Texto style={{ fontSize: 12, lineHeight: 17, color: cores.rotuloEscuro }}>
            {lucro < 0
              ? `Atenção: esse valor não cobre o custo de ${brl(custo)}.`
              : abaixo > 0
                ? `${brl(abaixo)} abaixo do preço sugerido de ${brl(sugerido)}.`
                : `Custo dessa quantidade: ${brl(custo)}.`}
          </Texto>
        </Vidro>
      ) : null}

      {mensagem ? <Texto style={{ textAlign: 'center', color: cores.morangoTexto }}>{mensagem}</Texto> : null}
      <Botao titulo="Registrar venda" aoPressionar={registrar} carregando={salvando} />
    </>
  );
}

const styles = StyleSheet.create({
  cabecalho: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  opcaoReceita: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingVertical: 8 },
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
  atalho: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    backgroundColor: 'rgba(59,34,24,0.07)',
  },
  resumo: { flexDirection: 'row', gap: 28 },
});
