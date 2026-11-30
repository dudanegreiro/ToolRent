import { authHttp } from '@/features/auth/api/authHttp';
import { getPasswordGuidance } from '@/features/auth/domain/passwordValidation';
import { LogoSection } from '@/features/auth/components';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { theme } from '@/theme';

export default function RedefinirSenhaScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ token?: string }>();
  const [token, setToken] = useState(typeof params.token === 'string' ? params.token : '');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [carregando, setCarregando] = useState(false);

  const handleRedefinir = async () => {
    setErro('');
    setMensagem('');

    if (!token.trim()) {
      setErro('Cole o código ou link recebido por e-mail.');
      return;
    }

    const guidance = getPasswordGuidance(novaSenha);
    if (guidance) {
      setErro(guidance);
      return;
    }

    if (novaSenha !== confirmacao) {
      setErro('As novas senhas não são iguais. Digite a mesma senha nos dois campos.');
      return;
    }

    setCarregando(true);
    try {
      const resposta = await authHttp.redefinirSenha({
        token: token.trim(),
        nova_senha: novaSenha,
      });
      setMensagem(resposta.message);
      setNovaSenha('');
      setConfirmacao('');
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Não foi possível redefinir a senha.');
    } finally {
      setCarregando(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.content}>
          <LogoSection />
          <View style={styles.card}>
            <Text style={styles.title}>REDEFINIR SENHA</Text>
            <Text style={styles.subtitle}>Use pelo menos 8 caracteres e confirme a mesma senha nos dois campos.</Text>

            <Text style={styles.label}>Código de recuperação</Text>
            <TextInput
              style={styles.input}
              placeholder="Cole o código recebido por e-mail"
              value={token}
              onChangeText={setToken}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <Text style={styles.label}>Nova senha</Text>
            <TextInput
              style={styles.input}
              placeholder="Mínimo 8 caracteres"
              value={novaSenha}
              onChangeText={setNovaSenha}
              secureTextEntry
              autoCapitalize="none"
            />

            <Text style={styles.label}>Confirmar nova senha</Text>
            <TextInput
              style={styles.input}
              placeholder="Repita a nova senha"
              value={confirmacao}
              onChangeText={setConfirmacao}
              secureTextEntry
              autoCapitalize="none"
              onSubmitEditing={() => void handleRedefinir()}
            />

            {erro ? <Text style={styles.error}>{erro}</Text> : null}
            {mensagem ? <Text style={styles.success}>{mensagem}</Text> : null}

            <TouchableOpacity
              style={[styles.button, carregando && styles.buttonDisabled]}
              onPress={() => void handleRedefinir()}
              disabled={carregando}
            >
              <Text style={styles.buttonText}>{carregando ? 'REDEFININDO...' : 'REDEFINIR SENHA'}</Text>
            </TouchableOpacity>

            {mensagem ? (
              <TouchableOpacity style={styles.loginButton} onPress={() => router.replace('/login')}>
                <Text style={styles.loginText}>IR PARA O LOGIN</Text>
              </TouchableOpacity>
            ) : (
              <Link href="/login" asChild>
                <TouchableOpacity style={styles.loginButton}>
                  <Text style={styles.loginText}>Cancelar</Text>
                </TouchableOpacity>
              </Link>
            )}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  scroll: { flexGrow: 1 },
  content: { flex: 1, justifyContent: 'center', padding: theme.spacing.xl },
  card: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.panel, padding: theme.spacing.lg },
  title: { color: theme.colors.text, fontSize: theme.typography.title, fontWeight: theme.typography.weight.bold },
  subtitle: { color: theme.colors.textMuted, lineHeight: 20, marginTop: theme.spacing.xs, marginBottom: theme.spacing.lg },
  label: { color: theme.colors.textSecondary, fontSize: theme.typography.label, fontWeight: theme.typography.weight.semiBold, marginTop: theme.spacing.sm, marginBottom: theme.spacing.xs },
  input: { height: 52, borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.medium, paddingHorizontal: theme.spacing.md, color: theme.colors.text, backgroundColor: theme.colors.surfaceSubtle },
  error: { color: theme.states.error.foreground, marginTop: theme.spacing.sm, lineHeight: 18 },
  success: { color: theme.states.success.foreground, marginTop: theme.spacing.sm, lineHeight: 18 },
  button: { height: 52, marginTop: theme.spacing.lg, borderRadius: theme.radius.medium, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.primary },
  buttonDisabled: { backgroundColor: theme.states.disabled.background },
  buttonText: { color: theme.colors.surface, fontWeight: theme.typography.weight.bold },
  loginButton: { alignItems: 'center', marginTop: theme.spacing.lg },
  loginText: { color: theme.colors.primary, fontWeight: theme.typography.weight.semiBold },
});
