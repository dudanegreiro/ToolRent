import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import {
    ActivityIndicator,
    Animated,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import type { Categoria } from '@/features/ferramentas/types';
import type { ExploreFilters } from '@/features/ferramentas/domain/exploracao';

type Props = {
    categories: Categoria[];
    categoriesLoading: boolean;
    categoriesError: string | null;
    retryCategories: () => void;
    selectedCategoryId: number | null;
    onSelectCategory: (id: number | null) => void;
    minPrice: string;
    maxPrice: string;
    onMinPriceChange: (value: string) => void;
    onMaxPriceChange: (value: string) => void;
    onlyAvailable: boolean;
    onToggleAvailability: () => void;
    sortOrder: ExploreFilters['sortOrder'];
    onSortOrderChange: (value: ExploreFilters['sortOrder']) => void;
    activeFilterCount: number;
    visible: boolean;
    mobile: boolean;
    onToggle: () => void;
    onClose: () => void;
    onClear: () => void;
};

const SORT_OPTIONS: { key: ExploreFilters['sortOrder']; label: string }[] = [
    { key: 'padrao', label: 'Recomendados' },
    { key: 'menor', label: 'Menor preço' },
    { key: 'maior', label: 'Maior preço' },
];

export default function ExplorationFilters(props: Props) {
    const animation = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (props.visible && !props.mobile) {
            animation.setValue(0);
            Animated.timing(animation, {
                toValue: 1,
                duration: 180,
                useNativeDriver: false,
            }).start();
        }
    }, [animation, props.mobile, props.visible]);

    const panelContents = (
        <>
            <View style={styles.panelHeading}>
                <View>
                    <Text style={styles.panelTitle}>Filtros</Text>
                    <Text style={styles.panelSubtitle}>Refine sua busca por ferramentas</Text>
                </View>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Fechar filtros"
                    onPress={props.onClose}
                    hitSlop={10}
                    style={styles.closeButton}
                >
                    <MaterialCommunityIcons name="close" size={22} color="#64727A" />
                </Pressable>
            </View>

            <ScrollView
                style={props.mobile ? styles.mobileFields : undefined}
                contentContainerStyle={styles.fields}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Categorias</Text>
                    {props.categoriesLoading ? (
                        <View style={styles.feedback}>
                            <ActivityIndicator size="small" color="#D9510B" />
                            <Text style={styles.feedbackText}>Carregando categorias...</Text>
                        </View>
                    ) : props.categoriesError ? (
                        <Pressable onPress={props.retryCategories} style={styles.retryButton}>
                            <MaterialCommunityIcons name="refresh" size={17} color="#D9510B" />
                            <Text style={styles.retryText}>Tentar novamente</Text>
                        </Pressable>
                    ) : (
                        <View style={styles.categoryGrid}>
                            <Pressable
                                onPress={() => props.onSelectCategory(null)}
                                style={[styles.chip, props.selectedCategoryId === null && styles.chipSelected]}
                            >
                                <Text style={[
                                    styles.chipText,
                                    props.selectedCategoryId === null && styles.chipTextSelected,
                                ]}>Todas</Text>
                            </Pressable>
                            {props.categories.map((category) => {
                                const selected = props.selectedCategoryId === category.id;
                                return (
                                    <Pressable
                                        key={category.id}
                                        onPress={() => props.onSelectCategory(category.id)}
                                        style={[styles.chip, selected && styles.chipSelected]}
                                    >
                                        <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                                            {category.nome}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </View>
                    )}
                </View>

                <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Preço por dia</Text>
                    <View style={styles.priceFields}>
                        <View style={styles.priceField}>
                            <Text style={styles.priceLabel}>Mínimo</Text>
                            <TextInput
                                accessibilityLabel="Preço mínimo por dia"
                                value={props.minPrice}
                                onChangeText={props.onMinPriceChange}
                                keyboardType="decimal-pad"
                                placeholder="R$ 0"
                                placeholderTextColor="#9AA4AA"
                                style={styles.priceInput}
                            />
                        </View>
                        <View style={styles.priceSeparator} />
                        <View style={styles.priceField}>
                            <Text style={styles.priceLabel}>Máximo</Text>
                            <TextInput
                                accessibilityLabel="Preço máximo por dia"
                                value={props.maxPrice}
                                onChangeText={props.onMaxPriceChange}
                                keyboardType="decimal-pad"
                                placeholder="Sem limite"
                                placeholderTextColor="#9AA4AA"
                                style={styles.priceInput}
                            />
                        </View>
                    </View>
                </View>

                <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Disponibilidade</Text>
                    <Pressable
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: props.onlyAvailable }}
                        onPress={props.onToggleAvailability}
                        style={styles.availabilityOption}
                    >
                        <View style={[styles.checkbox, props.onlyAvailable && styles.checkboxSelected]}>
                            {props.onlyAvailable && (
                                <MaterialCommunityIcons name="check" size={14} color="#FFFFFF" />
                            )}
                        </View>
                        <Text style={styles.availabilityText}>Apenas ferramentas disponíveis</Text>
                    </Pressable>
                </View>

                <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Ordenar por</Text>
                    <View style={styles.sortOptions}>
                        {SORT_OPTIONS.map((option) => {
                            const selected = props.sortOrder === option.key;
                            return (
                                <Pressable
                                    key={option.key}
                                    onPress={() => props.onSortOrderChange(option.key)}
                                    style={[styles.sortOption, selected && styles.sortOptionSelected]}
                                >
                                    <Text style={[
                                        styles.sortOptionText,
                                        selected && styles.sortOptionTextSelected,
                                    ]}>{option.label}</Text>
                                </Pressable>
                            );
                        })}
                    </View>
                </View>
            </ScrollView>

            <View style={styles.panelFooter}>
                <Pressable onPress={props.onClear} style={styles.clearButton}>
                    <Text style={styles.clearButtonText}>Limpar filtros</Text>
                </Pressable>
                <Pressable onPress={props.onClose} style={styles.applyButton}>
                    <Text style={styles.applyButtonText}>Ver anúncios</Text>
                </Pressable>
            </View>
        </>
    );

    return (
        <View style={styles.root}>
            <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: props.visible }}
                onPress={props.onToggle}
                style={({ pressed }) => [styles.trigger, pressed && styles.triggerPressed]}
            >
                <MaterialCommunityIcons name="tune-variant" size={19} color="#1F3D4A" />
                <Text style={styles.triggerText}>Filtros</Text>
                {props.activeFilterCount > 0 && (
                    <View style={styles.filterCount}>
                        <Text style={styles.filterCountText}>{props.activeFilterCount}</Text>
                    </View>
                )}
                <MaterialCommunityIcons
                    name={props.visible ? 'chevron-up' : 'chevron-down'}
                    size={19}
                    color="#65737A"
                />
            </Pressable>

            {props.mobile ? (
                <Modal
                    visible={props.visible}
                    transparent
                    animationType="fade"
                    onRequestClose={props.onClose}
                >
                    <View style={styles.modalBackdrop}>
                        <View style={styles.mobilePanel}>{panelContents}</View>
                    </View>
                </Modal>
            ) : props.visible ? (
                <Animated.View
                    style={[
                        styles.desktopPanel,
                        {
                            opacity: animation,
                            transform: [{
                                translateY: animation.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: [-8, 0],
                                }),
                            }],
                        },
                    ]}
                >
                    {panelContents}
                </Animated.View>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        alignSelf: 'flex-start',
        position: 'relative',
        zIndex: 5,
    },
    trigger: {
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderColor: '#DDE3E5',
        borderRadius: 12,
        borderWidth: 1,
        flexDirection: 'row',
        gap: 8,
        minHeight: 46,
        paddingHorizontal: 15,
    },
    triggerPressed: {
        backgroundColor: '#F6F8F8',
    },
    triggerText: {
        color: '#263D46',
        fontSize: 14,
        fontWeight: '700',
    },
    filterCount: {
        alignItems: 'center',
        backgroundColor: '#E95C13',
        borderRadius: 10,
        height: 19,
        justifyContent: 'center',
        minWidth: 19,
        paddingHorizontal: 4,
    },
    filterCountText: {
        color: '#FFFFFF',
        fontSize: 11,
        fontWeight: '700',
    },
    desktopPanel: {
        backgroundColor: '#FFFFFF',
        borderColor: '#E0E5E7',
        borderRadius: 16,
        borderWidth: 1,
        boxShadow: '0px 8px 20px rgba(28, 50, 59, 0.14)',
        elevation: 18,
        maxHeight: 560,
        padding: 20,
        position: 'absolute',
        right: 0,
        top: 54,
        width: 440,
        zIndex: 40,
    },
    panelHeading: {
        alignItems: 'center',
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingBottom: 15,
    },
    panelTitle: {
        color: '#233942',
        fontSize: 18,
        fontWeight: '800',
    },
    panelSubtitle: {
        color: '#78848A',
        fontSize: 12,
        marginTop: 3,
    },
    closeButton: {
        alignItems: 'center',
        height: 34,
        justifyContent: 'center',
        width: 34,
    },
    mobileFields: {
        flexGrow: 0,
        flexShrink: 1,
        height: '55%',
        maxHeight: '60%',
        minHeight: 120,
    },
    fields: {
        gap: 18,
        paddingBottom: 4,
    },
    fieldGroup: {
        gap: 9,
    },
    fieldLabel: {
        color: '#354A52',
        fontSize: 13,
        fontWeight: '700',
    },
    categoryGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    chip: {
        backgroundColor: '#F5F7F7',
        borderColor: '#E5E9EA',
        borderRadius: 20,
        borderWidth: 1,
        paddingHorizontal: 12,
        paddingVertical: 8,
    },
    chipSelected: {
        backgroundColor: '#1F3D4A',
        borderColor: '#1F3D4A',
    },
    chipText: {
        color: '#5E6B71',
        fontSize: 12,
        fontWeight: '600',
    },
    chipTextSelected: {
        color: '#FFFFFF',
    },
    feedback: {
        alignItems: 'center',
        flexDirection: 'row',
        gap: 8,
        paddingVertical: 8,
    },
    feedbackText: {
        color: '#758188',
        fontSize: 12,
    },
    retryButton: {
        alignItems: 'center',
        alignSelf: 'flex-start',
        flexDirection: 'row',
        gap: 5,
        paddingVertical: 6,
    },
    retryText: {
        color: '#D9510B',
        fontSize: 12,
        fontWeight: '700',
    },
    priceFields: {
        alignItems: 'center',
        flexDirection: 'row',
        gap: 12,
    },
    priceField: {
        backgroundColor: '#FBFCFC',
        borderColor: '#E0E5E7',
        borderRadius: 10,
        borderWidth: 1,
        flex: 1,
        paddingHorizontal: 12,
        paddingVertical: 8,
    },
    priceLabel: {
        color: '#77848A',
        fontSize: 10,
        fontWeight: '600',
    },
    priceInput: {
        color: '#263D46',
        fontSize: 14,
        minHeight: 27,
        padding: 0,
    },
    priceSeparator: {
        backgroundColor: '#CCD4D7',
        height: 1,
        width: 12,
    },
    availabilityOption: {
        alignItems: 'center',
        flexDirection: 'row',
        gap: 9,
        minHeight: 34,
    },
    checkbox: {
        alignItems: 'center',
        borderColor: '#A8B3B7',
        borderRadius: 5,
        borderWidth: 1.5,
        height: 20,
        justifyContent: 'center',
        width: 20,
    },
    checkboxSelected: {
        backgroundColor: '#D9510B',
        borderColor: '#D9510B',
    },
    availabilityText: {
        color: '#56656B',
        fontSize: 13,
    },
    sortOptions: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    sortOption: {
        backgroundColor: '#F5F7F7',
        borderColor: '#E4E8E9',
        borderRadius: 9,
        borderWidth: 1,
        paddingHorizontal: 12,
        paddingVertical: 9,
    },
    sortOptionSelected: {
        backgroundColor: '#FFF2EA',
        borderColor: '#F0B89D',
    },
    sortOptionText: {
        color: '#65737A',
        fontSize: 12,
        fontWeight: '600',
    },
    sortOptionTextSelected: {
        color: '#B84D18',
    },
    panelFooter: {
        borderTopColor: '#EDF0F1',
        borderTopWidth: 1,
        flexDirection: 'row',
        gap: 12,
        justifyContent: 'space-between',
        marginTop: 17,
        paddingTop: 14,
    },
    clearButton: {
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 43,
        paddingHorizontal: 8,
    },
    clearButtonText: {
        color: '#56666D',
        fontSize: 13,
        fontWeight: '700',
    },
    applyButton: {
        alignItems: 'center',
        backgroundColor: '#E95C13',
        borderRadius: 10,
        flex: 1,
        justifyContent: 'center',
        minHeight: 43,
    },
    applyButtonText: {
        color: '#FFFFFF',
        fontSize: 13,
        fontWeight: '700',
    },
    modalBackdrop: {
        backgroundColor: 'rgba(17, 29, 34, 0.48)',
        flex: 1,
        justifyContent: 'flex-end',
    },
    mobilePanel: {
        backgroundColor: '#FFFFFF',
        borderTopLeftRadius: 22,
        borderTopRightRadius: 22,
        flexDirection: 'column',
        height: '86%',
        maxHeight: '88%',
        overflow: 'hidden',
        paddingBottom: 28,
        paddingHorizontal: 20,
        paddingTop: 22,
    },
});
