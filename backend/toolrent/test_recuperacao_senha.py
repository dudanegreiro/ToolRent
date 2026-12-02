import re
from datetime import date

from django.contrib.auth.hashers import check_password, make_password
from django.core import mail
from django.core.mail import get_connection
from django.test import TestCase, override_settings

from toolrent.models import Usuario


@override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend')
class RecuperacaoSenhaAPITest(TestCase):
    def setUp(self):
        get_connection().open()
        mail.outbox.clear()
        self.usuario = Usuario.objects.create(
            nome='Ana',
            email='ana@example.com',
            cpf='12345678909',
            senha=make_password('senha-antiga-segura'),
            telefone='63999999999',
            data_cadastro=date(2026, 1, 1),
        )

    def solicitar(self, email):
        return self.client.post(
            '/api/recuperar-senha',
            data={'email': email},
            content_type='application/json',
        )

    @staticmethod
    def codigo_enviado():
        match = re.search(
            r'Código de recuperação:\s*(\S+)',
            mail.outbox[0].body,
        )
        if match is None:
            raise AssertionError('O e-mail não contém o código de recuperação.')
        return match.group(1)

    def redefinir(self, codigo, senha='nova-senha-segura'):
        return self.client.post(
            '/api/redefinir-senha',
            data={'token': codigo, 'nova_senha': senha},
            content_type='application/json',
        )

    def test_resposta_nao_revela_se_o_email_existe_e_codigo_so_chega_por_email(self):
        existente = self.solicitar('ANA@example.com')
        inexistente = self.solicitar('nao-existe@example.com')

        self.assertEqual(existente.status_code, 200)
        self.assertEqual(existente.json(), inexistente.json())
        self.assertNotIn('reset_token', existente.json())
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn(self.usuario.email, mail.outbox[0].to)
        self.assertIn('Código de recuperação:', mail.outbox[0].body)

    def test_codigo_expira_e_so_pode_ser_usado_uma_vez(self):
        self.solicitar(self.usuario.email)
        codigo = self.codigo_enviado()

        resposta = self.redefinir(codigo)
        reutilizado = self.redefinir(codigo)

        self.assertEqual(resposta.status_code, 200)
        self.assertEqual(reutilizado.status_code, 400)
        self.usuario.refresh_from_db()
        self.assertTrue(check_password('nova-senha-segura', self.usuario.senha))
        self.assertFalse(check_password('senha-antiga-segura', self.usuario.senha))

    @override_settings(PASSWORD_RESET_TIMEOUT=-1)
    def test_codigo_expirado_e_rejeitado(self):
        self.solicitar(self.usuario.email)
        resposta = self.redefinir(self.codigo_enviado())

        self.assertEqual(resposta.status_code, 400)
        self.usuario.refresh_from_db()
        self.assertTrue(check_password('senha-antiga-segura', self.usuario.senha))

    def test_email_invalido_e_rejeitado_sem_enviar_email(self):
        resposta = self.solicitar('email-invalido')

        self.assertEqual(resposta.status_code, 400)
        self.assertIn('nome@email.com', resposta.json()['detail'])
        self.assertEqual(mail.outbox, [])

    def test_senha_curta_e_codigo_malformado_sao_rejeitados(self):
        senha_curta = self.redefinir('qualquer:codigo', 'curta')
        codigo_invalido = self.redefinir('codigo-invalido')

        self.assertEqual(senha_curta.status_code, 400)
        self.assertEqual(codigo_invalido.status_code, 400)
