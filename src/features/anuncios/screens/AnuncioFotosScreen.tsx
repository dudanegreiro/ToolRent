import { goBackOrHome } from '@/shared/navigation';
import {
    isFotoMimeType,
    MAX_TAMANHO_FOTO_BYTES,
} from '@/features/ferramentas/domain/fotoBlob';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
    Alert,
    Image,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';

type Photo = {
    id: number;
    uri: string;
};

export default function AnuncioFotos() {
    const router = useRouter();
    const params = useLocalSearchParams<{
        categoriaId?: string;
        categoriaNome?: string;
        usuarioId?: string;
        titulo?: string;
        marca?: string;
        modelo?: string;
        conservacao?: string;
        descricao?: string;
        itensInclusos?: string;
        capaUri?: string;
    }>();
    const [photos, setPhotos] = useState<Photo[]>([]);

    const addPhoto = async () => {
        if (photos.length >= 6) {
            return;
        }

        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

        if (!permission.granted) {
            Alert.alert('Permissão necessária', 'Permita o acesso às fotos para adicionar imagens.');
            return;
        }

        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            quality: 0.8,
        });

        if (!result.canceled) {
            const asset = result.assets[0];
            if (asset.type !== 'image' || asset.fileSize === 0) {
                Alert.alert('Imagem inválida', 'Selecione um arquivo de imagem válido.');
                return;
            }
            if (asset.fileSize !== undefined && asset.fileSize > MAX_TAMANHO_FOTO_BYTES) {
                Alert.alert('Foto muito grande', 'Cada foto deve ter no máximo 5 MB.');
                return;
            }
            if (
                asset.mimeType
                && !isFotoMimeType(asset.mimeType)
            ) {
                Alert.alert('Formato inválido', 'Use uma imagem JPEG, PNG, WebP ou GIF.');
                return;
            }

            setPhotos((currentPhotos) => [
                ...currentPhotos,
                {
                    id: Math.max(-1, ...currentPhotos.map((photo) => photo.id)) + 1,
                    uri: asset.uri,
                },
            ]);
        }
    };

    const movePhoto = (photoIndex: number, direction: -1 | 1) => {
        setPhotos((currentPhotos) => {
            const targetIndex = photoIndex + direction;
            if (targetIndex < 0 || targetIndex >= currentPhotos.length) {
                return currentPhotos;
            }

            const reordered = [...currentPhotos];
            [reordered[photoIndex], reordered[targetIndex]] = [reordered[targetIndex], reordered[photoIndex]];
            return reordered;
        });
    };

    const setCoverPhoto = (photoIndex: number) => {
        setPhotos((currentPhotos) => {
            if (photoIndex <= 0 || photoIndex >= currentPhotos.length) {
                return currentPhotos;
            }

            const reordered = [...currentPhotos];
            const [coverPhoto] = reordered.splice(photoIndex, 1);
            reordered.unshift(coverPhoto);
            return reordered;
        });
    };

    const removePhoto = (photoId: number) => {
        setPhotos((currentPhotos) => currentPhotos.filter((photo) => photo.id !== photoId));
    };

    const handleContinue = () => {
        if (photos.length === 0 || photos.some((photo) => !photo.uri.trim())) {
            Alert.alert('Adicione uma foto', 'Inclua pelo menos uma foto para continuar.');
            return;
        }

        router.push({
            pathname: '/anuncio-preco',
            params: {
                ...params,
                capaUri: photos[0].uri,
                fotos: photos.map((photo) => photo.uri).join('|'),
            },
        } as Href);
    };

    return (
        <SafeAreaView style={styles.container}>
            <ScrollView contentContainerStyle={styles.content}>
                <View style={styles.header}>
                    <TouchableOpacity
                        style={styles.backButton}
                        onPress={() => goBackOrHome(router, { usuarioId: params.usuarioId })}
                        activeOpacity={0.75}
                        accessibilityLabel="Voltar"
                    >
                        <MaterialCommunityIcons name="arrow-left" size={24} color="#1F3D4A" />
                    </TouchableOpacity>
                    <View style={styles.headerCopy}>
                        <Text style={styles.eyebrow}>NOVO ANÚNCIO</Text>
                        <Text style={styles.title}>Fotos da ferramenta</Text>
                    </View>
                    <View style={styles.stepBadge}>
                        <Text style={styles.stepText}>3/6</Text>
                    </View>
                </View>

                <View style={styles.progressRow}>
                    <View style={styles.completedProgress} />
                    <View style={styles.completedProgress} />
                    <View style={styles.activeProgress} />
                    <View style={styles.progress} />
                    <View style={styles.progress} />
                    <View style={styles.progress} />
                </View>

                <Text style={styles.instruction}>
                    Adicione até 6 fotos. A primeira será a capa do anúncio.
                </Text>

                <View style={styles.photoGrid}>
                    {photos.map((photo, index) => (
                        <View key={photo.id} style={styles.photoItem}>
                            <View style={styles.photoPreview}>
                                <Image source={{ uri: photo.uri }} style={styles.photo} />
                                {index === 0 && <Text style={styles.coverBadge}>Capa</Text>}
                            </View>
                            <View style={styles.photoActions}>
                                <View style={styles.photoActionRow}>
                                    <TouchableOpacity
                                        style={[styles.photoActionButton, index === 0 && styles.selectedActionButton]}
                                        onPress={() => movePhoto(index, -1)}
                                        disabled={index === 0}
                                        accessibilityLabel="Mover foto para cima"
                                        accessibilityRole="button"
                                    >
                                        <MaterialCommunityIcons name="arrow-up" size={18} color="#1F3D4A" />
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={styles.photoActionButton}
                                        onPress={() => movePhoto(index, 1)}
                                        disabled={index === photos.length - 1}
                                        accessibilityLabel="Mover foto para baixo"
                                        accessibilityRole="button"
                                    >
                                        <MaterialCommunityIcons name="arrow-down" size={18} color="#1F3D4A" />
                                    </TouchableOpacity>
                                </View>
                                <View style={styles.photoActionRow}>
                                    <TouchableOpacity
                                        style={[styles.photoActionButton, index === 0 && styles.selectedActionButton]}
                                        onPress={() => setCoverPhoto(index)}
                                        disabled={index === 0}
                                        accessibilityLabel="Definir como foto de capa"
                                        accessibilityRole="button"
                                    >
                                        <Text style={styles.photoActionText}>Capa</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={styles.photoActionButton}
                                        onPress={() => removePhoto(photo.id)}
                                        accessibilityLabel="Remover foto"
                                        accessibilityRole="button"
                                    >
                                        <MaterialCommunityIcons name="trash-can-outline" size={18} color="#B42318" />
                                    </TouchableOpacity>
                                </View>
                            </View>
                        </View>
                    ))}
                    {photos.length < 6 && (
                        <TouchableOpacity
                            style={styles.addPhotoButton}
                            onPress={() => void addPhoto()}
                            activeOpacity={0.8}
                            accessibilityLabel="Adicionar foto"
                            accessibilityRole="button"
                        >
                            <MaterialCommunityIcons name="camera-plus-outline" size={28} color="#E85D04" />
                            <Text style={styles.addPhotoText}>Adicionar foto</Text>
                        </TouchableOpacity>
                    )}
                </View>

                <View style={styles.tipsBox}>
                    <MaterialCommunityIcons name="lightbulb-outline" size={23} color="#E85D04" />
                    <View style={styles.tipsCopy}>
                        <Text style={styles.tipsTitle}>Boas práticas</Text>
                        <Text style={styles.tip}>• Fotografe em um local bem iluminado.</Text>
                        <Text style={styles.tip}>• Mostre a ferramenta por diferentes ângulos.</Text>
                        <Text style={styles.tip}>• Evite fotos tremidas ou com muitos objetos ao fundo.</Text>
                    </View>
                </View>

                <TouchableOpacity style={styles.continueButton} onPress={handleContinue} activeOpacity={0.8}>
                    <Text style={styles.continueButtonText}>CONTINUAR</Text>
                    <MaterialCommunityIcons name="arrow-right" size={20} color="#FFFFFF" />
                </TouchableOpacity>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: '#F5F7FA',
        flex: 1,
    },
    content: {
        paddingBottom: 32,
        paddingHorizontal: 24,
        paddingTop: 20,
    },
    header: {
        alignItems: 'center',
        flexDirection: 'row',
        marginBottom: 24,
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
        marginBottom: 6,
    },
    title: {
        color: '#1F3D4A',
        fontSize: 23,
        fontWeight: 'bold',
    },
    stepBadge: {
        alignItems: 'center',
        backgroundColor: '#FFF1E8',
        borderRadius: 16,
        height: 40,
        justifyContent: 'center',
        width: 40,
    },
    stepText: {
        color: '#E85D04',
        fontSize: 12,
        fontWeight: '700',
    },
    progressRow: {
        flexDirection: 'row',
        gap: 6,
        marginBottom: 28,
    },
    completedProgress: {
        backgroundColor: '#E85D04',
        borderRadius: 4,
        flex: 1,
        height: 5,
    },
    activeProgress: {
        backgroundColor: '#E85D04',
        borderRadius: 4,
        flex: 1,
        height: 5,
    },
    progress: {
        backgroundColor: '#D5DCE3',
        borderRadius: 4,
        flex: 1,
        height: 5,
    },
    instruction: {
        color: '#6B7280',
        fontSize: 15,
        marginBottom: 18,
    },
    photoGrid: {
        gap: 12,
    },
    photoItem: {
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderColor: '#D5DCE3',
        borderRadius: 12,
        borderWidth: 1,
        flexDirection: 'row',
        gap: 12,
        padding: 8,
    },
    photoPreview: {
        borderRadius: 8,
        height: 96,
        overflow: 'hidden',
        position: 'relative',
        width: 96,
    },
    photo: {
        height: '100%',
        width: '100%',
    },
    photoActions: {
        flex: 1,
        gap: 4,
        justifyContent: 'center',
    },
    photoActionRow: {
        flexDirection: 'row',
        gap: 6,
    },
    photoActionButton: {
        alignItems: 'center',
        borderColor: '#D5DCE3',
        borderRadius: 8,
        borderWidth: 1,
        flex: 1,
        justifyContent: 'center',
        minHeight: 44,
    },
    selectedActionButton: {
        backgroundColor: '#FFF1E8',
        borderColor: '#E85D04',
    },
    photoActionText: {
        color: '#E85D04',
        fontSize: 12,
        fontWeight: '700',
    },
    addPhotoButton: {
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderColor: '#E85D04',
        borderRadius: 12,
        borderStyle: 'dashed',
        borderWidth: 1,
        flexDirection: 'row',
        gap: 10,
        justifyContent: 'center',
        minHeight: 56,
    },
    addPhotoText: {
        color: '#E85D04',
        fontSize: 12,
        fontWeight: '700',
    },
    coverBadge: {
        backgroundColor: '#E85D04',
        borderBottomRightRadius: 8,
        color: '#FFFFFF',
        fontSize: 11,
        fontWeight: '700',
        left: 0,
        paddingHorizontal: 8,
        paddingVertical: 5,
        position: 'absolute',
        top: 0,
    },
    tipsBox: {
        backgroundColor: '#FFF1E8',
        borderRadius: 12,
        flexDirection: 'row',
        marginTop: 24,
        padding: 14,
    },
    tipsCopy: {
        flex: 1,
        marginLeft: 10,
    },
    tipsTitle: {
        color: '#1F3D4A',
        fontSize: 14,
        fontWeight: '700',
        marginBottom: 6,
    },
    tip: {
        color: '#6B7280',
        fontSize: 12,
        lineHeight: 19,
    },
    continueButton: {
        alignItems: 'center',
        backgroundColor: '#E85D04',
        borderRadius: 10,
        flexDirection: 'row',
        justifyContent: 'center',
        marginTop: 24,
        minHeight: 52,
    },
    continueButtonText: {
        color: '#FFFFFF',
        fontSize: 13,
        fontWeight: '700',
        marginRight: 10,
    },
});