import { Image } from 'expo-image';
import { Text, View } from 'react-native';

import { cores, fontes } from '@/constants/theme';

import { Texto } from './texto';

/** Brigadeiro, nome e frase do app: topo das telas de entrar e cadastrar. */
export function Marca({ frase }: { frase: string }) {
  return (
    <View style={{ alignItems: 'center', gap: 4, marginTop: 12, marginBottom: 4 }}>
      <Image
        source={require('@/assets/images/brigadeiro.png')}
        style={{ width: 170, height: 170 }}
        contentFit="contain"
        accessibilityLabel="Brigadeiro com granulado"
      />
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
