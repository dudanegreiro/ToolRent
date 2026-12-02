import { BottomNavBar, type NavigationItem } from '@/shared/components';
import { useCategorias } from '@/features/ferramentas/hooks/useCategorias';
import { favoritoHttp } from '@/features/ferramentas/api/favoritoHttp';
import { ferramentaHttp } from '@/features/ferramentas/api/ferramentaHttp';
import ExplorationFilters from '@/features/ferramentas/components/ExplorationFilters';
import ListingCard from '@/features/ferramentas/components/ListingCard';
import {
    exploreFerramentas,
    parsePriceFilter,
    validateExploreFilters,
    type ExploreFilters,
} from '@/features/ferramentas/domain/exploracao';
import type { Ferramenta } from '@/features/ferramentas/types';
import { useSession } from '@/features/auth/useSession';
import { isSessionExpired } from '@/shared/sessionPolicy';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Href, useLocalSearchParams, usePathname, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Pressable,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    useWindowDimensions,
    View,
} from 'react-native';

export default function Home() {
    const router = useRouter();
    const pathname = usePathname();
    const { favoriteId } = useLocalSearchParams<{ favoriteId?: string | string[] }>();
    const { session, logout, requestAuthentication } = useSession();
    const hasActiveSession = Boolean(session && !isSessionExpired(session.expiresAt));
    const usuarioId = session?.usuarioId;
    const activeItem: NavigationItem = 'Explorar';
    const { width: viewportWidth } = useWindowDimensions();
    const mobileFilters = viewportWidth < 700;
    const columns = viewportWidth >= 1040 ? 3 : viewportWidth >= 700 ? 2 : 1;
    const cardGap = 18;
    const contentWidth = Math.min(viewportWidth, 1440) - 44;
    const cardWidth = (contentWidth - (cardGap * (columns - 1))) / columns;
    const [menuVisible, setMenuVisible] = useState(false);
    const [filtersVisible, setFiltersVisible] = useState(false);
    const [userName, setUserName] = useState('VISITANTE');
    const { categories, loading: categoriesLoading, error: categoriesError, retry: retryCategories } = useCategorias();
    const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
    const [showOnlyAvailable, setShowOnlyAvailable] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [minPrice, setMinPrice] = useState('');
    const [maxPrice, setMaxPrice] = useState('');
    const [sortOrder, setSortOrder] = useState<ExploreFilters['sortOrder']>('padrao');
    const [priceRangeError, setPriceRangeError] = useState<string | null>(null);
    const [loggingOut, setLoggingOut] = useState(false);
    const [exploreTools, setExploreTools] = useState<Ferramenta[]>([]);
    const [exploreLoading, setExploreLoading] = useState(false);
    const [exploreError, setExploreError] = useState<string | null>(null);
    const [favoriteIds, setFavoriteIds] = useState<Set<number>>(new Set());
    const [savingFavoriteIds, setSavingFavoriteIds] = useState<Set<number>>(new Set());
    const [favoritesLoaded, setFavoritesLoaded] = useState(false);
    const processedFavoriteIntent = useRef<string | null>(null);

    useEffect(() => {
        setUserName((session?.nome ?? 'VISITANTE').trim() || 'VISITANTE');
    }, [session?.nome]);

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
        let active = true;

        if (!hasActiveSession) {
            setFavoriteIds(new Set());
            setFavoritesLoaded(false);
            return () => {
                active = false;
            };
        }

        setFavoritesLoaded(false);
        favoritoHttp.listar()
            .then((favorites) => {
                if (active) {
                    setFavoriteIds(new Set(favorites.map((favorite) => favorite.ferramenta_id)));
                }
            })
            .catch((error: unknown) => {
                if (active) {
                    Alert.alert(
                        'Favoritos indisponíveis',
                        error instanceof Error ? error.message : 'Não foi possível carregar seus favoritos.',
                    );
                }
            })
            .finally(() => {
                if (active) {
                    setFavoritesLoaded(true);
                }
            });

        return () => {
            active = false;
        };
    }, [hasActiveSession, session?.token]);

    useEffect(() => {
        if (activeItem !== 'Explorar') {
            return;
        }

        let active = true;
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
                };
                validateExploreFilters(filters);

                const allTools = await ferramentaHttp.listar({
                    texto: filters.searchText,
                    categoria_id: filters.categoryId ?? undefined,
                    disponibilidade: filters.onlyAvailable,
                    preco_min: filters.minPrice ?? undefined,
                    preco_max: filters.maxPrice ?? undefined,
                    ordenar: filters.sortOrder,
                    excluir_usuario_id: usuarioId,
                });
                const filteredTools = exploreFerramentas(allTools, usuarioId ?? null, filters);

                if (active) {
                    setPriceRangeError(null);
                    setExploreTools(filteredTools);
                }
            } catch (error) {
                const message = error instanceof Error
                    ? error.message
                    : 'Não foi possível carregar os anúncios.';

                if (!active) {
                    return;
                }

                if (
                    message.includes('faixa')
                    || message.includes('preço')
                    || message.includes('categoria')
                    || message.includes('ordenação')
                ) {
                    setPriceRangeError(message);
                    setExploreTools([]);
                } else {
                    setExploreError(message);
                }
            } finally {
                if (active) {
                    setExploreLoading(false);
                }
            }
        };

        void loadExploreTools();
        return () => {
            active = false;
        };
    }, [usuarioId, selectedCategoryId, showOnlyAvailable, searchTerm, minPrice, maxPrice, sortOrder]);

    const requestedFavoriteId = Array.isArray(favoriteId) ? favoriteId[0] : favoriteId;
    useEffect(() => {
        if (
            !requestedFavoriteId
            || !hasActiveSession
            || !favoritesLoaded
            || processedFavoriteIntent.current === requestedFavoriteId
        ) {
            return;
        }

        const toolId = Number(requestedFavoriteId);
        processedFavoriteIntent.current = requestedFavoriteId;
        if (!Number.isSafeInteger(toolId) || toolId <= 0) {
            router.replace('/home');
            return;
        }

        let active = true;
        setSavingFavoriteIds((current) => new Set(current).add(toolId));
        const saveRequestedFavorite = async () => {
            try {
                if (!favoriteIds.has(toolId)) {
                    await favoritoHttp.adicionar(toolId);
                }
                if (active) {
                    setFavoriteIds((current) => new Set(current).add(toolId));
                }
            } catch (error) {
                if (active) {
                    Alert.alert(
                        'Não foi possível salvar',
                        error instanceof Error ? error.message : 'Tente novamente em instantes.',
                    );
                }
            } finally {
                if (active) {
                    setSavingFavoriteIds((current) => {
                        const next = new Set(current);
                        next.delete(toolId);
                        return next;
                    });
                    router.replace('/home');
                }
            }
        };

        void saveRequestedFavorite();
        return () => {
            active = false;
        };
    }, [favoriteIds, favoritesLoaded, hasActiveSession, requestedFavoriteId, router]);

    const handleNavigation = (item: NavigationItem) => {
        if (item === 'Anunciar') {
            if (!hasActiveSession) {
                requestAuthentication(pathname);
                return;
            }
            router.push({
                pathname: '/anuncio',
                params: { usuarioId },
            } as Href);
            return;
        }

        if (item === 'Meus anúncios') {
            if (!hasActiveSession) {
                requestAuthentication(pathname);
                return;
            }
            router.push({
                pathname: '/meus-anuncios',
                params: { usuarioId },
            } as Href);
            return;
        }

        if (item === 'Aluguéis') {
            if (!hasActiveSession) {
                requestAuthentication(pathname);
                return;
            }
            router.push('/alugueis' as Href);
            return;
        }

        if (pathname !== '/home') {
            router.replace('/home');
        }
    };

    const handleOpenProfile = () => {
        setMenuVisible(false);
        if (!hasActiveSession) {
            requestAuthentication('/perfil');
            return;
        }
        router.push('/perfil' as Href);
    };

    const clearFilters = () => {
        setSelectedCategoryId(null);
        setShowOnlyAvailable(false);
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
            router.replace('/home');
        } catch (error) {
            Alert.alert(
                'Erro ao sair',
                error instanceof Error ? error.message : 'Não foi possível encerrar a sessão.',
            );
        } finally {
            setLoggingOut(false);
        }
    };

    const openToolDetails = (tool: Ferramenta) => {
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
                categoria_nome: categories.find((category) => category.id === tool.categoria_id)?.nome ?? '',
                usuario_id: String(tool.usuario_id),
                bairro: tool.bairro ?? '',
                cidade: tool.cidade ?? '',
            },
        } as Href);
    };

    const toggleFavorite = async (tool: Ferramenta) => {
        if (!hasActiveSession) {
            requestAuthentication(`${pathname}?favoriteId=${tool.id}`, false, 'favorite');
            return;
        }
        if (savingFavoriteIds.has(tool.id)) {
            return;
        }

        const wasFavorite = favoriteIds.has(tool.id);
        setSavingFavoriteIds((current) => new Set(current).add(tool.id));
        try {
            if (wasFavorite) {
                await favoritoHttp.remover(tool.id);
                setFavoriteIds((current) => {
                    const next = new Set(current);
                    next.delete(tool.id);
                    return next;
                });
            } else {
                await favoritoHttp.adicionar(tool.id);
                setFavoriteIds((current) => new Set(current).add(tool.id));
            }
        } catch (error) {
            Alert.alert(
                'Não foi possível atualizar favoritos',
                error instanceof Error ? error.message : 'Tente novamente em instantes.',
            );
        } finally {
            setSavingFavoriteIds((current) => {
                const next = new Set(current);
                next.delete(tool.id);
                return next;
            });
        }
    };

    const activeFilterCount = [
        selectedCategoryId !== null,
        minPrice.trim() !== '',
        maxPrice.trim() !== '',
        showOnlyAvailable,
        sortOrder !== 'padrao',
    ].filter(Boolean).length;

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.content}>
                <View style={styles.header}>
                    <View style={styles.headerText}>
                        <Text style={styles.greeting}>OLÁ, {userName.toUpperCase()}</Text>
                        <Text style={styles.title}>Encontre a ferramenta certa</Text>
                        <Text style={styles.subtitle}>Alugue o que precisa, pelo tempo que precisa.</Text>
                    </View>

                    <View style={styles.headerActions}>
                        <Pressable
                            style={styles.accountButton}
                            onPress={() => setMenuVisible((value) => !value)}
                            accessibilityRole="button"
                            accessibilityLabel="Abrir menu da conta"
                        >
                            <MaterialCommunityIcons name="account-circle-outline" size={25} color="#1F3D4A" />
                        </Pressable>

                        {menuVisible && (
                            <View style={styles.menuCard}>
                                {hasActiveSession ? (
                                    <>
                                        <Pressable style={styles.menuItem} onPress={handleOpenProfile}>
                                            <MaterialCommunityIcons name="account-outline" size={18} color="#1F3D4A" />
                                            <Text style={styles.menuItemText}>Meu perfil</Text>
                                        </Pressable>
                                        <Pressable
                                            style={[styles.menuItem, styles.menuItemDanger]}
                                            onPress={handleLogout}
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
                                        </Pressable>
                                    </>
                                ) : (
                                    <>
                                        <Pressable
                                            style={styles.menuItem}
                                            onPress={() => {
                                                setMenuVisible(false);
                                                router.push('/login');
                                            }}
                                        >
                                            <MaterialCommunityIcons name="login" size={18} color="#1F3D4A" />
                                            <Text style={styles.menuItemText}>Entrar</Text>
                                        </Pressable>
                                        <Pressable
                                            style={styles.menuItem}
                                            onPress={() => {
                                                setMenuVisible(false);
                                                router.push('/cadastro');
                                            }}
                                        >
                                            <MaterialCommunityIcons name="account-plus-outline" size={18} color="#1F3D4A" />
                                            <Text style={styles.menuItemText}>Criar conta</Text>
                                        </Pressable>
                                    </>
                                )}
                            </View>
                        )}
                    </View>
                </View>

                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.exploreScrollContent}
                    keyboardShouldPersistTaps="handled"
                >
                    <View style={[styles.searchFilterRow, mobileFilters && styles.searchFilterRowMobile]}>
                        <View style={styles.searchBar}>
                            <MaterialCommunityIcons name="magnify" size={22} color="#7C898E" />
                            <TextInput
                                value={searchTerm}
                                onChangeText={setSearchTerm}
                                placeholder="Buscar ferramentas, marcas ou modelos"
                                placeholderTextColor="#8A969B"
                                style={styles.searchInput}
                                autoCapitalize="none"
                                autoCorrect={false}
                                clearButtonMode="while-editing"
                                accessibilityLabel="Buscar ferramentas"
                            />
                        </View>

                        <ExplorationFilters
                            categories={categories}
                            categoriesLoading={categoriesLoading}
                            categoriesError={categoriesError}
                            retryCategories={retryCategories}
                            selectedCategoryId={selectedCategoryId}
                            onSelectCategory={setSelectedCategoryId}
                            minPrice={minPrice}
                            maxPrice={maxPrice}
                            onMinPriceChange={setMinPrice}
                            onMaxPriceChange={setMaxPrice}
                            onlyAvailable={showOnlyAvailable}
                            onToggleAvailability={() => setShowOnlyAvailable((value) => !value)}
                            sortOrder={sortOrder}
                            onSortOrderChange={setSortOrder}
                            activeFilterCount={activeFilterCount}
                            visible={filtersVisible}
                            mobile={mobileFilters}
                            onToggle={() => setFiltersVisible((value) => !value)}
                            onClose={() => setFiltersVisible(false)}
                            onClear={clearFilters}
                        />
                    </View>

                    {priceRangeError ? (
                        <View style={styles.inlineWarning}>
                            <MaterialCommunityIcons name="alert-circle-outline" size={18} color="#B42318" />
                            <Text style={styles.inlineWarningText}>{priceRangeError}</Text>
                        </View>
                    ) : null}

                    <View style={styles.listingHeading}>
                        <View>
                            <Text style={styles.sectionTitle}>Anúncios para alugar</Text>
                            <Text style={styles.sectionSubtitle}>Ferramentas perto de você, prontas para o próximo projeto.</Text>
                        </View>
                        {!exploreLoading && !exploreError && (
                            <Text style={styles.resultsSummary}>
                                {exploreTools.length} {exploreTools.length === 1 ? 'anúncio' : 'anúncios'}
                            </Text>
                        )}
                    </View>

                    {exploreLoading ? (
                        <View style={styles.centeredBox}>
                            <ActivityIndicator size="large" color="#E85D04" />
                            <Text style={styles.centeredText}>Carregando anúncios...</Text>
                        </View>
                    ) : exploreError ? (
                        <View style={styles.emptyState}>
                            <MaterialCommunityIcons name="cloud-alert-outline" size={42} color="#D9510B" />
                            <Text style={styles.emptyTitle}>Não foi possível carregar</Text>
                            <Text style={styles.emptySubtitle}>{exploreError}</Text>
                        </View>
                    ) : exploreTools.length === 0 ? (
                        <View style={styles.emptyState}>
                            <MaterialCommunityIcons name="toolbox-outline" size={48} color="#C86A37" />
                            <Text style={styles.emptyTitle}>
                                {searchTerm || selectedCategoryId !== null || showOnlyAvailable || minPrice || maxPrice
                                    ? 'Nenhum anúncio encontrado'
                                    : 'Ainda não há anúncios para mostrar'}
                            </Text>
                            <Text style={styles.emptySubtitle}>
                                {searchTerm || selectedCategoryId !== null || showOnlyAvailable || minPrice || maxPrice
                                    ? 'Tente mudar a busca ou limpar os filtros.'
                                    : 'Volte em breve para encontrar ferramentas disponíveis para alugar.'}
                            </Text>
                        </View>
                    ) : (
                        <View style={[styles.listingGrid, { columnGap: cardGap }]}>
                            {exploreTools.map((tool) => {
                                const categoryName = categories.find(
                                    (category) => category.id === tool.categoria_id,
                                )?.nome ?? 'Ferramentas';

                                return (
                                    <ListingCard
                                        key={tool.id}
                                        tool={tool}
                                        categoryName={categoryName}
                                        width={cardWidth}
                                        isFavorite={favoriteIds.has(tool.id)}
                                        isSavingFavorite={savingFavoriteIds.has(tool.id)}
                                        onOpen={() => openToolDetails(tool)}
                                        onToggleFavorite={() => void toggleFavorite(tool)}
                                    />
                                );
                            })}
                        </View>
                    )}
                </ScrollView>
            </View>

            <BottomNavBar activeItem={activeItem} onItemPress={handleNavigation} />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: '#F7F8F8',
        flex: 1,
    },
    content: {
        alignSelf: 'center',
        flex: 1,
        maxWidth: 1440,
        paddingHorizontal: 22,
        paddingTop: 20,
        position: 'relative',
        width: '100%',
        zIndex: 1,
    },
    header: {
        alignItems: 'center',
        flexDirection: 'row',
    gap: 12,
        justifyContent: 'space-between',
        marginBottom: 20,
        position: 'relative',
        zIndex: 10,
    },
    headerText: {
        flex: 1,
    },
    greeting: {
        color: '#D9510B',
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 1,
        marginBottom: 5,
    },
    title: {
        color: '#1F3D4A',
        fontSize: 27,
        fontWeight: '800',
    },
    subtitle: {
        color: '#728087',
        fontSize: 13,
        marginTop: 5,
    },
    headerActions: {
        position: 'relative',
        zIndex: 30,
    },
    accountButton: {
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderColor: '#E1E6E7',
        borderRadius: 13,
        borderWidth: 1,
        height: 46,
        justifyContent: 'center',
        width: 46,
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
        width: 176,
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
    menuItemText: {
        color: '#1F3D4A',
        fontSize: 14,
        fontWeight: '600',
    },
    menuItemTextDanger: {
        color: '#B42318',
    },
    exploreScrollContent: {
        paddingBottom: 32,
    },
    searchFilterRow: {
        alignItems: 'center',
        flexDirection: 'row',
        gap: 12,
        marginBottom: 22,
        position: 'relative',
        zIndex: 5,
    },
    searchFilterRowMobile: {
        alignItems: 'stretch',
        flexDirection: 'column',
    },
    searchBar: {
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderColor: '#DDE3E5',
        borderRadius: 13,
        borderWidth: 1,
        flex: 1,
        flexDirection: 'row',
        height: 48,
        paddingHorizontal: 14,
    },
    searchInput: {
        color: '#1F3D4A',
        flex: 1,
        fontSize: 14,
        marginLeft: 9,
        minWidth: 0,
    },
    inlineWarning: {
        alignItems: 'center',
        backgroundColor: '#FEF3F2',
        borderColor: '#FECDCA',
        borderRadius: 10,
        borderWidth: 1,
        flexDirection: 'row',
        gap: 8,
        marginBottom: 16,
        padding: 12,
    },
    inlineWarningText: {
        color: '#B42318',
        flex: 1,
        fontSize: 13,
    },
    listingHeading: {
        alignItems: 'flex-end',
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 15,
    },
    sectionTitle: {
        color: '#1F3D4A',
        fontSize: 19,
        fontWeight: '800',
    },
    sectionSubtitle: {
        color: '#7A858A',
        fontSize: 12,
        marginTop: 4,
    },
    resultsSummary: {
        color: '#758188',
        fontSize: 12,
        fontWeight: '600',
        marginLeft: 10,
    },
    listingGrid: {
        alignItems: 'stretch',
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'flex-start',
        rowGap: 18,
    },
    centeredBox: {
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        justifyContent: 'center',
        minHeight: 230,
        padding: 24,
    },
    centeredText: {
        color: '#69767D',
        fontSize: 14,
        marginTop: 12,
    },
    emptyState: {
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderColor: '#EDF0F1',
        borderRadius: 18,
        borderWidth: 1,
        justifyContent: 'center',
        minHeight: 260,
        padding: 26,
    },
    emptyTitle: {
        color: '#1F3D4A',
        fontSize: 18,
        fontWeight: '700',
        marginTop: 12,
        textAlign: 'center',
    },
    emptySubtitle: {
        color: '#748087',
        fontSize: 13,
        lineHeight: 20,
        marginTop: 7,
        maxWidth: 420,
        textAlign: 'center',
    },
});
