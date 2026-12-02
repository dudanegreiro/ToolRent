export const MAX_TAMANHO_FOTO_BYTES = 5 * 1024 * 1024;
const TIPOS_FOTO_PERMITIDOS = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
]);

export function isFotoMimeType(tipo: string): boolean {
    return TIPOS_FOTO_PERMITIDOS.has(tipo.toLowerCase());
}

export function adicionarBlobFotoValidado(
    formData: FormData,
    blob: Blob,
    nomeArquivo: string,
): void {
    if (blob.size === 0 || !isFotoMimeType(blob.type)) {
        throw new Error('Selecione um arquivo de imagem válido.');
    }
    if (blob.size > MAX_TAMANHO_FOTO_BYTES) {
        throw new Error('Cada foto deve ter no máximo 5 MB.');
    }

    formData.append('arquivo', blob, nomeArquivo);
}
