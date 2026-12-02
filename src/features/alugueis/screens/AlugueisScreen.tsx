import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
    Alert,
    ActivityIndicator,
    RefreshControl,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { useSession } from '@/features/auth/hooks/useSession';
import {
    avaliarAluguel,
    filtrarAlugueisPorData,
    listarAvaliacoesAluguel,
    listarAcoesAluguel,
    listarMeusAlugueis,
    transicionarAluguel,
    type AcaoAluguel,
    type AvaliacaoAluguel,
    type AluguelResumo,
    type FiltroDataAluguel,
} from '@/features/alugueis/services/aluguelService';
import { aluguelHttp } from '@/features/alugueis/api/aluguelHttp';
import { formatarMoeda } from '@/shared/formatacao';
import { goBackOrHome } from '@/shared/navigation';

type FiltroParticipacao = 'realizados' | 'recebidos';

function formatarData(valor: string) {
    const [ano, mes, dia] = valor.split('-').map(Number);
    return new Date(ano, mes - 1, dia).toLocaleDateString('pt-BR');
}

const nomesStatus: Record<AluguelResumo['status'], string> = {
    SOLICITADO: 'Solicitado',
    APROVADO: 'Aprovado',
    RECUSADO: 'Recusado',
    CONCLUIDO: 'Concluído',
    CANCELADO: 'Cancelado',
};

export default function AlugueisScreen() {
    const router = useRouter();
    const { session } = useSession();
    const usuarioId = session?.usuarioId;
    const [alugueis, setAlugueis] = useState<AluguelResumo[]>([]);
    const [avaliacoes, setAvaliacoes] = useState<Record<number, AvaliacaoAluguel[]>>({});
    const [notasAvaliacao, setNotasAvaliacao] = useState<Record<number, number>>({});
    const [comentariosAvaliacao, setComentariosAvaliacao] = useState<Record<number, string>>({});
    const [filtroParticipacao, setFiltroParticipacao] = useState<FiltroParticipacao>('realizados');
    const [filtroData, setFiltroData] = useState<FiltroDataAluguel>('todos');
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [errosAcao, setErrosAcao] = useState<Record<number, string>>({});
    const [erroAvaliacao, setErroAvaliacao] = useState<Record<number, string>>({});
    const [aluguelEmAcao, setAluguelEmAcao] = useState<number | null>(null);
    const [aluguelEmAvaliacao, setAluguelEmAvaliacao] = useState<number | null>(null);
    const isFocused = useRef(false);
    const requestId = useRef(0);

    const carregarAlugueis = useCallback(async (atualizar = false) => {
        const currentRequestId = ++requestId.current;
        const requestAtual = () => isFocused.current && currentRequestId === requestId.current;

        if (!usuarioId) {
            setError('Sessão de usuário inválida. Faça login novamente.');
            setLoading(false);
            setRefreshing(false);
            return;
        }

        if (atualizar) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }
        setError(null);

        try {
            const resultado = await listarMeusAlugueis(aluguelHttp, usuarioId);
            const avaliacoesCarregadas = await Promise.all(
                resultado
                    .filter((aluguel) => aluguel.status === 'CONCLUIDO')
                    .map(async (aluguel) => [
                        aluguel.id,
                        await listarAvaliacoesAluguel(aluguelHttp, aluguel.id),
                    ] as const),
            );
            if (requestAtual()) {
                setAlugueis(resultado);
                setAvaliacoes(Object.fromEntries(avaliacoesCarregadas));
            }
        } catch (requestError) {
            if (requestAtual()) {
                setError(
                    requestError instanceof Error
                        ? requestError.message
                        : 'Não foi possível carregar seus aluguéis.',
                );
            }
        } finally {
            if (requestAtual()) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, [usuarioId]);

    useFocusEffect(useCallback(() => {
        isFocused.current = true;
        void carregarAlugueis();

        return () => {
            isFocused.current = false;
        };
    }, [carregarAlugueis]));

    const idUsuario = Number(usuarioId);
    const porParticipacao = alugueis.filter((aluguel) => (
        filtroParticipacao === 'realizados'
            ? aluguel.locatario_id === idUsuario
            : aluguel.locador_id === idUsuario
    ));
    const alugueisVisiveis = filtrarAlugueisPorData(porParticipacao, filtroData);
    const selecionarParticipacao = (filtro: FiltroParticipacao) => {
        setFiltroParticipacao(filtro);
        setFiltroData('todos');
    };
    const executarAcao = async (aluguelId: number, acao: AcaoAluguel) => {
        setErrosAcao((atuais) => ({ ...atuais, [aluguelId]: '' }));
        setAluguelEmAcao(aluguelId);
        try {
            await transicionarAluguel(aluguelHttp, aluguelId, acao);
            await carregarAlugueis(true);
        } catch (actionError) {
            setErrosAcao((atuais) => ({
                ...atuais,
                [aluguelId]: actionError instanceof Error
                    ? actionError.message
                    : 'Não foi possível atualizar o aluguel.',
            }));
        } finally {
            setAluguelEmAcao(null);
        }
    };
    const confirmarAcao = (aluguelId: number, acao: AcaoAluguel) => {
        if (acao === 'CANCELAR') {
            Alert.alert(
                'Cancelar aluguel?',
                'Esta ação encerra o aluguel e não pode ser desfeita.',
                [
                    { text: 'Manter aluguel', style: 'cancel' },
                    { text: 'Cancelar aluguel', style: 'destructive', onPress: () => void executarAcao(aluguelId, acao) },
                ],
            );
            return;
        }
        void executarAcao(aluguelId, acao);
    };
    const enviarAvaliacao = async (aluguelId: number) => {
        setErroAvaliacao((atuais) => ({ ...atuais, [aluguelId]: '' }));
        setAluguelEmAvaliacao(aluguelId);
        try {
            const criada = await avaliarAluguel(
                aluguelHttp,
                aluguelId,
                idUsuario,
                notasAvaliacao[aluguelId] ?? 0,
                comentariosAvaliacao[aluguelId] ?? '',
            );
            setAvaliacoes((atuais) => ({
                ...atuais,
                [aluguelId]: [...(atuais[aluguelId] ?? []), criada],
            }));
        } catch (ratingError) {
            setErroAvaliacao((atuais) => ({
                ...atuais,
                [aluguelId]: ratingError instanceof Error
                    ? ratingError.message
                    : 'Não foi possível enviar a avaliação.',
            }));
        } finally {
            setAluguelEmAvaliacao(null);
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity
                    style={styles.backButton}
                    onPress={() => goBackOrHome(router)}
                    accessibilityLabel="Voltar"
                >
                    <MaterialCommunityIcons name="arrow-left" size={24} color="#1F3D4A" />
                </TouchableOpacity>
                <Text style={styles.title}>Meus aluguéis</Text>
                <TouchableOpacity
                    style={styles.refreshButton}
                    onPress={() => void carregarAlugueis(true)}
                    disabled={loading || refreshing}
                    accessibilityRole="button"
                    accessibilityLabel="Atualizar aluguéis"
                >
                    <MaterialCommunityIcons
                        name="refresh"
                        size={22}
                        color={loading || refreshing ? '#9CA3AF' : '#1F3D4A'}
                    />
                </TouchableOpacity>
            </View>

            <View style={styles.filters}>
                <View style={styles.participationFilters}>
                    {([
                        ['realizados', 'Solicitações realizadas'],
                        ['recebidos', 'Solicitações recebidas'],
                    ] as const).map(([filtro, label]) => {
                        const selecionado = filtroParticipacao === filtro;
                        return (
                            <TouchableOpacity
                                key={filtro}
                                style={[styles.participationButton, selecionado && styles.selectedButton]}
                                onPress={() => selecionarParticipacao(filtro)}
                                accessibilityRole="button"
                                accessibilityState={{ selected: selecionado }}
                            >
                                <Text style={[styles.participationText, selecionado && styles.selectedText]}>
                                    {label}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>

                <View style={styles.dateFilters}>
                    {([
                        ['todos', 'Todas'],
                        ['proximos', 'Próximas'],
                        ['anteriores', 'Anteriores'],
                    ] as const).map(([filtro, label]) => {
                        const selecionado = filtroData === filtro;
                        return (
                            <TouchableOpacity
                                key={filtro}
                                style={[styles.dateButton, selecionado && styles.selectedDateButton]}
                                onPress={() => setFiltroData(filtro)}
                                accessibilityRole="button"
                                accessibilityState={{ selected: selecionado }}
                            >
                                <Text style={[styles.dateText, selecionado && styles.selectedDateText]}>
                                    {label}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </View>

            <ScrollView
                contentContainerStyle={styles.listContent}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => void carregarAlugueis(true)}
                        tintColor="#E85D04"
                        colors={['#E85D04']}
                    />
                }
            >
                {loading && alugueis.length === 0 ? (
                    <View style={styles.emptyState}>
                        <ActivityIndicator size="large" color="#E85D04" />
                        <Text style={styles.emptyMessage}>Carregando seus aluguéis...</Text>
                    </View>
                ) : error ? (
                    <View style={styles.emptyState}>
                        <MaterialCommunityIcons name="alert-circle-outline" size={44} color="#E85D04" />
                        <Text style={styles.emptyTitle}>Não foi possível carregar</Text>
                        <Text style={styles.emptyMessage}>{error}</Text>
                        <TouchableOpacity
                            style={styles.retryButton}
                            onPress={() => void carregarAlugueis()}
                            accessibilityRole="button"
                        >
                            <Text style={styles.retryButtonText}>Tentar novamente</Text>
                        </TouchableOpacity>
                    </View>
                ) : alugueisVisiveis.length === 0 ? (
                    <View style={styles.emptyState}>
                        <MaterialCommunityIcons name="calendar-check-outline" size={48} color="#E85D04" />
                        <Text style={styles.emptyTitle}>
                            {filtroParticipacao === 'realizados'
                                ? 'Nenhuma solicitação realizada'
                                : 'Nenhuma solicitação recebida'}
                        </Text>
                        <Text style={styles.emptyMessage}>
                            {filtroData === 'todos'
                                ? 'Seus aluguéis aparecerão aqui quando houver solicitações das quais você participa.'
                                : 'Não há aluguéis neste período com os filtros selecionados.'}
                        </Text>
                    </View>
                ) : (
                    alugueisVisiveis.map((aluguel) => {
                        const acoesDisponiveis = listarAcoesAluguel(aluguel, idUsuario);
                        const avaliacaoDoUsuario = (avaliacoes[aluguel.id] ?? []).find(
                            (avaliacao) => avaliacao.avaliador_id === idUsuario,
                        );

                        return (
                        <View key={aluguel.id} style={styles.card}>
                            <View style={styles.cardHeading}>
                                <MaterialCommunityIcons name="wrench-outline" size={22} color="#E85D04" />
                                <Text style={styles.toolName}>{aluguel.ferramenta_nome}</Text>
                            </View>
                            <Text style={styles.requestType}>
                                {filtroParticipacao === 'realizados' ? 'Solicitado por você' : 'Solicitado ao seu anúncio'}
                            </Text>
                            <Text style={styles.dateRange}>
                                {formatarData(aluguel.data_inicio)} – {formatarData(aluguel.data_fim)}
                            </Text>
                            <Text style={styles.price}>{formatarMoeda(aluguel.valor_total)}</Text>
                            <Text style={styles.status}>
                                Estado: {nomesStatus[aluguel.status]}
                            </Text>

                            {acoesDisponiveis.some((acao) => acao === 'APROVAR' || acao === 'RECUSAR') && (
                                <View style={styles.actionButtons}>
                                    {acoesDisponiveis.includes('APROVAR') && (
                                        <TouchableOpacity
                                            style={styles.primaryAction}
                                            disabled={aluguelEmAcao === aluguel.id}
                                            onPress={() => confirmarAcao(aluguel.id, 'APROVAR')}
                                            accessibilityRole="button"
                                        >
                                            <Text style={styles.primaryActionText}>Aprovar</Text>
                                        </TouchableOpacity>
                                    )}
                                    {acoesDisponiveis.includes('RECUSAR') && (
                                        <TouchableOpacity
                                            style={styles.secondaryAction}
                                            disabled={aluguelEmAcao === aluguel.id}
                                            onPress={() => confirmarAcao(aluguel.id, 'RECUSAR')}
                                            accessibilityRole="button"
                                        >
                                            <Text style={styles.secondaryActionText}>Recusar</Text>
                                        </TouchableOpacity>
                                    )}
                                </View>
                            )}
                            {(acoesDisponiveis.includes('CANCELAR')
                                || acoesDisponiveis.includes('CONCLUIR')) && (
                                <View style={styles.actionButtons}>
                                    {acoesDisponiveis.includes('CANCELAR') && (
                                        <TouchableOpacity
                                            style={styles.secondaryAction}
                                            disabled={aluguelEmAcao === aluguel.id}
                                            onPress={() => confirmarAcao(aluguel.id, 'CANCELAR')}
                                            accessibilityRole="button"
                                        >
                                            <Text style={styles.secondaryActionText}>Cancelar aluguel</Text>
                                        </TouchableOpacity>
                                    )}
                                    {acoesDisponiveis.includes('CONCLUIR') && (
                                        <TouchableOpacity
                                            style={styles.primaryAction}
                                            disabled={aluguelEmAcao === aluguel.id}
                                            onPress={() => confirmarAcao(aluguel.id, 'CONCLUIR')}
                                            accessibilityRole="button"
                                        >
                                            <Text style={styles.primaryActionText}>Concluir aluguel</Text>
                                        </TouchableOpacity>
                                    )}
                                </View>
                            )}
                            {errosAcao[aluguel.id] ? (
                                <Text style={styles.actionError} accessibilityRole="alert">
                                    {errosAcao[aluguel.id]}
                                </Text>
                            ) : null}
                            {aluguel.status === 'CONCLUIDO' && (
                                <View style={styles.ratingSection}>
                                    <Text style={styles.ratingTitle}>Avaliação</Text>
                                    {avaliacaoDoUsuario ? (
                                        <Text style={styles.ratingSummary}>
                                            Você avaliou este aluguel com {avaliacaoDoUsuario.nota} de 5.
                                        </Text>
                                    ) : (
                                        <>
                                            <View style={styles.stars}>
                                                {[1, 2, 3, 4, 5].map((nota) => (
                                                    <TouchableOpacity
                                                        key={nota}
                                                        onPress={() => setNotasAvaliacao((atuais) => ({
                                                            ...atuais,
                                                            [aluguel.id]: nota,
                                                        }))}
                                                        accessibilityRole="button"
                                                        accessibilityLabel={`${nota} de 5 estrelas`}
                                                        accessibilityState={{
                                                            selected: (notasAvaliacao[aluguel.id] ?? 0) >= nota,
                                                        }}
                                                    >
                                                        <MaterialCommunityIcons
                                                            name={(notasAvaliacao[aluguel.id] ?? 0) >= nota
                                                                ? 'star'
                                                                : 'star-outline'}
                                                            size={26}
                                                            color="#E85D04"
                                                        />
                                                    </TouchableOpacity>
                                                ))}
                                            </View>
                                            <TextInput
                                                value={comentariosAvaliacao[aluguel.id] ?? ''}
                                                onChangeText={(comentario) => setComentariosAvaliacao((atuais) => ({
                                                    ...atuais,
                                                    [aluguel.id]: comentario,
                                                }))}
                                                style={styles.ratingInput}
                                                placeholder="Comentário opcional"
                                                maxLength={500}
                                                editable={aluguelEmAvaliacao !== aluguel.id}
                                                accessibilityLabel="Comentário da avaliação"
                                            />
                                            {erroAvaliacao[aluguel.id] ? (
                                                <Text style={styles.actionError} accessibilityRole="alert">
                                                    {erroAvaliacao[aluguel.id]}
                                                </Text>
                                            ) : null}
                                            <TouchableOpacity
                                                style={styles.secondaryAction}
                                                disabled={aluguelEmAvaliacao === aluguel.id}
                                                onPress={() => void enviarAvaliacao(aluguel.id)}
                                                accessibilityRole="button"
                                            >
                                                <Text style={styles.secondaryActionText}>
                                                    {aluguelEmAvaliacao === aluguel.id
                                                        ? 'Enviando avaliação...'
                                                        : 'Enviar avaliação'}
                                                </Text>
                                            </TouchableOpacity>
                                        </>
                                    )}
                                </View>
                            )}
                            <TouchableOpacity
                                style={styles.conversationButton}
                                onPress={() => router.push({
                                    pathname: '/aluguel-conversa',
                                    params: {
                                        id: String(aluguel.id),
                                        ferramenta_nome: aluguel.ferramenta_nome,
                                    },
                                })}
                                accessibilityRole="button"
                                accessibilityLabel={`Abrir conversa do aluguel de ${aluguel.ferramenta_nome}`}
                            >
                                <MaterialCommunityIcons name="message-outline" size={18} color="#FFFFFF" />
                                <Text style={styles.conversationButtonText}>Mensagens e propostas</Text>
                            </TouchableOpacity>
                        </View>
                        );
                    })
                )}
            </ScrollView>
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
        gap: 12,
        padding: 20,
    },
    backButton: {
        alignItems: 'center',
        height: 44,
        justifyContent: 'center',
        width: 44,
    },
    title: {
        color: '#1F3D4A',
        flex: 1,
        fontSize: 22,
        fontWeight: '700',
    },
    refreshButton: {
        alignItems: 'center',
        height: 44,
        justifyContent: 'center',
        width: 44,
    },
    filters: {
        gap: 12,
        paddingHorizontal: 20,
        paddingBottom: 8,
    },
    participationFilters: {
        flexDirection: 'row',
        gap: 8,
    },
    participationButton: {
        alignItems: 'center',
        borderColor: '#D1D5DB',
        borderRadius: 10,
        borderWidth: 1,
        flex: 1,
        justifyContent: 'center',
        minHeight: 44,
        paddingHorizontal: 8,
    },
    selectedButton: {
        backgroundColor: '#1F3D4A',
        borderColor: '#1F3D4A',
    },
    participationText: {
        color: '#1F3D4A',
        fontSize: 13,
        fontWeight: '600',
        textAlign: 'center',
    },
    selectedText: {
        color: '#FFFFFF',
    },
    dateFilters: {
        flexDirection: 'row',
        gap: 8,
    },
    dateButton: {
        alignItems: 'center',
        borderColor: '#D1D5DB',
        borderRadius: 18,
        borderWidth: 1,
        minHeight: 36,
        justifyContent: 'center',
        paddingHorizontal: 16,
    },
    selectedDateButton: {
        backgroundColor: '#FCE8DC',
        borderColor: '#E85D04',
    },
    dateText: {
        color: '#4B5563',
        fontSize: 13,
    },
    selectedDateText: {
        color: '#B54708',
        fontWeight: '700',
    },
    listContent: {
        flexGrow: 1,
        gap: 12,
        padding: 20,
    },
    emptyState: {
        alignItems: 'center',
        flex: 1,
        justifyContent: 'center',
        minHeight: 240,
        padding: 24,
    },
    emptyTitle: {
        color: '#1F3D4A',
        fontSize: 18,
        fontWeight: '700',
        marginTop: 16,
        textAlign: 'center',
    },
    emptyMessage: {
        color: '#6B7280',
        lineHeight: 22,
        marginTop: 8,
        textAlign: 'center',
    },
    retryButton: {
        backgroundColor: '#1F3D4A',
        borderRadius: 10,
        marginTop: 18,
        paddingHorizontal: 20,
        paddingVertical: 12,
    },
    retryButtonText: {
        color: '#FFFFFF',
        fontWeight: '700',
    },
    card: {
        backgroundColor: '#FFFFFF',
        borderColor: '#E5E7EB',
        borderRadius: 14,
        borderWidth: 1,
        padding: 16,
    },
    cardHeading: {
        alignItems: 'center',
        flexDirection: 'row',
        gap: 10,
    },
    toolName: {
        color: '#1F3D4A',
        flex: 1,
        fontSize: 17,
        fontWeight: '700',
    },
    requestType: {
        color: '#6B7280',
        fontSize: 13,
        marginTop: 8,
    },
    dateRange: {
        color: '#374151',
        fontSize: 14,
        marginTop: 10,
    },
    price: {
        color: '#1F3D4A',
        fontSize: 16,
        fontWeight: '700',
        marginTop: 8,
    },
    status: {
        color: '#1F3D4A',
        fontSize: 14,
        fontWeight: '700',
        marginTop: 10,
    },
    actionButtons: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: 12,
    },
    primaryAction: {
        alignItems: 'center',
        backgroundColor: '#1F3D4A',
        borderRadius: 10,
        justifyContent: 'center',
        minHeight: 42,
        paddingHorizontal: 14,
    },
    primaryActionText: {
        color: '#FFFFFF',
        fontWeight: '700',
    },
    secondaryAction: {
        alignItems: 'center',
        alignSelf: 'flex-start',
        borderColor: '#1F3D4A',
        borderRadius: 10,
        borderWidth: 1,
        justifyContent: 'center',
        marginTop: 8,
        minHeight: 42,
        paddingHorizontal: 14,
    },
    secondaryActionText: {
        color: '#1F3D4A',
        fontWeight: '700',
    },
    actionError: {
        color: '#B42318',
        marginTop: 8,
    },
    ratingSection: {
        borderTopColor: '#E5E7EB',
        borderTopWidth: 1,
        gap: 8,
        marginTop: 14,
        paddingTop: 12,
    },
    ratingTitle: {
        color: '#1F3D4A',
        fontSize: 15,
        fontWeight: '700',
    },
    ratingSummary: {
        color: '#4B5563',
    },
    stars: {
        flexDirection: 'row',
        gap: 4,
    },
    ratingInput: {
        borderColor: '#D1D5DB',
        borderRadius: 10,
        borderWidth: 1,
        minHeight: 44,
        paddingHorizontal: 12,
    },
    conversationButton: {
        alignItems: 'center',
        alignSelf: 'flex-start',
        backgroundColor: '#1F3D4A',
        borderRadius: 10,
        flexDirection: 'row',
        gap: 8,
        justifyContent: 'center',
        marginTop: 14,
        minHeight: 44,
        paddingHorizontal: 14,
    },
    conversationButtonText: {
        color: '#FFFFFF',
        fontWeight: '700',
    },
});
