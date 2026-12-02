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

export type AcaoAluguel = 'APROVAR' | 'RECUSAR' | 'CANCELAR' | 'CONCLUIR';

export type AvaliacaoAluguel = {
    id: number;
    aluguel_id: number;
    nota: number;
    comentario: string;
    data: string;
    avaliador_id: number;
    avaliador_nome: string;
};

export type AluguelTransicaoResultado = {
    id: number;
    status: EstadoAluguel;
    data_atualizacao: string;
};

export type AluguelWorkflowRepository = {
    transicionar(aluguelId: number, acao: AcaoAluguel): Promise<AluguelTransicaoResultado>;
    listarAvaliacoes(aluguelId: number): Promise<AvaliacaoAluguel[]>;
    avaliar(
        aluguelId: number,
        payload: { nota: number; comentario: string },
    ): Promise<AvaliacaoAluguel>;
};

export function listarAcoesAluguel(
    aluguel: AluguelResumo,
    usuarioId: number,
    hoje = new Date(),
): AcaoAluguel[] {
    const ehLocatario = aluguel.locatario_id === usuarioId;
    const ehLocador = aluguel.locador_id === usuarioId;
    if (!ehLocatario && !ehLocador) {
        return [];
    }

    const hojeIso = [
        hoje.getFullYear(),
        String(hoje.getMonth() + 1).padStart(2, '0'),
        String(hoje.getDate()).padStart(2, '0'),
    ].join('-');

    if (aluguel.status === 'SOLICITADO') {
        return ehLocatario
            ? ['CANCELAR']
            : ['APROVAR', 'RECUSAR'];
    }
    if (aluguel.status === 'APROVADO') {
        const acoes: AcaoAluguel[] = [];
        if (aluguel.data_inicio > hojeIso) {
            acoes.push('CANCELAR');
        }
        if (aluguel.data_fim <= hojeIso) {
            acoes.push('CONCLUIR');
        }
        return acoes;
    }
    return [];
}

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

export async function transicionarAluguel(
    repository: AluguelWorkflowRepository,
    aluguelId: number,
    acao: AcaoAluguel,
): Promise<AluguelTransicaoResultado> {
    validarAluguelId(aluguelId);
    return repository.transicionar(aluguelId, acao);
}

export async function listarAvaliacoesAluguel(
    repository: AluguelWorkflowRepository,
    aluguelId: number,
): Promise<AvaliacaoAluguel[]> {
    validarAluguelId(aluguelId);
    return repository.listarAvaliacoes(aluguelId);
}

export async function avaliarAluguel(
    repository: AluguelWorkflowRepository,
    aluguelId: number,
    usuarioId: number,
    nota: number,
    comentario: string,
): Promise<AvaliacaoAluguel> {
    validarAluguelId(aluguelId);
    if (!Number.isSafeInteger(usuarioId) || usuarioId <= 0) {
        throw new Error('Sessão inválida. Faça login novamente.');
    }
    if (!Number.isSafeInteger(nota) || nota < 1 || nota > 5) {
        throw new Error('A nota deve estar entre 1 e 5.');
    }
    const comentarioNormalizado = comentario.trim();
    if (comentarioNormalizado.length > 500) {
        throw new Error('O comentário deve ter no máximo 500 caracteres.');
    }

    return repository.avaliar(aluguelId, {
        nota,
        comentario: comentarioNormalizado,
    });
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

function validarAluguelId(aluguelId: number) {
    if (!Number.isSafeInteger(aluguelId) || aluguelId <= 0) {
        throw new Error('Aluguel inválido.');
    }
}
