/** Tokens do design aprovado (canvas "Design do app de precificação para confeitaria"). */
export const cores = {
  chocolate: '#3B2218',
  cacau: '#5C3A2A',
  fundo: '#F3E8DF',
  creme: '#FBF5EF',
  textoSuave: '#7A5A4C',
  morango: '#C2566B',
  morangoTexto: '#A63D55',
  glace: '#E8A0A8',
  glaceClaro: '#F3B6BD',
  caramelo: '#E8B06A',
  leite: '#D4BBA6',
  rotuloEscuro: '#D9C2B3',
  textoEscuroSuave: '#E9D3C4',
  sucesso: '#2F6B34',
  linha: 'rgba(59,34,24,0.08)',
  bordaSuave: 'rgba(59,34,24,0.15)',
} as const;

export const fontes = {
  titulo: 'Fraunces_400Regular',
  tituloItalico: 'Fraunces_400Regular_Italic',
  tituloForte: 'Fraunces_600SemiBold',
  texto: 'PlusJakartaSans_400Regular',
  textoMedio: 'PlusJakartaSans_500Medium',
  textoSemi: 'PlusJakartaSans_600SemiBold',
  textoForte: 'PlusJakartaSans_700Bold',
} as const;

export const espaco = { tela: 20, bloco: 16, grande: 22 } as const;

/** Altura ocupada pela barra flutuante (68 + 16 de margem), para o conteúdo não ficar atrás dela. */
export const ALTURA_BARRA = 100;
