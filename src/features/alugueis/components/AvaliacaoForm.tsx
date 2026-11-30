import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

type AvaliacaoFormProps = {
    onSubmitted?: () => void;
};

export default function AvaliacaoForm({ onSubmitted }: AvaliacaoFormProps) {
    const [nota, setNota] = useState(0);
    const [comentario, setComentario] = useState('');
    const [erro, setErro] = useState<string | null>(null);
    const [enviado, setEnviado] = useState(false);

    const enviar = () => {
        if (nota === 0) {
            setErro('Escolha uma nota de 1 a 5 estrelas.');
            return;
        }

        setErro(null);
        setEnviado(true);
        onSubmitted?.();
    };

    if (enviado) {
        return (
            <View style={styles.successState} accessibilityRole="summary">
                <MaterialCommunityIcons name="check-circle" size={24} color="#216B45" />
                <View style={styles.successCopy}>
                    <Text style={styles.successTitle}>Avaliação registrada</Text>
                    <Text style={styles.successMessage}>Obrigado por compartilhar sua experiência.</Text>
                </View>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <View style={styles.heading}>
                <MaterialCommunityIcons name="star-outline" size={22} color="#B54708" />
                <View style={styles.headingCopy}>
                    <Text style={styles.title}>Avalie esta experiência</Text>
                    <Text style={styles.subtitle}>Sua opinião ajuda a comunidade ToolRent.</Text>
                </View>
            </View>

            <Text style={styles.label} accessibilityRole="text">Nota de 1 a 5 estrelas</Text>
            <View style={styles.stars} accessibilityRole="radiogroup" accessibilityLabel="Nota da avaliação">
                {[1, 2, 3, 4, 5].map((valor) => {
                    const selecionada = valor <= nota;
                    return (
                        <TouchableOpacity
                            key={valor}
                            style={styles.starButton}
                            onPress={() => { setNota(valor); setErro(null); }}
                            accessibilityRole="radio"
                            accessibilityLabel={`${valor} ${valor === 1 ? 'estrela' : 'estrelas'}`}
                            accessibilityState={{ selected: nota === valor }}
                        >
                            <MaterialCommunityIcons
                                name={selecionada ? 'star' : 'star-outline'}
                                size={32}
                                color={selecionada ? '#B54708' : '#7A8490'}
                            />
                        </TouchableOpacity>
                    );
                })}
            </View>
            <Text style={styles.selectedRating} accessibilityLiveRegion="polite">
                {nota === 0 ? 'Nenhuma nota selecionada' : `${nota} de 5 estrelas`}
            </Text>

            <Text style={styles.label} nativeID="comentario-avaliacao-label">Comentário (opcional)</Text>
            <TextInput
                value={comentario}
                onChangeText={setComentario}
                style={styles.input}
                placeholder="Conte como foi sua experiência"
                placeholderTextColor="#626B75"
                multiline
                maxLength={500}
                textAlignVertical="top"
                accessibilityLabel="Comentário da avaliação, opcional"
            />
            <Text style={styles.counter}>{comentario.length}/500</Text>

            {erro && <Text style={styles.error} accessibilityRole="alert">{erro}</Text>}
            <TouchableOpacity style={styles.submitButton} onPress={enviar} accessibilityRole="button">
                <Text style={styles.submitText}>Enviar avaliação</Text>
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: '#FAFBFC',
        borderColor: '#E5E7EB',
        borderRadius: 12,
        borderWidth: 1,
        marginTop: 16,
        padding: 14,
    },
    heading: {
        alignItems: 'center',
        flexDirection: 'row',
        gap: 8,
    },
    headingCopy: {
        flex: 1,
    },
    title: {
        color: '#1F3D4A',
        fontSize: 16,
        fontWeight: '700',
    },
    subtitle: {
        color: '#59636E',
        fontSize: 12,
        marginTop: 3,
    },
    label: {
        color: '#1F3D4A',
        fontSize: 13,
        fontWeight: '600',
        marginTop: 14,
    },
    stars: {
        flexDirection: 'row',
        gap: 4,
        marginTop: 4,
    },
    starButton: {
        alignItems: 'center',
        borderRadius: 8,
        justifyContent: 'center',
        minHeight: 48,
        minWidth: 48,
    },
    selectedRating: {
        color: '#59636E',
        fontSize: 12,
        marginTop: 2,
    },
    input: {
        backgroundColor: '#FFFFFF',
        borderColor: '#7A8490',
        borderRadius: 8,
        borderWidth: 1,
        color: '#1F3D4A',
        minHeight: 72,
        marginTop: 6,
        padding: 10,
    },
    counter: {
        color: '#626B75',
        fontSize: 11,
        marginTop: 3,
        textAlign: 'right',
    },
    error: {
        color: '#B42318',
        fontSize: 13,
        marginTop: 8,
    },
    submitButton: {
        alignItems: 'center',
        backgroundColor: '#1F3D4A',
        borderRadius: 8,
        justifyContent: 'center',
        marginTop: 12,
        minHeight: 48,
    },
    submitText: {
        color: '#FFFFFF',
        fontWeight: '700',
    },
    successState: {
        alignItems: 'center',
        backgroundColor: '#F1FAF5',
        borderColor: '#9BD3B2',
        borderRadius: 12,
        borderWidth: 1,
        flexDirection: 'row',
        gap: 10,
        marginTop: 16,
        padding: 14,
    },
    successCopy: {
        flex: 1,
    },
    successTitle: {
        color: '#216B45',
        fontSize: 15,
        fontWeight: '700',
    },
    successMessage: {
        color: '#4E755F',
        fontSize: 12,
        marginTop: 3,
    },
});
