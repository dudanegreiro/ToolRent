export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isEmailValid(email: string): boolean {
  return EMAIL_PATTERN.test(email.trim());
}

export function getPasswordGuidance(password: string): string {
  if (!password) {
    return 'A nova senha é obrigatória.';
  }

  if (password.length < 8) {
    return 'Use pelo menos 8 caracteres.';
  }

  return '';
}

