import { useSession } from '@/features/auth/useSession';
import { Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    View
} from 'react-native';
import {
    FooterText,
    LoginForm,
    LogoSection,
    RegisterLink,
} from '@/features/auth/components';
import { isEmailValid } from '@/features/auth/domain/passwordValidation';
import { resolvePostAuthDestination } from '@/features/auth/domain/sessionPolicy';

export default function Login() {
  const router = useRouter();
  const { returnTo, authRequired, cadastroConcluido } = useLocalSearchParams<{
    returnTo?: string | string[];
    authRequired?: string | string[];
    cadastroConcluido?: string | string[];
  }>();
  const { login } = useSession();
  const destino = resolvePostAuthDestination(returnTo);
  const acessoNecessario = (Array.isArray(authRequired) ? authRequired[0] : authRequired) === 'true';
  const cadastroConcluidoComSucesso = (
    Array.isArray(cadastroConcluido) ? cadastroConcluido[0] : cadastroConcluido
  ) === 'true';

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erroLogin, setErroLogin] = useState('');

  const handleEmailChange = (valor: string) => {
    setEmail(valor);
    if (erroLogin) setErroLogin('');
  };

  const handleSenhaChange = (valor: string) => {
    setSenha(valor);
    if (erroLogin) setErroLogin('');
  };

  const handleLogin = async () => {
    const emailNormalizado = email.trim().toLowerCase();
    const senhaNormalizada = senha.trim();

    if (!emailNormalizado && !senhaNormalizada) {
      setErroLogin('Digite seu e-mail e sua senha para continuar.');
      return;
    }

    if (!emailNormalizado) {
      setErroLogin('Digite seu e-mail para continuar.');
      return;
    }

    if (!isEmailValid(emailNormalizado)) {
      setErroLogin('Informe um e-mail válido, por exemplo: nome@email.com.');
      return;
    }

    if (!senhaNormalizada) {
      setErroLogin('Digite sua senha para continuar.');
      return;
    }

    setCarregando(true);
    setErroLogin('');

    try {
      const session = await login(emailNormalizado, senhaNormalizada);

      Alert.alert('Login realizado!', `Bem-vindo ao ToolRent, ${session.nome}!`);
      router.replace(destino as Href);
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : 'Não foi possível realizar o login.';
      setErroLogin(message);
      Alert.alert('Erro no login', message);
    } finally {
      setCarregando(false);
    }
  };

  const handleForgotPassword = () => {
    router.push('/recuperar-senha');
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.content}>
          <LogoSection />

          <View style={styles.containerText}>
            <Text style={styles.textBemVindo}>BEM-VINDO DE VOLTA</Text>
            <Text style={styles.text}>Entre na sua conta para alugar ou anunciar ferramentas.</Text>
          </View>

          {(acessoNecessario || cadastroConcluidoComSucesso) && (
            <Text style={styles.accessMessage}>
              {cadastroConcluidoComSucesso
                ? 'Cadastro realizado. Entre para continuar com a ação.'
                : 'Para realizar esta ação é necessário entrar ou criar uma conta.'}
            </Text>
          )}

          <LoginForm
            email={email}
            onEmailChange={handleEmailChange}
            password={senha}
            onPasswordChange={handleSenhaChange}
            showPassword={mostrarSenha}
            onToggleShowPassword={() => setMostrarSenha((valor) => !valor)}
            onLogin={handleLogin}
            onForgotPassword={handleForgotPassword}
            loading={carregando}
            errorMessage={erroLogin}
          />

          <RegisterLink
            returnTo={destino === '/home' ? undefined : destino}
            authRequired={acessoNecessario}
          />

          <FooterText />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },

  containerText: {
    marginBottom: 24,
  },

  textBemVindo: {
    fontSize: 28,
    fontFamily: 'sans-serif',
    fontWeight: '700',
    color: '#1F3D4A',
  },

  text: {
    fontSize: 15,
    fontFamily: 'sans-serif',
    color: '#6B7280',
    marginTop: 8,
    lineHeight: 22,
  },
  accessMessage: {
    backgroundColor: '#FFF1E8',
    borderColor: '#F4C7A8',
    borderRadius: 10,
    borderWidth: 1,
    color: '#6A350D',
    lineHeight: 21,
    marginBottom: 16,
    padding: 12,
  },

  scrollContainer: {
    flexGrow: 1,
  },

  content: {
    flex: 1,
    paddingHorizontal: 25,
    paddingVertical: 45,
    justifyContent: 'center',
  },
});