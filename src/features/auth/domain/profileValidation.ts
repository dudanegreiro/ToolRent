export type ProfileField = 'nome' | 'telefone' | 'senha';

export function validarNomePerfil(nome: string): string {
  if (!nome.trim()) {
    return 'Informe seu nome.';
  }
  if (nome.trim().length > 100) {
    return 'O nome pode ter no máximo 100 caracteres.';
  }
  return '';
}

export function validarTelefonePerfil(telefone: string): string {
  const digits = telefone.replace(/\D/g, '');

  if (digits.length < 10 || digits.length > 11) {
    return 'Informe um telefone com DDD e 10 ou 11 dígitos.';
  }

  return '';
}

export function validarSenhaPerfil(senha: string): string {
  if (senha.trim() && senha.trim().length < 8) {
    return 'Use pelo menos 8 caracteres para a nova senha.';
  }

  return '';
}

export function validarCampoPerfil(campo: ProfileField, valor: string): string {
  switch (campo) {
    case 'nome':
      return validarNomePerfil(valor);
    case 'telefone':
      return validarTelefonePerfil(valor);
    case 'senha':
      return validarSenhaPerfil(valor);
  }
}
