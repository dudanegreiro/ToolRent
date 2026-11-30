import { authHttp } from '@/features/auth/api/authHttp';
import { isEmailValid } from '@/features/auth/domain/passwordValidation';
import { LogoSection } from '@/features/auth/components';
import { Link, useRouter } from 'expo-router';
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

export default function RecuperarSenhaScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);

  const handleSolicitar = async () => {
    const emailLimpo = email.trim().toLowerCase();
    setMensagem('');
    setErro('');

    if (!emailLimpo) {
      setErro('Informe seu e-mail para solicitar a recuperação.');
      return;
    }

    if (!isEmailValid(emailLimpo)) {
      setErro('E-mail inválido. Use o formato nome@email.com.');
      return;
    }

    setCarregando(true);
    try {
      const resposta = await authHttp.solicitarRedefinicao({ email: emailLimpo });
      setMensagem(resposta.message);
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Não foi possível solicitar a recuperação.');
    } finally {
      setCarregando(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.content}>
          <LogoSection />
          <View style={styles.card}>
            <Text style={styles.title}>RECUPERAR SENHA</Text>
            <Text style={styles.subtitle}>
              Informe seu e-mail. Se houver uma conta associada, enviaremos um código válido por uma hora.
            </Text>

            <Text style={styles.label}>E-mail</Text>
            <TextInput
              style={styles.input}
              placeholder="nome@email.com"
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                setErro('');
                setMensagem('');
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="emailAddress"
            />

            {erro ? <Text style={styles.error}>{erro}</Text> : null}
            {mensagem ? <Text style={styles.success}>{mensagem}</Text> : null}

            <TouchableOpacity
              style={[styles.button, carregando && styles.buttonDisabled]}
              onPress={() => void handleSolicitar()}
              disabled={carregando}
            >
              <Text style={styles.buttonText}>{carregando ? 'ENVIANDO...' : 'SOLICITAR RECUPERAÇÃO'}</Text>
            </TouchableOpacity>

            <Link href="/login" asChild>
              <TouchableOpacity style={styles.backButton}>
                <Text style={styles.backText}>Voltar para o login</Text>
              </TouchableOpacity>
            </Link>

            <TouchableOpacity
              style={styles.resetLink}
              onPress={() => router.push('/redefinir-senha')}
              accessibilityRole="button"
            >
              <Text style={styles.resetText}>
                {mensagem ? 'Inserir o código recebido por e-mail' : 'Já tenho o código de redefinição'}
              </Text>
            </TouchableOpacity>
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
  label: { color: theme.colors.textSecondary, fontSize: theme.typography.label, fontWeight: theme.typography.weight.semiBold, marginBottom: theme.spacing.xs },
  input: { height: 52, borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.medium, paddingHorizontal: theme.spacing.md, color: theme.colors.text, backgroundColor: theme.colors.surfaceSubtle },
  error: { color: theme.states.error.foreground, marginTop: theme.spacing.sm, lineHeight: 18 },
  success: { color: theme.states.success.foreground, marginTop: theme.spacing.sm, lineHeight: 18 },
  button: { height: 52, marginTop: theme.spacing.lg, borderRadius: theme.radius.medium, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.primary },
  buttonDisabled: { backgroundColor: theme.states.disabled.background },
  buttonText: { color: theme.colors.surface, fontWeight: theme.typography.weight.bold },
  backButton: { alignItems: 'center', marginTop: theme.spacing.lg },
  backText: { color: theme.colors.primary, fontWeight: theme.typography.weight.semiBold },
  resetLink: { alignItems: 'center', marginTop: theme.spacing.md },
  resetText: { color: theme.colors.textSecondary, fontSize: theme.typography.small },
});
