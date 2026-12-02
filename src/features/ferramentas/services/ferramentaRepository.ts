import type { Ferramenta, FerramentaPayload } from '@/features/ferramentas/types';

// Lista do que o app precisa fazer com ferramentas.
// O app usa a versao HTTP (ferramentas/api/ferramentaHttp.ts) e os testes usam uma versao falsa.
export type FerramentaRepository = {
    listar(filtros?: {
        texto?: string;
        categoria_id?: number;
        disponibilidade?: boolean;
        preco_min?: number;
        preco_max?: number;
        cidade?: string;
        bairro?: string;
        ordenar?: 'padrao' | 'menor' | 'maior';
        excluir_usuario_id?: number | string;
    }): Promise<Ferramenta[]>;
    listarDoUsuario(): Promise<Ferramenta[]>;
    obter(id: number): Promise<Ferramenta>;
    criar(dados: FerramentaPayload): Promise<Ferramenta>;
    atualizar(id: number, dados: Partial<FerramentaPayload>): Promise<Ferramenta>;
    excluir(id: number): Promise<{ sucesso: boolean }>;
};
