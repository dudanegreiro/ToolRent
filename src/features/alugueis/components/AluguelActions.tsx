import { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { aluguelHttp } from '@/features/alugueis/api/aluguelHttp';
import { concluirAluguel, type AluguelResumo } from '@/features/alugueis/services/aluguelService';
import { AvaliacaoAluguelForm } from './AvaliacaoAluguelForm';

type Props = {
    aluguel: AluguelResumo;
    onAtualizado: () => void;
};

export function AluguelActions({ aluguel, onAtualizado }: Props) {
    const [concluidoLocal, setConcluidoLocal] = useState(false);
    const [concluindo, setConcluindo] = useState(false);
    const [erro, setErro] = useState<string | null>(null);
    const concluido = aluguel.concluido || concluidoLocal;

    const concluir = async () => {
        setErro(null);
        setConcluindo(true);
        try {
            await concluirAluguel(aluguelHttp, aluguel);
            setConcluidoLocal(true);
            onAtualizado();
        } catch (requestError) {
            setErro(requestError instanceof Error ? requestError.message : 'Não foi possível concluir o aluguel.');
        } finally {
            setConcluindo(false);
        }
    };

    if (concluido) {
        return (
            <AvaliacaoAluguelForm
                aluguel={{ ...aluguel, concluido: true }}
                onAvaliada={onAtualizado}
            />
        );
    }

    return (
        <View style={styles.container}>
            <Text style={styles.title}>{aluguel.ferramenta_nome}</Text>
            <Text style={styles.subtitle}>Confirme a conclusão</Text>
            <Text style={styles.description}>
                Depois da entrega e validação, qualquer participante pode concluir este aluguel.
            </Text>
            {erro ? <Text style={styles.error}>{erro}</Text> : null}
            <TouchableOpacity
                style={[styles.button, concluindo && styles.disabledButton]}
                onPress={() => void concluir()}
                disabled={concluindo}
                accessibilityRole="button"
            >
                <Text style={styles.buttonText}>
                    {concluindo ? 'Concluindo...' : 'Concluir aluguel'}
                </Text>
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { backgroundColor: '#FFFFFF', borderColor: '#D5DDE1', borderRadius: 12, borderWidth: 1, marginTop: 12, padding: 14 },
    title: { color: '#1F3D4A', fontSize: 15, fontWeight: '700' },
    subtitle: { color: '#1F3D4A', fontSize: 14, fontWeight: '600', marginTop: 4 },
    description: { color: '#56636A', fontSize: 13, lineHeight: 19, marginTop: 6 },
    error: { color: '#B42318', fontSize: 13, marginTop: 8 },
    button: { alignItems: 'center', backgroundColor: '#1F3D4A', borderRadius: 8, justifyContent: 'center', marginTop: 12, minHeight: 48 },
    disabledButton: { opacity: 0.5 },
    buttonText: { color: '#FFFFFF', fontWeight: '700' },
});
