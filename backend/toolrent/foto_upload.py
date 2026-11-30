from uuid import uuid4

from toolrent.validacoes import RegraViolada

TAMANHO_MAXIMO_FOTO = 5 * 1024 * 1024

_ASSINATURAS_FOTO = (
    ('.jpg', lambda cabecalho: cabecalho.startswith(b'\xff\xd8\xff')),
    ('.png', lambda cabecalho: cabecalho.startswith(b'\x89PNG\r\n\x1a\n')),
    ('.webp', lambda cabecalho: cabecalho[:4] == b'RIFF' and cabecalho[8:12] == b'WEBP'),
    ('.gif', lambda cabecalho: cabecalho[:6] in (b'GIF87a', b'GIF89a')),
)


def validar_arquivo_foto(arquivo):
    if not arquivo.size or arquivo.size < 12:
        raise RegraViolada('A foto enviada está vazia ou incompleta.')
    if arquivo.size > TAMANHO_MAXIMO_FOTO:
        raise RegraViolada('Cada foto deve ter no máximo 5 MB.')

    cabecalho = arquivo.read(12)
    arquivo.seek(0)
    extensao = next(
        (extensao for extensao, corresponde in _ASSINATURAS_FOTO if corresponde(cabecalho)),
        None,
    )
    if extensao is None:
        raise RegraViolada('Envie uma imagem JPEG, PNG, WebP ou GIF válida.')

    arquivo.name = f'{uuid4().hex}{extensao}'
