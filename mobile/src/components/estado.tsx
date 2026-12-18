import { ActivityIndicator, View } from 'react-native';

import { cores } from '@/constants/theme';

import { Bombom } from './bombom';
import { Botao } from './formulario';
import { Texto } from './texto';
import { Vidro } from './vidro';

export function Carregando() {
  return (
    <View style={{ paddingVertical: 48, alignItems: 'center' }}>
      <ActivityIndicator color={cores.chocolate} />
    </View>
  );
}

export function Erro({ mensagem, aoTentar }: { mensagem: string; aoTentar: () => void }) {
  return (
    <Vidro style={{ padding: 20, gap: 14, alignItems: 'center' }}>
      <Bombom sabor="morango" tamanho={44} />
      <Texto style={{ textAlign: 'center' }}>{mensagem}</Texto>
      <Botao titulo="Tentar de novo" tipo="vidro" aoPressionar={aoTentar} />
    </Vidro>
  );
}

export function Vazio({ titulo, texto, acao }: { titulo: string; texto: string; acao?: React.ReactNode }) {
  return (
    <Vidro style={{ padding: 24, gap: 10, alignItems: 'center' }}>
      <Bombom sabor="caramelo" tamanho={52} />
      <Texto variante="subtitulo" style={{ textAlign: 'center' }}>
        {titulo}
      </Texto>
      <Texto variante="pequeno" style={{ textAlign: 'center', fontSize: 14 }}>
        {texto}
      </Texto>
      {acao}
    </Vidro>
  );
}
