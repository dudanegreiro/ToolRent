// Tipos usados no login, cadastro e perfil

export type Usuario = {
    id: number;
    nome: string;
    email: string;
    cpf: string;
    telefone: string;
    data_cadastro: string;
};

export type LoginResponse = Usuario & {
    token: string;
    expira_em?: string;
};

export type CadastroPayload = {
    nome: string;
    email: string;
    cpf: string;
    telefone: string;
    senha: string;
};

export type LoginPayload = {
    email: string;
    senha: string;
};

export type AtualizarUsuarioPayload = {
    nome?: string;
    telefone?: string;
    senha?: string;
    senha_atual?: string;
};

export type SolicitarRedefinicaoPayload = {
    email: string;
};

export type SolicitarRedefinicaoResponse = {
    message: string;
    reset_token?: string;
};

export type RedefinirSenhaPayload = {
    token: string;
    nova_senha: string;
};

export type RedefinirSenhaResponse = {
    message: string;
};
