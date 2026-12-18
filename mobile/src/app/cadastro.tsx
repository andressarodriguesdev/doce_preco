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

const SENHA_MINIMA = 8;

export default function Cadastro() {
  const { cadastrar } = useSessao();
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erros, setErros] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const [mensagem, setMensagem] = useState<string | null>(null);

  async function enviar() {
    const novos: Record<string, string> = {};
    if (!nome.trim()) novos.nome = 'Como você quer ser chamada?';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) novos.email = 'Informe um e-mail válido.';
    if (senha.length < SENHA_MINIMA) novos.senha = `Use pelo menos ${SENHA_MINIMA} caracteres.`;
    setErros(novos);
    if (Object.keys(novos).length) return;

    setEnviando(true);
    setMensagem(null);
    try {
      await cadastrar(nome, email, senha);
    } catch (e) {
      if (e instanceof ErroApi && Object.keys(e.campos).length) {
        setErros(Object.fromEntries(Object.entries(e.campos).map(([campo, msgs]) => [campo, msgs[0]])));
      } else {
        setMensagem(e instanceof ErroApi ? e.message : 'Não foi possível criar a conta.');
      }
      setEnviando(false);
    }
  }

  return (
    <Tela fundo="conta">
      <Marca frase="Crie sua conta: suas receitas e vendas ficam só com você." />

      <Vidro style={{ padding: 18, gap: 16 }}>
        <Campo
          rotulo="Seu nome"
          value={nome}
          onChangeText={setNome}
          placeholder="Ex.: Ana"
          autoComplete="name"
          textContentType="givenName"
          erro={erros.nome}
        />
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
          erro={erros.email}
        />
        <Campo
          rotulo="Senha"
          value={senha}
          onChangeText={setSenha}
          placeholder={`Pelo menos ${SENHA_MINIMA} caracteres`}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          erro={erros.senha}
          onSubmitEditing={enviar}
        />
      </Vidro>

      {mensagem ? <Texto style={{ textAlign: 'center', color: cores.morangoTexto }}>{mensagem}</Texto> : null}
      <Botao titulo="Criar conta" aoPressionar={enviar} carregando={enviando} />

      <View style={{ alignItems: 'center' }}>
        <Pressable accessibilityRole="link" onPress={() => router.replace('/entrar')} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Texto variante="pequeno" style={{ fontSize: 14 }}>
            Já tem conta? <Text style={{ fontFamily: fontes.textoSemi, color: cores.morangoTexto }}>Entrar</Text>
          </Texto>
        </Pressable>
      </View>
    </Tela>
  );
}
