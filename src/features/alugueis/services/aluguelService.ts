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

export type AluguelRepository = {
    solicitar(payload: SolicitarAluguelPayload): Promise<AluguelCriado>;
};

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
