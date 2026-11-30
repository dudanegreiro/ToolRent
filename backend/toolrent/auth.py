from datetime import timedelta

from django.core import signing
from django.utils import timezone
from ninja.security import HttpBearer

from toolrent.models import Usuario

TOKEN_MAX_AGE_SECONDS = 24 * 60 * 60
TOKEN_SALT = 'toolrent.api-session'


def criar_token(usuario):
    token = signing.dumps({'usuario_id': usuario.id}, salt=TOKEN_SALT)
    expira_em = timezone.now() + timedelta(seconds=TOKEN_MAX_AGE_SECONDS)
    return token, expira_em


def usuario_do_token(token):
    try:
        dados = signing.loads(token, salt=TOKEN_SALT, max_age=TOKEN_MAX_AGE_SECONDS)
    except signing.BadSignature:
        return None

    if not isinstance(dados, dict):
        return None

    usuario_id = dados.get('usuario_id')
    if type(usuario_id) is not int:
        return None
    return Usuario.objects.filter(id=usuario_id).first()


class TokenAuth(HttpBearer):
    def authenticate(self, request, token):
        return usuario_do_token(token)
