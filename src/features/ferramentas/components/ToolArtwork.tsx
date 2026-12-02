import { useState } from 'react';
import { Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import type { Ferramenta } from '@/features/ferramentas/types';

const toolPhotos = {
    workshop: require('../../../../assets/images/tools/tools-workshop.jpg'),
    drill: require('../../../../assets/images/tools/drill.jpg'),
    circularSaw: require('../../../../assets/images/tools/circular-saw.jpg'),
    cementMixer: require('../../../../assets/images/tools/cement-mixer.jpg'),
    jackhammer: require('../../../../assets/images/tools/jackhammer-close.jpg'),
    ladder: require('../../../../assets/images/tools/ladder-cropped.jpg'),
    wheelbarrow: require('../../../../assets/images/tools/wheelbarrow.jpg'),
    brushCutter: require('../../../../assets/images/tools/brush-cutter.jpg'),
    lawnMower: require('../../../../assets/images/tools/lawn-mower.jpg'),
    chainsaw: require('../../../../assets/images/tools/chainsaw.jpg'),
    paintRoller: require('../../../../assets/images/tools/paint-roller.jpg'),
    airCompressor: require('../../../../assets/images/tools/air-compressor.jpg'),
    socketSet: require('../../../../assets/images/tools/socket-set.webp'),
    hydraulicJacks: require('../../../../assets/images/tools/hydraulic-jacks.jpg'),
};

function getDefaultPhoto(tool: Pick<Ferramenta, 'nome'>, categoryName: string): ImageSourcePropType {
    const text = `${tool.nome} ${categoryName}`.toLocaleLowerCase('pt-BR');

    if (/motosserra|chainsaw/.test(text)) return toolPhotos.chainsaw;
    if (/roçadeira|brush.?cutter/.test(text)) return toolPhotos.brushCutter;
    if (/cortador|grama|jardinagem|lawn mower/.test(text)) return toolPhotos.lawnMower;
    if (/martelete|demolidor|jackhammer|demolição/.test(text)) return toolPhotos.jackhammer;
    if (/betoneira|misturador de concreto|cement mixer/.test(text)) return toolPhotos.cementMixer;
    if (/escada|ladder/.test(text)) return toolPhotos.ladder;
    if (/carrinho de mão|wheelbarrow/.test(text)) return toolPhotos.wheelbarrow;
    if (/serra|saw/.test(text)) return toolPhotos.circularSaw;
    if (/compressor|pistola de pintura|air compressor/.test(text)) return toolPhotos.airCompressor;
    if (/rolo|pincel|pintura|paint roller/.test(text)) return toolPhotos.paintRoller;
    if (/automotiv|macaco hidráulico|carregador de bateria|hydraulic jack/.test(text)) {
        return toolPhotos.hydraulicJacks;
    }
    if (/soquete|torque|jogo de chaves/.test(text)) return toolPhotos.socketSet;
    if (/furadeira|parafusadeira|esmerilhadeira|lixadeira|drill|sander/.test(text)) {
        return toolPhotos.drill;
    }

    return toolPhotos.workshop;
}

type ToolArtworkProps = {
    tool: Pick<Ferramenta, 'nome' | 'fotos'>;
    categoryName: string;
    showCategory?: boolean;
    showIllustrativeBadge?: boolean;
};

export default function ToolArtwork({
    tool,
    categoryName,
    showCategory = true,
    showIllustrativeBadge = true,
}: ToolArtworkProps) {
    const photoUrl = tool.fotos?.find((photo) => (
        photo.url.startsWith('http') && !photo.url.startsWith('blob:')
    ))?.url;
    const [failedPhotoUrl, setFailedPhotoUrl] = useState<string | null>(null);
    const workingPhotoUrl = photoUrl && photoUrl !== failedPhotoUrl ? photoUrl : null;

    return (
        <View style={styles.container}>
            <Image
                source={workingPhotoUrl ? { uri: workingPhotoUrl } : getDefaultPhoto(tool, categoryName)}
                style={[StyleSheet.absoluteFill, styles.image]}
                resizeMode="cover"
                onError={workingPhotoUrl ? () => setFailedPhotoUrl(workingPhotoUrl) : undefined}
                accessibilityLabel={workingPhotoUrl
                    ? `Foto de ${tool.nome}`
                    : `Imagem ilustrativa de ${tool.nome}`}
            />
            <View pointerEvents="none" style={styles.photoOverlay} />
            {showCategory && categoryName ? (
                <View style={styles.categoryPill}>
                    <Text style={styles.categoryText}>{categoryName}</Text>
                </View>
            ) : null}
            {!workingPhotoUrl && showIllustrativeBadge && (
                <Text style={styles.illustrativeBadge}>Imagem ilustrativa</Text>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: '#EEF1F2',
        flex: 1,
        overflow: 'hidden',
        position: 'relative',
        width: '100%',
    },
    image: {
        height: '100%',
        width: '100%',
    },
    photoOverlay: {
        ...StyleSheet.absoluteFill,
        backgroundColor: 'rgba(20, 35, 41, 0.06)',
    },
    categoryPill: {
        backgroundColor: 'rgba(255,255,255,0.94)',
        borderRadius: 20,
        left: 12,
        maxWidth: '75%',
        paddingHorizontal: 10,
        paddingVertical: 6,
        position: 'absolute',
        top: 12,
    },
    illustrativeBadge: {
        backgroundColor: 'rgba(25, 45, 54, 0.72)',
        borderRadius: 12,
        bottom: 12,
        color: '#FFFFFF',
        fontSize: 10,
        fontWeight: '700',
        left: 12,
        overflow: 'hidden',
        paddingHorizontal: 9,
        paddingVertical: 5,
        position: 'absolute',
    },
    categoryText: {
        color: '#33434B',
        fontSize: 11,
        fontWeight: '700',
        flexShrink: 1,
    },
});
