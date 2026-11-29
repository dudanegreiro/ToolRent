type ResultadoPeriodo = {
    valido: boolean;
    duracaoDias: number;
    mensagem: string | null;
};

function dataEmUtc(valor: string): Date | null {
    const dataIso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
    const dataBrasileira = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(valor);
    const ano = Number(dataIso?.[1] ?? dataBrasileira?.[3]);
    const mes = Number(dataIso?.[2] ?? dataBrasileira?.[2]);
    const dia = Number(dataIso?.[3] ?? dataBrasileira?.[1]);

    if (!ano || !mes || !dia) {
        return null;
    }

    const data = new Date(Date.UTC(ano, mes - 1, dia));
    if (
        data.getUTCFullYear() !== ano
        || data.getUTCMonth() !== mes - 1
        || data.getUTCDate() !== dia
    ) {
        return null;
    }

    return data;
}

export function normalizarDataReserva(valor: string): string | null {
    const data = dataEmUtc(valor.trim());
    if (!data) {
        return null;
    }

    return data.toISOString().slice(0, 10);
}

export function validarPeriodoAluguel(
    inicio: string,
    fim: string,
    periodoMinimo: number,
    hoje = new Date(),
): ResultadoPeriodo {
    const dataInicio = dataEmUtc(inicio.trim());
    const dataFim = dataEmUtc(fim.trim());

    if (!dataInicio || !dataFim) {
        return { valido: false, duracaoDias: 0, mensagem: 'Informe datas válidas no formato DD/MM/AAAA.' };
    }

    const dataAtual = new Date(Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()));
    if (dataInicio < dataAtual) {
        return { valido: false, duracaoDias: 0, mensagem: 'A data de início não pode estar no passado.' };
    }

    const duracaoDias = (dataFim.getTime() - dataInicio.getTime()) / 86_400_000;
    if (duracaoDias <= 0) {
        return { valido: false, duracaoDias: 0, mensagem: 'A data de término deve ser posterior à data de início.' };
    }

    if (!Number.isSafeInteger(periodoMinimo) || periodoMinimo < 1) {
        return { valido: false, duracaoDias, mensagem: 'O período mínimo anunciado é inválido.' };
    }

    if (duracaoDias < periodoMinimo) {
        return {
            valido: false,
            duracaoDias,
            mensagem: `O período mínimo para esta ferramenta é de ${periodoMinimo} ${periodoMinimo === 1 ? 'dia' : 'dias'}.`,
        };
    }

    return { valido: true, duracaoDias, mensagem: null };
}

export function calcularValorAluguel(
    duracaoDias: number,
    precoDiaria: number,
    precoSemanal: number,
): number {
    if (
        !Number.isSafeInteger(duracaoDias)
        || duracaoDias < 1
        || !Number.isFinite(precoDiaria)
        || precoDiaria < 0
        || !Number.isFinite(precoSemanal)
        || precoSemanal < 0
    ) {
        throw new Error('Não foi possível calcular o valor para este período.');
    }

    const semanas = Math.floor(duracaoDias / 7);
    const diasRestantes = duracaoDias % 7;
    const valorSemanal = precoSemanal > 0 ? precoSemanal : precoDiaria * 7;
    return Math.round((semanas * valorSemanal + diasRestantes * precoDiaria) * 100) / 100;
}
