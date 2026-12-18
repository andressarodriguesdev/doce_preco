import { BlurView } from 'expo-blur';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

type Props = {
  escuro?: boolean;
  raio?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
};

/**
 * Cartão de vidro fosco. O claro é o padrão; o escuro (chocolate) fica para os números
 * que importam: margem, preço sugerido e lucro.
 */
export function Vidro({ escuro, raio = 24, style, children }: Props) {
  return (
    <View
      style={[
        {
          borderRadius: raio,
          borderWidth: 1,
          borderColor: escuro ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.75)',
          boxShadow: escuro
            ? 'inset 0 1px 0 rgba(255,255,255,0.16), 0 30px 60px -30px rgba(30,15,8,0.8)'
            : 'inset 0 1px 0 rgba(255,255,255,0.9), 0 24px 48px -28px rgba(59,34,24,0.45)',
        },
        style,
      ]}>
      {/* zIndex -1: na web, sem isso o vidro pinta por cima de ícones e campos e os deixa borrados. */}
      <View style={[StyleSheet.absoluteFill, { borderRadius: raio, overflow: 'hidden', zIndex: -1 }]} pointerEvents="none">
        <BlurView intensity={escuro ? 50 : 40} tint={escuro ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
        <View
          style={[StyleSheet.absoluteFill, { backgroundColor: escuro ? 'rgba(43,23,15,0.74)' : 'rgba(255,250,246,0.52)' }]}
        />
      </View>
      {children}
    </View>
  );
}
