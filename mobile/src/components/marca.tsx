import { Text, View } from 'react-native';

import { cores, fontes } from '@/constants/theme';

import { Bombom } from './bombom';
import { Texto } from './texto';

/** Bombom, nome e frase do app: topo das telas de entrar e cadastrar. */
export function Marca({ frase }: { frase: string }) {
  return (
    <View style={{ alignItems: 'center', gap: 14, marginTop: 36, marginBottom: 8 }}>
      <Bombom sabor="chocolate" tamanho={88} />
      <View style={{ alignItems: 'center', gap: 6 }}>
        <Texto variante="titulo" style={{ fontSize: 36, lineHeight: 40 }}>
          Doce <Text style={{ fontFamily: fontes.tituloItalico, color: cores.morangoTexto }}>Preço</Text>
        </Texto>
        <Texto variante="pequeno" style={{ fontSize: 14, textAlign: 'center' }}>
          {frase}
        </Texto>
      </View>
    </View>
  );
}
