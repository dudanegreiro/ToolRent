import { BottomNavBar, NavigationItem } from '@/shared/components';
import { useCategorias } from '@/features/ferramentas/hooks/useCategorias';
import { ferramentaHttp } from '@/features/ferramentas/api/ferramentaHttp';
import {
    exploreFerramentas,
    parsePriceFilter,
    validateExploreFilters,
    type ExploreFilters,
} from '@/features/ferramentas/domain/exploracao';
import type { Ferramenta } from '@/features/ferramentas/types';
import { useSession } from '@/features/auth/hooks/useSession';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Href, usePathname, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';

export default function Home() {
    const router = useRouter();
    const pathname = usePathname();
    const { session, loading: sessionLoading, logout } = useSession();
    const usuarioId = session?.usuarioId;
    const activeItem: NavigationItem = 'Explorar';
    const [menuVisible, setMenuVisible] = useState(false);
    const [userName, setUserName] = useState('USUÁRIO');
    const { categories, loading: categoriesLoading, error: categoriesError, retry: retryCategories } = useCategorias();
    const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
    const [showOnlyAvailable, setShowOnlyAvailable] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [city, setCity] = useState('');
    const [neighborhood, setNeighborhood] = useState('');
    const [minPrice, setMinPrice] = useState('');
    const [maxPrice, setMaxPrice] = useState('');
    const [sortOrder, setSortOrder] = useState<'padrao' | 'menor' | 'maior'>('padrao');
    const [priceRangeError, setPriceRangeError] = useState<string | null>(null);
    const [loggingOut, setLoggingOut] = useState(false);
    const [exploreTools, setExploreTools] = useState<Ferramenta[]>([]);
    const [exploreLoading, setExploreLoading] = useState(false);
    const [exploreError, setExploreError] = useState<string | null>(null);

    useEffect(() => {
        if (sessionLoading) {
            return;
        }

        if (!session?.usuarioId) {
            router.replace('/login');
            return;
        }

        setUserName((session.nome ?? 'USUÁRIO').trim() || 'USUÁRIO');
    }, [router, session, sessionLoading]);

    useEffect(() => {
        if (
            selectedCategoryId !== null
            && !categoriesLoading
            && !categoriesError
            && !categories.some((category) => category.id === selectedCategoryId)
        ) {
            setSelectedCategoryId(null);
        }
    }, [categories, categoriesLoading, categoriesError, selectedCategoryId]);

    useEffect(() => {
        if (activeItem !== 'Explorar') {
            return;
        }

        const loadExploreTools = async () => {
            setExploreLoading(true);
            setExploreError(null);

            try {
                const filters: ExploreFilters = {
                    searchText: searchTerm,
                    categoryId: selectedCategoryId,
                    onlyAvailable: showOnlyAvailable,
                    minPrice: parsePriceFilter(minPrice),
                    maxPrice: parsePriceFilter(maxPrice),
                    sortOrder,
                    city,
                    neighborhood,
                };
                validateExploreFilters(filters);

                const allTools = await ferramentaHttp.listar({
                    texto: filters.searchText,
                    categoria_id: filters.categoryId ?? undefined,
                    disponibilidade: filters.onlyAvailable,
                    preco_min: filters.minPrice ?? undefined,
                    preco_max: filters.maxPrice ?? undefined,
                    cidade: filters.city,
                    bairro: filters.neighborhood,
                    ordenar: filters.sortOrder,
                    excluir_usuario_id: usuarioId,
                });
                const filteredTools = exploreFerramentas(allTools, usuarioId ?? null, filters);

                setPriceRangeError(null);
                setExploreTools(filteredTools);
            } catch (error) {
                const message = error instanceof Error
                    ? error.message
                    : 'Não foi possível carregar os anúncios.';

                if (
                    message.includes('faixa')
                    || message.includes('preço')
                    || message.includes('categoria')
                    || message.includes('ordenação')
                    || message.includes('Cidade')
                    || message.includes('busca')
                ) {
                    setPriceRangeError(message);
                    setExploreTools([]);
                } else {
                    setExploreError(message);
                }
            } finally {
                setExploreLoading(false);
            }
        };

        void loadExploreTools();
    }, [
        activeItem,
        usuarioId,
        selectedCategoryId,
        showOnlyAvailable,
        searchTerm,
        city,
        neighborhood,
        minPrice,
        maxPrice,
        sortOrder,
    ]);

    const handleNavigation = (item: NavigationItem) => {
        if (item === 'Anunciar') {
            router.push({
                pathname: '/anuncio',
                params: { usuarioId },
            } as Href);
            return;
        }

        if (item === 'Meus anúncios') {
            router.push({
                pathname: '/meus-anuncios',
                params: { usuarioId },
            } as Href);
            return;
        }

        if (item === 'Aluguéis') {
            router.push('/alugueis' as Href);
            return;
        }

        if (item === 'Perfil') {
            if (pathname !== '/perfil') {
                router.push('/perfil' as Href);
            }
            return;
        }

        if (pathname !== '/home') {
            router.replace('/home');
        }
    };

    const handleOpenSettings = () => {
        setMenuVisible(false);
        Alert.alert('Configurações', 'Ajustes do perfil e preferências serão implementados em breve.');
    };

    const clearFilters = () => {
        setSelectedCategoryId(null);
        setShowOnlyAvailable(false);
        setSearchTerm('');
        setCity('');
        setNeighborhood('');
        setMinPrice('');
        setMaxPrice('');
        setSortOrder('padrao');
        setPriceRangeError(null);
    };

    const handleLogout = async () => {
        setMenuVisible(false);
        setLoggingOut(true);

        try {
            await logout();
            if (typeof router.dismissAll === 'function') {
                router.dismissAll();
            }
            router.replace('/login');
        } catch (error) {
            Alert.alert(
                'Erro ao sair',
                error instanceof Error ? error.message : 'Não foi possível encerrar a sessão.',
            );
        } finally {
            setLoggingOut(false);
        }
    };

    const getSafeImageUrl = (url?: string) => {
        if (!url || url.startsWith('blob:') || !url.startsWith('http')) {
            return null;
        }

        return url;
    };

    const openToolDetails = (tool: Ferramenta) => {
        const validFotos = (tool.fotos ?? [])
            .map((foto) => getSafeImageUrl(foto.url))
            .filter((url): url is string => Boolean(url));

        router.push({
            pathname: '/ferramenta-detalhes',
            params: {
                id: String(tool.id),
                nome: tool.nome,
                marca: tool.marca,
                modelo: tool.modelo,
                estado_conservacao: tool.estado_conservacao,
                descricao: tool.descricao,
                itens_inclusos: tool.itens_inclusos ?? '',
                preco_diaria: String(tool.preco_diaria),
                preco_semanal: String(tool.preco_semanal),
                periodo_minimo: String(tool.periodo_minimo),
                exige_caucao: String(tool.exige_caucao),
                politica_cancelamento: tool.politica_cancelamento,
                entrega: String(tool.entrega),
                disponibilidade: String(tool.disponibilidade),
                status_aprovacao: tool.status_aprovacao,
                categoria_id: String(tool.categoria_id),
                usuario_id: String(tool.usuario_id),
                fotos: JSON.stringify(validFotos),
            },
        } as Href);
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.content}>
                <View style={styles.header}>
                    <View>
                        <Text style={styles.greeting}>OLÁ, {userName.toUpperCase()}</Text>
                        <Text style={styles.title}>O que você precisa hoje?</Text>
                    </View>

                    <View style={styles.headerActions}>
                        <TouchableOpacity
                            style={styles.logo}
                            onPress={() => setMenuVisible((value) => !value)}
                            activeOpacity={0.8}
                            accessibilityLabel="Abrir configurações"
                        >
                            <MaterialCommunityIcons name="wrench-outline" size={20} color="#FFFFFF" />
                        </TouchableOpacity>

                        {menuVisible && (
                            <View style={styles.menuCard}>
                                <TouchableOpacity
                                    style={styles.menuItem}
                                    onPress={handleOpenSettings}
                                    activeOpacity={0.8}
                                >
                                    <MaterialCommunityIcons name="cog-outline" size={18} color="#1F3D4A" />
                                    <Text style={styles.menuItemText}>Configurações</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={[styles.menuItem, styles.menuItemDanger, loggingOut && styles.menuItemDisabled]}
                                    onPress={handleLogout}
                                    activeOpacity={0.8}
                                    disabled={loggingOut}
                                >
                                    {loggingOut ? (
                                        <ActivityIndicator size="small" color="#B42318" />
                                    ) : (
                                        <MaterialCommunityIcons name="logout" size={18} color="#B42318" />
                                    )}
                                    <Text style={[styles.menuItemText, styles.menuItemTextDanger]}>
                                        {loggingOut ? 'Saindo...' : 'Sair'}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>
                </View>

                    <ScrollView
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={styles.exploreScrollContent}
                    >
                        <View style={styles.filterBox}>
                            <View style={styles.searchPlaceholder}>
                                <MaterialCommunityIcons name="magnify" size={22} color="#6B7280" />
                                <TextInput
                                    value={searchTerm}
                                    onChangeText={setSearchTerm}
                                    placeholder="Buscar ferramentas"
                                    placeholderTextColor="#8A8A8A"
                                    style={styles.searchInput}
                                    autoCapitalize="none"
                                    autoCorrect={false}
                                />
                            </View>

                            <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={styles.filterRow}
                            >
                                <TouchableOpacity
                                    style={[styles.filterChip, selectedCategoryId === null && styles.filterChipActive]}
                                    onPress={() => setSelectedCategoryId(null)}
                                >
                                    <Text style={[styles.filterChipText, selectedCategoryId === null && styles.filterChipTextActive]}>Todas</Text>
                                </TouchableOpacity>

                                {categoriesLoading ? (
                                    <View style={styles.categoryFeedback}>
                                        <ActivityIndicator size="small" color="#E85D04" />
                                        <Text style={styles.categoryFeedbackText}>Carregando categorias...</Text>
                                    </View>
                                ) : categoriesError ? (
                                    <TouchableOpacity
                                        style={styles.categoryRetry}
                                        onPress={retryCategories}
                                        activeOpacity={0.8}
                                    >
                                        <MaterialCommunityIcons name="refresh" size={16} color="#E85D04" />
                                        <Text style={styles.categoryRetryText}>Tentar novamente</Text>
                                    </TouchableOpacity>
                                ) : categories.length === 0 ? (
                                    <View style={styles.categoryFeedback}>
                                        <MaterialCommunityIcons name="shape-outline" size={18} color="#6B7280" />
                                        <Text style={styles.categoryFeedbackText}>Nenhuma categoria disponível</Text>
                                    </View>
                                ) : null}

                                {categories.map((category) => (
                                    <TouchableOpacity
                                        key={category.id}
                                        style={[styles.filterChip, selectedCategoryId === category.id && styles.filterChipActive]}
                                        onPress={() => setSelectedCategoryId(category.id)}
                                    >
                                        <Text style={[styles.filterChipText, selectedCategoryId === category.id && styles.filterChipTextActive]}>{category.nome}</Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>

                            <View style={styles.priceFiltersRow}>
                                <View style={styles.priceInputWrap}>
                                    <Text style={styles.fieldLabel}>Cidade</Text>
                                    <TextInput
                                        value={city}
                                        onChangeText={setCity}
                                        placeholder="Ex.: Palmas"
                                        style={styles.priceInput}
                                        autoCapitalize="words"
                                    />
                                </View>

                                <View style={styles.priceInputWrap}>
                                    <Text style={styles.fieldLabel}>Bairro</Text>
                                    <TextInput
                                        value={neighborhood}
                                        onChangeText={setNeighborhood}
                                        placeholder="Ex.: Centro"
                                        style={styles.priceInput}
                                        autoCapitalize="words"
                                    />
                                </View>
                            </View>

                            <View style={styles.priceFiltersRow}>
                                <View style={styles.priceInputWrap}>
                                    <Text style={styles.fieldLabel}>Min.</Text>
                                    <TextInput
                                        value={minPrice}
                                        onChangeText={setMinPrice}
                                        placeholder="0"
                                        keyboardType="numeric"
                                        style={styles.priceInput}
                                    />
                                </View>

                                <View style={styles.priceInputWrap}>
                                    <Text style={styles.fieldLabel}>Máx.</Text>
                                    <TextInput
                                        value={maxPrice}
                                        onChangeText={setMaxPrice}
                                        placeholder="500"
                                        keyboardType="numeric"
                                        style={styles.priceInput}
                                    />
                                </View>
                            </View>

                            <View style={styles.optionsRow}>
                                <TouchableOpacity
                                    style={[styles.toggleButton, showOnlyAvailable && styles.toggleButtonActive]}
                                    onPress={() => setShowOnlyAvailable((value) => !value)}
                                >
                                    <MaterialCommunityIcons
                                        name={showOnlyAvailable ? 'checkbox-marked' : 'checkbox-blank-outline'}
                                        size={18}
                                        color={showOnlyAvailable ? '#FFFFFF' : '#E85D04'}
                                    />
                                    <Text style={[styles.toggleButtonText, showOnlyAvailable && styles.toggleButtonTextActive]}>
                                        Apenas disponíveis
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={styles.clearButton}
                                    onPress={clearFilters}
                                >
                                    <Text style={styles.clearButtonText}>Limpar filtros</Text>
                                </TouchableOpacity>
                            </View>

                            <View style={styles.sortRow}>
                                {[
                                    { key: 'padrao', label: 'Padrão' },
                                    { key: 'menor', label: 'Menor preço' },
                                    { key: 'maior', label: 'Maior preço' },
                                ].map((option) => (
                                    <TouchableOpacity
                                        key={option.key}
                                        style={[styles.sortChip, sortOrder === option.key && styles.sortChipActive]}
                                        onPress={() => setSortOrder(option.key as 'padrao' | 'menor' | 'maior')}
                                    >
                                        <Text style={[styles.sortChipText, sortOrder === option.key && styles.sortChipTextActive]}>{option.label}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </View>

                        {priceRangeError ? (
                            <View style={styles.inlineWarning}>
                                <MaterialCommunityIcons name="alert-circle-outline" size={18} color="#B42318" />
                                <Text style={styles.inlineWarningText}>{priceRangeError}</Text>
                            </View>
                        ) : null}

                        {exploreLoading ? (
                            <View style={styles.centeredBox}>
                                <ActivityIndicator size="large" color="#E85D04" />
                                <Text style={styles.centeredText}>Carregando anúncios...</Text>
                            </View>
                        ) : exploreError ? (
                            <View style={styles.centeredBox}>
                                <MaterialCommunityIcons name="alert-circle-outline" size={38} color="#E85D04" />
                                <Text style={styles.emptyTitle}>Não foi possível carregar</Text>
                                <Text style={styles.emptySubtitle}>{exploreError}</Text>
                            </View>
                        ) : exploreTools.length === 0 ? (
                            <View style={styles.emptyState}>
                                <MaterialCommunityIcons name="tools" size={54} color="#E85D04" />
                                <Text style={styles.emptyTitle}>
                                    {searchTerm || city || neighborhood || selectedCategoryId !== null || showOnlyAvailable || minPrice || maxPrice
                                        ? 'Nenhum anúncio encontrado com os filtros atuais.'
                                        : 'Ainda não há anúncios de outros usuários'}
                                </Text>
                                <Text style={styles.emptySubtitle}>
                                    {searchTerm || city || neighborhood || selectedCategoryId !== null || showOnlyAvailable || minPrice || maxPrice
                                        ? 'Tente limpar filtros ou ajustar a faixa de preço.'
                                        : 'Quando alguém publicar uma ferramenta, ela aparecerá aqui.'}
                                </Text>
                            </View>
                        ) : (
                            <View style={styles.exploreList}>
                                <Text style={styles.resultsSummary}>{exploreTools.length} anúncio{exploreTools.length === 1 ? '' : 's'} encontrado{exploreTools.length === 1 ? '' : 's'}</Text>
                                {exploreTools.map((tool) => {
                                    const cover = (tool.fotos ?? [])
                                        .map((foto) => getSafeImageUrl(foto.url))
                                        .find((url): url is string => Boolean(url));
                                    const categoryName = categories.find((category) => category.id === tool.categoria_id)?.nome ?? 'Categoria';

                                    return (
                                        <TouchableOpacity
                                            key={tool.id}
                                            style={styles.toolCard}
                                            activeOpacity={0.9}
                                            onPress={() => openToolDetails(tool)}
                                        >
                                            {cover ? (
                                                <Image source={{ uri: cover }} style={styles.toolImage} resizeMode="cover" />
                                            ) : (
                                                <View style={[styles.toolImage, styles.placeholderImage]}>
                                                    <MaterialCommunityIcons name="wrench-outline" size={30} color="#E85D04" />
                                                </View>
                                            )}

                                            <View style={styles.toolBody}>
                                                <Text style={styles.toolTitle}>{tool.nome}</Text>
                                                <Text style={styles.toolMeta}>{tool.marca} • {tool.modelo}</Text>
                                                <Text style={styles.toolPrice}>R$ {Number(tool.preco_diaria).toFixed(2)}/dia</Text>
                                                <View style={styles.badgeRow}>
                                                    <Text style={styles.badge}>{tool.disponibilidade ? 'Disponível' : 'Indisponível'}</Text>
                                                    <Text style={styles.badgeSecondary}>{categoryName}</Text>
                                                </View>
                                            </View>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        )}
                    </ScrollView>
            </View>

            <BottomNavBar
                activeItem={activeItem}
                onItemPress={handleNavigation}
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F5F7FA',
    },
    content: {
        flex: 1,
        paddingHorizontal: 24,
        paddingTop: 24,
        position: 'relative',
        zIndex: 1,
    },
    header: {
        alignItems: 'center',
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 28,
        position: 'relative',
        zIndex: 10,
    },
    greeting: {
        color: '#E85D04',
        fontSize: 12,
        fontWeight: '700',
        letterSpacing: 1,
        marginBottom: 6,
    },
    title: {
        color: '#1F3D4A',
        fontSize: 24,
        fontWeight: 'bold',
    },
    headerActions: {
        position: 'relative',
        zIndex: 30,
    },
    logo: {
        alignItems: 'center',
        backgroundColor: '#E85D04',
        borderRadius: 10,
        height: 44,
        justifyContent: 'center',
        width: 44,
    },
    menuCard: {
        backgroundColor: '#FFFFFF',
        borderColor: '#E5E7EB',
        borderRadius: 12,
        borderWidth: 1,
        boxShadow: '0px 4px 10px rgba(17, 24, 39, 0.12)',
        elevation: 20,
        paddingVertical: 8,
        position: 'absolute',
        right: 0,
        top: 54,
        width: 170,
        zIndex: 50,
    },
    menuItem: {
        alignItems: 'center',
        flexDirection: 'row',
        gap: 10,
        paddingHorizontal: 14,
        paddingVertical: 12,
    },
    menuItemDanger: {
        borderTopColor: '#F1F5F9',
        borderTopWidth: 1,
    },
    menuItemDisabled: {
        opacity: 0.7,
    },
    menuItemText: {
        color: '#1F3D4A',
        fontSize: 14,
        fontWeight: '600',
    },
    menuItemTextDanger: {
        color: '#B42318',
    },
    searchPlaceholder: {
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderColor: '#D5DCE3',
        borderRadius: 10,
        borderWidth: 1,
        flexDirection: 'row',
        height: 52,
        paddingHorizontal: 16,
        zIndex: 1,
    },
    searchInput: {
        color: '#1F3D4A',
        flex: 1,
        fontSize: 15,
        marginLeft: 10,
    },
    filterBox: {
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        marginBottom: 14,
        padding: 12,
    },
    filterRow: {
        gap: 8,
        marginTop: 12,
        paddingRight: 8,
    },
    categoryFeedback: {
        alignItems: 'center',
        flexDirection: 'row',
        gap: 6,
        paddingHorizontal: 4,
        paddingVertical: 8,
    },
    categoryFeedbackText: {
        color: '#6B7280',
        fontSize: 12,
        fontWeight: '600',
    },
    categoryRetry: {
        alignItems: 'center',
        borderColor: '#E85D04',
        borderRadius: 999,
        borderWidth: 1,
        flexDirection: 'row',
        gap: 5,
        paddingHorizontal: 12,
        paddingVertical: 8,
    },
    categoryRetryText: {
        color: '#E85D04',
        fontSize: 12,
        fontWeight: '700',
    },
    filterChip: {
        backgroundColor: '#F3F4F6',
        borderRadius: 999,
        marginRight: 8,
        paddingHorizontal: 12,
        paddingVertical: 8,
    },
    filterChipActive: {
        backgroundColor: '#E85D04',
    },
    filterChipText: {
        color: '#374151',
        fontSize: 12,
        fontWeight: '700',
    },
    filterChipTextActive: {
        color: '#FFFFFF',
    },
    priceFiltersRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 12,
    },
    priceInputWrap: {
        flex: 1,
    },
    fieldLabel: {
        color: '#475467',
        fontSize: 12,
        fontWeight: '600',
        marginBottom: 6,
    },
    priceInput: {
        backgroundColor: '#F9FAFB',
        borderColor: '#D5DCE3',
        borderRadius: 10,
        borderWidth: 1,
        color: '#1F3D4A',
        fontSize: 14,
        paddingHorizontal: 12,
        paddingVertical: 10,
    },
    optionsRow: {
        alignItems: 'center',
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 12,
    },
    toggleButton: {
        alignItems: 'center',
        backgroundColor: '#FFF4EC',
        borderColor: '#F7C7A4',
        borderRadius: 10,
        borderWidth: 1,
        flexDirection: 'row',
        justifyContent: 'center',
        paddingHorizontal: 12,
        paddingVertical: 10,
    },
    toggleButtonActive: {
        backgroundColor: '#E85D04',
        borderColor: '#E85D04',
    },
    toggleButtonText: {
        color: '#E85D04',
        fontSize: 13,
        fontWeight: '700',
        marginLeft: 8,
    },
    toggleButtonTextActive: {
        color: '#FFFFFF',
    },
    clearButton: {
        paddingHorizontal: 10,
        paddingVertical: 8,
    },
    clearButtonText: {
        color: '#475467',
        fontSize: 12,
        fontWeight: '700',
    },
    sortRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: 12,
    },
    sortChip: {
        backgroundColor: '#F3F4F6',
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 8,
    },
    sortChipActive: {
        backgroundColor: '#E85D04',
    },
    sortChipText: {
        color: '#475467',
        fontSize: 12,
        fontWeight: '700',
    },
    sortChipTextActive: {
        color: '#FFFFFF',
    },
    exploreSection: {
        flex: 1,
    },
    exploreScrollContent: {
        paddingBottom: 20,
    },
    exploreList: {
        paddingBottom: 20,
    },
    toolCard: {
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        marginBottom: 14,
        overflow: 'hidden',
        shadowColor: '#111827',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 6,
    },
    toolImage: {
        height: 150,
        width: '100%',
    },
    placeholderImage: {
        alignItems: 'center',
        backgroundColor: '#F8E9DF',
        justifyContent: 'center',
    },
    toolBody: {
        padding: 14,
    },
    toolTitle: {
        color: '#1F3D4A',
        fontSize: 18,
        fontWeight: '700',
    },
    toolMeta: {
        color: '#6B7280',
        fontSize: 13,
        marginTop: 4,
    },
    toolPrice: {
        color: '#E85D04',
        fontSize: 16,
        fontWeight: '700',
        marginTop: 10,
    },
    badgeRow: {
        alignItems: 'center',
        flexDirection: 'row',
        gap: 8,
        marginTop: 12,
    },
    badge: {
        backgroundColor: '#E7F7EE',
        borderRadius: 999,
        color: '#0F8A4C',
        fontSize: 11,
        fontWeight: '700',
        paddingHorizontal: 8,
        paddingVertical: 4,
    },
    badgeSecondary: {
        backgroundColor: '#EEF2FF',
        borderRadius: 999,
        color: '#4F46E5',
        fontSize: 11,
        fontWeight: '700',
        paddingHorizontal: 8,
        paddingVertical: 4,
    },
    centeredBox: {
        alignItems: 'center',
        flex: 1,
        justifyContent: 'center',
        paddingBottom: 20,
    },
    centeredText: {
        color: '#1F3D4A',
        fontSize: 14,
        fontWeight: '600',
        marginTop: 12,
    },
    inlineWarning: {
        alignItems: 'center',
        backgroundColor: '#FDECEC',
        borderColor: '#F1B2B2',
        borderRadius: 12,
        borderWidth: 1,
        flexDirection: 'row',
        marginBottom: 12,
        paddingHorizontal: 12,
        paddingVertical: 10,
    },
    inlineWarningText: {
        color: '#B42318',
        fontSize: 12,
        fontWeight: '600',
        marginLeft: 8,
    },
    resultsSummary: {
        color: '#475467',
        fontSize: 12,
        fontWeight: '700',
        marginBottom: 12,
    },
    emptyState: {
        alignItems: 'center',
        flex: 1,
        justifyContent: 'center',
        paddingBottom: 48,
    },
    emptyTitle: {
        color: '#1F3D4A',
        fontSize: 20,
        fontWeight: '700',
        marginTop: 18,
        textAlign: 'center',
    },
    emptySubtitle: {
        color: '#6B7280',
        fontSize: 16,
        lineHeight: 23,
        marginTop: 8,
        maxWidth: 290,
        textAlign: 'center',
    },
});
