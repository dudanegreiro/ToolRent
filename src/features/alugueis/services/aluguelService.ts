import { normalizarDataReserva, validarPeriodoAluguel } from '../domain/reserva.ts';

export type SolicitarAluguelPayload = {
    ferramenta_id: number;
    data_inicio: string;
    data_fim: string;
};

export type AluguelCriado = SolicitarAluguelPayload & {
    id: number;
    valor_total: number;
    status: EstadoAluguel;
    locatario_id: number;
    data_criacao: string;
    data_atualizacao: string;
};

export type EstadoAluguel =
    | 'SOLICITADO'
    | 'APROVADO'
    | 'RECUSADO'
    | 'CONCLUIDO'
    | 'CANCELADO';

export type AluguelResumo = {
    id: number;
    ferramenta_id: number;
    ferramenta_nome: string;
    data_inicio: string;
    data_fim: string;
    valor_total: number;
    locatario_id: number;
    locador_id: number;
    status: EstadoAluguel;
    data_criacao: string;
    data_atualizacao: string;
};

export type FiltroDataAluguel = 'todos' | 'proximos' | 'anteriores';

export type AluguelRepository = {
    solicitar(payload: SolicitarAluguelPayload): Promise<AluguelCriado>;
};

export type AluguelListRepository = {
    listar(): Promise<AluguelResumo[]>;
};

export async function listarMeusAlugueis(
    repository: AluguelListRepository,
    usuarioId: string,
): Promise<AluguelResumo[]> {
    const id = Number(usuarioId);
    if (!Number.isSafeInteger(id) || id <= 0) {
        throw new Error('Sessão de usuário inválida. Faça login novamente.');
    }

    const alugueis = await repository.listar();
    return alugueis.filter(
        (aluguel) => aluguel.locatario_id === id || aluguel.locador_id === id,
    );
}

export function filtrarAlugueisPorData(
    alugueis: AluguelResumo[],
    filtro: FiltroDataAluguel,
    hoje = new Date(),
): AluguelResumo[] {
    if (filtro === 'todos') {
        return alugueis;
    }

    const hojeIso = [
        hoje.getFullYear(),
        String(hoje.getMonth() + 1).padStart(2, '0'),
        String(hoje.getDate()).padStart(2, '0'),
    ].join('-');

    return alugueis.filter((aluguel) => {
        const inicio = normalizarDataReserva(aluguel.data_inicio);
        if (!inicio) {
            return false;
        }
        return filtro === 'proximos' ? inicio >= hojeIso : inicio < hojeIso;
    });
}

export async function solicitarAluguel(
    repository: AluguelRepository,
    payload: SolicitarAluguelPayload,
    periodoMinimo: number,
    hoje = new Date(),
): Promise<AluguelCriado> {
    const inicio = normalizarDataReserva(payload.data_inicio);
    const fim = normalizarDataReserva(payload.data_fim);
    const validacao = validarPeriodoAluguel(
        payload.data_inicio,
        payload.data_fim,
        periodoMinimo,
        hoje,
    );

    if (!inicio || !fim || !validacao.valido) {
        throw new Error(validacao.mensagem ?? 'Informe datas válidas para solicitar o aluguel.');
    }

    if (!Number.isSafeInteger(payload.ferramenta_id) || payload.ferramenta_id <= 0) {
        throw new Error('Ferramenta inválida para solicitar o aluguel.');
    }

    return repository.solicitar({
        ...payload,
        data_inicio: inicio,
        data_fim: fim,
    });
}
