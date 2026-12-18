import { ActivityIndicator, Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { cores, fontes } from '@/constants/theme';

import { Icone, type NomeIcone } from './icones';
import { Texto } from './texto';
import { Vidro } from './vidro';

export function Campo({
  rotulo,
  erro,
  sufixo,
  ...props
}: TextInputProps & { rotulo: string; erro?: string; sufixo?: string }) {
  return (
    <View style={{ gap: 6, flex: 1, minWidth: 0 }}>
      <Texto variante="rotulo">{rotulo}</Texto>
      <Vidro raio={16} style={[styles.campo, erro ? { borderColor: cores.morango } : null]}>
        <TextInput
          placeholderTextColor={cores.textoSuave}
          accessibilityLabel={rotulo}
          {...props}
          style={styles.entrada}
        />
        {sufixo ? <Texto variante="pequeno">{sufixo}</Texto> : null}
      </Vidro>
      {erro ? (
        <Texto variante="pequeno" style={{ color: cores.morangoTexto }}>
          {erro}
        </Texto>
      ) : null}
    </View>
  );
}

export function Busca(props: TextInputProps) {
  return (
    <Vidro raio={24} style={[styles.campo, { paddingHorizontal: 16 }]}>
      <Icone nome="busca" tamanho={18} cor={cores.textoSuave} espessura={1.8} />
      <TextInput placeholderTextColor={cores.textoSuave} {...props} style={[styles.entrada, { marginLeft: 10 }]} />
    </Vidro>
  );
}

type BotaoProps = {
  titulo: string;
  aoPressionar: () => void;
  tipo?: 'principal' | 'escuro' | 'vidro';
  carregando?: boolean;
  desativado?: boolean;
};

export function Botao({ titulo, aoPressionar, tipo = 'principal', carregando, desativado }: BotaoProps) {
  const corTexto = tipo === 'vidro' ? cores.chocolate : cores.creme;
  const conteudo = carregando ? (
    <ActivityIndicator color={corTexto} />
  ) : (
    <Texto style={{ fontFamily: fontes.textoForte, fontSize: 16, color: tipo === 'principal' ? '#FFFFFF' : corTexto }}>
      {titulo}
    </Texto>
  );
  return (
    <Pressable
      accessibilityRole="button"
      disabled={desativado || carregando}
      onPress={aoPressionar}
      style={({ pressed }) => ({ opacity: pressed || desativado ? 0.7 : 1 })}>
      {tipo === 'principal' ? (
        <View style={[styles.botao, styles.principal]}>{conteudo}</View>
      ) : (
        <Vidro escuro={tipo === 'escuro'} raio={27} style={styles.botao}>
          {conteudo}
        </Vidro>
      )}
    </Pressable>
  );
}

export function BotaoIcone({
  icone,
  rotulo,
  aoPressionar,
}: {
  icone: NomeIcone;
  rotulo: string;
  aoPressionar: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={rotulo} onPress={aoPressionar} hitSlop={4}>
      <Vidro raio={22} style={styles.icone}>
        <Icone nome={icone} tamanho={19} espessura={1.8} />
      </Vidro>
    </Pressable>
  );
}

/** Pílulas de escolha única (ex.: categorias, 30/40/50/60%, ingrediente/embalagem). */
export function Opcoes<T extends string | number>({
  opcoes,
  valor,
  aoMudar,
  rotulo = (v) => String(v),
  preencher,
}: {
  opcoes: readonly T[];
  valor: T | null;
  aoMudar: (v: T) => void;
  rotulo?: (v: T) => string;
  preencher?: boolean;
}) {
  return (
    <View style={{ flexDirection: 'row', gap: 8, flexWrap: preencher ? 'nowrap' : 'wrap' }}>
      {opcoes.map((op) => {
        const ativo = op === valor;
        return (
          <Pressable
            key={String(op)}
            accessibilityRole="button"
            accessibilityState={{ selected: ativo }}
            onPress={() => aoMudar(op)}
            style={preencher ? { flex: 1 } : undefined}>
            <Vidro escuro={ativo} raio={22} style={[styles.opcao, preencher ? { height: 44 } : null]}>
              <Texto
                style={{
                  fontFamily: ativo ? fontes.textoForte : fontes.textoSemi,
                  fontSize: 13,
                  color: ativo ? cores.creme : cores.chocolate,
                }}>
                {rotulo(op)}
              </Texto>
            </Vidro>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  campo: { flexDirection: 'row', alignItems: 'center', height: 50, paddingHorizontal: 14 },
  entrada: {
    flex: 1,
    // Sem isso, na web o campo mantém a largura padrão do navegador e empurra a tela para o lado.
    minWidth: 0,
    width: '100%',
    height: '100%',
    fontFamily: fontes.texto,
    fontSize: 15,
    color: cores.chocolate,
  },
  botao: { height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  principal: { backgroundColor: cores.morango, boxShadow: '0 16px 30px -14px rgba(194,86,107,0.8)' },
  icone: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  opcao: { height: 36, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
});
