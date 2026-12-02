import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSession } from '@/features/auth/useSession';
import { filtrarAlugueisPorData, listarMeusAlugueis, type AluguelResumo, type FiltroDataAluguel } from '@/features/alugueis/services/aluguelService';
import { aluguelHttp } from '@/features/alugueis/api/aluguelHttp';
import { AluguelActions } from '@/features/alugueis/components/AluguelActions';
import { formatarMoeda } from '@/shared/formatacao';
import { goBackOrHome } from '@/shared/navigation';
import { theme } from '@/theme';

const dashboardTokens = {
    colors: {
        action: theme.colors.primary,
        actionHighlight: '#FFB067',
        actionSurfaceAlt: theme.colors.primarySoft,
        actionSurfaceWarm: theme.colors.primarySoft,
        actionTextStrong: theme.colors.primary,
        alert: theme.colors.danger,
        alertSurface: theme.colors.dangerBackground,
        background: theme.colors.background,
        bodyText: theme.colors.textSecondary,
        border: theme.colors.border,
        categoryTagSurface: theme.colors.infoBackground,
        disabledText: theme.colors.disabledText,
        divider: theme.colors.borderSubtle,
        onAction: '#FFFFFF',
        subtleBorder: theme.colors.borderSubtle,
        subtleSurface: theme.colors.primarySoft,
        successSurface: theme.colors.successBackground,
        successText: theme.colors.success,
        supportingText: theme.colors.textMuted,
        surface: theme.colors.surface,
        text: theme.colors.text,
    },
    spacing: {
        xs: theme.spacing.xxs,
        sm: theme.spacing.xs,
        md: theme.spacing.md,
        lg: theme.spacing.lg,
    },
    radii: {
        md: theme.radius.medium,
        lg: theme.radius.large,
        xl: theme.radius.card,
        pill: theme.radius.pill,
    },
    typography: {
        fontSize: {
            caption: theme.typography.caption,
            bodySmall: theme.typography.small,
            body: theme.typography.bodyLarge,
            headingSmall: theme.typography.subtitle,
            heading: theme.typography.title,
        },
        fontWeight: {
            semibold: theme.typography.weight.semiBold,
            bold: theme.typography.weight.bold,
        },
    },
    alvoMinimo: 48,
    larguraMaximaConteudo: 640,
} as const;

const tokens = dashboardTokens;

type FiltroParticipacao = 'realizados' | 'recebidos';
type StatusAluguel = 'proximo' | 'andamento' | 'aguardando_conclusao' | 'concluido';
const statusConfig: Record<StatusAluguel, { label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; color: string; background: string }> = {
    proximo: { label: 'Próximo', icon: 'calendar-clock-outline', color: dashboardTokens.colors.actionTextStrong, background: dashboardTokens.colors.actionSurfaceAlt },
    andamento: { label: 'Em andamento', icon: 'progress-clock', color: '#4338CA', background: dashboardTokens.colors.categoryTagSurface },
    aguardando_conclusao: { label: 'Aguardando conclusão', icon: 'progress-clock', color: '#9A6700', background: '#FFF4D6' },
    concluido: { label: 'Concluído', icon: 'check-circle-outline', color: dashboardTokens.colors.successText, background: dashboardTokens.colors.successSurface },
};

function formatarData(valor: string) {
    const [ano, mes, dia] = valor.split('-').map(Number);
    return new Date(ano, mes - 1, dia).toLocaleDateString('pt-BR');
}

function obterStatus(aluguel: AluguelResumo): StatusAluguel {
    const hoje = new Date();
    const inicio = new Date(`${aluguel.data_inicio}T00:00:00`);
    const fim = new Date(`${aluguel.data_fim}T23:59:59`);
    const agora = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
    if (aluguel.concluido) return 'concluido';
    if (fim < agora) return 'aguardando_conclusao';
    if (inicio > agora) return 'proximo';
    return 'andamento';
}

export default function AlugueisScreen() {
    const router = useRouter();
    const { session } = useSession();
    const usuarioId = session?.usuarioId;
    const [alugueis, setAlugueis] = useState<AluguelResumo[]>([]);
    const [filtroParticipacao, setFiltroParticipacao] = useState<FiltroParticipacao>('realizados');
    const [filtroData, setFiltroData] = useState<FiltroDataAluguel>('todos');
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const isFocused = useRef(false);
    const requestId = useRef(0);

    const carregarAlugueis = useCallback(async (atualizar = false) => {
        const currentRequestId = ++requestId.current;
        const requestAtual = () => isFocused.current && currentRequestId === requestId.current;
        if (!usuarioId) {
            setError('Sessão de usuário inválida. Faça login novamente.');
            setLoading(false); setRefreshing(false); return;
        }
        if (atualizar) setRefreshing(true); else setLoading(true);
        setError(null);
        try {
            const resultado = await listarMeusAlugueis(aluguelHttp, usuarioId);
            if (requestAtual()) setAlugueis(resultado);
        } catch (requestError) {
            if (requestAtual()) setError(requestError instanceof Error ? requestError.message : 'Não foi possível carregar seus aluguéis.');
        } finally {
            if (requestAtual()) { setLoading(false); setRefreshing(false); }
        }
    }, [usuarioId]);

    useFocusEffect(useCallback(() => {
        isFocused.current = true;
        void carregarAlugueis();
        return () => { isFocused.current = false; };
    }, [carregarAlugueis]));

    const idUsuario = Number(usuarioId);
    const porParticipacao = alugueis.filter((aluguel) => filtroParticipacao === 'realizados' ? aluguel.locatario_id === idUsuario : aluguel.locador_id === idUsuario);
    const alugueisVisiveis = filtrarAlugueisPorData(porParticipacao, filtroData);
    const valorTotal = alugueisVisiveis.reduce((total, aluguel) => total + aluguel.valor_total, 0);
    const selecionarParticipacao = (filtro: FiltroParticipacao) => { setFiltroParticipacao(filtro); setFiltroData('todos'); };

    return (
        <SafeAreaView style={styles.container}>
            <ScrollView contentContainerStyle={styles.scrollContent} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void carregarAlugueis(true)} tintColor={tokens.colors.action} colors={[tokens.colors.action]} />}>
                <View style={styles.content}>
                    <View style={styles.header}>
                        <TouchableOpacity style={styles.iconButton} onPress={() => goBackOrHome(router)} accessibilityRole="button" accessibilityLabel="Voltar"><MaterialCommunityIcons name="arrow-left" size={24} color={tokens.colors.text} /></TouchableOpacity>
                        <View style={styles.headerText}><Text style={styles.eyebrow}>ACOMPANHAMENTO</Text><Text style={styles.title}>Meus aluguéis</Text><Text style={styles.subtitle}>Acompanhe suas solicitações em um só lugar.</Text></View>
                        <TouchableOpacity style={styles.iconButton} onPress={() => void carregarAlugueis(true)} disabled={loading || refreshing} accessibilityRole="button" accessibilityLabel="Atualizar aluguéis"><MaterialCommunityIcons name="refresh" size={22} color={loading || refreshing ? tokens.colors.disabledText : tokens.colors.text} /></TouchableOpacity>
                    </View>

                    <View style={styles.summaryCard}><View style={styles.summaryIcon}><MaterialCommunityIcons name="calendar-multiple" size={24} color={tokens.colors.action} /></View><View style={styles.summaryCopy}><Text style={styles.summaryLabel}>Neste painel</Text><Text style={styles.summaryTitle}>{alugueisVisiveis.length} {alugueisVisiveis.length === 1 ? 'aluguel' : 'aluguéis'}</Text></View><View style={styles.summaryValue}><Text style={styles.summaryLabel}>Valor total</Text><Text style={styles.summaryPrice}>{formatarMoeda(valorTotal)}</Text></View></View>

                    <View style={styles.sectionHeading}><Text style={styles.sectionTitle}>Suas solicitações</Text><Text style={styles.sectionHint}>Escolha uma categoria para visualizar</Text></View>
                    <View style={styles.participationFilters}>{([['realizados', 'Realizados', 'arrow-up-right'], ['recebidos', 'Recebidos', 'arrow-down-left']] as const).map(([filtro, label, icon]) => { const selecionado = filtroParticipacao === filtro; return <TouchableOpacity key={filtro} style={[styles.participationButton, selecionado && styles.selectedButton]} onPress={() => selecionarParticipacao(filtro)} accessibilityRole="tab" accessibilityState={{ selected: selecionado }}><MaterialCommunityIcons name={icon} size={18} color={selecionado ? tokens.colors.onAction : tokens.colors.text} /><Text style={[styles.participationText, selecionado && styles.selectedText]}>{label}</Text></TouchableOpacity>; })}</View>
                    <View style={styles.dateFilters}>{([['todos', 'Todas'], ['proximos', 'Próximas'], ['anteriores', 'Anteriores']] as const).map(([filtro, label]) => { const selecionado = filtroData === filtro; return <TouchableOpacity key={filtro} style={[styles.dateButton, selecionado && styles.selectedDateButton]} onPress={() => setFiltroData(filtro)} accessibilityRole="button" accessibilityState={{ selected: selecionado }}><Text style={[styles.dateText, selecionado && styles.selectedDateText]}>{label}</Text></TouchableOpacity>; })}</View>

                    {loading && alugueis.length === 0 ? <View style={styles.stateCard}><ActivityIndicator size="large" color={tokens.colors.action} /><Text style={styles.stateTitle}>Carregando seus aluguéis...</Text><Text style={styles.stateMessage}>Estamos buscando as solicitações mais recentes.</Text></View> : error ? <View style={styles.stateCard}><View style={[styles.stateIcon, styles.errorIcon]}><MaterialCommunityIcons name="alert-circle-outline" size={30} color={tokens.colors.alert} /></View><Text style={styles.stateTitle}>Não foi possível carregar</Text><Text style={styles.stateMessage}>{error}</Text><TouchableOpacity style={styles.retryButton} onPress={() => void carregarAlugueis()} accessibilityRole="button"><Text style={styles.retryButtonText}>Tentar novamente</Text></TouchableOpacity></View> : alugueisVisiveis.length === 0 ? <View style={styles.stateCard}><View style={styles.stateIcon}><MaterialCommunityIcons name="calendar-blank-outline" size={30} color={tokens.colors.action} /></View><Text style={styles.stateTitle}>{filtroParticipacao === 'realizados' ? 'Nenhuma solicitação realizada' : 'Nenhuma solicitação recebida'}</Text><Text style={styles.stateMessage}>{filtroData === 'todos' ? 'Seus aluguéis aparecerão aqui quando houver solicitações das quais você participa.' : 'Não há aluguéis neste período com os filtros selecionados.'}</Text></View> : <View style={styles.list}>{alugueisVisiveis.map((aluguel) => { const status = statusConfig[obterStatus(aluguel)]; return <View key={aluguel.id} style={styles.card}><View style={styles.cardTopRow}><View style={styles.toolIcon}><MaterialCommunityIcons name="wrench-outline" size={22} color={tokens.colors.action} /></View><View style={styles.cardHeading}><Text style={styles.toolName} numberOfLines={2}>{aluguel.ferramenta_nome}</Text><Text style={styles.roleText}>{filtroParticipacao === 'realizados' ? 'Você é o locatário' : 'Você é o locador'}</Text></View><View style={[styles.statusBadge, { backgroundColor: status.background }]}><MaterialCommunityIcons name={status.icon} size={14} color={status.color} /><Text style={[styles.statusText, { color: status.color }]}>{status.label}</Text></View></View><View style={styles.divider} /><View style={styles.detailsRow}><View style={styles.detailItem}><MaterialCommunityIcons name="calendar-range-outline" size={18} color={tokens.colors.supportingText} /><View><Text style={styles.detailLabel}>Período</Text><Text style={styles.detailValue}>{formatarData(aluguel.data_inicio)} – {formatarData(aluguel.data_fim)}</Text></View></View><View style={styles.detailItem}><MaterialCommunityIcons name="cash-multiple" size={18} color={tokens.colors.supportingText} /><View><Text style={styles.detailLabel}>Valor</Text><Text style={styles.detailValue}>{formatarMoeda(aluguel.valor_total)}</Text></View></View></View><TouchableOpacity style={styles.conversationButton} onPress={() => router.push({ pathname: '/aluguel-conversa', params: { id: String(aluguel.id), ferramenta_nome: aluguel.ferramenta_nome } })} accessibilityRole="button" accessibilityLabel={`Abrir conversa do aluguel de ${aluguel.ferramenta_nome}`}><MaterialCommunityIcons name="message-outline" size={18} color={tokens.colors.onAction} /><Text style={styles.conversationButtonText}>Mensagens e propostas</Text><MaterialCommunityIcons name="arrow-right" size={18} color={tokens.colors.onAction} /></TouchableOpacity></View>; })}</View>}
                    {!loading && !error && alugueisVisiveis.map((aluguel) => (
                        <AluguelActions
                            key={`acoes-${aluguel.id}`}
                            aluguel={aluguel}
                            onAtualizado={() => void carregarAlugueis(true)}
                        />
                    ))}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { backgroundColor: tokens.colors.background, flex: 1 },
    scrollContent: { flexGrow: 1, paddingBottom: tokens.spacing.lg },
    content: { alignSelf: 'center', maxWidth: tokens.larguraMaximaConteudo, padding: tokens.spacing.md, width: '100%' },
    header: { alignItems: 'center', flexDirection: 'row', gap: tokens.spacing.sm, paddingVertical: tokens.spacing.sm },
    iconButton: { alignItems: 'center', borderRadius: tokens.radii.pill, height: tokens.alvoMinimo, justifyContent: 'center', width: tokens.alvoMinimo },
    headerText: { flex: 1 },
    eyebrow: { color: tokens.colors.actionTextStrong, fontSize: tokens.typography.fontSize.caption, fontWeight: tokens.typography.fontWeight.bold, letterSpacing: 1 },
    title: { color: tokens.colors.text, fontSize: tokens.typography.fontSize.heading, fontWeight: tokens.typography.fontWeight.bold, marginTop: tokens.spacing.xs },
    subtitle: { color: tokens.colors.supportingText, fontSize: tokens.typography.fontSize.bodySmall, marginTop: tokens.spacing.xs },
    summaryCard: { alignItems: 'center', backgroundColor: tokens.colors.text, borderRadius: tokens.radii.xl, flexDirection: 'row', marginTop: tokens.spacing.md, padding: tokens.spacing.md },
    summaryIcon: { alignItems: 'center', backgroundColor: tokens.colors.actionSurfaceWarm, borderRadius: tokens.radii.lg, height: 48, justifyContent: 'center', width: 48 },
    summaryCopy: { flex: 1, marginLeft: tokens.spacing.sm }, summaryValue: { alignItems: 'flex-end' },
    summaryLabel: { color: '#D6E0E5', fontSize: tokens.typography.fontSize.caption },
    summaryTitle: { color: tokens.colors.onAction, fontSize: tokens.typography.fontSize.headingSmall, fontWeight: tokens.typography.fontWeight.bold, marginTop: tokens.spacing.xs },
    summaryPrice: { color: tokens.colors.actionHighlight, fontSize: tokens.typography.fontSize.body, fontWeight: tokens.typography.fontWeight.bold, marginTop: tokens.spacing.xs },
    sectionHeading: { marginTop: tokens.spacing.lg }, sectionTitle: { color: tokens.colors.text, fontSize: tokens.typography.fontSize.headingSmall, fontWeight: tokens.typography.fontWeight.bold }, sectionHint: { color: tokens.colors.supportingText, fontSize: tokens.typography.fontSize.bodySmall, marginTop: tokens.spacing.xs },
    participationFilters: { flexDirection: 'row', gap: tokens.spacing.sm, marginTop: tokens.spacing.md },
    participationButton: { alignItems: 'center', borderColor: tokens.colors.border, borderRadius: tokens.radii.lg, borderWidth: 1, flex: 1, flexDirection: 'row', gap: tokens.spacing.xs, justifyContent: 'center', minHeight: tokens.alvoMinimo, paddingHorizontal: tokens.spacing.sm },
    selectedButton: { backgroundColor: tokens.colors.text, borderColor: tokens.colors.text }, participationText: { color: tokens.colors.text, fontSize: tokens.typography.fontSize.bodySmall, fontWeight: tokens.typography.fontWeight.semibold }, selectedText: { color: tokens.colors.onAction },
    dateFilters: { flexDirection: 'row', gap: tokens.spacing.sm, marginTop: tokens.spacing.sm }, dateButton: { borderColor: tokens.colors.subtleBorder, borderRadius: tokens.radii.pill, borderWidth: 1, minHeight: 36, justifyContent: 'center', paddingHorizontal: tokens.spacing.md }, selectedDateButton: { backgroundColor: tokens.colors.subtleSurface, borderColor: tokens.colors.action }, dateText: { color: tokens.colors.supportingText, fontSize: tokens.typography.fontSize.bodySmall }, selectedDateText: { color: tokens.colors.actionTextStrong, fontWeight: tokens.typography.fontWeight.bold },
    list: { gap: tokens.spacing.md, marginTop: tokens.spacing.md }, card: { backgroundColor: tokens.colors.surface, borderColor: tokens.colors.subtleBorder, borderRadius: tokens.radii.xl, borderWidth: 1, padding: tokens.spacing.md }, cardTopRow: { alignItems: 'flex-start', flexDirection: 'row', gap: tokens.spacing.sm }, toolIcon: { alignItems: 'center', backgroundColor: tokens.colors.actionSurfaceAlt, borderRadius: tokens.radii.md, height: 44, justifyContent: 'center', width: 44 }, cardHeading: { flex: 1, minWidth: 0 }, toolName: { color: tokens.colors.text, fontSize: tokens.typography.fontSize.body, fontWeight: tokens.typography.fontWeight.bold }, roleText: { color: tokens.colors.supportingText, fontSize: tokens.typography.fontSize.caption, marginTop: tokens.spacing.xs }, statusBadge: { alignItems: 'center', borderRadius: tokens.radii.pill, flexDirection: 'row', gap: tokens.spacing.xs, paddingHorizontal: tokens.spacing.sm, paddingVertical: tokens.spacing.xs }, statusText: { fontSize: tokens.typography.fontSize.caption, fontWeight: tokens.typography.fontWeight.bold }, divider: { backgroundColor: tokens.colors.divider, height: 1, marginVertical: tokens.spacing.md }, detailsRow: { flexDirection: 'row', gap: tokens.spacing.md }, detailItem: { alignItems: 'flex-start', flex: 1, flexDirection: 'row', gap: tokens.spacing.xs }, detailLabel: { color: tokens.colors.supportingText, fontSize: tokens.typography.fontSize.caption }, detailValue: { color: tokens.colors.bodyText, fontSize: tokens.typography.fontSize.bodySmall, fontWeight: tokens.typography.fontWeight.semibold, marginTop: 2 },
    conversationButton: { alignItems: 'center', backgroundColor: tokens.colors.text, borderRadius: tokens.radii.md, flexDirection: 'row', gap: tokens.spacing.sm, justifyContent: 'center', marginTop: tokens.spacing.md, minHeight: tokens.alvoMinimo, paddingHorizontal: tokens.spacing.md }, conversationButtonText: { color: tokens.colors.onAction, flex: 1, fontSize: tokens.typography.fontSize.bodySmall, fontWeight: tokens.typography.fontWeight.bold, textAlign: 'center' },
    stateCard: { alignItems: 'center', backgroundColor: tokens.colors.surface, borderColor: tokens.colors.subtleBorder, borderRadius: tokens.radii.xl, borderWidth: 1, justifyContent: 'center', marginTop: tokens.spacing.md, minHeight: 260, padding: tokens.spacing.lg }, stateIcon: { alignItems: 'center', backgroundColor: tokens.colors.actionSurfaceAlt, borderRadius: tokens.radii.pill, height: 60, justifyContent: 'center', width: 60 }, errorIcon: { backgroundColor: tokens.colors.alertSurface }, stateTitle: { color: tokens.colors.text, fontSize: tokens.typography.fontSize.headingSmall, fontWeight: tokens.typography.fontWeight.bold, marginTop: tokens.spacing.md, textAlign: 'center' }, stateMessage: { color: tokens.colors.supportingText, fontSize: tokens.typography.fontSize.bodySmall, lineHeight: 21, marginTop: tokens.spacing.sm, maxWidth: 420, textAlign: 'center' }, retryButton: { backgroundColor: tokens.colors.text, borderRadius: tokens.radii.md, marginTop: tokens.spacing.md, minHeight: tokens.alvoMinimo, justifyContent: 'center', paddingHorizontal: tokens.spacing.md }, retryButtonText: { color: tokens.colors.onAction, fontWeight: tokens.typography.fontWeight.bold },
});
