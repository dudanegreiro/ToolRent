import {
  validarCampoPerfil,
  type ProfileField,
} from '../domain/profileValidation.ts';
import type { AuthRepository } from './authRepository';
import type { AtualizarUsuarioPayload, Usuario } from '../types';

export async function atualizarPerfil(
  repository: AuthRepository,
  usuarioId: number,
  dados: AtualizarUsuarioPayload,
): Promise<Usuario> {
  if (!Number.isInteger(usuarioId) || usuarioId <= 0) {
    throw new Error('Não foi possível identificar o usuário logado.');
  }

  const fields: ProfileField[] = ['nome', 'telefone', 'senha'];
  const errors = fields
    .filter((field) => dados[field] !== undefined)
    .map((field) => validarCampoPerfil(field, dados[field] ?? ''))
    .filter(Boolean);

  if (errors.length > 0) {
    throw new Error(errors.join(' '));
  }

  return repository.atualizar(usuarioId, dados);
}
