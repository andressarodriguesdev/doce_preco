import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { cores, fontes } from '@/constants/theme';

import { Icone } from './icones';
import { Texto } from './texto';

/**
 * Exclusão em dois toques ("Excluir" → "Toque de novo para excluir"), igual em celular e web,
 * sem depender de alertas nativos.
 */
export function BotaoExcluir({ rotulo, aoConfirmar }: { rotulo: string; aoConfirmar: () => void }) {
  const [armado, setArmado] = useState(false);

  useEffect(() => {
    if (!armado) return;
    const t = setTimeout(() => setArmado(false), 4000);
    return () => clearTimeout(t);
  }, [armado]);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => (armado ? aoConfirmar() : setArmado(true))}
      style={{ alignSelf: 'center', minHeight: 44, justifyContent: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icone nome="lixo" tamanho={16} cor={cores.morangoTexto} espessura={1.8} />
        <Texto style={{ fontFamily: fontes.textoSemi, fontSize: 14, color: cores.morangoTexto }}>
          {armado ? 'Toque de novo para excluir' : rotulo}
        </Texto>
      </View>
    </Pressable>
  );
}
