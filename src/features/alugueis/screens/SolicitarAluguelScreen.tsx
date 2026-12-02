import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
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
import { useSession } from '@/features/auth/useSession';
import { calcularValorAluguel, validarPeriodoAluguel } from '@/features/alugueis/domain/reserva';
import { solicitarAluguel } from '@/features/alugueis/services/aluguelService';
import { aluguelHttp } from '@/features/alugueis/api/aluguelHttp';
import { ferramentaHttp } from '@/features/ferramentas/api/ferramentaHttp';
import type { Ferramenta } from '@/features/ferramentas/types';
import { formatarMoeda } from '@/shared/formatacao';
import { goBackOrHome } from '@/shared/navigation';

type SubmitStatus = 'idle' | 'sending' | 'success' | 'error';
type FerramentaLoadResult = {
    id: number;
    attempt: number;
    ferramenta?: Ferramenta;
    error?: string;
};

export default function SolicitarAluguelScreen() {
    const router = useRouter();
    const { id } = useLocalSearchParams<{ id?: string }>();
    const { session } = useSession();
    const ferramentaId = Number(id);
    const hasValidToolId = Number.isSafeInteger(ferramentaId) && ferramentaId > 0;
    const [loadResult, setLoadResult] = useState<FerramentaLoadResult | null>(null);
    const [loadAttempt, setLoadAttempt] = useState(0);
    const [dataInicio, setDataInicio] = useState('');
    const [dataFim, setDataFim] = useState('');
    const [submitStatus, setSubmitStatus] = useState<SubmitStatus>('idle');
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [attemptedSubmit, setAttemptedSubmit] = useState(false);

    useEffect(() => {
        let isCurrentRequest = true;

        if (!hasValidToolId) {
            return () => {
                isCurrentRequest = false;
            };
        }

        ferramentaHttp.obter(ferramentaId)
            .then((result) => {
                if (isCurrentRequest) {
                    setLoadResult({ id: ferramentaId, attempt: loadAttempt, ferramenta: result });
                }
            })
            .catch((error: unknown) => {
                if (isCurrentRequest) {
                    setLoadResult({
                        id: ferramentaId,
                        attempt: loadAttempt,
                        error: error instanceof Error ? error.message : 'Não foi possível carregar a ferramenta.',
                    });
                }
            });

        return () => {
            isCurrentRequest = false;
        };
    }, [ferramentaId, hasValidToolId, loadAttempt]);

    const currentLoadResult = loadResult?.id === ferramentaId && loadResult.attempt === loadAttempt
        ? loadResult
        : null;
    const ferramenta = currentLoadResult?.ferramenta ?? null;
    const loading = hasValidToolId && currentLoadResult === null;
    const loadError = !hasValidToolId
        ? 'Endereço inválido. Abra a solicitação a partir de uma ferramenta.'
        : currentLoadResult?.error ?? null;
    const periodo = ferramenta
        ? validarPeriodoAluguel(dataInicio, dataFim, ferramenta.periodo_minimo)
        : null;
    const valorEstimado = ferramenta && periodo?.valido
        ? calcularValorAluguel(
            periodo.duracaoDias,
            Number(ferramenta.preco_diaria),
            Number(ferramenta.preco_semanal),
        )
        : null;
    const isOwner = Boolean(session?.usuarioId)
        && ferramenta !== null
        && String(session?.usuarioId) === String(ferramenta.usuario_id);
    const cannotRent = isOwner || ferramenta?.disponibilidade === false;

    const handleSubmit = async () => {
        setAttemptedSubmit(true);
        setSubmitError(null);

        if (!ferramenta || !periodo?.valido || cannotRent) {
            return;
        }

        setSubmitStatus('sending');
        try {
            await solicitarAluguel(aluguelHttp, {
                ferramenta_id: ferramenta.id,
                data_inicio: dataInicio,
                data_fim: dataFim,
            }, ferramenta.periodo_minimo);
            setSubmitStatus('success');
        } catch (error) {
            setSubmitStatus('error');
            setSubmitError(error instanceof Error ? error.message : 'Não foi possível enviar a solicitação.');
        }
    };

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={0}
        >
            <SafeAreaView style={styles.safeArea}>
                <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
                <View style={styles.header}>
                    <TouchableOpacity
                        style={styles.backButton}
                        onPress={() => goBackOrHome(router)}
                        accessibilityLabel="Voltar"
                    >
                        <MaterialCommunityIcons name="arrow-left" size={24} color="#1F3D4A" />
                    </TouchableOpacity>
                    <View style={styles.headerCopy}>
                        <Text style={styles.eyebrow}>RESERVA</Text>
                        <Text style={styles.title}>Solicitar aluguel</Text>
                    </View>
                </View>

                {loading ? (
                    <View style={styles.state}>
                        <ActivityIndicator size="large" color="#E85D04" />
                        <Text style={styles.stateText}>Carregando ferramenta...</Text>
                    </View>
                ) : loadError ? (
                    <View style={styles.state}>
                        <Text style={styles.errorText}>{loadError}</Text>
                        {hasValidToolId && (
                            <TouchableOpacity
                                style={styles.secondaryButton}
                                onPress={() => setLoadAttempt((attempt) => attempt + 1)}
                                accessibilityRole="button"
                            >
                                <Text style={styles.secondaryButtonText}>Tentar novamente</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                ) : ferramenta ? (
                    <View style={styles.card}>
                        <Text style={styles.toolName}>{ferramenta.nome}</Text>
                        <Text style={styles.priceHint}>
                            Diária {formatarMoeda(Number(ferramenta.preco_diaria))}
                            {ferramenta.preco_semanal > 0
                                ? ` · Semana ${formatarMoeda(Number(ferramenta.preco_semanal))}`
                                : ''}
                        </Text>

                        {cannotRent ? (
                            <Text style={styles.errorText}>
                                {isOwner
                                    ? 'Você não pode solicitar o aluguel do seu próprio anúncio.'
                                    : 'Esta ferramenta não está disponível para aluguel.'}
                            </Text>
                        ) : (
                            <>
                                <View style={styles.inputGroup}>
                                    <Text style={styles.label}>Data de início</Text>
                                    <TextInput
                                        value={dataInicio}
                                        onChangeText={setDataInicio}
                                        style={styles.input}
                                        placeholder="DD/MM/AAAA"
                                        keyboardType="numbers-and-punctuation"
                                        accessibilityLabel="Data de início do aluguel"
                                        editable={submitStatus !== 'sending' && submitStatus !== 'success'}
                                    />
                                </View>

                                <View style={styles.inputGroup}>
                                    <Text style={styles.label}>Data de devolução</Text>
                                    <TextInput
                                        value={dataFim}
                                        onChangeText={setDataFim}
                                        style={styles.input}
                                        placeholder="DD/MM/AAAA"
                                        keyboardType="numbers-and-punctuation"
                                        accessibilityLabel="Data de devolução do aluguel"
                                        editable={submitStatus !== 'sending' && submitStatus !== 'success'}
                                    />
                                    <Text style={styles.inputHint}>O dia da devolução não é contado como diária.</Text>
                                </View>

                                {periodo && (dataInicio.trim() || dataFim.trim() || attemptedSubmit) && !periodo.valido && (
                                    <Text style={styles.errorText} accessibilityRole="alert">
                                        {periodo.mensagem}
                                    </Text>
                                )}

                                {periodo?.valido && valorEstimado !== null && (
                                    <View style={styles.estimate}>
                                        <Text style={styles.estimateLabel}>
                                            Duração: {periodo.duracaoDias} {periodo.duracaoDias === 1 ? 'dia' : 'dias'}
                                        </Text>
                                        <Text style={styles.estimateValue}>{formatarMoeda(valorEstimado)}</Text>
                                        <Text style={styles.estimateHint}>Estimativa; o valor final será confirmado pelo servidor.</Text>
                                    </View>
                                )}

                                {submitStatus === 'success' && (
                                    <Text style={styles.successText} accessibilityRole="alert">
                                        Solicitação enviada com sucesso.
                                    </Text>
                                )}
                                {submitStatus === 'error' && submitError && (
                                    <Text style={styles.errorText} accessibilityRole="alert">{submitError}</Text>
                                )}

                                <TouchableOpacity
                                    style={[styles.submitButton, (submitStatus === 'sending' || submitStatus === 'success') && styles.disabledButton]}
                                    onPress={() => void handleSubmit()}
                                    disabled={submitStatus === 'sending' || submitStatus === 'success'}
                                    accessibilityRole="button"
                                >
                                    {submitStatus === 'sending' ? (
                                        <ActivityIndicator color="#FFFFFF" />
                                    ) : (
                                        <Text style={styles.submitButtonText}>
                                            {submitStatus === 'success' ? 'Solicitação enviada' : 'Enviar solicitação'}
                                        </Text>
                                    )}
                                </TouchableOpacity>
                            </>
                        )}
                    </View>
                ) : null}
                </ScrollView>
            </SafeAreaView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: '#F5F7FA',
        flex: 1,
    },
    safeArea: {
        flex: 1,
        width: '100%',
    },
    content: {
        padding: 20,
        paddingBottom: 36,
    },
    header: {
        alignItems: 'center',
        flexDirection: 'row',
        marginBottom: 20,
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
    },
    title: {
        color: '#1F3D4A',
        fontSize: 22,
        fontWeight: '700',
    },
    card: {
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        gap: 16,
        padding: 20,
    },
    toolName: {
        color: '#1F3D4A',
        fontSize: 20,
        fontWeight: '700',
    },
    priceHint: {
        color: '#6B7280',
        marginTop: -12,
    },
    inputGroup: {
        gap: 6,
    },
    label: {
        color: '#1F3D4A',
        fontSize: 14,
        fontWeight: '600',
    },
    input: {
        backgroundColor: '#FFFFFF',
        borderColor: '#D1D5DB',
        borderRadius: 10,
        borderWidth: 1,
        color: '#1F3D4A',
        minHeight: 48,
        paddingHorizontal: 12,
    },
    inputHint: {
        color: '#6B7280',
        fontSize: 12,
    },
    estimate: {
        backgroundColor: '#FFF1E8',
        borderRadius: 12,
        gap: 4,
        padding: 14,
    },
    estimateLabel: {
        color: '#374151',
        fontWeight: '600',
    },
    estimateValue: {
        color: '#1F3D4A',
        fontSize: 22,
        fontWeight: '700',
    },
    estimateHint: {
        color: '#6B7280',
        fontSize: 12,
    },
    submitButton: {
        alignItems: 'center',
        backgroundColor: '#E85D04',
        borderRadius: 12,
        justifyContent: 'center',
        minHeight: 48,
        paddingHorizontal: 16,
    },
    disabledButton: {
        opacity: 0.6,
    },
    submitButtonText: {
        color: '#FFFFFF',
        fontWeight: '700',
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
    state: {
        alignItems: 'center',
        padding: 32,
    },
    stateText: {
        color: '#1F3D4A',
        marginTop: 12,
    },
    errorText: {
        color: '#B42318',
        lineHeight: 20,
    },
    successText: {
        color: '#067647',
        lineHeight: 20,
    },
});
