import { useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { aluguelHttp } from '@/features/alugueis/api/aluguelHttp';
import {
    listarAcoesAluguel,
    transicionarAluguel,
    type AcaoAluguel,
    type AluguelResumo,
} from '@/features/alugueis/services/aluguelService';
import { AvaliacaoAluguelForm } from './AvaliacaoAluguelForm';

type Props = {
    aluguel: AluguelResumo;
    usuarioId: number;
    onAtualizado: () => void;
};

const rotulos: Record<AcaoAluguel, string> = {
    APROVAR: 'Aprovar solicitação',
    RECUSAR: 'Recusar solicitação',
    CANCELAR: 'Cancelar aluguel',
    CONCLUIR: 'Concluir aluguel',
};

export function AluguelActions({ aluguel, usuarioId, onAtualizado }: Props) {
    const [acaoEmAndamento, setAcaoEmAndamento] = useState<AcaoAluguel | null>(null);
    const [erro, setErro] = useState<string | null>(null);
    const acoes = listarAcoesAluguel(aluguel, usuarioId);

    const executar = async (acao: AcaoAluguel) => {
        setErro(null);
        setAcaoEmAndamento(acao);
        try {
            await transicionarAluguel(aluguelHttp, aluguel.id, acao);
            await onAtualizado();
        } catch (requestError) {
            setErro(requestError instanceof Error ? requestError.message : 'Não foi possível atualizar o aluguel.');
        } finally {
            setAcaoEmAndamento(null);
        }
    };

    const confirmar = (acao: AcaoAluguel) => {
        if (acao === 'CANCELAR') {
            Alert.alert(
                'Cancelar aluguel?',
                'Esta ação encerra o aluguel e não pode ser desfeita.',
                [
                    { text: 'Manter aluguel', style: 'cancel' },
                    { text: 'Cancelar aluguel', style: 'destructive', onPress: () => void executar(acao) },
                ],
            );
            return;
        }
        void executar(acao);
    };

    if (aluguel.status === 'CONCLUIDO') {
        return (
            <AvaliacaoAluguelForm
                aluguel={aluguel}
                onAvaliada={onAtualizado}
            />
        );
    }

    if (acoes.length === 0) {
        return null;
    }

    return (
        <View style={styles.container}>
            <Text style={styles.title}>{aluguel.ferramenta_nome}</Text>
            {erro ? <Text style={styles.error}>{erro}</Text> : null}
            <View style={styles.actions}>
                {acoes.map((acao) => (
                    <TouchableOpacity
                        key={acao}
                        style={[styles.button, acaoEmAndamento !== null && styles.disabledButton]}
                        onPress={() => confirmar(acao)}
                        disabled={acaoEmAndamento !== null}
                        accessibilityRole="button"
                    >
                        <Text style={styles.buttonText}>
                            {acaoEmAndamento === acao ? 'Atualizando...' : rotulos[acao]}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { backgroundColor: '#FFFFFF', borderColor: '#D5DDE1', borderRadius: 12, borderWidth: 1, marginTop: 12, padding: 14 },
    title: { color: '#1F3D4A', fontSize: 15, fontWeight: '700' },
    error: { color: '#B42318', fontSize: 13, marginTop: 8 },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
    button: { alignItems: 'center', backgroundColor: '#1F3D4A', borderRadius: 8, justifyContent: 'center', minHeight: 48, paddingHorizontal: 12 },
    disabledButton: { opacity: 0.5 },
    buttonText: { color: '#FFFFFF', fontWeight: '700' },
});
