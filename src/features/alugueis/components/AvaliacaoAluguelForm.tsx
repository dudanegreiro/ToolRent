import { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { aluguelHttp } from '@/features/alugueis/api/aluguelHttp';
import { avaliarAluguel, type AluguelResumo } from '@/features/alugueis/services/aluguelService';

type Props = {
    aluguel: AluguelResumo;
    onAvaliada: () => void;
};

export function AvaliacaoAluguelForm({ aluguel, onAvaliada }: Props) {
    const [nota, setNota] = useState(0);
    const [comentario, setComentario] = useState('');
    const [enviando, setEnviando] = useState(false);
    const [enviada, setEnviada] = useState(false);
    const [erro, setErro] = useState<string | null>(null);

    if (!aluguel.concluido) {
        return null;
    }

    if (aluguel.avaliado || enviada) {
        return (
            <View
                style={styles.feedback}
                accessibilityRole="summary"
                accessibilityLiveRegion="polite"
            >
                <Text style={styles.feedbackText}>
                    {enviada
                        ? 'Avaliação registrada. Obrigado por compartilhar sua experiência.'
                        : `${aluguel.ferramenta_nome}: este aluguel já foi avaliado.`}
                </Text>
            </View>
        );
    }

    const comentarioInvalido = comentario.trim().length > 500;
    const notaInvalida = !Number.isInteger(nota) || nota < 1 || nota > 5;

    const enviar = async () => {
        setErro(null);
        setEnviando(true);
        try {
            await avaliarAluguel(aluguelHttp, aluguel, { nota, comentario });
            setEnviada(true);
            onAvaliada();
        } catch (sendError) {
            setErro(sendError instanceof Error ? sendError.message : 'Não foi possível enviar a avaliação.');
        } finally {
            setEnviando(false);
        }
    };

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Avalie este aluguel</Text>
            <Text style={styles.toolName}>{aluguel.ferramenta_nome}</Text>
            <Text style={styles.label}>Nota (obrigatória)</Text>
            <View
                style={styles.rating}
                accessibilityRole="radiogroup"
                accessibilityLabel="Escolha uma nota de 1 a 5"
            >
                {[1, 2, 3, 4, 5].map((valor) => (
                    <TouchableOpacity
                        key={valor}
                        style={styles.starButton}
                        onPress={() => setNota(valor)}
                        accessibilityRole="radio"
                        accessibilityLabel={`${valor} ${valor === 1 ? 'estrela' : 'estrelas'}`}
                        accessibilityState={{ checked: nota === valor }}
                    >
                        <Text style={[styles.star, nota >= valor && styles.selectedStar]}>
                            {nota >= valor ? '★' : '☆'}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>
            <Text style={styles.label}>Comentário (opcional)</Text>
            <TextInput
                style={styles.input}
                value={comentario}
                onChangeText={setComentario}
                placeholder="Conte como foi a experiência"
                maxLength={501}
                multiline
                accessibilityLabel="Comentário da avaliação"
            />
            <Text style={[styles.counter, comentarioInvalido && styles.errorText]}>
                {comentario.trim().length}/500
            </Text>
            {erro ? <Text style={styles.errorText} accessibilityRole="alert">{erro}</Text> : null}
            <TouchableOpacity
                style={[styles.submitButton, (enviando || notaInvalida || comentarioInvalido) && styles.disabledButton]}
                onPress={() => void enviar()}
                disabled={enviando || notaInvalida || comentarioInvalido}
                accessibilityRole="button"
                accessibilityState={{ disabled: enviando || notaInvalida || comentarioInvalido }}
            >
                <Text style={styles.submitText}>{enviando ? 'Enviando...' : 'Enviar avaliação'}</Text>
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { backgroundColor: '#FFF8F1', borderRadius: 12, marginTop: 16, padding: 14 },
    title: { color: '#1F3D4A', fontSize: 16, fontWeight: '700' },
    toolName: { color: '#56636A', fontSize: 14, marginTop: 4 },
    label: { color: '#4B5563', fontSize: 13, fontWeight: '600', marginTop: 12 },
    rating: { flexDirection: 'row', marginTop: 4 },
    starButton: { alignItems: 'center', justifyContent: 'center', minHeight: 48, minWidth: 48 },
    star: { color: '#56636A', fontSize: 28 },
    selectedStar: { color: '#B54708' },
    input: { backgroundColor: '#FFFFFF', borderColor: '#D5DDE1', borderRadius: 8, borderWidth: 1, minHeight: 84, padding: 10, textAlignVertical: 'top' },
    counter: { alignSelf: 'flex-end', color: '#6B7280', fontSize: 12, marginTop: 4 },
    errorText: { color: '#B42318', fontSize: 13, marginTop: 8 },
    submitButton: { alignItems: 'center', backgroundColor: '#1F3D4A', borderRadius: 8, justifyContent: 'center', marginTop: 12, minHeight: 48 },
    disabledButton: { opacity: 0.5 },
    submitText: { color: '#FFFFFF', fontWeight: '700' },
    feedback: { backgroundColor: '#EAF6EE', borderRadius: 8, marginTop: 16, padding: 12 },
    feedbackText: { color: '#247A42', fontSize: 14, fontWeight: '600' },
});
