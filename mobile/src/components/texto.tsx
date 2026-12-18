import { Text, type TextProps, type TextStyle } from 'react-native';

import { cores, fontes } from '@/constants/theme';

type Variante = 'titulo' | 'subtitulo' | 'numero' | 'rotulo' | 'corpo' | 'forte' | 'pequeno' | 'link';

const estilos: Record<Variante, TextStyle> = {
  titulo: { fontFamily: fontes.titulo, fontSize: 32, lineHeight: 36, letterSpacing: -0.6, color: cores.chocolate },
  subtitulo: { fontFamily: fontes.titulo, fontSize: 22, lineHeight: 28, letterSpacing: -0.2, color: cores.chocolate },
  numero: { fontFamily: fontes.tituloForte, fontSize: 16, color: cores.chocolate },
  rotulo: {
    fontFamily: fontes.textoSemi,
    fontSize: 11,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: cores.textoSuave,
  },
  corpo: { fontFamily: fontes.texto, fontSize: 14, lineHeight: 20, color: cores.chocolate },
  forte: { fontFamily: fontes.textoSemi, fontSize: 15, color: cores.chocolate },
  pequeno: { fontFamily: fontes.texto, fontSize: 12, color: cores.textoSuave },
  link: { fontFamily: fontes.textoSemi, fontSize: 13, color: cores.morangoTexto },
};

export function Texto({ variante = 'corpo', style, ...props }: TextProps & { variante?: Variante }) {
  return <Text {...props} style={[estilos[variante], style]} />;
}
