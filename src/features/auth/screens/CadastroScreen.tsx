import CadastroForm from '@/features/auth/components/CadastroForm';
import { LogoSection } from '@/features/auth/components';
import { Href, Link, useLocalSearchParams } from 'expo-router';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

export default function Cadastro() {
  const { returnTo, authRequired } = useLocalSearchParams<{
    returnTo?: string | string[];
    authRequired?: string | string[];
  }>();
  const returnToValue = Array.isArray(returnTo) ? returnTo[0] : returnTo;
  const authRequiredValue = (Array.isArray(authRequired) ? authRequired[0] : authRequired) === 'true';

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View style={styles.content}>

          <LogoSection />

          <Text style={styles.title}>
            DADOS PESSOAIS
          </Text>

          <Text style={styles.subtitle}>
            Preencha suas informações para continuar..
          </Text>

          {authRequiredValue && (
            <Text style={styles.accessMessage}>
              Para realizar esta ação é necessário entrar ou criar uma conta.
            </Text>
          )}

          <CadastroForm returnTo={returnToValue} />

          <View style={styles.loginContainer}>
            <Text style={styles.loginText}>
              Já possui uma conta?
            </Text>

            <Link
              href={{
                pathname: '/login',
                params: {
                  ...(returnToValue ? { returnTo: returnToValue } : {}),
                  ...(authRequiredValue ? { authRequired: 'true' } : {}),
                },
              } as Href}
              asChild
            >
              <TouchableOpacity>
                <Text style={styles.loginLink}>
                  Entrar
                </Text>
              </TouchableOpacity>
            </Link>
          </View>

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

  scrollContainer: {
    flexGrow: 1,
  },

  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 25,
    paddingVertical: 40,
    paddingTop: 120,
  },

  title: {
    fontSize: 30,
    fontWeight: 'bold',
    color: '#1F3D4A',
  },

  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    opacity: 0.5,
    marginBottom: 30,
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

  loginContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 25,
  },

  loginText: {
    color: '#6B7280',
    fontSize: 14,
  },

  loginLink: {
    color: '#E85D04',
    fontWeight: 'bold',
    fontSize: 14,
    marginLeft: 5,
  },
});