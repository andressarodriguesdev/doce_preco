import { useState } from 'react';
import { View, type GestureResponderEvent } from 'react-native';

import { cores } from '@/constants/theme';

import { Bombom } from './bombom';

type Props = {
  valor: number;
  minimo: number;
  maximo: number;
  aoMudar: (valor: number) => void;
  rotulo: string;
};

/** Controle deslizante com um bombom como pegador. Passo de 1 unidade; setas do teclado/leitor de tela também ajustam. */
export function Regua({ valor, minimo, maximo, aoMudar, rotulo }: Props) {
  const [largura, setLargura] = useState(0);
  const fracao = (Math.min(maximo, Math.max(minimo, valor)) - minimo) / (maximo - minimo);

  const aplicar = (e: GestureResponderEvent) => {
    if (!largura) return;
    const x = e.nativeEvent.locationX;
    const f = Math.min(1, Math.max(0, x / largura));
    aoMudar(Math.round(minimo + f * (maximo - minimo)));
  };

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={rotulo}
      accessibilityValue={{ min: minimo, max: maximo, now: valor, text: `${valor}%` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) =>
        aoMudar(Math.min(maximo, Math.max(minimo, valor + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))
      }
      onLayout={(e) => setLargura(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={aplicar}
      onResponderMove={aplicar}
      style={{ height: 36, justifyContent: 'center' }}>
      <View pointerEvents="none" style={{ height: 4, borderRadius: 2, backgroundColor: cores.bordaSuave }}>
        <View style={{ width: `${fracao * 100}%`, height: 4, borderRadius: 2, backgroundColor: cores.chocolate }} />
      </View>
      <Bombom
        sabor="chocolate"
        tamanho={26}
        style={{ position: 'absolute', left: fracao * largura - 13, top: 5 }}
      />
    </View>
  );
}
