import { listarMeusAnuncios } from '@/features/anuncios/services/anuncioService';
import { ferramentaHttp } from '@/features/ferramentas/api/ferramentaHttp';
import type { Ferramenta } from '@/features/ferramentas/types';
import { useSession } from '@/features/auth/hooks/useSession';
import { goBackOrHome } from '@/shared/navigation';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Href, useRouter } from 'expo-router';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';

export default function MeusAnuncios() {
    const router = useRouter();
    const { session } = useSession();
    const usuarioId = session?.usuarioId;
    const [tools, setTools] = useState<Ferramenta[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [reloadAttempt, setReloadAttempt] = useState(0);
    const [deletingToolId, setDeletingToolId] = useState<number | null>(null);

    useFocusEffect(useCallback(() => {
        let isCurrentRequest = true;

        const loadMyTools = async () => {
            setLoading(true);
            setError(null);

            if (!usuarioId) {
                if (isCurrentRequest) {
                    setError('Sessão de usuário inválida. Faça login novamente.');
                    setLoading(false);
                }
                return;
            }

            try {
                const myTools = await listarMeusAnuncios(ferramentaHttp, usuarioId);
                if (isCurrentRequest) {
                    setTools(myTools);
                }
            } catch (requestError) {
                if (isCurrentRequest) {
                    setError(
                        requestError instanceof Error
                            ? requestError.message
                            : 'Não foi possível carregar seus anúncios.',
                    );
                }
            } finally {
                if (isCurrentRequest) {
                    setLoading(false);
                }
            }
        };

        void loadMyTools();

        return () => {
            isCurrentRequest = false;
        };
    }, [usuarioId, reloadAttempt]));

    const excluirFerramenta = async (tool: Ferramenta) => {
        setDeletingToolId(tool.id);
        setActionError(null);

        try {
            await ferramentaHttp.excluir(tool.id);
            setTools((currentTools) => currentTools.filter((item) => item.id !== tool.id));
        } catch (deleteError) {
            setActionError(
                deleteError instanceof Error
                    ? deleteError.message
                    : 'Não foi possível excluir esta ferramenta.',
            );
        } finally {
            setDeletingToolId(null);
        }
    };

    const confirmarExclusao = (tool: Ferramenta) => {
        Alert.alert(
            'Excluir ferramenta',
            `Deseja excluir o anúncio "${tool.nome}"? Esta ação não pode ser desfeita.`,
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Excluir',
                    style: 'destructive',
                    onPress: () => void excluirFerramenta(tool),
                },
            ],
        );
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity
                    style={styles.backButton}
                    onPress={() => goBackOrHome(router)}
                    activeOpacity={0.75}
                    accessibilityLabel="Voltar"
                >
                    <MaterialCommunityIcons name="arrow-left" size={24} color="#1F3D4A" />
                </TouchableOpacity>

                <View style={styles.headerCopy}>
                    <Text style={styles.eyebrow}>MEUS ANÚNCIOS</Text>
                    <Text style={styles.title}>Ferramentas cadastradas</Text>
                </View>

                <TouchableOpacity
                    style={styles.addButton}
                    onPress={() => router.push({ pathname: '/anuncio', params: { usuarioId } } as Href)}
                    activeOpacity={0.8}
                >
                    <MaterialCommunityIcons name="plus" size={20} color="#FFFFFF" />
                </TouchableOpacity>
            </View>

            {loading ? (
                <View style={styles.centeredBox}>
                    <ActivityIndicator size="large" color="#E85D04" />
                    <Text style={styles.loadingText}>Carregando seus anúncios...</Text>
                </View>
            ) : error ? (
                <View style={styles.centeredBox}>
                    <MaterialCommunityIcons name="alert-circle-outline" size={42} color="#E85D04" />
                    <Text style={styles.emptyTitle}>Não foi possível carregar</Text>
                    <Text style={styles.emptySubtitle}>{error}</Text>
                    <TouchableOpacity
                        style={styles.retryButton}
                        onPress={() => setReloadAttempt((attempt) => attempt + 1)}
                    >
                        <Text style={styles.retryButtonText}>Tentar novamente</Text>
                    </TouchableOpacity>
                </View>
            ) : tools.length === 0 ? (
                <View style={styles.centeredBox}>
                    <MaterialCommunityIcons name="clipboard-text-outline" size={52} color="#E85D04" />
                    <Text style={styles.emptyTitle}>Você ainda não tem anúncios</Text>
                    <Text style={styles.emptySubtitle}>
                        Publique sua primeira ferramenta e ela aparecerá aqui.
                    </Text>
                    <TouchableOpacity
                        style={styles.primaryButton}
                        onPress={() => router.push({ pathname: '/anuncio', params: { usuarioId } } as Href)}
                    >
                        <Text style={styles.primaryButtonText}>Anunciar ferramenta</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <ScrollView contentContainerStyle={styles.listContent}>
                    {actionError ? (
                        <Text style={styles.actionError} accessibilityRole="alert">{actionError}</Text>
                    ) : null}
                    {tools.map((tool) => {
                        return (
                            <View
                                key={tool.id}
                                style={styles.card}
                            >
                                <TouchableOpacity
                                    style={styles.cardMain}
                                    activeOpacity={0.85}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Ver detalhes de ${tool.nome}`}
                                    onPress={() => router.push({
                                        pathname: '/ferramenta-detalhes',
                                        params: { id: String(tool.id) },
                                    } as Href)}
                                >
                                    {tool.fotos?.[0]?.url ? (
                                        <Image
                                            source={{ uri: tool.fotos[0].url }}
                                            style={styles.cardImage}
                                            resizeMode="cover"
                                        />
                                    ) : (
                                        <View style={[styles.cardImage, styles.cardImagePlaceholder]}>
                                            <MaterialCommunityIcons name="wrench-outline" size={28} color="#E85D04" />
                                        </View>
                                    )}

                                    <View style={styles.cardBody}>
                                        <Text style={styles.cardTitle}>{tool.nome}</Text>
                                        <Text style={styles.cardMeta}>{tool.marca} • {tool.modelo}</Text>
                                        <Text style={styles.cardPrice}>R$ {Number(tool.preco_diaria).toFixed(2)}/dia</Text>

                                        <View style={styles.rowInfo}>
                                            <Text style={styles.badge}>{tool.disponibilidade ? 'Disponível' : 'Indisponível'}</Text>
                                            <Text style={styles.status}>{tool.status_aprovacao}</Text>
                                        </View>
                                    </View>
                                </TouchableOpacity>
                                <View style={styles.cardActions}>
                                    <TouchableOpacity
                                        style={styles.editAction}
                                        accessibilityRole="button"
                                        accessibilityLabel={`Editar ${tool.nome}`}
                                        onPress={() => router.push({
                                            pathname: '/ferramenta-detalhes',
                                            params: { id: String(tool.id), editar: 'true' },
                                        } as Href)}
                                    >
                                        <MaterialCommunityIcons name="pencil-outline" size={17} color="#1F3D4A" />
                                        <Text style={styles.editActionText}>Editar</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={styles.deleteAction}
                                        accessibilityRole="button"
                                        accessibilityLabel={`Excluir ${tool.nome}`}
                                        disabled={deletingToolId === tool.id}
                                        onPress={() => confirmarExclusao(tool)}
                                    >
                                        {deletingToolId === tool.id ? (
                                            <ActivityIndicator size="small" color="#B42318" />
                                        ) : (
                                            <MaterialCommunityIcons name="delete-outline" size={17} color="#B42318" />
                                        )}
                                        <Text style={styles.deleteActionText}>
                                            {deletingToolId === tool.id ? 'Excluindo...' : 'Excluir'}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        );
                    })}
                </ScrollView>
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F5F7FA',
    },
    header: {
        alignItems: 'center',
        flexDirection: 'row',
        paddingHorizontal: 20,
        paddingTop: 18,
        paddingBottom: 12,
    },
    backButton: {
        alignItems: 'center',
        height: 44,
        justifyContent: 'center',
        marginRight: 12,
        width: 44,
    },
    headerCopy: {
        flex: 1,
    },
    eyebrow: {
        color: '#E85D04',
        fontSize: 12,
        fontWeight: '700',
        letterSpacing: 1,
        marginBottom: 4,
    },
    title: {
        color: '#1F3D4A',
        fontSize: 22,
        fontWeight: '700',
    },
    addButton: {
        alignItems: 'center',
        backgroundColor: '#E85D04',
        borderRadius: 10,
        height: 40,
        justifyContent: 'center',
        width: 40,
    },
    centeredBox: {
        alignItems: 'center',
        flex: 1,
        justifyContent: 'center',
        paddingHorizontal: 28,
    },
    loadingText: {
        color: '#6B7280',
        fontSize: 15,
        marginTop: 12,
    },
    emptyTitle: {
        color: '#1F3D4A',
        fontSize: 20,
        fontWeight: '700',
        marginTop: 16,
        marginBottom: 8,
        textAlign: 'center',
    },
    emptySubtitle: {
        color: '#6B7280',
        fontSize: 15,
        lineHeight: 22,
        textAlign: 'center',
    },
    primaryButton: {
        alignItems: 'center',
        backgroundColor: '#E85D04',
        borderRadius: 10,
        marginTop: 20,
        minHeight: 48,
        justifyContent: 'center',
        paddingHorizontal: 20,
    },
    primaryButtonText: {
        color: '#FFFFFF',
        fontSize: 14,
        fontWeight: '700',
    },
    retryButton: {
        alignItems: 'center',
        backgroundColor: '#1F3D4A',
        borderRadius: 10,
        marginTop: 20,
        minHeight: 46,
        justifyContent: 'center',
        paddingHorizontal: 20,
    },
    retryButtonText: {
        color: '#FFFFFF',
        fontSize: 14,
        fontWeight: '700',
    },
    listContent: {
        paddingHorizontal: 18,
        paddingBottom: 24,
    },
    card: {
        backgroundColor: '#FFFFFF',
        borderColor: '#E5E7EB',
        borderRadius: 14,
        borderWidth: 1,
        marginBottom: 16,
        overflow: 'hidden',
    },
    cardMain: {
        alignItems: 'stretch',
        flexDirection: 'row',
    },
    cardImage: {
        backgroundColor: '#E5E7EB',
        height: 122,
        width: 120,
    },
    cardImagePlaceholder: {
        alignItems: 'center',
        backgroundColor: '#FFF1E8',
        justifyContent: 'center',
    },
    cardBody: {
        flex: 1,
        padding: 14,
    },
    cardActions: {
        borderTopColor: '#E5E7EB',
        borderTopWidth: 1,
        flexDirection: 'row',
        justifyContent: 'flex-end',
        paddingHorizontal: 10,
        paddingVertical: 6,
    },
    editAction: {
        alignItems: 'center',
        flexDirection: 'row',
        justifyContent: 'center',
        minHeight: 44,
        minWidth: 88,
    },
    editActionText: {
        color: '#1F3D4A',
        fontSize: 13,
        fontWeight: '700',
        marginLeft: 5,
    },
    deleteAction: {
        alignItems: 'center',
        flexDirection: 'row',
        justifyContent: 'center',
        minHeight: 44,
        minWidth: 96,
    },
    deleteActionText: {
        color: '#B42318',
        fontSize: 13,
        fontWeight: '700',
        marginLeft: 5,
    },
    actionError: {
        backgroundColor: '#FEF3F2',
        borderRadius: 10,
        color: '#B42318',
        marginBottom: 12,
        padding: 12,
    },
    cardTitle: {
        color: '#1F3D4A',
        fontSize: 17,
        fontWeight: '700',
    },
    cardMeta: {
        color: '#6B7280',
        fontSize: 13,
        marginTop: 4,
    },
    cardPrice: {
        color: '#E85D04',
        fontSize: 16,
        fontWeight: '700',
        marginTop: 10,
    },
    rowInfo: {
        alignItems: 'center',
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 12,
    },
    badge: {
        backgroundColor: '#E8F7EE',
        borderRadius: 999,
        color: '#1C7C54',
        fontSize: 11,
        fontWeight: '700',
        overflow: 'hidden',
        paddingHorizontal: 8,
        paddingVertical: 5,
    },
    status: {
        color: '#6B7280',
        fontSize: 11,
        fontWeight: '600',
        textTransform: 'capitalize',
    },
});
