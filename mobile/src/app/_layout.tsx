import {
  Fraunces_400Regular,
  Fraunces_400Regular_Italic,
  Fraunces_600SemiBold,
  useFonts as useFraunces,
} from '@expo-google-fonts/fraunces';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  useFonts as useJakarta,
} from '@expo-google-fonts/plus-jakarta-sans';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { cores } from '@/constants/theme';
import { ProvedorSessao, useSessao } from '@/lib/sessao';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [frauncesOk, erroFraunces] = useFraunces({ Fraunces_400Regular, Fraunces_400Regular_Italic, Fraunces_600SemiBold });
  const [jakartaOk, erroJakarta] = useJakarta({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });
  // Se uma fonte falhar, o app abre mesmo assim, com a fonte do sistema.
  const pronto = (frauncesOk || !!erroFraunces) && (jakartaOk || !!erroJakarta);

  return (
    <ProvedorSessao>
      <Navegacao fontesProntas={pronto} />
    </ProvedorSessao>
  );
}

/** Sem conta conectada, só as telas de entrar e cadastrar existem; o resto do app fica bloqueado. */
function Navegacao({ fontesProntas }: { fontesProntas: boolean }) {
  const { usuario, carregando } = useSessao();
  const pronto = fontesProntas && !carregando;

  useEffect(() => {
    if (pronto) SplashScreen.hideAsync();
  }, [pronto]);

  if (!pronto) return null;

  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: cores.fundo } }}>
        <Stack.Protected guard={!!usuario}>
          <Stack.Screen name="(abas)" />
          <Stack.Screen name="precificar" />
          <Stack.Screen name="insumo/[id]" options={{ presentation: 'modal' }} />
          <Stack.Screen name="receita/[id]" />
          <Stack.Screen name="vendas" />
          <Stack.Screen name="venda/nova" />
        </Stack.Protected>
        <Stack.Protected guard={!usuario}>
          <Stack.Screen name="entrar" />
          <Stack.Screen name="cadastro" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
