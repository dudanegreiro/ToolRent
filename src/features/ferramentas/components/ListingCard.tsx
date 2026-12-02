import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import ToolArtwork from '@/features/ferramentas/components/ToolArtwork';
import type { Ferramenta } from '@/features/ferramentas/types';

type ListingCardProps = {
    tool: Ferramenta;
    categoryName: string;
    width: number | `${number}%`;
    isFavorite: boolean;
    isSavingFavorite: boolean;
    onOpen: () => void;
    onToggleFavorite: () => void;
};

export default function ListingCard({
    tool,
    categoryName,
    width,
    isFavorite,
    isSavingFavorite,
    onOpen,
    onToggleFavorite,
}: ListingCardProps) {
    const [hovered, setHovered] = useState(false);
    const location = [tool.bairro, tool.cidade].filter(Boolean).join(', ');
    const price = new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        maximumFractionDigits: 2,
    }).format(Number(tool.preco_diaria));

    return (
        <View style={[styles.card, { width }, hovered && styles.cardHovered]}>
            <View style={styles.cover}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Ver detalhes de ${tool.nome}`}
                    onPress={onOpen}
                    onHoverIn={() => setHovered(true)}
                    onHoverOut={() => setHovered(false)}
                    style={StyleSheet.absoluteFill}
                >
                    <ToolArtwork tool={tool} categoryName={categoryName} />
                </Pressable>

                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={isFavorite
                        ? `Remover ${tool.nome} dos favoritos`
                        : `Salvar ${tool.nome} nos favoritos`}
                    accessibilityState={{ selected: isFavorite, disabled: isSavingFavorite }}
                    disabled={isSavingFavorite}
                    onPress={onToggleFavorite}
                    style={({ pressed }) => [
                        styles.favoriteButton,
                        pressed && styles.favoritePressed,
                    ]}
                >
                    {isSavingFavorite ? (
                        <ActivityIndicator size="small" color="#E24848" />
                    ) : (
                        <MaterialCommunityIcons
                            name={isFavorite ? 'heart' : 'heart-outline'}
                            size={23}
                            color={isFavorite ? '#E24848' : '#26343A'}
                        />
                    )}
                </Pressable>
            </View>

            <View style={styles.body}>
                <View style={styles.titleRow}>
                    <Text style={styles.title}>{tool.nome}</Text>
                </View>
                <Text style={styles.brand}>
                    {[tool.marca, tool.modelo].filter(Boolean).join(' • ') || 'Ferramenta para alugar'}
                </Text>

                <View style={styles.priceRow}>
                    <Text style={styles.price}>{price}</Text>
                    <Text style={styles.priceUnit}>/ dia</Text>
                </View>

                <View style={styles.locationRow}>
                    <MaterialCommunityIcons name="map-marker-outline" size={16} color="#6B7780" />
                    <Text style={styles.location}>
                        {location || 'Localização não informada'}
                    </Text>
                </View>

                <View style={styles.metaRow}>
                    <Text style={styles.condition}>{tool.estado_conservacao || 'Usado'}</Text>
                    <View style={[
                        styles.availabilityDot,
                        { backgroundColor: tool.disponibilidade ? '#30865B' : '#89939A' },
                    ]} />
                    <Text style={styles.availability}>
                        {tool.disponibilidade ? 'Disponível' : 'Indisponível'}
                    </Text>
                </View>

                <Pressable
                    accessibilityRole="button"
                    onPress={onOpen}
                    style={({ pressed }) => [styles.detailsButton, pressed && styles.detailsButtonPressed]}
                >
                    <Text style={styles.detailsButtonText}>Ver detalhes</Text>
                    <MaterialCommunityIcons name="arrow-right" size={17} color="#FFFFFF" />
                </Pressable>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: '#FFFFFF',
        borderColor: '#E7EAEC',
        borderRadius: 18,
        borderWidth: 1,
        boxShadow: '0px 4px 12px rgba(25, 49, 59, 0.06)',
        marginBottom: 4,
        overflow: 'hidden',
        elevation: 2,
    },
    cardHovered: {
        borderColor: '#D5DEE1',
        boxShadow: '0px 10px 24px rgba(25, 49, 59, 0.14)',
        transform: [{ translateY: -3 }],
    },
    cover: {
        aspectRatio: 16 / 9,
        position: 'relative',
    },
    favoriteButton: {
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderRadius: 22,
        boxShadow: '0px 2px 6px rgba(29, 41, 48, 0.14)',
        elevation: 3,
        height: 42,
        justifyContent: 'center',
        position: 'absolute',
        right: 12,
        top: 12,
        width: 42,
    },
    favoritePressed: {
        transform: [{ scale: 0.94 }],
    },
    body: {
        paddingHorizontal: 17,
        paddingBottom: 17,
        paddingTop: 15,
    },
    titleRow: {
        minHeight: 44,
    },
    title: {
        color: '#1F333C',
        fontSize: 17,
        fontWeight: '700',
        lineHeight: 22,
    },
    brand: {
        color: '#758087',
        fontSize: 12,
        marginTop: 2,
    },
    priceRow: {
        alignItems: 'baseline',
        flexDirection: 'row',
        marginTop: 14,
    },
    price: {
        color: '#D9510B',
        fontSize: 21,
        fontWeight: '800',
    },
    priceUnit: {
        color: '#637078',
        fontSize: 12,
        marginLeft: 5,
    },
    locationRow: {
        alignItems: 'center',
        flexDirection: 'row',
        marginTop: 10,
    },
    location: {
        color: '#66737A',
        flex: 1,
        fontSize: 12,
        marginLeft: 4,
    },
    metaRow: {
        alignItems: 'center',
        flexDirection: 'row',
        marginTop: 11,
    },
    condition: {
        backgroundColor: '#F1F4F4',
        borderRadius: 6,
        color: '#53636A',
        fontSize: 11,
        fontWeight: '600',
        overflow: 'hidden',
        paddingHorizontal: 8,
        paddingVertical: 4,
        textTransform: 'capitalize',
    },
    availabilityDot: {
        borderRadius: 4,
        height: 7,
        marginLeft: 10,
        width: 7,
    },
    availability: {
        color: '#637078',
        fontSize: 11,
        marginLeft: 5,
    },
    detailsButton: {
        alignItems: 'center',
        backgroundColor: '#1F3D4A',
        borderRadius: 10,
        flexDirection: 'row',
        gap: 8,
        justifyContent: 'center',
        marginTop: 15,
        minHeight: 43,
    },
    detailsButtonPressed: {
        backgroundColor: '#2D5667',
    },
    detailsButtonText: {
        color: '#FFFFFF',
        fontSize: 13,
        fontWeight: '700',
    },
});
