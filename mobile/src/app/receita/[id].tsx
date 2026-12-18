import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Bombom, saborPara } from '@/components/bombom';
import { BotaoExcluir } from '@/components/confirmar';
import { Carregando, Erro } from '@/components/estado';
import { Botao, BotaoIcone, Busca, Campo, Opcoes } from '@/components/formulario';
import { Icone } from '@/components/icones';
import { Tela } from '@/components/tela';
import { Texto } from '@/components/texto';
import { Vidro } from '@/components/vidro';
import { cores, fontes } from '@/constants/theme';
import { api, ErroApi } from '@/lib/api';
import { brl, lerNumero, paraCampo, siglaUnidade } from '@/lib/format';
import type { Insumo } from '@/lib/types';

const PORCOES = ['fatias', 'unidades', 'potes', 'kg'] as const;

type Item = { insumoId: number; quantidade: string };

function voltar() {
  if (router.canGoBack()) router.back();
  else router.replace('/receitas');
}

export default function EditarReceita() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const novo = id === 'novo';

  const [insumos, setInsumos] = useState<Insumo[] | null>(null);
  const [carregado, setCarregado] = useState(novo);
  const [erroCarga, setErroCarga] = useState<string | null>(null);

  const [nome, setNome] = useState('');
  const [categoria, setCategoria] = useState('');
  const [rendimento, setRendimento] = useState('');
  const [porcao, setPorcao] = useState('fatias');
  const [horas, setHoras] = useState('');
  // Vazio = a receita segue a meta do perfil. Só um número digitado vira margem própria.
  const [margem, setMargem] = useState('');
  const [meta, setMeta] = useState<number | null>(null);
  const [itens, setItens] = useState<Item[]>([]);
  const [adicionando, setAdicionando] = useState(novo);
  const [busca, setBusca] = useState('');

  const [erros, setErros] = useState<Record<string, string>>({});
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState<string | null>(null);

  useEffect(() => {
    api.insumos().then(setInsumos).catch((e: Error) => setErroCarga(e.message));
    api
      .configuracao()
      .then((c) => setMeta(Math.round(c.metaMargem * 100)))
      .catch(() => setMeta(null));
    if (novo) return;
    api
      .receita(Number(id))
      .then((r) => {
        setNome(r.nome);
        setCategoria(r.categoria);
        setRendimento(paraCampo(r.rendimento));
        setPorcao(r.unidadeRendimento);
        setHoras(paraCampo(r.tempoPreparoHoras));
        setMargem(r.margemPropria == null ? '' : paraCampo(Math.round(r.margemPropria * 100)));
        setItens(r.itens.map((i) => ({ insumoId: i.insumoId, quantidade: paraCampo(i.quantidade) })));
        setCarregado(true);
      })
      .catch((e: Error) => setErroCarga(e.message));
  }, [id, novo]);

  const porId = useMemo(() => new Map((insumos ?? []).map((i) => [i.id, i])), [insumos]);
  const disponiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const usados = new Set(itens.map((i) => i.insumoId));
    return (insumos ?? []).filter((i) => !usados.has(i.id) && (!termo || i.nome.toLowerCase().includes(termo)));
  }, [insumos, itens, busca]);

  const custoInsumos = itens.reduce((soma, it) => {
    const ins = porId.get(it.insumoId);
    const q = lerNumero(it.quantidade);
    return ins && q > 0 ? soma + q * ins.custoPorUnidade : soma;
  }, 0);

  const mudarItem = (insumoId: number, quantidade: string) =>
    setItens((lista) => lista.map((i) => (i.insumoId === insumoId ? { ...i, quantidade } : i)));

  async function salvar() {
    const rend = lerNumero(rendimento);
    const h = horas.trim() === '' ? 0 : lerNumero(horas);
    const m = margem.trim() === '' ? null : lerNumero(margem);
    const novos: Record<string, string> = {};
    if (!nome.trim()) novos.nome = 'Dê um nome para a receita.';
    if (!(rend > 0)) novos.rendimento = 'Quanto ela rende?';
    if (!(h >= 0)) novos.horas = 'Horas inválidas.';
    if (m != null && !(m >= 0 && m <= 95)) novos.margem = 'Entre 0 e 95%, ou deixe vazio para usar a meta.';
    if (itens.length === 0) novos.itens = 'Adicione pelo menos um insumo.';
    if (itens.some((i) => !(lerNumero(i.quantidade) > 0))) novos.itens = 'Informe a quantidade de cada insumo.';
    setErros(novos);
    if (Object.keys(novos).length) {
      setMensagem('Confira os campos destacados.');
      return;
    }

    setSalvando(true);
    setMensagem(null);
    const dados = {
      nome: nome.trim(),
      categoria: categoria.trim(),
      rendimento: rend,
      unidadeRendimento: porcao.trim() || 'unidades',
      tempoPreparoHoras: h,
      margemPropria: m == null || m === meta ? null : m / 100,
      itens: itens.map((i) => ({ insumoId: i.insumoId, quantidade: lerNumero(i.quantidade) })),
    };
    try {
      const salva = novo ? await api.criarReceita(dados) : await api.atualizarReceita(Number(id), dados);
      router.dismissTo({ pathname: '/precificar', params: { receita: salva.id } });
    } catch (e) {
      setMensagem(e instanceof ErroApi ? e.message : 'Não foi possível salvar.');
      setSalvando(false);
    }
  }

  async function excluir() {
    try {
      await api.excluirReceita(Number(id));
      router.dismissTo('/receitas');
    } catch (e) {
      setMensagem(e instanceof ErroApi ? e.message : 'Não foi possível excluir.');
    }
  }

  const pronto = carregado && insumos !== null;

  return (
    <Tela fundo="receitas">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <BotaoIcone icone="voltar" rotulo="Voltar" aoPressionar={voltar} />
        <Texto variante="titulo" style={{ fontSize: 28 }}>
          {novo ? 'Nova receita' : 'Editar receita'}
        </Texto>
      </View>

      {erroCarga ? <Erro mensagem={erroCarga} aoTentar={() => router.replace({ pathname: '/receita/[id]', params: { id } })} /> : null}
      {!pronto && !erroCarga ? <Carregando /> : null}

      {pronto ? (
        <>
          <Vidro style={{ padding: 18, gap: 16 }}>
            <Campo rotulo="Nome" value={nome} onChangeText={setNome} placeholder="Ex.: Bolo de brigadeiro" erro={erros.nome} />
            <Campo rotulo="Categoria" value={categoria} onChangeText={setCategoria} placeholder="Bolos, Doces finos…" />
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Campo
                rotulo="Rende"
                value={rendimento}
                onChangeText={setRendimento}
                keyboardType="decimal-pad"
                placeholder="Ex.: 20"
                erro={erros.rendimento}
              />
              <Campo
                rotulo="Tempo de preparo"
                value={horas}
                onChangeText={setHoras}
                keyboardType="decimal-pad"
                placeholder="Ex.: 2"
                sufixo="h"
                erro={erros.horas}
              />
            </View>
            <Opcoes opcoes={PORCOES} valor={porcao} aoMudar={setPorcao} />
            <View style={{ gap: 6 }}>
              <Campo
                rotulo="Margem desta receita"
                value={margem}
                onChangeText={setMargem}
                keyboardType="number-pad"
                placeholder={meta != null ? String(meta) : ''}
                sufixo="%"
                erro={erros.margem}
              />
              <Texto variante="pequeno">
                {margem.trim() === ''
                  ? `Usando sua meta de ${meta ?? '…'}% do perfil. Digite um valor só se esta receita precisar de outra margem.`
                  : 'Margem própria: não muda quando você alterar a meta do perfil. Apague para voltar à meta.'}
              </Texto>
            </View>
          </Vidro>

          <View style={{ gap: 12 }}>
            <View style={styles.tituloSecao}>
              <Texto variante="subtitulo">Ficha técnica</Texto>
              <Texto variante="numero">{brl(custoInsumos)}</Texto>
            </View>
            {erros.itens ? (
              <Texto variante="pequeno" style={{ color: cores.morangoTexto }}>
                {erros.itens}
              </Texto>
            ) : null}

            {itens.length > 0 ? (
              <Vidro style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
                {itens.map((it, idx) => {
                  const ins = porId.get(it.insumoId);
                  if (!ins) return null;
                  const q = lerNumero(it.quantidade);
                  return (
                    <View
                      key={it.insumoId}
                      style={[styles.item, idx < itens.length - 1 && { borderBottomWidth: 1, borderBottomColor: cores.linha }]}>
                      <Bombom sabor={ins.tipo === 'Embalagem' ? 'morango' : saborPara(ins.nome)} tamanho={26} />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Texto variante="forte" style={{ fontSize: 14 }}>
                          {ins.nome}
                        </Texto>
                        <Texto variante="pequeno">{q > 0 ? brl(q * ins.custoPorUnidade) : '—'}</Texto>
                      </View>
                      <View style={styles.qtd}>
                        <TextInput
                          value={it.quantidade}
                          onChangeText={(t) => mudarItem(it.insumoId, t)}
                          keyboardType="decimal-pad"
                          placeholder="0"
                          placeholderTextColor={cores.textoSuave}
                          accessibilityLabel={`Quantidade de ${ins.nome}`}
                          style={styles.qtdEntrada}
                        />
                        <Texto variante="pequeno">{siglaUnidade[ins.unidade]}</Texto>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Remover ${ins.nome}`}
                        hitSlop={8}
                        onPress={() => setItens((l) => l.filter((i) => i.insumoId !== it.insumoId))}
                        style={styles.remover}>
                        <Icone nome="fechar" tamanho={16} cor={cores.textoSuave} espessura={1.8} />
                      </Pressable>
                    </View>
                  );
                })}
              </Vidro>
            ) : null}

            {adicionando ? (
              <Vidro style={{ padding: 14, gap: 10 }}>
                <Busca value={busca} onChangeText={setBusca} placeholder="Buscar insumo" accessibilityLabel="Buscar insumo" />
                {insumos!.length === 0 ? (
                  <View style={{ gap: 10, alignItems: 'center', paddingVertical: 8 }}>
                    <Texto variante="pequeno" style={{ textAlign: 'center', fontSize: 14 }}>
                      Você ainda não cadastrou insumos.
                    </Texto>
                    <Botao titulo="Cadastrar insumo" tipo="vidro" aoPressionar={() => router.push('/insumo/novo')} />
                  </View>
                ) : null}
                {disponiveis.slice(0, 8).map((ins) => (
                  <Pressable
                    key={ins.id}
                    accessibilityRole="button"
                    onPress={() => {
                      setItens((l) => [...l, { insumoId: ins.id, quantidade: '' }]);
                      setBusca('');
                    }}
                    style={styles.opcaoInsumo}>
                    <Bombom sabor={ins.tipo === 'Embalagem' ? 'morango' : saborPara(ins.nome)} tamanho={22} semSombra />
                    <Texto style={{ flex: 1 }}>{ins.nome}</Texto>
                    <Icone nome="mais" tamanho={16} cor={cores.morangoTexto} espessura={2} />
                  </Pressable>
                ))}
                <Pressable accessibilityRole="button" onPress={() => setAdicionando(false)} style={{ alignSelf: 'center', minHeight: 40, justifyContent: 'center' }}>
                  <Texto variante="link">Concluir</Texto>
                </Pressable>
              </Vidro>
            ) : (
              <Botao titulo="Adicionar insumo" tipo="vidro" aoPressionar={() => setAdicionando(true)} />
            )}
          </View>

          {mensagem ? <Texto style={{ textAlign: 'center', color: cores.morangoTexto }}>{mensagem}</Texto> : null}
          <Botao titulo={novo ? 'Criar e precificar' : 'Salvar e precificar'} aoPressionar={salvar} carregando={salvando} />
          {!novo ? <BotaoExcluir rotulo="Excluir receita" aoConfirmar={excluir} /> : null}
        </>
      ) : null}
    </Tela>
  );
}

const styles = StyleSheet.create({
  tituloSecao: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8 },
  qtd: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 40,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
  },
  qtdEntrada: {
    width: 56,
    textAlign: 'right',
    fontFamily: fontes.textoSemi,
    fontSize: 15,
    color: cores.chocolate,
  },
  remover: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  opcaoInsumo: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
});
