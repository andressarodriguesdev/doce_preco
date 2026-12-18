import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Botao, Campo } from '@/components/formulario';
import { Marca } from '@/components/marca';
import { Tela } from '@/components/tela';
import { Texto } from '@/components/texto';
import { Vidro } from '@/components/vidro';
import { cores, fontes } from '@/constants/theme';
import { ErroApi } from '@/lib/api';
import { useSessao } from '@/lib/sessao';

export default function Entrar() {
  const { entrar } = useSessao();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [mensagem, setMensagem] = useState<string | null>(null);

  async function enviar() {
    if (!email.trim() || !senha) {
      setMensagem('Informe seu e-mail e sua senha.');
      return;
    }
    setEnviando(true);
    setMensagem(null);
    try {
      await entrar(email, senha);
      // A navegação muda sozinha: com a conta conectada, o app abre no Início.
    } catch (e) {
      setMensagem(e instanceof ErroApi ? e.message : 'Não foi possível entrar.');
      setEnviando(false);
    }
  }

  return (
    <Tela fundo="conta">
      <Marca frase="Precificação feita para confeiteiras" />

      <Vidro style={{ padding: 18, gap: 16 }}>
        <Campo
          rotulo="E-mail"
          value={email}
          onChangeText={setEmail}
          placeholder="voce@exemplo.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          autoCorrect={false}
        />
        <Campo
          rotulo="Senha"
          value={senha}
          onChangeText={setSenha}
          placeholder="Sua senha"
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
          onSubmitEditing={enviar}
        />
      </Vidro>

      {mensagem ? <Texto style={{ textAlign: 'center', color: cores.morangoTexto }}>{mensagem}</Texto> : null}
      <Botao titulo="Entrar" aoPressionar={enviar} carregando={enviando} />

      <View style={{ alignItems: 'center' }}>
        <Pressable accessibilityRole="link" onPress={() => router.replace('/cadastro')} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Texto variante="pequeno" style={{ fontSize: 14 }}>
            Ainda não tem conta? <Text style={{ fontFamily: fontes.textoSemi, color: cores.morangoTexto }}>Criar conta</Text>
          </Texto>
        </Pressable>
      </View>
    </Tela>
  );
}
