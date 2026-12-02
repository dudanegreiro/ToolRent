import type { AuthRepository } from '@/features/auth/services/authRepository';
import type { LoginResponse, Usuario } from '@/features/auth/types';
import { request } from '@/shared/http';

// Implementacao do AuthRepository chamando o backend Django
export const authHttp: AuthRepository = {
    cadastrar(dados) {
        return request<Usuario>('/usuarios', {
            method: 'POST',
            body: JSON.stringify(dados),
        });
    },

    login(dados) {
        return request<LoginResponse>('/login', {
            method: 'POST',
            body: JSON.stringify(dados),
        });
    },

    buscarPerfil() {
        return request<Usuario>('/usuarios/me', {
            method: 'GET',
        });
    },

    atualizarPerfil(dados) {
        return request<Usuario>('/usuarios/me', {
            method: 'PATCH',
            body: JSON.stringify(dados),
        });
    },

    solicitarRedefinicao(dados) {
        return request<{ message: string }>('/recuperar-senha', {
            method: 'POST',
            body: JSON.stringify(dados),
        });
    },

    redefinirSenha(dados) {
        return request<{ message: string }>('/redefinir-senha', {
            method: 'POST',
            body: JSON.stringify(dados),
        });
    },
};
