import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';

export type Sabor = 'chocolate' | 'morango' | 'caramelo' | 'leite';

/** Gradientes que dão o volume do bombom: brilho no alto à esquerda, sombra embaixo à direita. */
const gradiente: Record<Sabor, string> = {
  chocolate:
    'radial-gradient(circle at 30% 25%, rgba(255,236,224,0.85) 0%, rgba(255,236,224,0) 10%), radial-gradient(circle at 38% 34%, #8a5640 0%, #5c3a2a 28%, #3b2218 56%, #1a0c07 100%)',
  morango:
    'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0) 11%), radial-gradient(circle at 38% 34%, #ffd9dd 0%, #e8a0a8 26%, #c2566b 60%, #6e2335 100%)',
  caramelo:
    'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0) 11%), radial-gradient(circle at 38% 34%, #ffe6c2 0%, #e8b06a 26%, #c27d35 60%, #5e3810 100%)',
  leite:
    'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0) 11%), radial-gradient(circle at 38% 34%, #ffffff 0%, #f3e6da 30%, #d4bba6 65%, #8f725f 100%)',
};

const corBase: Record<Sabor, string> = { chocolate: '#3B2218', morango: '#C2566B', caramelo: '#C27D35', leite: '#D4BBA6' };

const sombraInterna: Record<Sabor, string> = {
  chocolate: 'inset -12px -16px 28px rgba(10,4,2,0.55), inset 5px 7px 14px rgba(255,210,190,0.12)',
  morango: 'inset -12px -16px 28px rgba(80,10,30,0.35)',
  caramelo: 'inset -12px -16px 28px rgba(70,35,5,0.35)',
  leite: 'inset -10px -14px 24px rgba(90,60,40,0.25)',
};

const sombraExterna: Record<Sabor, string> = {
  chocolate: '0 26px 34px -16px rgba(59,34,24,0.6)',
  morango: '0 26px 34px -16px rgba(194,86,107,0.55)',
  caramelo: '0 26px 34px -16px rgba(168,105,42,0.55)',
  leite: '0 20px 30px -16px rgba(90,60,40,0.5)',
};

/** Escala as sombras para bombons pequenos não ficarem "sujos". */
function escalar(sombra: string, fator: number) {
  return sombra.replace(/-?\d+(\.\d+)?px/g, (v) => `${(parseFloat(v) * fator).toFixed(1)}px`);
}

type Props = {
  sabor: Sabor;
  tamanho: number;
  /** Desfoque de profundidade, para os bombons do fundo. */
  desfoque?: number;
  semSombra?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
};

/** Esfera 3D brilhante, a marca visual do app. */
export function Bombom({ sabor, tamanho, desfoque, semSombra, style, children }: Props) {
  const fator = Math.min(1, tamanho / 60);
  const sombras = [escalar(sombraInterna[sabor], fator), semSombra ? null : escalar(sombraExterna[sabor], fator)]
    .filter(Boolean)
    .join(', ');

  // O filtro de desfoque não existe no iOS; lá o bombom de fundo só fica mais transparente.
  const filtro = desfoque && Platform.OS !== 'ios' ? `blur(${desfoque}px)` : undefined;

  return (
    <View
      aria-hidden
      pointerEvents={children ? 'auto' : 'none'}
      style={[
        {
          width: tamanho,
          height: tamanho,
          borderRadius: tamanho / 2,
          backgroundColor: corBase[sabor],
          backgroundImage: gradiente[sabor],
          boxShadow: sombras,
          filter: filtro,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}>
      {children}
    </View>
  );
}

/** Bombom correspondente a uma receita ou insumo, para variar as miniaturas de forma estável. */
export function saborPara(nome: string): Sabor {
  const n = nome.toLowerCase();
  if (/morango|framboesa|rosa|naked|red/.test(n)) return 'morango';
  if (/caramelo|doce de leite|brownie|manteiga|amendoim|nozes/.test(n)) return 'caramelo';
  if (/leite|creme|ninho|coco|farinha|açúcar|acucar|limão|limao|ovo|branco/.test(n)) return 'leite';
  if (/chocolate|brigadeiro|cacau|choco/.test(n)) return 'chocolate';
  const sabores: Sabor[] = ['chocolate', 'caramelo', 'morango', 'leite'];
  let h = 0;
  for (const c of n) h = (h * 31 + c.charCodeAt(0)) | 0;
  return sabores[Math.abs(h) % sabores.length];
}
