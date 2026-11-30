import {
  validarCampoPerfil,
  type ProfileField,
} from '../domain/profileValidation.ts';
import type { AuthRepository } from './authRepository';
import type { AtualizarUsuarioPayload, Usuario } from '../types';

export async function atualizarPerfil(
  repository: AuthRepository,
  dados: AtualizarUsuarioPayload,
): Promise<Usuario> {
  const fields: ProfileField[] = ['nome', 'telefone', 'senha'];
  const errors = fields
    .filter((field) => dados[field] !== undefined)
    .map((field) => validarCampoPerfil(field, dados[field] ?? ''))
    .filter(Boolean);

  if (errors.length > 0) {
    throw new Error(errors.join(' '));
  }

  if (dados.senha?.trim() && !dados.senha_atual?.trim()) {
    throw new Error('Informe sua senha atual para definir uma nova senha.');
  }

  return repository.atualizarPerfil(dados);
}
