from decimal import Decimal, InvalidOperation, ROUND_HALF_UP

from django.core.exceptions import ValidationError
from django.core.validators import validate_email

POLITICAS_CANCELAMENTO = ('Flexível', 'Moderada', 'Rigorosa')
ESTADOS_CONSERVACAO = ('Novo', 'Excelente', 'Bom', 'Usado')
PERIODOS_MINIMOS = (1, 3, 7)
_CENTAVO = Decimal('0.01')
_PRECO_MAXIMO = Decimal('99999999.99')


class RegraViolada(Exception):
    pass


def _tem_no_maximo_duas_casas(preco):
    try:
        return preco.quantize(_CENTAVO, rounding=ROUND_HALF_UP) == preco
    except InvalidOperation:
        return False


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
    'nome': (80, True, 'O nome do anúncio não pode ficar vazio.'),
    'marca': (100, True, 'A marca não pode ficar vazia.'),
    'modelo': (100, True, 'O modelo não pode ficar vazio.'),
    'estado_conservacao': (20, True, 'Selecione o estado de conservação.'),
    'descricao': (500, True, 'A descrição não pode ficar vazia.'),
    'itens_inclusos': (500, False, ''),
    'endereco': (200, True, 'O endereço não pode ficar vazio.'),
    'bairro': (100, True, 'O bairro não pode ficar vazio.'),
    'cidade': (100, True, 'A cidade não pode ficar vazia.'),
}


def calcular_preco_semanal(preco_diaria):
    try:
        diaria = Decimal(str(preco_diaria))
    except (InvalidOperation, TypeError, ValueError):
        raise RegraViolada('Informe um valor válido para a diária.')

    if (
        not diaria.is_finite()
        or diaria <= 0
        or diaria > _PRECO_MAXIMO
        or not _tem_no_maximo_duas_casas(diaria)
    ):
        raise RegraViolada('A diária precisa ser maior que zero e ter no máximo 2 casas decimais.')

    semanal = (diaria * 7 * Decimal('0.90')).quantize(_CENTAVO, rounding=ROUND_HALF_UP)
    if semanal > _PRECO_MAXIMO:
        raise RegraViolada('O valor semanal calculado excede o limite permitido.')
    return semanal


def _validar_preco(campos, nome, minimo, exigir_centavos=False):
    if nome not in campos:
        return

    try:
        preco = Decimal(str(campos[nome]))
    except (InvalidOperation, TypeError, ValueError):
        raise RegraViolada('Informe um valor válido para o preço.')

    if (
        not preco.is_finite()
        or preco < minimo
        or preco > _PRECO_MAXIMO
        or (
            exigir_centavos
            and not _tem_no_maximo_duas_casas(preco)
        )
    ):
        if nome == 'preco_diaria':
            raise RegraViolada('A diária precisa ser maior que zero e ter no máximo 2 casas decimais.')
        raise RegraViolada('O valor semanal deve ser válido e não pode ser negativo.')

    campos[nome] = preco


def validar_campos_ferramenta(campos):
    limpos = dict(campos)

    for nome, (maximo, obrigatorio, mensagem) in _TEXTOS_FERRAMENTA.items():
        if nome not in limpos:
            continue
        if not isinstance(limpos[nome], str):
            raise RegraViolada(mensagem if obrigatorio else f'O campo "{nome}" é inválido.')
        valor = limpos[nome].strip()
        if obrigatorio and not valor:
            raise RegraViolada(mensagem)
        if len(valor) > maximo:
            raise RegraViolada(
                f'O campo "{nome.replace("_", " ")}" pode ter no máximo {maximo} caracteres.'
            )
        limpos[nome] = valor

    if 'estado_conservacao' in limpos and limpos['estado_conservacao'] not in ESTADOS_CONSERVACAO:
        raise RegraViolada('Selecione um estado de conservação válido.')

    _validar_preco(limpos, 'preco_diaria', Decimal('0.01'), exigir_centavos=True)
    _validar_preco(limpos, 'preco_semanal', Decimal('0'))

    if 'preco_diaria' in limpos:
        limpos['preco_semanal'] = calcular_preco_semanal(limpos['preco_diaria'])

    if 'periodo_minimo' in limpos and (
        isinstance(limpos['periodo_minimo'], bool)
        or not isinstance(limpos['periodo_minimo'], int)
        or limpos['periodo_minimo'] not in PERIODOS_MINIMOS
    ):
        raise RegraViolada('O período mínimo deve ser 1, 3 ou 7 dias.')

    if 'exige_caucao' in limpos and not isinstance(limpos['exige_caucao'], bool):
        raise RegraViolada('Informe se o anúncio exige caução.')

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


def validar_foto_ids(foto_ids):
    if (
        not isinstance(foto_ids, list)
        or not 1 <= len(foto_ids) <= 6
        or any(
            isinstance(foto_id, bool)
            or not isinstance(foto_id, int)
            or foto_id <= 0
            for foto_id in foto_ids
        )
        or len(set(foto_ids)) != len(foto_ids)
    ):
        raise RegraViolada('Adicione de 1 a 6 fotos válidas, sem duplicatas.')
    return foto_ids
