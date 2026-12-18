import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { BotaoExcluir } from '@/components/confirmar';
import { Carregando, Erro } from '@/components/estado';
import { Botao, BotaoIcone, Campo, Opcoes } from '@/components/formulario';
import { Tela } from '@/components/tela';
import { Texto } from '@/components/texto';
import { Vidro } from '@/components/vidro';
import { cores } from '@/constants/theme';
import { api, ErroApi } from '@/lib/api';
import { brl, lerNumero, paraCampo, siglaUnidade } from '@/lib/format';
import type { TipoInsumo, UnidadeMedida } from '@/lib/types';

const TIPOS: readonly TipoInsumo[] = ['Ingrediente', 'Embalagem'];
const UNIDADES: readonly UnidadeMedida[] = ['Grama', 'Mililitro', 'Unidade'];
const ROTULO_UNIDADE: Record<UnidadeMedida, string> = { Grama: 'gramas', Mililitro: 'ml', Unidade: 'unidades' };

function voltar() {
  if (router.canGoBack()) router.back();
  else router.replace('/insumos');
}

export default function EditarInsumo() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const novo = id === 'novo';

  const [carregado, setCarregado] = useState(novo);
  const [erroCarga, setErroCarga] = useState<string | null>(null);
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState<TipoInsumo>('Ingrediente');
  const [unidade, setUnidade] = useState<UnidadeMedida>('Grama');
  const [quantidade, setQuantidade] = useState('');
  const [preco, setPreco] = useState('');
  const [erros, setErros] = useState<Record<string, string>>({});
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState<string | null>(null);

  useEffect(() => {
    if (novo) return;
    api
      .insumo(Number(id))
      .then((i) => {
        setNome(i.nome);
        setTipo(i.tipo);
        setUnidade(i.unidade);
        setQuantidade(paraCampo(i.quantidadeEmbalagem));
        setPreco(paraCampo(i.precoEmbalagem));
        setCarregado(true);
      })
      .catch((e: Error) => setErroCarga(e.message));
  }, [id, novo]);

  const qtd = lerNumero(quantidade);
  const valor = lerNumero(preco);
  const custoUnitario = qtd > 0 && valor >= 0 ? valor / qtd : null;
  const sigla = siglaUnidade[unidade];

  async function salvar() {
    const novos: Record<string, string> = {};
    if (!nome.trim()) novos.nome = 'Informe o nome.';
    if (!(qtd > 0)) novos.quantidade = 'Quanto vem na embalagem?';
    if (!(valor >= 0)) novos.preco = 'Quanto você pagou?';
    setErros(novos);
    if (Object.keys(novos).length) return;

    setSalvando(true);
    setMensagem(null);
    const dados = { nome: nome.trim(), tipo, unidade, quantidadeEmbalagem: qtd, precoEmbalagem: valor };
    try {
      if (novo) await api.criarInsumo(dados);
      else await api.atualizarInsumo(Number(id), dados);
      voltar();
    } catch (e) {
      setMensagem(e instanceof ErroApi ? e.message : 'Não foi possível salvar.');
      setSalvando(false);
    }
  }

  async function excluir() {
    try {
      await api.excluirInsumo(Number(id));
      voltar();
    } catch (e) {
      setMensagem(e instanceof ErroApi ? e.message : 'Não foi possível excluir.');
    }
  }

  return (
    <Tela fundo="insumos">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <BotaoIcone icone="voltar" rotulo="Voltar" aoPressionar={voltar} />
        <Texto variante="titulo" style={{ fontSize: 28 }}>
          {novo ? 'Novo insumo' : 'Editar insumo'}
        </Texto>
      </View>

      {erroCarga ? <Erro mensagem={erroCarga} aoTentar={() => router.replace({ pathname: '/insumo/[id]', params: { id } })} /> : null}
      {!carregado && !erroCarga ? <Carregando /> : null}

      {carregado ? (
        <>
          <Vidro style={{ padding: 18, gap: 18 }}>
            <Campo rotulo="Nome" value={nome} onChangeText={setNome} placeholder="Ex.: Leite condensado" erro={erros.nome} />
            <View style={{ gap: 8 }}>
              <Texto variante="rotulo">Tipo</Texto>
              <Opcoes opcoes={TIPOS} valor={tipo} aoMudar={setTipo} preencher />
            </View>
            <View style={{ gap: 8 }}>
              <Texto variante="rotulo">Medida</Texto>
              <Opcoes opcoes={UNIDADES} valor={unidade} aoMudar={setUnidade} rotulo={(u) => ROTULO_UNIDADE[u]} preencher />
            </View>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Campo
                rotulo="Na embalagem"
                value={quantidade}
                onChangeText={setQuantidade}
                keyboardType="decimal-pad"
                placeholder="Ex.: 395"
                sufixo={sigla}
                erro={erros.quantidade}
              />
              <Campo
                rotulo="Preço pago"
                value={preco}
                onChangeText={setPreco}
                keyboardType="decimal-pad"
                placeholder="Ex.: 8,90"
                sufixo="R$"
                erro={erros.preco}
              />
            </View>
          </Vidro>

          <Vidro escuro style={{ padding: 18, gap: 4 }}>
            <Texto variante="rotulo" style={{ color: cores.rotuloEscuro }}>
              Custo por {unidade === 'Unidade' ? 'unidade' : `100 ${sigla}`}
            </Texto>
            <Texto variante="numero" style={{ color: cores.creme, fontSize: 26 }}>
              {custoUnitario == null ? '—' : brl(unidade === 'Unidade' ? custoUnitario : custoUnitario * 100)}
            </Texto>
          </Vidro>

          {mensagem ? <Texto style={{ textAlign: 'center', color: cores.morangoTexto }}>{mensagem}</Texto> : null}
          <Botao titulo={novo ? 'Cadastrar insumo' : 'Salvar alterações'} aoPressionar={salvar} carregando={salvando} />
          {!novo ? <BotaoExcluir rotulo="Excluir insumo" aoConfirmar={excluir} /> : null}
        </>
      ) : null}
    </Tela>
  );
}
