import { Href, useRouter } from 'expo-router';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSession } from '@/features/auth/useSession';

export default function AuthRequiredModal() {
    const router = useRouter();
    const { authPrompt, dismissAuthenticationPrompt } = useSession();
    const isFavoritePrompt = authPrompt?.reason === 'favorite';

    const continuarNavegando = () => {
        const closeToHome = authPrompt?.closeToHome ?? false;
        dismissAuthenticationPrompt();
        if (closeToHome) {
            router.replace('/home');
        }
    };

    const abrirAutenticacao = (pathname: '/login' | '/cadastro') => {
        if (!authPrompt) {
            return;
        }

        const returnTo = authPrompt.returnTo;
        dismissAuthenticationPrompt();
        router.push({
            pathname,
            params: {
                returnTo,
                authRequired: 'true',
            },
        } as Href);
    };

    return (
        <Modal
            visible={authPrompt !== null}
            transparent
            animationType="fade"
            onRequestClose={continuarNavegando}
        >
            <View style={styles.backdrop}>
                <View
                    accessibilityRole="alert"
                    accessibilityLabel="Autenticação necessária"
                    style={styles.dialog}
                >
                    <Text style={styles.title}>
                        {isFavoritePrompt ? 'Salve seus anúncios favoritos' : 'Entre ou crie sua conta'}
                    </Text>
                    <Text style={styles.message}>
                        {isFavoritePrompt
                            ? 'Crie uma conta ou entre para salvar ferramentas e encontrá-las facilmente depois.'
                            : 'Para realizar esta ação é necessário entrar ou criar uma conta.'}
                    </Text>

                    <TouchableOpacity
                        style={styles.primaryButton}
                        onPress={() => abrirAutenticacao('/login')}
                        accessibilityRole="button"
                    >
                        <Text style={styles.primaryButtonText}>Entrar</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.secondaryButton}
                        onPress={() => abrirAutenticacao('/cadastro')}
                        accessibilityRole="button"
                    >
                        <Text style={styles.secondaryButtonText}>
                            {isFavoritePrompt ? 'Criar Conta' : 'Criar conta'}
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.cancelButton}
                        onPress={continuarNavegando}
                        accessibilityRole="button"
                    >
                        <Text style={styles.cancelButtonText}>Continuar navegando</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    backdrop: {
        alignItems: 'center',
        backgroundColor: 'rgba(17, 24, 39, 0.55)',
        flex: 1,
        justifyContent: 'center',
        padding: 20,
    },
    dialog: {
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        maxWidth: 420,
        padding: 24,
        width: '100%',
    },
    title: {
        color: '#1F3D4A',
        fontSize: 20,
        fontWeight: '700',
    },
    message: {
        color: '#4B5563',
        lineHeight: 22,
        marginBottom: 20,
        marginTop: 10,
    },
    primaryButton: {
        alignItems: 'center',
        backgroundColor: '#E85D04',
        borderRadius: 10,
        justifyContent: 'center',
        minHeight: 48,
    },
    primaryButtonText: {
        color: '#FFFFFF',
        fontWeight: '700',
    },
    secondaryButton: {
        alignItems: 'center',
        borderColor: '#1F3D4A',
        borderRadius: 10,
        borderWidth: 1,
        justifyContent: 'center',
        marginTop: 10,
        minHeight: 48,
    },
    secondaryButtonText: {
        color: '#1F3D4A',
        fontWeight: '700',
    },
    cancelButton: {
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 8,
        minHeight: 44,
    },
    cancelButtonText: {
        color: '#59636E',
        fontWeight: '600',
    },
});
