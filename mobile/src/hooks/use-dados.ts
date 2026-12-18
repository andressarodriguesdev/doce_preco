import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

/**
 * Carrega dados da API e recarrega sempre que a tela volta a ficar visível
 * (ex.: depois de salvar um insumo e voltar para a lista) ou quando `buscar` muda.
 * Passe uma função estável (`api.insumos`) ou memorizada com `useCallback`.
 */
export function useDados<T>(buscar: () => Promise<T>) {
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);

  const recarregar = useCallback(async () => {
    setCarregando(true);
    try {
      setDados(await buscar());
      setErro(null);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Algo deu errado.');
    } finally {
      setCarregando(false);
    }
  }, [buscar]);

  useFocusEffect(
    useCallback(() => {
      recarregar();
    }, [recarregar]),
  );

  return { dados, erro, carregando, recarregar };
}
