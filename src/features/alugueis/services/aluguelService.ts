import { normalizarDataReserva, validarPeriodoAluguel } from '../domain/reserva.ts';

export type SolicitarAluguelPayload = {
    ferramenta_id: number;
    data_inicio: string;
    data_fim: string;
};

export type AluguelCriado = SolicitarAluguelPayload & {
    id: number;
    valor_total: number;
};

export type AluguelResumo = {
    id: number;
    ferramenta_id: number;
    ferramenta_nome: string;
    data_inicio: string;
    data_fim: string;
    valor_total: number;
    locatario_id: number;
    locador_id: number;
    concluido: boolean;
    avaliado: boolean;
};

export type FiltroDataAluguel = 'todos' | 'proximos' | 'anteriores';

export type AluguelRepository = {
    solicitar(payload: SolicitarAluguelPayload): Promise<AluguelCriado>;
};

export type AluguelListRepository = {
    listar(): Promise<AluguelResumo[]>;
};

export type AluguelConclusaoRepository = {
    concluir(aluguelId: number): Promise<void>;
};

export type AvaliacaoAluguelPayload = {
    nota: number;
    comentario: string;
};

export type AvaliacaoAluguelRepository = {
    avaliar(aluguelId: number, payload: AvaliacaoAluguelPayload): Promise<void>;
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

export async function concluirAluguel(
    repository: AluguelConclusaoRepository,
    aluguel: AluguelResumo,
): Promise<void> {
    if (!Number.isSafeInteger(aluguel.id) || aluguel.id <= 0) {
        throw new Error('Aluguel inválido para concluir.');
    }
    if (aluguel.concluido) {
        throw new Error('Este aluguel já foi concluído.');
    }

    await repository.concluir(aluguel.id);
}

export async function avaliarAluguel(
    repository: AvaliacaoAluguelRepository,
    aluguel: AluguelResumo,
    payload: AvaliacaoAluguelPayload,
): Promise<void> {
    if (!Number.isSafeInteger(aluguel.id) || aluguel.id <= 0) {
        throw new Error('Aluguel inválido para avaliar.');
    }
    if (!aluguel.concluido) {
        throw new Error('O aluguel precisa estar concluído antes da avaliação.');
    }
    if (aluguel.avaliado) {
        throw new Error('Este aluguel já foi avaliado.');
    }
    if (!Number.isInteger(payload.nota) || payload.nota < 1 || payload.nota > 5) {
        throw new Error('Selecione uma nota de 1 a 5.');
    }
    if (typeof payload.comentario !== 'string' || payload.comentario.trim().length > 500) {
        throw new Error('O comentário deve ter no máximo 500 caracteres.');
    }

    await repository.avaliar(aluguel.id, {
        nota: payload.nota,
        comentario: payload.comentario.trim(),
    });
}
