export type TipoNegociacao = 'MENSAGEM' | 'PROPOSTA';

export type Negociacao = {
    id: number;
    aluguel_id: number;
    data: string;
    mensagem: string;
    tipo: TipoNegociacao;
    valor_proposto: number | null;
    usuario_id: number;
    usuario_nome: string;
    destinatario_id: number;
    destinatario_nome: string;
};

export type EnvioNegociacao = {
    tipo: TipoNegociacao;
    mensagem: string;
    valor_proposto?: number;
};

export type ConversaRepository = {
    listar(aluguelId: number): Promise<Negociacao[]>;
    enviar(aluguelId: number, payload: EnvioNegociacao): Promise<Negociacao>;
    reenviar(aluguelId: number, negociacaoId: number): Promise<Negociacao>;
};

export function ordenarConversa(negociacoes: Negociacao[]): Negociacao[] {
    return [...negociacoes].sort((a, b) => (
        a.data.localeCompare(b.data) || a.id - b.id
    ));
}

export function adicionarNegociacaoConfirmada(
    historico: Negociacao[],
    negociacao: Negociacao,
): Negociacao[] {
    return ordenarConversa([
        ...historico.filter((item) => item.id !== negociacao.id),
        negociacao,
    ]);
}

export async function listarConversa(
    repository: ConversaRepository,
    aluguelId: number,
): Promise<Negociacao[]> {
    validarAluguelId(aluguelId);
    return ordenarConversa(await repository.listar(aluguelId));
}

export async function enviarNegociacao(
    repository: ConversaRepository,
    aluguelId: number,
    remetenteId: number,
    payload: EnvioNegociacao,
    historico: Negociacao[],
): Promise<Negociacao> {
    validarAluguelId(aluguelId);
    if (!Number.isSafeInteger(remetenteId) || remetenteId <= 0) {
        throw new Error('Sessão inválida. Faça login novamente.');
    }

    const mensagem = payload.mensagem.trim();
    if (payload.tipo === 'MENSAGEM' && !mensagem) {
        throw new Error('Escreva uma mensagem antes de enviar.');
    }
    if (payload.tipo === 'PROPOSTA') {
        const valorProposto = Number(payload.valor_proposto);
        const valorEmCentavos = valorProposto * 100;
        const casasDecimaisInvalidas = Math.abs(
            valorEmCentavos - Math.round(valorEmCentavos),
        ) > Number.EPSILON * Math.max(1, Math.abs(valorEmCentavos));
        if (
            !Number.isFinite(valorProposto)
            || valorProposto <= 0
            || valorProposto > 99_999_999.99
            || casasDecimaisInvalidas
        ) {
            throw new Error('Informe uma proposta positiva com no máximo duas casas decimais.');
        }
    }

    const valor = payload.tipo === 'PROPOSTA' ? Number(payload.valor_proposto) : null;
    const duplicado = historico.some((item) => (
        item.usuario_id === remetenteId
        && item.tipo === payload.tipo
        && item.mensagem === mensagem
        && item.valor_proposto === valor
    ));
    if (duplicado) {
        throw new Error('Este envio já existe. Use a ação explícita “Reenviar” no registro original.');
    }

    return repository.enviar(aluguelId, {
        tipo: payload.tipo,
        mensagem,
        ...(valor === null ? {} : { valor_proposto: valor }),
    });
}

export async function reenviarNegociacao(
    repository: ConversaRepository,
    aluguelId: number,
    negociacaoId: number,
    remetenteId: number,
    historico: Negociacao[],
): Promise<Negociacao> {
    validarAluguelId(aluguelId);
    if (!Number.isSafeInteger(negociacaoId) || negociacaoId <= 0) {
        throw new Error('Envio original inválido.');
    }
    if (!historico.some((item) => item.id === negociacaoId && item.usuario_id === remetenteId)) {
        throw new Error('Só é possível reenviar um registro seu desta conversa.');
    }
    return repository.reenviar(aluguelId, negociacaoId);
}

function validarAluguelId(aluguelId: number) {
    if (!Number.isSafeInteger(aluguelId) || aluguelId <= 0) {
        throw new Error('Aluguel inválido.');
    }
}
