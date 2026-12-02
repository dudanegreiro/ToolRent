import json
import tempfile
from datetime import date
from pathlib import Path
from unittest.mock import patch

from django.contrib.auth.hashers import make_password
from django.core import signing
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings

from toolrent.foto_upload import TAMANHO_MAXIMO_FOTO
from toolrent.models import Categoria, Ferramenta, Foto, Localizacao, Usuario


class PublicacaoAnuncioAPITest(TestCase):
    session_salt = 'toolrent.api-session'
    jpeg_bytes = b'\xff\xd8\xff\xe0\x00\x10JFIF\x00' + (b'\x00' * 32)

    def setUp(self):
        self.media_dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.media_dir.cleanup)
        media_settings = override_settings(MEDIA_ROOT=self.media_dir.name)
        media_settings.enable()
        self.addCleanup(media_settings.disable)

        self.usuario = self.criar_usuario('ana@example.com', '12345678909')
        self.outro_usuario = self.criar_usuario('bia@example.com', '98765432100')
        self.categoria = Categoria.objects.create(
            nome='Furadeiras',
            descricao='Ferramentas elétricas',
        )

    @staticmethod
    def criar_usuario(email, cpf):
        return Usuario.objects.create(
            nome='Pessoa de teste',
            email=email,
            cpf=cpf,
            senha=make_password('senha-segura-123'),
            telefone='11999999999',
            data_cadastro=date(2026, 1, 1),
        )

    def authorization_for(self, usuario):
        token = signing.dumps(
            {'usuario_id': usuario.id},
            salt=self.session_salt,
        )
        return {'HTTP_AUTHORIZATION': f'Bearer {token}'}

    def enviar_foto(self, usuario=None, conteudo=None, nome='foto.jpg', content_type='image/jpeg'):
        usuario = usuario or self.usuario
        arquivo = SimpleUploadedFile(
            nome,
            conteudo if conteudo is not None else self.jpeg_bytes,
            content_type=content_type,
        )
        return self.client.post(
            '/api/fotos',
            {'arquivo': arquivo},
            **self.authorization_for(usuario),
        )

    def dados_anuncio(self, usuario=None, foto_ids=None):
        usuario = usuario or self.usuario
        return {
            'nome': 'Furadeira de impacto',
            'marca': 'Bosch',
            'modelo': 'GSB 550',
            'estado_conservacao': 'Bom',
            'descricao': 'Furadeira em bom estado.',
            'itens_inclusos': 'Maleta',
            'preco_diaria': 20,
            'preco_semanal': 140,
            'periodo_minimo': 1,
            'exige_caucao': False,
            'politica_cancelamento': 'Flexível',
            'endereco': 'Rua 1',
            'bairro': 'Centro',
            'cidade': 'Palmas',
            'entrega': True,
            'foto_ids': foto_ids or [],
            'usuario_id': usuario.id,
            'categoria_id': self.categoria.id,
        }

    def publicar(self, dados=None, usuario=None):
        usuario = usuario or self.usuario
        return self.client.post(
            '/api/ferramentas',
            data=json.dumps(dados or self.dados_anuncio(usuario)),
            content_type='application/json',
            **self.authorization_for(usuario),
        )

    def test_upload_exige_sessao_autenticada(self):
        response = self.client.post(
            '/api/fotos',
            {'arquivo': SimpleUploadedFile('foto.jpg', self.jpeg_bytes, 'image/jpeg')},
        )

        self.assertEqual(response.status_code, 401)
        self.assertEqual(Foto.objects.count(), 0)

    def test_upload_rejeita_tipo_invalido_e_arquivo_acima_do_limite(self):
        tipo_invalido = self.enviar_foto(conteudo=b'nao e uma imagem')
        vazio = self.enviar_foto(conteudo=b'')
        tamanho_excedido = self.enviar_foto(
            conteudo=self.jpeg_bytes + (b'\x00' * TAMANHO_MAXIMO_FOTO),
        )

        self.assertEqual(tipo_invalido.status_code, 400)
        self.assertEqual(vazio.status_code, 400)
        self.assertEqual(tamanho_excedido.status_code, 400)
        self.assertEqual(Foto.objects.count(), 0)

    def test_upload_usa_assinatura_do_arquivo_e_fica_pendente_para_o_dono(self):
        response = self.enviar_foto(nome='foto.png', content_type='image/png')

        self.assertEqual(response.status_code, 200)
        foto = Foto.objects.get(id=response.json()['id'])
        self.assertTrue(foto.arquivo.name.endswith('.jpg'))
        self.assertEqual(foto.enviado_por, self.usuario)
        self.assertIsNone(foto.ferramenta_id)

    def test_somente_o_dono_pode_descartar_foto_pendente(self):
        upload = self.enviar_foto()
        foto = Foto.objects.get(id=upload.json()['id'])
        caminho = Path(foto.arquivo.path)

        resposta_outro_usuario = self.client.delete(
            f'/api/fotos/{foto.id}',
            **self.authorization_for(self.outro_usuario),
        )
        self.assertEqual(resposta_outro_usuario.status_code, 404)
        self.assertTrue(caminho.exists())

        with self.captureOnCommitCallbacks(execute=True):
            resposta_dono = self.client.delete(
                f'/api/fotos/{foto.id}',
                **self.authorization_for(self.usuario),
            )

        self.assertEqual(resposta_dono.status_code, 200)
        self.assertFalse(Foto.objects.filter(id=foto.id).exists())
        self.assertFalse(caminho.exists())

    def test_publicacao_vincula_fotos_proprias_e_usa_preco_semanal_validado(self):
        upload = self.enviar_foto()
        foto_id = upload.json()['id']
        response = self.publicar(self.dados_anuncio(foto_ids=[foto_id]))

        self.assertEqual(response.status_code, 200)
        ferramenta = Ferramenta.objects.get(usuario=self.usuario)
        self.assertEqual(ferramenta.preco_semanal, 126)
        self.assertEqual(ferramenta.localizacao.cidade, 'Palmas')
        foto = Foto.objects.get(id=foto_id)
        foto.refresh_from_db()
        self.assertEqual(foto.ferramenta_id, ferramenta.id)
        self.assertIsNone(foto.enviado_por_id)
        self.assertEqual([item['id'] for item in response.json()['fotos']], [foto.id])

    def test_publicacao_nao_pode_reutilizar_foto_de_outra_conta(self):
        foto = self.enviar_foto(usuario=self.usuario)
        response = self.publicar(
            self.dados_anuncio(usuario=self.outro_usuario, foto_ids=[foto.json()['id']]),
            usuario=self.outro_usuario,
        )

        self.assertEqual(response.status_code, 400)
        self.assertFalse(Ferramenta.objects.filter(usuario=self.outro_usuario).exists())
        foto_registrada = Foto.objects.get(id=foto.json()['id'])
        self.assertIsNone(foto_registrada.ferramenta_id)

    def test_publicacao_nao_anexa_urls_arbitrarias(self):
        dados = self.dados_anuncio()
        dados['fotos'] = ['https://exemplo.test/foto.jpg']
        response = self.publicar(dados)

        self.assertIn(response.status_code, (400, 422))
        self.assertFalse(Ferramenta.objects.exists())

    def test_falha_ao_criar_localizacao_reverte_anuncio_e_preserva_upload_pendente(self):
        foto = self.enviar_foto()
        self.client.raise_request_exception = False

        with patch(
            'config.api.Localizacao.objects.create',
            side_effect=RuntimeError('falha simulada'),
        ):
            response = self.publicar(self.dados_anuncio(foto_ids=[foto.json()['id']]))

        self.assertEqual(response.status_code, 500)
        self.assertEqual(Ferramenta.objects.count(), 0)
        self.assertEqual(Localizacao.objects.count(), 0)
        foto_registrada = Foto.objects.get(id=foto.json()['id'])
        self.assertIsNone(foto_registrada.ferramenta_id)
        self.assertEqual(foto_registrada.enviado_por_id, self.usuario.id)
