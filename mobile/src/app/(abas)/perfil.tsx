import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Bombom } from '@/components/bombom';
import { Carregando, Erro } from '@/components/estado';
import { Botao, Campo, Opcoes } from '@/components/formulario';
import { Tela } from '@/components/tela';
import { Texto } from '@/components/texto';
import { Vidro } from '@/components/vidro';
import { cores, fontes } from '@/constants/theme';
import { useDados } from '@/hooks/use-dados';
import { api, ErroApi } from '@/lib/api';
import { brl, lerNumero, paraCampo } from '@/lib/format';
import { NOME_MODO } from '@/lib/precificacao';
import { useSessao } from '@/lib/sessao';
import type { Configuracao, ModoPrecificacao } from '@/lib/types';

const MODOS = ['Completa', 'Parcial'] as const satisfies readonly ModoPrecificacao[];

export default function Perfil() {
  const { dados, erro, recarregar } = useDados(api.configuracao);

  return (
    <Tela fundo="perfil" comBarra>
      <View style={{ gap: 6 }}>
        <Texto variante="rotulo">Seu negócio</Texto>
        <Texto variante="titulo">Custos e metas</Texto>
        <Texto variante="pequeno" style={{ fontSize: 14, lineHeight: 20 }}>
          Escolha o que entra no preço dos seus doces. Vale para todas as receitas.
        </Texto>
      </View>

      {erro && !dados ? <Erro mensagem={erro} aoTentar={recarregar} /> : null}
      {!dados && !erro ? <Carregando /> : null}
      {dados ? <FormConfiguracao inicial={dados} /> : null}

      <CartaoConta />
    </Tela>
  );
}

/** Quem está conectada, e o botão de sair. */
function CartaoConta() {
  const { usuario, sair } = useSessao();
  if (!usuario) return null;
  return (
    <View style={{ gap: 12, marginTop: 8 }}>
      <Texto variante="subtitulo">Sua conta</Texto>
      <Vidro style={{ padding: 18, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={styles.avatar}>
            <Texto style={{ fontFamily: fontes.tituloForte, fontSize: 20, color: cores.creme }}>
              {usuario.nome.trim().charAt(0).toUpperCase()}
            </Texto>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Texto variante="forte">{usuario.nome}</Texto>
            <Texto variante="pequeno">{usuario.email}</Texto>
          </View>
        </View>
        <Botao titulo="Sair da conta" tipo="vidro" aoPressionar={sair} />
      </Vidro>
    </View>
  );
}

function FormConfiguracao({ inicial }: { inicial: Configuracao }) {
  const [valorHora, setValorHora] = useState(paraCampo(inicial.valorHoraTrabalho));
  const [custosFixos, setCustosFixos] = useState(paraCampo(inicial.custosFixosMensais));
  const [horasMes, setHorasMes] = useState(paraCampo(inicial.horasTrabalhadasMes));
  const [meta, setMeta] = useState(paraCampo(Math.round(inicial.metaMargem * 100)));
  const [modo, setModo] = useState<ModoPrecificacao>(inicial.modo);
  const parcial = modo === 'Parcial';
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [erros, setErros] = useState<Record<string, string>>({});

  const v = {
    valorHora: lerNumero(valorHora),
    custosFixos: lerNumero(custosFixos),
    horasMes: lerNumero(horasMes),
    meta: lerNumero(meta),
  };
  const custoFixoHora = v.horasMes > 0 && v.custosFixos >= 0 ? v.custosFixos / v.horasMes : null;

  async function salvar() {
    const novos: Record<string, string> = {};
    // No modo só insumos esses campos ficam escondidos: não dá para cobrar correção do que não aparece.
    if (!parcial) {
      if (!(v.valorHora >= 0)) novos.valorHora = 'Informe um valor.';
      if (!(v.custosFixos >= 0)) novos.custosFixos = 'Informe um valor.';
      if (!(v.horasMes >= 0)) novos.horasMes = 'Informe as horas.';
    }
    if (!(v.meta >= 0 && v.meta <= 95)) novos.meta = 'Entre 0 e 95%.';
    setErros(novos);
    if (Object.keys(novos).length) return;

    // Valores escondidos e inválidos voltam ao último salvo, para não se perderem.
    const ouSalvo = (valor: number, salvo: number) => (valor >= 0 ? valor : salvo);

    setSalvando(true);
    setMensagem(null);
    try {
      await api.salvarConfiguracao({
        valorHoraTrabalho: ouSalvo(v.valorHora, inicial.valorHoraTrabalho),
        custosFixosMensais: ouSalvo(v.custosFixos, inicial.custosFixosMensais),
        horasTrabalhadasMes: ouSalvo(v.horasMes, inicial.horasTrabalhadasMes),
        metaMargem: v.meta / 100,
        modo,
      });
      setMensagem('Salvo! As receitas que seguem a meta já foram recalculadas.');
    } catch (e) {
      setMensagem(e instanceof ErroApi ? e.message : 'Não foi possível salvar.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <>
      <Vidro style={{ padding: 18, gap: 12 }}>
        <Texto variante="rotulo">Como você quer precificar?</Texto>
        <Opcoes opcoes={MODOS} valor={modo} aoMudar={setModo} rotulo={(m) => NOME_MODO[m]} preencher />
        <Texto variante="pequeno" style={{ fontSize: 13, lineHeight: 19 }}>
          {parcial
            ? 'O preço cobre só o que vai no doce: ingredientes e embalagens. Sua hora e as contas de luz, gás e água ficam de fora.'
            : 'O preço cobre os ingredientes e embalagens, a sua hora de trabalho e uma parte das contas de luz, gás, água e internet.'}
        </Texto>
      </Vidro>

      <Vidro style={{ padding: 18, gap: 16 }}>
        {/* Só aparecem quando entram no cálculo. No modo só insumos continuam salvos, prontos para quando ela voltar à forma completa. */}
        {!parcial ? (
          <>
            <Campo
              rotulo="Sua hora de trabalho"
              value={valorHora}
              onChangeText={setValorHora}
              keyboardType="decimal-pad"
              sufixo="R$/h"
              erro={erros.valorHora}
            />
            <Campo
              rotulo="Contas fixas do mês"
              value={custosFixos}
              onChangeText={setCustosFixos}
              keyboardType="decimal-pad"
              sufixo="R$"
              placeholder="Luz, gás, água, internet…"
              erro={erros.custosFixos}
            />
            <Campo
              rotulo="Horas trabalhadas no mês"
              value={horasMes}
              onChangeText={setHorasMes}
              keyboardType="decimal-pad"
              sufixo="h"
              erro={erros.horasMes}
            />
          </>
        ) : null}
        <Campo
          rotulo="Meta de margem"
          value={meta}
          onChangeText={setMeta}
          keyboardType="number-pad"
          sufixo="%"
          erro={erros.meta}
        />
        <Texto variante="pequeno" style={{ fontSize: 13, lineHeight: 19, marginTop: -8 }}>
          É a margem usada em todas as receitas. Ao mudar, os preços são recalculados, menos nas receitas em que você ajustou a margem uma a uma.
        </Texto>
      </Vidro>

      {!parcial ? (
        <Vidro escuro style={{ padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Bombom sabor="caramelo" tamanho={40} semSombra />
          <View style={{ flex: 1, gap: 2 }}>
            <Texto variante="rotulo" style={{ color: cores.rotuloEscuro }}>
              Contas fixas por hora
            </Texto>
            <Texto variante="numero" style={{ color: cores.creme, fontSize: 22 }}>
              {custoFixoHora != null ? brl(custoFixoHora) : '—'}
            </Texto>
          </View>
        </Vidro>
      ) : null}

      {mensagem ? <Texto style={{ textAlign: 'center' }}>{mensagem}</Texto> : null}
      <Botao titulo="Salvar" aoPressionar={salvar} carregando={salvando} />
    </>
  );
}

const styles = StyleSheet.create({
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: cores.chocolate,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
