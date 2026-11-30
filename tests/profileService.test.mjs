import assert from 'node:assert/strict';
import { test } from 'node:test';

import { atualizarPerfil } from '../src/features/auth/services/profileService.ts';

function criarRepositorioUsuario() {
  return {
    chamadas: [],
    async atualizarPerfil(dados) {
      this.chamadas.push({ dados });
      return { id: 7, ...dados };
    },
  };
}

test('alteração inválida do perfil não chama o repositório', async () => {
  const repository = criarRepositorioUsuario();

  await assert.rejects(
    atualizarPerfil(repository, { nome: ' ', telefone: '1199' }),
    /Informe seu nome.*telefone/,
  );
  await assert.rejects(
    atualizarPerfil(repository, {
      nome: 'Caio',
      telefone: '11999999999',
      senha: 'curta',
    }),
    /pelo menos 8 caracteres/,
  );
  await assert.rejects(
    atualizarPerfil(repository, {
      nome: 'Caio',
      telefone: '11999999999',
      senha: 'senha-segura-123',
    }),
    /senha atual/,
  );
  assert.deepEqual(repository.chamadas, []);
});

test('perfil válido envia nome, telefone e somente senha preenchida', async () => {
  const repository = criarRepositorioUsuario();

  await atualizarPerfil(repository, {
    nome: 'Caio',
    telefone: '11999999999',
  });
  assert.deepEqual(repository.chamadas, [{
    dados: { nome: 'Caio', telefone: '11999999999' },
  }]);

  await atualizarPerfil(repository, {
    nome: 'Caio',
    telefone: '11999999999',
    senha: 'senha123',
    senha_atual: 'senha-atual',
  });
  assert.deepEqual(repository.chamadas[1].dados, {
    nome: 'Caio',
    telefone: '11999999999',
    senha: 'senha123',
    senha_atual: 'senha-atual',
  });
});

test('falha da API propaga o erro sem alterar os dados recebidos', async () => {
  const dados = { nome: 'Caio', telefone: '11999999999' };
  const repository = {
    async atualizarPerfil() {
      throw new Error('Falha ao salvar.');
    },
  };

  await assert.rejects(atualizarPerfil(repository, dados), /Falha ao salvar/);
  assert.deepEqual(dados, { nome: 'Caio', telefone: '11999999999' });
});
