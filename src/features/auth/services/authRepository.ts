import type {
    AtualizarUsuarioPayload,
    CadastroPayload,
    LoginPayload,
    RedefinirSenhaPayload,
    RedefinirSenhaResponse,
    SolicitarRedefinicaoPayload,
    SolicitarRedefinicaoResponse,
    LoginResponse,
    Usuario,
} from '@/features/auth/types';

// Lista do que o app precisa fazer com usuarios.
// O app usa a versao HTTP (auth/api/authHttp.ts) e os testes podem usar uma versao falsa.
export type AuthRepository = {
    cadastrar(dados: CadastroPayload): Promise<Usuario>;
    login(dados: LoginPayload): Promise<LoginResponse>;
    buscarPerfil(): Promise<Usuario>;
    atualizarPerfil(dados: AtualizarUsuarioPayload): Promise<Usuario>;
    solicitarRedefinicao(dados: SolicitarRedefinicaoPayload): Promise<SolicitarRedefinicaoResponse>;
    redefinirSenha(dados: RedefinirSenhaPayload): Promise<RedefinirSenhaResponse>;
};
