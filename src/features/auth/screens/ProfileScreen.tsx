import { authHttp } from '@/features/auth/api/authHttp';
import {
  validarCampoPerfil,
  type ProfileField,
} from '@/features/auth/domain/profileValidation';
import { atualizarPerfil } from '@/features/auth/services/profileService';
import { useSession } from '@/features/auth/hooks/useSession';
import { BottomNavBar, type NavigationItem } from '@/shared/components';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Href, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

type ProfileValues = Record<ProfileField, string>;
type ProfileErrors = Partial<Record<ProfileField | 'senha_atual', string>>;

const EMPTY_PROFILE: ProfileValues = {
  nome: '',
  telefone: '',
  senha: '',
};

function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11);

  if (digits.length <= 2) {
    return digits;
  }

  if (digits.length <= 7) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  }

  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export default function ProfileScreen() {
  const router = useRouter();
  const { session, logout, updateSession } = useSession();
  const usuarioId = session?.usuarioId;
  const [values, setValues] = useState<ProfileValues>(EMPTY_PROFILE);
  const [senhaAtual, setSenhaAtual] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [touched, setTouched] = useState<Partial<Record<ProfileField, boolean>>>({});
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadingError, setLoadingError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      setLoadingProfile(true);
      setLoadingError(null);

      try {
        const user = await authHttp.buscarPerfil();
        if (active) {
          setValues({
            nome: user.nome,
            telefone: formatPhone(user.telefone),
            senha: '',
          });
          setEmail(user.email);
        }
      } catch (error) {
        if (active) {
          setLoadingError(
            error instanceof Error ? error.message : 'Não foi possível carregar seu perfil.',
          );
        }
      } finally {
        if (active) {
          setLoadingProfile(false);
        }
      }
    };

    void loadProfile();
    return () => {
      active = false;
    };
  }, [usuarioId, reloadKey]);

  const validateField = useCallback((field: ProfileField, value: string) => {
    const message = validarCampoPerfil(field, value);
    setErrors((current) => {
      const next = { ...current };
      if (message) {
        next[field] = message;
      } else {
        delete next[field];
      }
      return next;
    });
    return message;
  }, []);

  const handleChange = (field: ProfileField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    if (touched[field]) {
      validateField(field, value);
    }
  };

  const handleSave = async () => {
    const visibleErrors: ProfileErrors = {};
    for (const field of ['nome', 'telefone', 'senha'] satisfies ProfileField[]) {
      const message = validarCampoPerfil(field, values[field]);
      if (message) {
        visibleErrors[field] = message;
      }
    }
    if (values.senha.trim() && !senhaAtual.trim()) {
      visibleErrors.senha_atual = 'Informe sua senha atual para definir uma nova senha.';
    }
    setTouched({ nome: true, telefone: true, senha: true });
    setErrors(visibleErrors);

    if (Object.keys(visibleErrors).length > 0) {
      return;
    }

    setSaving(true);
    try {
      const updatedUser = await atualizarPerfil(authHttp, {
        nome: values.nome.trim(),
        telefone: values.telefone.replace(/\D/g, ''),
        ...(values.senha.trim()
          ? { senha: values.senha.trim(), senha_atual: senhaAtual }
          : {}),
      });

      await updateSession({
        usuarioId: String(updatedUser.id),
        email: updatedUser.email,
        nome: updatedUser.nome,
      });

      setValues({
        nome: updatedUser.nome,
        telefone: formatPhone(updatedUser.telefone),
        senha: '',
      });
      setSenhaAtual('');
      setEmail(updatedUser.email);
      setErrors({});
      setTouched({});
      Alert.alert('Perfil atualizado', 'Suas informações foram salvas com sucesso.');
    } catch (error) {
      Alert.alert(
        'Erro ao salvar',
        error instanceof Error ? error.message : 'Não foi possível atualizar o perfil.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      router.replace('/login');
    } catch (error) {
      Alert.alert(
        'Erro ao sair',
        error instanceof Error ? error.message : 'Não foi possível encerrar a sessão.',
      );
    }
  };

  const handleNavigation = (item: NavigationItem) => {
    if (item === 'Perfil') {
      return;
    }

    if (item === 'Explorar') {
      router.replace('/home');
      return;
    }

    if (item === 'Aluguéis') {
      router.push('/alugueis' as Href);
      return;
    }

    router.push({
      pathname: item === 'Anunciar' ? '/anuncio' : '/meus-anuncios',
      params: { usuarioId },
    } as Href);
  };

  const renderError = (field: ProfileField | 'senha_atual') => errors[field] ? (
    <Text style={styles.fieldError} accessibilityLiveRegion="polite">
      {errors[field]}
    </Text>
  ) : null;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>CONTA</Text>
          <Text style={styles.title}>Meu perfil</Text>
        </View>
        <TouchableOpacity
          style={styles.logoutButton}
          onPress={() => void handleLogout()}
          accessibilityRole="button"
          accessibilityLabel="Sair da conta"
        >
          <MaterialCommunityIcons name="logout" size={18} color="#B42318" />
          <Text style={styles.logoutText}>Sair</Text>
        </TouchableOpacity>
      </View>

      {loadingProfile ? (
        <View style={styles.status}>
          <ActivityIndicator size="large" color="#E85D04" />
          <Text style={styles.statusText}>Carregando perfil...</Text>
        </View>
      ) : loadingError ? (
        <View style={styles.status}>
          <MaterialCommunityIcons name="alert-circle-outline" size={38} color="#B42318" />
          <Text style={styles.errorTitle}>Não foi possível carregar seu perfil</Text>
          <Text style={styles.statusText}>{loadingError}</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => setReloadKey((key) => key + 1)}
            accessibilityRole="button"
          >
            <Text style={styles.saveButtonText}>TENTAR NOVAMENTE</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          style={styles.form}
          contentContainerStyle={styles.formContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.subtitle}>Atualize seus dados pessoais.</Text>

          <Text style={styles.label}>Nome</Text>
          <TextInput
            value={values.nome}
            onChangeText={(value) => handleChange('nome', value)}
            onBlur={() => {
              setTouched((current) => ({ ...current, nome: true }));
              validateField('nome', values.nome);
            }}
            placeholder="Seu nome completo"
            style={[styles.input, errors.nome && styles.inputError]}
            autoCapitalize="words"
            editable={!saving}
            accessibilityLabel="Nome"
            accessibilityState={{ disabled: saving }}
          />
          {renderError('nome')}

          <Text style={styles.label}>E-mail</Text>
          <View style={[styles.input, styles.readOnlyInput]}>
            <Text style={styles.readOnlyText}>{email}</Text>
          </View>

          <Text style={styles.label}>Telefone</Text>
          <TextInput
            value={values.telefone}
            onChangeText={(value) => handleChange('telefone', formatPhone(value))}
            onBlur={() => {
              setTouched((current) => ({ ...current, telefone: true }));
              validateField('telefone', values.telefone);
            }}
            placeholder="(11) 99999-9999"
            keyboardType="phone-pad"
            style={[styles.input, errors.telefone && styles.inputError]}
            editable={!saving}
            accessibilityLabel="Telefone"
            accessibilityState={{ disabled: saving }}
          />
          {renderError('telefone')}

          <Text style={styles.label}>Senha atual (necessária para alterar a senha)</Text>
          <TextInput
            value={senhaAtual}
            onChangeText={setSenhaAtual}
            placeholder="Sua senha atual"
            secureTextEntry
            autoCapitalize="none"
            style={[styles.input, errors.senha_atual && styles.inputError]}
            editable={!saving}
            accessibilityLabel="Senha atual"
            accessibilityState={{ disabled: saving }}
          />
          {renderError('senha_atual')}

          <Text style={styles.label}>Nova senha (opcional)</Text>
          <TextInput
            value={values.senha}
            onChangeText={(value) => handleChange('senha', value)}
            onBlur={() => {
              setTouched((current) => ({ ...current, senha: true }));
              validateField('senha', values.senha);
            }}
            placeholder="Deixe em branco para manter a senha atual"
            secureTextEntry
            autoCapitalize="none"
            style={[styles.input, errors.senha && styles.inputError]}
            editable={!saving}
            accessibilityLabel="Nova senha opcional"
            accessibilityState={{ disabled: saving }}
          />
          {renderError('senha')}

          <TouchableOpacity
            style={[styles.saveButton, saving && styles.disabledButton]}
            onPress={() => void handleSave()}
            disabled={saving}
            activeOpacity={0.9}
            accessibilityRole="button"
            accessibilityState={{ disabled: saving, busy: saving }}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.saveButtonText}>SALVAR ALTERAÇÕES</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      )}

      <BottomNavBar activeItem="Perfil" onItemPress={handleNavigation} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F5F7FA',
    flex: 1,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 20,
  },
  eyebrow: {
    color: '#E85D04',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  title: {
    color: '#1F3D4A',
    fontSize: 24,
    fontWeight: '700',
    marginTop: 4,
  },
  logoutButton: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 8,
  },
  logoutText: {
    color: '#B42318',
    fontSize: 14,
    fontWeight: '700',
  },
  form: {
    flex: 1,
    marginTop: 16,
  },
  formContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    marginHorizontal: 20,
    padding: 18,
    paddingBottom: 24,
  },
  subtitle: {
    color: '#6B7280',
    fontSize: 14,
    marginBottom: 18,
  },
  label: {
    color: '#475467',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#F9FAFB',
    borderColor: '#D5DCE3',
    borderRadius: 12,
    borderWidth: 1,
    color: '#1F3D4A',
    fontSize: 15,
    marginBottom: 14,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  inputError: {
    borderColor: '#B42318',
    marginBottom: 4,
  },
  fieldError: {
    color: '#B42318',
    fontSize: 12,
    marginBottom: 12,
  },
  readOnlyInput: {
    justifyContent: 'center',
  },
  readOnlyText: {
    color: '#6B7280',
    fontSize: 15,
  },
  saveButton: {
    alignItems: 'center',
    backgroundColor: '#E85D04',
    borderRadius: 12,
    justifyContent: 'center',
    marginTop: 8,
    minHeight: 48,
    paddingVertical: 14,
  },
  disabledButton: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  status: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  statusText: {
    color: '#475467',
    fontSize: 14,
    marginTop: 12,
    textAlign: 'center',
  },
  errorTitle: {
    color: '#1F3D4A',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 14,
    textAlign: 'center',
  },
  retryButton: {
    alignItems: 'center',
    backgroundColor: '#E85D04',
    borderRadius: 12,
    marginTop: 20,
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
});
