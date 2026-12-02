import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { useSession } from '@/features/auth/hooks/useSession';
import { formatarMoeda } from '@/shared/formatacao';
import { goBackOrHome } from '@/shared/navigation';
import { aluguelHttp } from '@/features/alugueis/api/aluguelHttp';
import type { EstadoAluguel } from '@/features/alugueis/services/aluguelService';
import { conversaHttp } from '@/features/alugueis/api/conversaHttp';
import {
    adicionarNegociacaoConfirmada,
    enviarNegociacao,
    listarConversa,
    reenviarNegociacao,
    type Negociacao,
    type TipoNegociacao,
} from '@/features/alugueis/services/conversaService';

export default function ConversaAluguelScreen() {
    const router = useRouter();
    const { id, ferramenta_nome: ferramentaNomeParam } = useLocalSearchParams<{
        id?: string;
        ferramenta_nome?: string;
    }>();
    const { session } = useSession();
    const aluguelId = Number(id);
    const remetenteId = Number(session?.usuarioId);
    const ferramentaNome = Array.isArray(ferramentaNomeParam)
        ? ferramentaNomeParam[0]
        : ferramentaNomeParam;
    const [mensagens, setMensagens] = useState<Negociacao[]>([]);
    const [tipo, setTipo] = useState<TipoNegociacao>('MENSAGEM');
    const [texto, setTexto] = useState('');
    const [valorProposto, setValorProposto] = useState('');
    const [carregando, setCarregando] = useState(true);
    const [statusAluguel, setStatusAluguel] = useState<EstadoAluguel | null>(null);
    const [enviando, setEnviando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);
    const [erroEnvio, setErroEnvio] = useState<string | null>(null);
    const [confirmacaoEnvio, setConfirmacaoEnvio] = useState<string | null>(null);
    const [tentativa, setTentativa] = useState(0);
    const [confirmandoReenvio, setConfirmandoReenvio] = useState<number | null>(null);
    const valorNumerico = Number(valorProposto.replace(',', '.'));
    const valorPropostoInvalido = tipo === 'PROPOSTA'
        && valorProposto.length > 0
        && (!Number.isFinite(valorNumerico) || valorNumerico <= 0);

    const carregar = useCallback(async () => {
        if (!Number.isSafeInteger(aluguelId) || aluguelId <= 0) {
            setErro('Endereço inválido. Abra a conversa a partir de um aluguel.');
            setCarregando(false);
            return;
        }

        setCarregando(true);
        setErro(null);
        try {
            const [alugueis, conversa] = await Promise.all([
                aluguelHttp.listar(),
                listarConversa(conversaHttp, aluguelId),
            ]);
            const aluguel = alugueis.find((item) => item.id === aluguelId);
            if (!aluguel) {
                throw new Error('Aluguel não encontrado na sua lista.');
            }
            setStatusAluguel(aluguel.status);
            setMensagens(conversa);
        } catch (loadError) {
            setErro(loadError instanceof Error ? loadError.message : 'Não foi possível carregar a conversa.');
        } finally {
            setCarregando(false);
        }
    }, [aluguelId]);

    useEffect(() => {
        void carregar();
    }, [carregar, tentativa]);

    const participanteValido = useMemo(
        () => Number.isSafeInteger(remetenteId) && remetenteId > 0,
        [remetenteId],
    );
    const conversaAberta = statusAluguel === 'SOLICITADO' || statusAluguel === 'APROVADO';

    const enviar = async () => {
        setErroEnvio(null);
        setConfirmacaoEnvio(null);
        if (!participanteValido) {
            setErroEnvio('Sessão inválida. Faça login novamente.');
            return;
        }

        setEnviando(true);
        try {
            const negociacao = await enviarNegociacao(
                conversaHttp,
                aluguelId,
                remetenteId,
                {
                    tipo,
                    mensagem: texto,
                    ...(tipo === 'PROPOSTA' ? { valor_proposto: Number(valorProposto.replace(',', '.')) } : {}),
                },
                mensagens,
            );
            setMensagens((atuais) => adicionarNegociacaoConfirmada(atuais, negociacao));
            setTexto('');
            setValorProposto('');
            setConfirmacaoEnvio(tipo === 'PROPOSTA' ? 'Proposta enviada.' : 'Mensagem enviada.');
        } catch (sendError) {
            setErroEnvio(sendError instanceof Error ? sendError.message : 'Não foi possível enviar.');
        } finally {
            setEnviando(false);
        }
    };

    const reenviar = async (negociacao: Negociacao) => {
        setErroEnvio(null);
        setConfirmacaoEnvio(null);
        setEnviando(true);
        try {
            const reenviada = await reenviarNegociacao(
                conversaHttp,
                aluguelId,
                negociacao.id,
                remetenteId,
                mensagens,
            );
            setMensagens((atuais) => adicionarNegociacaoConfirmada(atuais, reenviada));
            setConfirmandoReenvio(null);
            setConfirmacaoEnvio('Mensagem reenviada.');
        } catch (sendError) {
            setErroEnvio(sendError instanceof Error ? sendError.message : 'Não foi possível reenviar.');
        } finally {
            setEnviando(false);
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
                <View style={styles.headerCopy}>
                    <Text style={styles.title}>Conversa do aluguel</Text>
                    <Text style={styles.subtitle}>
                        {ferramentaNome?.trim() || `Aluguel #${aluguelId}`}
                    </Text>
                </View>
                <TouchableOpacity
                    style={styles.refreshButton}
                    onPress={() => setTentativa((atual) => atual + 1)}
                    accessibilityRole="button"
                    accessibilityLabel="Atualizar conversa"
                >
                    <MaterialCommunityIcons name="refresh" size={22} color="#1F3D4A" />
                </TouchableOpacity>
            </View>

            <KeyboardAvoidingView
                style={styles.keyboardView}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
            >
                {carregando ? (
                    <View style={styles.state}>
                        <ActivityIndicator size="large" color="#E85D04" />
                        <Text style={styles.stateText}>Carregando conversa...</Text>
                    </View>
                ) : erro ? (
                    <View style={styles.state}>
                        <Text style={styles.errorText}>{erro}</Text>
                        <TouchableOpacity
                            style={styles.secondaryButton}
                            onPress={() => setTentativa((atual) => atual + 1)}
                            accessibilityRole="button"
                        >
                            <Text style={styles.secondaryButtonText}>Tentar novamente</Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <>
                    <ScrollView
                        contentContainerStyle={styles.messageList}
                        keyboardShouldPersistTaps="handled"
                        automaticallyAdjustKeyboardInsets
                    >
                        {mensagens.length === 0 ? (
                            <View style={styles.emptyState}>
                                <MaterialCommunityIcons name="message-outline" size={42} color="#E85D04" />
                                <Text style={styles.emptyTitle}>Inicie a conversa</Text>
                                <Text style={styles.stateText}>
                                    Mensagens e propostas ficam registradas neste aluguel.
                                </Text>
                            </View>
                        ) : mensagens.map((item) => {
                            const propria = item.usuario_id === remetenteId;
                            return (
                                <View
                                    key={item.id}
                                    style={[styles.messageCard, propria ? styles.ownMessage : styles.otherMessage]}
                                >
                                    <Text style={styles.sender}>
                                        {propria ? 'Você' : item.usuario_nome}
                                        {item.tipo === 'PROPOSTA' ? ' · Proposta' : ''}
                                    </Text>
                                    {item.tipo === 'PROPOSTA' && item.valor_proposto !== null && (
                                        <Text style={styles.proposalValue}>
                                            {formatarMoeda(item.valor_proposto)}
                                        </Text>
                                    )}
                                    {item.mensagem ? <Text style={styles.messageText}>{item.mensagem}</Text> : null}
                                    <Text style={styles.timestamp}>
                                        {new Date(item.data).toLocaleString('pt-BR')}
                                    </Text>
                                    {propria && conversaAberta && (
                                        <View style={styles.resendActions}>
                                            {confirmandoReenvio === item.id ? (
                                                <>
                                                    <Text style={styles.resendConfirmation}>
                                                        Reenviar este conteúdo?
                                                    </Text>
                                                    <TouchableOpacity
                                                        style={styles.resendButton}
                                                        disabled={enviando}
                                                        onPress={() => void reenviar(item)}
                                                        accessibilityRole="button"
                                                    >
                                                        <MaterialCommunityIcons name="send-outline" size={16} color="#B54708" />
                                                        <Text style={styles.resendText}>Confirmar reenvio</Text>
                                                    </TouchableOpacity>
                                                    <TouchableOpacity
                                                        style={styles.resendButton}
                                                        disabled={enviando}
                                                        onPress={() => setConfirmandoReenvio(null)}
                                                        accessibilityRole="button"
                                                    >
                                                        <Text style={styles.resendText}>Cancelar</Text>
                                                    </TouchableOpacity>
                                                </>
                                            ) : (
                                                <TouchableOpacity
                                                    style={styles.resendButton}
                                                    disabled={enviando}
                                                    onPress={() => setConfirmandoReenvio(item.id)}
                                                    accessibilityRole="button"
                                                    accessibilityLabel={`Reenviar registro ${item.id}`}
                                                >
                                                    <MaterialCommunityIcons name="send-outline" size={16} color="#B54708" />
                                                    <Text style={styles.resendText}>Reenviar</Text>
                                                </TouchableOpacity>
                                            )}
                                        </View>
                                    )}
                                </View>
                            );
                        })}
                    </ScrollView>

                    {!conversaAberta ? (
                        <View style={styles.closedConversation}>
                            <Text style={styles.closedConversationText}>
                                Esta negociação foi encerrada. O histórico continua disponível para consulta.
                            </Text>
                        </View>
                    ) : (
                        <View style={styles.composer}>
                        <View style={styles.typeButtons}>
                            {([
                                ['MENSAGEM', 'Mensagem'],
                                ['PROPOSTA', 'Proposta'],
                            ] as const).map(([opcao, label]) => {
                                const selecionado = tipo === opcao;
                                return (
                                    <TouchableOpacity
                                        key={opcao}
                                        style={[styles.typeButton, selecionado && styles.typeButtonSelected]}
                                        onPress={() => setTipo(opcao)}
                                        disabled={enviando}
                                        accessibilityRole="button"
                                        accessibilityState={{ selected: selecionado }}
                                    >
                                        <Text style={[styles.typeButtonText, selecionado && styles.typeButtonTextSelected]}>
                                            {label}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                        {tipo === 'PROPOSTA' && (
                            <View style={styles.inputGroup}>
                                <Text style={styles.label}>Valor proposto (R$)</Text>
                                <TextInput
                                    value={valorProposto}
                                    onChangeText={setValorProposto}
                                    style={[styles.input, valorPropostoInvalido && styles.inputError]}
                                    placeholder="0,00"
                                    keyboardType="decimal-pad"
                                    returnKeyType="next"
                                    accessibilityLabel="Valor da proposta"
                                    editable={!enviando}
                                />
                                <Text style={[styles.helperText, valorPropostoInvalido && styles.helperError]}>
                                    {valorPropostoInvalido
                                        ? 'Informe um valor positivo.'
                                        : 'Use até duas casas decimais.'}
                                </Text>
                            </View>
                        )}
                        <View style={styles.inputGroup}>
                            <Text style={styles.label}>
                                {tipo === 'PROPOSTA' ? 'Mensagem (opcional)' : 'Mensagem'}
                            </Text>
                            <TextInput
                                value={texto}
                                onChangeText={setTexto}
                                style={[styles.input, styles.messageInput]}
                                placeholder={tipo === 'PROPOSTA' ? 'Inclua um comentário' : 'Escreva sua mensagem'}
                                multiline
                                maxLength={500}
                                returnKeyType="default"
                                accessibilityLabel="Texto da mensagem ou proposta"
                                editable={!enviando}
                            />
                        </View>
                        {erroEnvio && <Text style={styles.errorText} accessibilityRole="alert">{erroEnvio}</Text>}
                        {confirmacaoEnvio && (
                            <Text
                                style={styles.successText}
                                accessibilityRole="text"
                                accessibilityLiveRegion="polite"
                            >
                                {confirmacaoEnvio}
                            </Text>
                        )}
                        <TouchableOpacity
                            style={[styles.sendButton, enviando && styles.disabledButton]}
                            onPress={() => void enviar()}
                            disabled={enviando}
                            accessibilityRole="button"
                        >
                            {enviando ? (
                                <ActivityIndicator color="#FFFFFF" />
                            ) : (
                                <Text style={styles.sendButtonText}>
                                    {tipo === 'PROPOSTA' ? 'Enviar proposta' : 'Enviar mensagem'}
                                </Text>
                            )}
                        </TouchableOpacity>
                        </View>
                    )}
                </>
            )}
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: '#F5F7FA',
        flex: 1,
    },
    keyboardView: {
        flex: 1,
    },
    header: {
        alignItems: 'center',
        flexDirection: 'row',
        gap: 12,
        padding: 16,
    },
    backButton: {
        alignItems: 'center',
        height: 44,
        justifyContent: 'center',
        width: 44,
    },
    headerCopy: {
        flex: 1,
    },
    title: {
        color: '#1F3D4A',
        fontSize: 20,
        fontWeight: '700',
    },
    subtitle: {
        color: '#6B7280',
        fontSize: 13,
        marginTop: 2,
    },
    refreshButton: {
        alignItems: 'center',
        height: 44,
        justifyContent: 'center',
        width: 44,
    },
    messageList: {
        flexGrow: 1,
        gap: 10,
        padding: 16,
        paddingBottom: 32,
    },
    messageCard: {
        borderRadius: 14,
        borderWidth: 1,
        maxWidth: '94%',
        padding: 14,
    },
    ownMessage: {
        alignSelf: 'flex-end',
        backgroundColor: '#FFF1E8',
        borderColor: '#F4C7A8',
    },
    otherMessage: {
        alignSelf: 'flex-start',
        backgroundColor: '#FFFFFF',
        borderColor: '#E5E7EB',
    },
    sender: {
        color: '#1F3D4A',
        fontSize: 13,
        fontWeight: '700',
    },
    proposalValue: {
        color: '#B54708',
        fontSize: 19,
        fontWeight: '700',
        marginTop: 8,
    },
    messageText: {
        color: '#374151',
        lineHeight: 21,
        marginTop: 6,
        maxWidth: 520,
    },
    timestamp: {
        color: '#6B7280',
        fontSize: 11,
        marginTop: 8,
    },
    resendButton: {
        alignItems: 'center',
        alignSelf: 'flex-start',
        flexDirection: 'row',
        gap: 5,
        marginTop: 8,
        minHeight: 32,
    },
    resendActions: {
        alignItems: 'flex-start',
        marginTop: 6,
    },
    resendConfirmation: {
        color: '#6B7280',
        fontSize: 12,
        marginTop: 6,
    },
    resendText: {
        color: '#B54708',
        fontSize: 12,
        fontWeight: '700',
    },
    composer: {
        backgroundColor: '#FFFFFF',
        borderTopColor: '#E5E7EB',
        borderTopWidth: 1,
        gap: 12,
        padding: 16,
    },
    typeButtons: {
        flexDirection: 'row',
        gap: 8,
    },
    typeButton: {
        alignItems: 'center',
        borderColor: '#D1D5DB',
        borderRadius: 18,
        borderWidth: 1,
        justifyContent: 'center',
        minHeight: 36,
        paddingHorizontal: 16,
    },
    typeButtonSelected: {
        backgroundColor: '#1F3D4A',
        borderColor: '#1F3D4A',
    },
    typeButtonText: {
        color: '#1F3D4A',
        fontSize: 13,
    },
    typeButtonTextSelected: {
        color: '#FFFFFF',
        fontWeight: '700',
    },
    inputGroup: {
        gap: 6,
    },
    label: {
        color: '#1F3D4A',
        fontSize: 13,
        fontWeight: '600',
    },
    input: {
        backgroundColor: '#FFFFFF',
        borderColor: '#D1D5DB',
        borderRadius: 10,
        borderWidth: 1,
        color: '#1F3D4A',
        minHeight: 44,
        paddingHorizontal: 12,
    },
    inputError: {
        borderColor: '#B42318',
    },
    helperText: {
        color: '#6B7280',
        fontSize: 12,
        marginTop: 2,
    },
    helperError: {
        color: '#B42318',
    },
    messageInput: {
        maxHeight: 96,
        minHeight: 56,
        paddingTop: 10,
        textAlignVertical: 'top',
    },
    sendButton: {
        alignItems: 'center',
        backgroundColor: '#E85D04',
        borderRadius: 10,
        justifyContent: 'center',
        minHeight: 46,
    },
    sendButtonText: {
        color: '#FFFFFF',
        fontWeight: '700',
    },
    disabledButton: {
        opacity: 0.6,
    },
    state: {
        alignItems: 'center',
        flex: 1,
        justifyContent: 'center',
        padding: 24,
    },
    stateText: {
        color: '#6B7280',
        lineHeight: 21,
        marginTop: 10,
        textAlign: 'center',
    },
    errorText: {
        color: '#B42318',
        lineHeight: 20,
        textAlign: 'center',
    },
    successText: {
        color: '#067647',
        fontSize: 13,
        textAlign: 'center',
    },
    secondaryButton: {
        alignItems: 'center',
        borderColor: '#E85D04',
        borderRadius: 10,
        borderWidth: 1,
        justifyContent: 'center',
        marginTop: 16,
        minHeight: 44,
        paddingHorizontal: 16,
    },
    secondaryButtonText: {
        color: '#E85D04',
        fontWeight: '700',
    },
    closedConversation: {
        backgroundColor: '#FFFFFF',
        borderTopColor: '#E5E7EB',
        borderTopWidth: 1,
        padding: 16,
    },
    closedConversationText: {
        color: '#6B7280',
        lineHeight: 21,
        textAlign: 'center',
    },
    emptyState: {
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 180,
        padding: 20,
    },
    emptyTitle: {
        color: '#1F3D4A',
        fontSize: 17,
        fontWeight: '700',
        marginTop: 12,
    },
});
