// Testes dos servicos usando repositorios falsos (sem chamar o backend de verdade)
// Rodar com: npm test

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { listarMeusAnuncios, publicarAnuncio } from '../src/features/anuncios/services/anuncioService.ts';
import {
    avaliarAluguel,
    concluirAluguel,
    filtrarAlugueisPorData,
    listarAcoesAluguel,
    listarAvaliacoesAluguel,
    listarMeusAlugueis,
    solicitarAluguel,
    transicionarAluguel,
} from '../src/features/alugueis/services/aluguelService.ts';
import {
    adicionarNegociacaoConfirmada,
    enviarNegociacao,
    listarConversa,
    reenviarNegociacao,
} from '../src/features/alugueis/services/conversaService.ts';
import {
    adicionarBlobFotoValidado,
    MAX_TAMANHO_FOTO_BYTES,
} from '../src/features/ferramentas/domain/fotoBlob.ts';

// Repositorio falso de ferramentas: guarda o que foi criado numa lista
function criarFerramentasFalsas() {
    return {
        criadas: [],
        chamadasListaPublica: 0,
        chamadasListaPropria: 0,

        async listar() {
            this.chamadasListaPublica += 1;
            return [
                { id: 1, nome: 'Furadeira', usuario_id: 1 },
                { id: 2, nome: 'Serra', usuario_id: 2 },
                { id: 3, nome: 'Martelo', usuario_id: 1 },
            ];
        },

        async listarDoUsuario() {
            this.chamadasListaPropria += 1;
            return [
                { id: 1, nome: 'Furadeira', usuario_id: 1 },
                { id: 2, nome: 'Serra', usuario_id: 2 },
                { id: 3, nome: 'Martelo', usuario_id: 1 },
            ];
        },

        async criar(dados) {
            this.criadas.push(dados);
            return { id: 99, ...dados };
        },

        async atualizar() {
            throw new Error('nao usado neste teste');
        },

        async excluir() {
            throw new Error('nao usado neste teste');
        },
    };
}

// Repositorio falso de fotos que sempre funciona
const fotosQueFuncionam = {
    async enviar(uri, indice) {
        return { id: indice + 1, url: `http://localhost:8001/media/fotos/foto-${indice}.jpg` };
    },
};

// Repositorio falso de fotos que sempre da erro
const fotosComErro = {
    async enviar() {
        throw new Error('Não foi possível enviar a foto.');
    },
};

// Anuncio de exemplo, igual ao que a tela de revisao monta
function anuncioDeExemplo() {
    return {
        nome: 'Furadeira de impacto',
        marca: 'Bosch',
        modelo: 'GSB 550',
        estado_conservacao: 'Bom',
        descricao: 'Furadeira em bom estado',
        itens_inclusos: 'Maleta',
        preco_diaria: 20,
        periodo_minimo: 1,
        exige_caucao: false,
        politica_cancelamento: 'Flexível',
        endereco: 'Rua 1',
        bairro: 'Centro',
        cidade: 'Palmas',
        entrega: true,
        fotosLocais: ['file:///foto-a.jpg', 'file:///foto-b.jpg'],
        usuario_id: 1,
        categoria_id: 2,
    };
}

test('publicarAnuncio envia as fotos e cria a ferramenta', async () => {
    const ferramentas = criarFerramentasFalsas();

    const criada = await publicarAnuncio(ferramentas, fotosQueFuncionam, anuncioDeExemplo());

    assert.equal(criada.id, 99);
    assert.equal(ferramentas.criadas.length, 1);
    assert.deepEqual(ferramentas.criadas[0].foto_ids, [1, 2]);
});

test('publicarAnuncio calcula o preco semanal', async () => {
    const ferramentas = criarFerramentasFalsas();

    await publicarAnuncio(ferramentas, fotosQueFuncionam, anuncioDeExemplo());

    // 20 x 7 = 140, com 10% de desconto = 126
    assert.equal(ferramentas.criadas[0].preco_semanal.toFixed(2), '126.00');
});

test('publicarAnuncio nao manda os caminhos locais das fotos para o backend', async () => {
    const ferramentas = criarFerramentasFalsas();

    await publicarAnuncio(ferramentas, fotosQueFuncionam, anuncioDeExemplo());

    assert.equal(ferramentas.criadas[0].fotosLocais, undefined);
});

test('[US20/US21/RF13/RNF26/RNF29] falha ao enviar foto preserva selecao e nao publica anuncio', async () => {
    const ferramentas = criarFerramentasFalsas();
    const anuncio = anuncioDeExemplo();

    await assert.rejects(
        publicarAnuncio(ferramentas, fotosComErro, anuncio),
        { message: 'Não foi possível enviar a foto.' },
    );

    assert.equal(ferramentas.criadas.length, 0);
    assert.deepEqual(anuncio.fotosLocais, ['file:///foto-a.jpg', 'file:///foto-b.jpg']);
});

test('publicarAnuncio descarta uploads pendentes se uma foto posterior falhar', async () => {
    const ferramentas = criarFerramentasFalsas();
    const fotosDescartadas = [];
    let chamadas = 0;
    const fotos = {
        async enviar() {
            chamadas += 1;
            if (chamadas === 2) {
                throw new Error('Arquivo inválido.');
            }
            return { id: 8, url: 'https://exemplo.test/foto.jpg' };
        },
        async descartar(id) {
            fotosDescartadas.push(id);
        },
    };

    await assert.rejects(
        publicarAnuncio(ferramentas, fotos, anuncioDeExemplo()),
        { message: 'Arquivo inválido.' },
    );

    assert.deepEqual(fotosDescartadas, [8]);
    assert.equal(ferramentas.criadas.length, 0);
});

test('publicarAnuncio descarta todas as fotos se a criacao do anuncio falhar', async () => {
    const ferramentas = criarFerramentasFalsas();
    ferramentas.criar = async () => {
        throw new Error('Publicação inválida.');
    };
    const fotosDescartadas = [];
    const fotos = {
        async enviar(uri, indice) {
            return { id: indice + 1, url: uri };
        },
        async descartar(id) {
            fotosDescartadas.push(id);
        },
    };

    await assert.rejects(
        publicarAnuncio(ferramentas, fotos, anuncioDeExemplo()),
        { message: 'Publicação inválida.' },
    );

    assert.deepEqual(fotosDescartadas, [1, 2]);
});

test('publicarAnuncio rejeita lista vazia antes de enviar fotos', async () => {
    const ferramentas = criarFerramentasFalsas();
    const fotosEnviadas = [];

    await assert.rejects(
        publicarAnuncio(ferramentas, {
            async enviar(uri) {
                fotosEnviadas.push(uri);
                return { id: 1, url: 'https://exemplo.test/foto.jpg' };
            },
        }, { ...anuncioDeExemplo(), fotosLocais: [] }),
        { message: 'Adicione de 1 a 6 fotos válidas antes de publicar o anúncio.' },
    );

    assert.deepEqual(fotosEnviadas, []);
    assert.equal(ferramentas.criadas.length, 0);
});

test('publicarAnuncio rejeita mais de seis fotos antes de enviar', async () => {
    const ferramentas = criarFerramentasFalsas();
    const fotosEnviadas = [];

    await assert.rejects(
        publicarAnuncio(ferramentas, {
            async enviar(uri) {
                fotosEnviadas.push(uri);
                return { id: 1, url: 'https://exemplo.test/foto.jpg' };
            },
        }, { ...anuncioDeExemplo(), fotosLocais: Array(7).fill('file:///foto.jpg') }),
        { message: 'Adicione de 1 a 6 fotos válidas antes de publicar o anúncio.' },
    );

    assert.deepEqual(fotosEnviadas, []);
});

test('blob que nao e imagem nao e adicionado ao envio', () => {
    const formData = new FormData();

    assert.throws(
        () => adicionarBlobFotoValidado(formData, new Blob(['texto'], { type: 'text/plain' }), 'foto.jpg'),
        { message: 'Selecione um arquivo de imagem válido.' },
    );

    assert.deepEqual([...formData.entries()], []);
});

test('blob de imagem vazio nao e adicionado ao envio', () => {
    const formData = new FormData();

    assert.throws(
        () => adicionarBlobFotoValidado(formData, new Blob([], { type: 'image/jpeg' }), 'foto.jpg'),
        { message: 'Selecione um arquivo de imagem válido.' },
    );

    assert.deepEqual([...formData.entries()], []);
});

test('blob maior que cinco megabytes nao e adicionado ao envio', () => {
    const formData = new FormData();
    const foto = new Blob([new Uint8Array(MAX_TAMANHO_FOTO_BYTES + 1)], { type: 'image/jpeg' });

    assert.throws(
        () => adicionarBlobFotoValidado(formData, foto, 'foto.jpg'),
        { message: 'Cada foto deve ter no máximo 5 MB.' },
    );

    assert.deepEqual([...formData.entries()], []);
});

test('blob de imagem valido e adicionado ao envio', () => {
    const formData = new FormData();
    const foto = new Blob(['imagem'], { type: 'image/jpeg' });

    adicionarBlobFotoValidado(formData, foto, 'foto.jpg');

    assert.equal([...formData.entries()].length, 1);
});

test('listarMeusAnuncios usa a consulta autenticada e descarta itens de outros usuarios', async () => {
    const ferramentas = criarFerramentasFalsas();

    const minhas = await listarMeusAnuncios(ferramentas, '1');

    assert.deepEqual(minhas.map((ferramenta) => ferramenta.nome), ['Furadeira', 'Martelo']);
    assert.equal(ferramentas.chamadasListaPublica, 0);
    assert.equal(ferramentas.chamadasListaPropria, 1);
});

test('solicitarAluguel bloqueia datas invalidas e periodo minimo antes da requisicao', async () => {
    let chamadas = 0;
    const repositorio = {
        async solicitar(payload) {
            chamadas += 1;
            return { id: 1, valor_total: 100, ...payload };
        },
    };
    const hoje = new Date(2026, 0, 1);

    const periodosInvalidos = [
        ['31/02/2026', '05/03/2026', 'Informe datas válidas no formato DD/MM/AAAA.'],
        ['02/01/2026', '02/01/2026', 'A data de término deve ser posterior à data de início.'],
        ['05/01/2026', '03/01/2026', 'A data de término deve ser posterior à data de início.'],
        ['31/12/2025', '03/01/2026', 'A data de início não pode estar no passado.'],
    ];

    for (const [data_inicio, data_fim, message] of periodosInvalidos) {
        await assert.rejects(
            solicitarAluguel(repositorio, {
                ferramenta_id: 7,
                data_inicio,
                data_fim,
            }, 1, hoje),
            { message },
        );
    }

    await assert.rejects(
        solicitarAluguel(repositorio, {
            ferramenta_id: 7,
            data_inicio: '02/01/2026',
            data_fim: '04/01/2026',
        }, 3, hoje),
        { message: 'O período mínimo para esta ferramenta é de 3 dias.' },
    );

    assert.equal(chamadas, 0);
});

test('listarConversa mantém mensagens e propostas em ordem cronológica estável', async () => {
    const historico = [
        { id: 2, data: '2026-03-01T10:00:00Z' },
        { id: 1, data: '2026-03-01T10:00:00Z' },
        { id: 3, data: '2026-03-02T10:00:00Z' },
    ];
    const ordenado = await listarConversa({
        async listar() {
            return historico;
        },
    }, 7);

    assert.deepEqual(ordenado.map((item) => item.id), [1, 2, 3]);
    assert.deepEqual(historico.map((item) => item.id), [2, 1, 3]);
});

test('adicionarNegociacaoConfirmada atualiza o histórico em ordem sem duplicar o registro', () => {
    const anterior = [
        { id: 2, data: '2026-03-02T10:00:00Z' },
        { id: 1, data: '2026-03-01T10:00:00Z' },
    ];
    const confirmada = { id: 2, data: '2026-03-03T10:00:00Z' };

    const atualizado = adicionarNegociacaoConfirmada(anterior, confirmada);

    assert.deepEqual(atualizado, [
        { id: 1, data: '2026-03-01T10:00:00Z' },
        confirmada,
    ]);
    assert.deepEqual(anterior[0], { id: 2, data: '2026-03-02T10:00:00Z' });
});

test('enviarNegociacao valida conteúdo e bloqueia envio duplicado antes do repositório', async () => {
    const chamadas = [];
    const repositorio = {
        async enviar(aluguelId, payload) {
            chamadas.push({ aluguelId, payload });
            return { id: chamadas.length + 2 };
        },
    };
    const mensagemExistente = {
        id: 2,
        usuario_id: 8,
        tipo: 'MENSAGEM',
        mensagem: 'Olá',
        valor_proposto: null,
    };

    await assert.rejects(
        enviarNegociacao(repositorio, 7, 8, {
            tipo: 'MENSAGEM',
            mensagem: ' Olá ',
        }, [mensagemExistente]),
        { message: 'Este envio já existe. Use a ação explícita “Reenviar” no registro original.' },
    );
    await assert.rejects(
        enviarNegociacao(repositorio, 7, 8, {
            tipo: 'PROPOSTA',
            mensagem: '',
            valor_proposto: 10.001,
        }, []),
        { message: 'Informe uma proposta positiva com no máximo duas casas decimais.' },
    );
    await assert.rejects(
        enviarNegociacao(repositorio, 7, 8, {
            tipo: 'MENSAGEM',
            mensagem: '   ',
        }, []),
        { message: 'Escreva uma mensagem antes de enviar.' },
    );

    assert.deepEqual(chamadas, []);
    await enviarNegociacao(repositorio, 7, 8, {
        tipo: 'PROPOSTA',
        mensagem: '',
        valor_proposto: 1.15,
    }, []);
    assert.equal(chamadas[0].payload.valor_proposto, 1.15);
});

test('[US34/RF35/RNF04/RNF29] falha no envio preserva rascunho e histórico da conversa', async () => {
    const rascunho = { tipo: 'MENSAGEM', mensagem: '  Ainda quero alugar  ' };
    const historico = [{
        id: 2,
        usuario_id: 8,
        tipo: 'MENSAGEM',
        mensagem: 'Olá',
        valor_proposto: null,
    }];
    const repository = {
        async enviar() {
            throw new Error('Servidor indisponível.');
        },
    };

    await assert.rejects(
        enviarNegociacao(repository, 7, 8, rascunho, historico),
        { message: 'Servidor indisponível.' },
    );

    assert.deepEqual(rascunho, { tipo: 'MENSAGEM', mensagem: '  Ainda quero alugar  ' });
    assert.deepEqual(historico, [{
        id: 2,
        usuario_id: 8,
        tipo: 'MENSAGEM',
        mensagem: 'Olá',
        valor_proposto: null,
    }]);
});

test('[US26/RF26/RNF04/RNF29] falha ao solicitar aluguel preserva datas digitadas', async () => {
    const formulario = {
        ferramenta_id: 7,
        data_inicio: '02/01/2026',
        data_fim: '05/01/2026',
    };
    const repository = {
        async solicitar() {
            throw new Error('Servidor indisponível.');
        },
    };

    await assert.rejects(
        solicitarAluguel(repository, formulario, 1, new Date(2026, 0, 1)),
        { message: 'Servidor indisponível.' },
    );

    assert.deepEqual(formulario, {
        ferramenta_id: 7,
        data_inicio: '02/01/2026',
        data_fim: '05/01/2026',
    });
});

test('reenviarNegociacao exige ação sobre registro próprio e encaminha sua referência', async () => {
    const chamadas = [];
    const historico = [{
        id: 2,
        usuario_id: 8,
        tipo: 'MENSAGEM',
        mensagem: 'Olá',
        valor_proposto: null,
    }];
    const repositorio = {
        async reenviar(aluguelId, negociacaoId) {
            chamadas.push({ aluguelId, negociacaoId });
            return { id: 3 };
        },
    };

    await assert.rejects(
        reenviarNegociacao(repositorio, 7, 2, 9, historico),
        { message: 'Só é possível reenviar um registro seu desta conversa.' },
    );
    await reenviarNegociacao(repositorio, 7, 2, 8, historico);

    assert.deepEqual(chamadas, [{ aluguelId: 7, negociacaoId: 2 }]);
});

test('solicitarAluguel normaliza datas antes de chamar o repositorio', async () => {
    const payloads = [];
    const repositorio = {
        async solicitar(payload) {
            payloads.push(payload);
            return { id: 18, valor_total: 400, ...payload };
        },
    };

    const aluguel = await solicitarAluguel(repositorio, {
        ferramenta_id: 7,
        data_inicio: '02/01/2026',
        data_fim: '12/01/2026',
    }, 3, new Date(2026, 0, 1));

    assert.equal(aluguel.id, 18);
    assert.equal(payloads.length, 1);
    assert.deepEqual(payloads[0], {
        ferramenta_id: 7,
        data_inicio: '2026-01-02',
        data_fim: '2026-01-12',
    });
});

test('listarMeusAnuncios devolve lista vazia se o usuario nao tem anuncios', async () => {
    const ferramentas = criarFerramentasFalsas();

    const minhas = await listarMeusAnuncios(ferramentas, '50');

    assert.deepEqual(minhas, []);
});

test('listarMeusAlugueis mantem somente alugueis dos quais o usuario participa', async () => {
    let chamadas = 0;
    const repository = {
        async listar() {
            chamadas += 1;
            return [
                { id: 1, locatario_id: 7, locador_id: 12 },
                { id: 2, locatario_id: 12, locador_id: 7 },
                { id: 3, locatario_id: 12, locador_id: 15 },
            ];
        },
    };

    const meusAlugueis = await listarMeusAlugueis(repository, '7');

    assert.deepEqual(meusAlugueis.map(({ id }) => id), [1, 2]);
    assert.equal(chamadas, 1);
});

test('listarMeusAlugueis rejeita sessao invalida sem consultar o repositorio', async () => {
    let chamadas = 0;

    await assert.rejects(
        listarMeusAlugueis({
            async listar() {
                chamadas += 1;
                return [];
            },
        }, '0'),
        { message: 'Sessão de usuário inválida. Faça login novamente.' },
    );

    assert.equal(chamadas, 0);
});

test('transicionarAluguel encaminha cada ação do fluxo e valida o identificador', async () => {
    const chamadas = [];
    const repository = {
        async transicionar(aluguelId, acao) {
            chamadas.push({ aluguelId, acao });
            const status = {
                APROVAR: 'APROVADO',
                RECUSAR: 'RECUSADO',
                CANCELAR: 'CANCELADO',
                CONCLUIR: 'CONCLUIDO',
            }[acao];
            return { id: aluguelId, status, data_atualizacao: '2026-01-01T00:00:00Z' };
        },
        async listarAvaliacoes() {
            return [];
        },
        async avaliar() {
            throw new Error('não usado neste teste');
        },
    };

    for (const [acao, status] of Object.entries({
        APROVAR: 'APROVADO',
        RECUSAR: 'RECUSADO',
        CANCELAR: 'CANCELADO',
        CONCLUIR: 'CONCLUIDO',
    })) {
        assert.deepEqual(await transicionarAluguel(repository, 7, acao), {
            id: 7,
            status,
            data_atualizacao: '2026-01-01T00:00:00Z',
        });
    }
    await assert.rejects(
        transicionarAluguel(repository, 0, 'RECUSAR'),
        { message: 'Aluguel inválido.' },
    );
    assert.deepEqual(chamadas, ['APROVAR', 'RECUSAR', 'CANCELAR', 'CONCLUIR'].map((acao) => ({
        aluguelId: 7,
        acao,
    })));
});

test('listarAcoesAluguel respeita estado, participante e período vigente', () => {
    const aluguel = {
        id: 1,
        data_inicio: '2026-01-12',
        data_fim: '2026-01-14',
        locatario_id: 7,
        locador_id: 8,
        status: 'SOLICITADO',
    };
    const hoje = new Date(2026, 0, 10);

    assert.deepEqual(listarAcoesAluguel(aluguel, 8, hoje), ['APROVAR', 'RECUSAR']);
    assert.deepEqual(listarAcoesAluguel(aluguel, 7, hoje), ['CANCELAR']);
    assert.deepEqual(listarAcoesAluguel(aluguel, 9, hoje), []);
    assert.deepEqual(listarAcoesAluguel({ ...aluguel, status: 'APROVADO' }, 7, hoje), ['CANCELAR']);
    assert.deepEqual(listarAcoesAluguel({
        ...aluguel,
        data_inicio: '2026-01-09',
        data_fim: '2026-01-10',
        status: 'APROVADO',
    }, 8, hoje), ['CONCLUIR']);
    assert.deepEqual(listarAcoesAluguel({ ...aluguel, status: 'CONCLUIDO' }, 7, hoje), []);
});

test('avaliarAluguel valida e normaliza antes de chamar o repositorio', async () => {
    const chamadas = [];
    const repository = {
        async transicionar() {
            throw new Error('não usado neste teste');
        },
        async listarAvaliacoes(aluguelId) {
            return [{ aluguel_id: aluguelId, nota: 5 }];
        },
        async avaliar(aluguelId, payload) {
            chamadas.push({ aluguelId, payload });
            return { id: 3, aluguel_id: aluguelId, ...payload };
        },
    };

    await assert.rejects(
        avaliarAluguel(repository, 7, 8, 0, ''),
        { message: 'A nota deve estar entre 1 e 5.' },
    );
    await assert.rejects(
        avaliarAluguel(repository, 7, 8, 5, 'x'.repeat(501)),
        { message: 'O comentário deve ter no máximo 500 caracteres.' },
    );
    const criada = await avaliarAluguel(repository, 7, 8, 4, '  Boa experiência.  ');

    assert.equal(criada.nota, 4);
    assert.deepEqual(chamadas, [{
        aluguelId: 7,
        payload: { nota: 4, comentario: 'Boa experiência.' },
    }]);
    assert.deepEqual(await listarAvaliacoesAluguel(repository, 7), [
        { aluguel_id: 7, nota: 5 },
    ]);
});

test('filtrarAlugueisPorData separa solicitacoes futuras e anteriores', () => {
    const alugueis = [
        { id: 1, data_inicio: '2026-01-09' },
        { id: 2, data_inicio: '2026-01-10' },
        { id: 3, data_inicio: '2026-01-11' },
    ];
    const hoje = new Date(2026, 0, 10);

    assert.deepEqual(
        filtrarAlugueisPorData(alugueis, 'proximos', hoje).map(({ id }) => id),
        [2, 3],
    );
    assert.deepEqual(
        filtrarAlugueisPorData(alugueis, 'anteriores', hoje).map(({ id }) => id),
        [1],
    );
    assert.deepEqual(filtrarAlugueisPorData(alugueis, 'todos', hoje), alugueis);
});

test('avaliarAluguel rejeita campos invalidos antes de chamar o repositorio', async () => {
    const chamadas = [];
    const repositorio = {
        async avaliar(id, payload) {
            chamadas.push({ id, payload });
        },
    };
    const aluguel = {
        id: 8,
        concluido: true,
        avaliado: false,
    };

    for (const payload of [
        { nota: 0, comentario: '' },
        { nota: 6, comentario: '' },
        { nota: 2.5, comentario: '' },
        { nota: 5, comentario: 'x'.repeat(501) },
    ]) {
        await assert.rejects(avaliarAluguel(repositorio, aluguel, payload));
    }

    await assert.rejects(
        avaliarAluguel(repositorio, { ...aluguel, concluido: false }, { nota: 5, comentario: '' }),
        { message: 'O aluguel precisa estar concluído antes da avaliação.' },
    );
    await assert.rejects(
        avaliarAluguel(repositorio, { ...aluguel, avaliado: true }, { nota: 5, comentario: '' }),
        { message: 'Este aluguel já foi avaliado.' },
    );
    assert.deepEqual(chamadas, []);
});

test('avaliarAluguel normaliza comentario e envia somente uma nota valida', async () => {
    const chamadas = [];
    const repositorio = {
        async avaliar(id, payload) {
            chamadas.push({ id, payload });
        },
    };

    await avaliarAluguel(repositorio, {
        id: 8,
        concluido: true,
        avaliado: false,
    }, { nota: 4, comentario: '  Bom atendimento  ' });

    assert.deepEqual(chamadas, [{ id: 8, payload: { nota: 4, comentario: 'Bom atendimento' } }]);
});

test('concluirAluguel permite confirmacao explicita e bloqueia repeticao antes da requisicao', async () => {
    let chamadas = 0;
    const repositorio = {
        async concluir() {
            chamadas += 1;
        },
    };
    const aluguel = { id: 8, data_fim: '2026-01-10', concluido: false };

    await concluirAluguel(repositorio, aluguel);
    await assert.rejects(
        concluirAluguel(repositorio, { ...aluguel, concluido: true }),
        { message: 'Este aluguel já foi concluído.' },
    );
    assert.equal(chamadas, 1);
});
