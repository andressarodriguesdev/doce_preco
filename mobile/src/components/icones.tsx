import Svg, { Circle, Path } from 'react-native-svg';

import { cores } from '@/constants/theme';

export type NomeIcone =
  | 'inicio'
  | 'bolo'
  | 'pote'
  | 'caixa'
  | 'casa'
  | 'perfil'
  | 'mais'
  | 'sino'
  | 'busca'
  | 'voltar'
  | 'avancar'
  | 'seta'
  | 'alta'
  | 'lixo'
  | 'fechar';

const tracos: Record<NomeIcone, React.ReactNode> = {
  inicio: <Path d="M3 10.5 12 4l9 6.5V20H3z" />,
  bolo: (
    <>
      <Path d="M4 21h16M5 21v-7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7" />
      <Path d="M5 16c2 1.5 4 1.5 7 0s5-1.5 7 0" />
      <Path d="M12 12V8" />
    </>
  ),
  pote: (
    <>
      <Path d="M8 3h8l-1 4H9z" />
      <Path d="M9 7c-2 2-3 4-3 7a6 6 0 0 0 12 0c0-3-1-5-3-7" />
    </>
  ),
  caixa: (
    <>
      <Path d="M3 8l9-5 9 5-9 5z" />
      <Path d="M3 8v8l9 5 9-5V8" />
      <Path d="M12 13v8" />
    </>
  ),
  casa: (
    <>
      <Path d="M3 10.5 12 4l9 6.5V20H3z" />
      <Path d="M9 20v-6h6v6" />
    </>
  ),
  perfil: (
    <>
      <Circle cx="12" cy="8" r="4" />
      <Path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  mais: <Path d="M12 5v14M5 12h14" />,
  sino: (
    <>
      <Path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <Path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </>
  ),
  busca: (
    <>
      <Circle cx="11" cy="11" r="7" />
      <Path d="M20 20l-3.5-3.5" />
    </>
  ),
  voltar: <Path d="M15 18l-6-6 6-6" />,
  avancar: <Path d="M9 6l6 6-6 6" />,
  seta: <Path d="M5 12h14M13 6l6 6-6 6" />,
  alta: (
    <>
      <Path d="M3 17l6-6 4 4 8-8" />
      <Path d="M15 7h6v6" />
    </>
  ),
  lixo: (
    <>
      <Path d="M4 7h16M9 7V4h6v3" />
      <Path d="M6 7l1 13h10l1-13" />
    </>
  ),
  fechar: <Path d="M6 6l12 12M18 6L6 18" />,
};

export function Icone({
  nome,
  tamanho = 20,
  cor = cores.chocolate,
  espessura = 1.6,
}: {
  nome: NomeIcone;
  tamanho?: number;
  cor?: string;
  espessura?: number;
}) {
  return (
    <Svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke={cor}
      strokeWidth={espessura}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden>
      {tracos[nome]}
    </Svg>
  );
}
