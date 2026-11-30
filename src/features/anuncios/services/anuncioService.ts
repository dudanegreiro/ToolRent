import type { FerramentaRepository } from '@/features/ferramentas/services/ferramentaRepository';
import type { FotoRepository } from '@/features/ferramentas/services/fotoRepository';
import type { Ferramenta, FerramentaPayload, Foto } from '@/features/ferramentas/types';
// Import relativo com .ts para o node conseguir rodar os testes sem o Expo
import { calcularPrecoSemanal } from '../domain/preco.ts';

// Dados que a tela de revisao junta para publicar.
// As fotos ainda sao caminhos locais e o preco semanal e calculado aqui.
export type NovoAnuncio = Omit<FerramentaPayload, 'foto_ids' | 'preco_semanal'> & {
    fotosLocais: string[];
};

// Envia as fotos e depois cria a ferramenta no backend.
// Se alguma foto der erro, a ferramenta nao e criada.
export async function publicarAnuncio(
    ferramentas: FerramentaRepository,
    fotos: FotoRepository,
    anuncio: NovoAnuncio,
): Promise<Ferramenta> {
    const { fotosLocais, ...dados } = anuncio;

    if (
        fotosLocais.length < 1
        || fotosLocais.length > 6
        || fotosLocais.some((uri) => !uri.trim())
    ) {
        throw new Error('Adicione de 1 a 6 fotos válidas antes de publicar o anúncio.');
    }

    const fotosEnviadas: Foto[] = [];
    try {
        for (const [indice, uri] of fotosLocais.entries()) {
            fotosEnviadas.push(await fotos.enviar(uri, indice));
        }

        return await ferramentas.criar({
            ...dados,
            preco_semanal: calcularPrecoSemanal(dados.preco_diaria),
            foto_ids: fotosEnviadas.map((foto) => foto.id),
        });
    } catch (error) {
        const falhasAoDescartar: string[] = [];
        for (const foto of fotosEnviadas) {
            try {
                await fotos.descartar(foto.id);
            } catch (erroAoDescartar) {
                falhasAoDescartar.push(
                    erroAoDescartar instanceof Error ? erroAoDescartar.message : 'erro inesperado',
                );
            }
        }

        if (falhasAoDescartar.length > 0) {
            const erroOriginal = error instanceof Error ? error.message : 'Erro inesperado ao publicar anúncio.';
            throw new Error(
                `${erroOriginal} Não foi possível limpar todos os uploads temporários: ${falhasAoDescartar.join('; ')}`,
            );
        }
        throw error;
    }
}

// Busca todas as ferramentas e deixa so as do usuario logado
export async function listarMeusAnuncios(
    ferramentas: FerramentaRepository,
    usuarioId: string,
): Promise<Ferramenta[]> {
    const minhas = await ferramentas.listarDoUsuario();
    return minhas.filter((ferramenta) => String(ferramenta.usuario_id) === String(usuarioId));
}
