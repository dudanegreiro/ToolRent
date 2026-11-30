from django.core.exceptions import ValidationError
from django.core.validators import validate_email

POLITICAS_CANCELAMENTO = ('Flexível', 'Moderada', 'Rigorosa')


class RegraViolada(Exception):
    pass


def somente_digitos(texto):
    return ''.join(ch for ch in texto if ch.isdigit())


def validar_nome_usuario(nome):
    nome = nome.strip()
    if not nome:
        raise RegraViolada('O nome não pode ficar vazio.')
    if len(nome) > 100:
        raise RegraViolada('O nome pode ter no máximo 100 caracteres.')
    return nome


def validar_email(email):
    email = email.strip().lower()
    try:
        validate_email(email)
    except ValidationError:
        raise RegraViolada('Informe um e-mail válido.')
    return email


def normalizar_telefone(telefone):
    digitos = somente_digitos(telefone)
    if len(digitos) not in (10, 11):
        raise RegraViolada('Informe um telefone válido com DDD e número.')
    return digitos


def normalizar_cpf(cpf):
    digitos = somente_digitos(cpf)
    if len(digitos) != 11:
        raise RegraViolada('Informe um CPF válido com 11 dígitos.')
    return digitos


def validar_senha(senha):
    if len(senha) < 8:
        raise RegraViolada('Use pelo menos 8 caracteres para a senha.')
    if len(senha) > 128:
        raise RegraViolada('A senha pode ter no máximo 128 caracteres.')
    return senha


_TEXTOS_FERRAMENTA = {
    'nome': (100, True, 'O nome do anúncio não pode ficar vazio.'),
    'marca': (100, False, ''),
    'modelo': (100, False, ''),
    'estado_conservacao': (20, False, ''),
    'descricao': (500, True, 'A descrição não pode ficar vazia.'),
    'itens_inclusos': (500, False, ''),
    'endereco': (200, False, ''),
    'bairro': (100, False, ''),
    'cidade': (100, False, ''),
}


def validar_campos_ferramenta(campos):
    limpos = dict(campos)

    for nome, (maximo, obrigatorio, mensagem) in _TEXTOS_FERRAMENTA.items():
        if nome not in limpos:
            continue
        valor = limpos[nome].strip()
        if obrigatorio and not valor:
            raise RegraViolada(mensagem)
        if len(valor) > maximo:
            raise RegraViolada(
                f'O campo "{nome.replace("_", " ")}" pode ter no máximo {maximo} caracteres.'
            )
        limpos[nome] = valor

    if 'preco_diaria' in limpos and limpos['preco_diaria'] <= 0:
        raise RegraViolada('A diária precisa ser maior que zero.')
    if 'preco_semanal' in limpos and limpos['preco_semanal'] < 0:
        raise RegraViolada('O valor semanal não pode ser negativo.')
    if 'periodo_minimo' in limpos and limpos['periodo_minimo'] < 1:
        raise RegraViolada('O período mínimo deve ser maior que zero.')
    if (
        'politica_cancelamento' in limpos
        and limpos['politica_cancelamento'] not in POLITICAS_CANCELAMENTO
    ):
        raise RegraViolada(
            'Política de cancelamento inválida. Use: '
            + ', '.join(POLITICAS_CANCELAMENTO)
            + '.'
        )

    return limpos
