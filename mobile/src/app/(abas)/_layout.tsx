import { Tabs } from 'expo-router/js-tabs';

import { BarraAbas } from '@/components/barra-abas';
import { cores } from '@/constants/theme';

export default function AbasLayout() {
  return (
    <Tabs
      tabBar={(props) => <BarraAbas {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: cores.fundo } }}>
      <Tabs.Screen name="index" options={{ title: 'Início' }} />
      <Tabs.Screen name="receitas" options={{ title: 'Receitas' }} />
      <Tabs.Screen name="insumos" options={{ title: 'Insumos' }} />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil' }} />
    </Tabs>
  );
}
