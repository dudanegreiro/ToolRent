export function adicionarBlobFotoValidado(
    formData: FormData,
    blob: Blob,
    nomeArquivo: string,
): void {
    if (blob.size === 0 || !blob.type.toLowerCase().startsWith('image/')) {
        throw new Error('Selecione um arquivo de imagem válido.');
    }

    formData.append('arquivo', blob, nomeArquivo);
}
