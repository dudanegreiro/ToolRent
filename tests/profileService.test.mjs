import assert from 'node:assert/strict';
import { test } from 'node:test';

import { atualizarPerfil } from '../src/features/auth/services/profileService.ts';

function criarRepositorioUsuario() {
  return {
    chamadas: [],
    async atualizar(usuarioId, dados) {
      this.chamadas.push({ usuarioId, dados });
      return { id: usuarioId, ...dados };
    },
  };
}

test('alteração inválida do perfil não chama o repositório', async () => {
  const repository = criarRepositorioUsuario();

  await assert.rejects(
    atualizarPerfil(repository, 1, { nome: ' ', telefone: '1199' }),
    /Informe seu nome.*telefone/,
  );
  await assert.rejects(
    atualizarPerfil(repository, 1, {
      nome: 'Caio',
      telefone: '11999999999',
      senha: 'curta',
    }),
    /pelo menos 8 caracteres/,
  );
  assert.deepEqual(repository.chamadas, []);
});

test('perfil válido envia nome, telefone e somente senha preenchida', async () => {
  const repository = criarRepositorioUsuario();

  await atualizarPerfil(repository, 7, {
    nome: 'Caio',
    telefone: '11999999999',
  });
  assert.deepEqual(repository.chamadas, [{
    usuarioId: 7,
    dados: { nome: 'Caio', telefone: '11999999999' },
  }]);

  await atualizarPerfil(repository, 7, {
    nome: 'Caio',
    telefone: '11999999999',
    senha: 'senha123',
  });
  assert.equal(repository.chamadas[1].dados.senha, 'senha123');
});

test('falha da API propaga o erro sem alterar os dados recebidos', async () => {
  const dados = { nome: 'Caio', telefone: '11999999999' };
  const repository = {
    async atualizar() {
      throw new Error('Falha ao salvar.');
    },
  };

  await assert.rejects(atualizarPerfil(repository, 7, dados), /Falha ao salvar/);
  assert.deepEqual(dados, { nome: 'Caio', telefone: '11999999999' });
});
