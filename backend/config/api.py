from datetime import date, datetime
import binascii
import logging
import smtplib

from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.db import IntegrityError, transaction
from django.core.mail import send_mail
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from decimal import Decimal, InvalidOperation
from django.db.models import Prefetch, Q
from django.db.models import ProtectedError
from django.shortcuts import get_object_or_404
from ninja import File, NinjaAPI, Schema, UploadedFile
from ninja.errors import HttpError
from pydantic import StrictInt

from toolrent.auth import TokenAuth, criar_token
from toolrent.foto_upload import validar_arquivo_foto
from toolrent.models import (
	Aluguel,
	AluguelHistorico,
	Avaliacao,
	Categoria,
	Ferramenta,
	Foto,
	Localizacao,
	Negociacao,
	Usuario,
)
from toolrent.password_reset import password_reset_token_generator
from toolrent.validacoes import (
	RegraViolada,
	normalizar_cpf,
	normalizar_telefone,
	somente_digitos,
	validar_campos_ferramenta,
	validar_email,
	validar_foto_ids,
	validar_nome_usuario,
	validar_senha,
)

api = NinjaAPI()
usuario_bearer = TokenAuth()
HASH_FALSO = make_password('senha-inexistente')
logger = logging.getLogger(__name__)


@api.exception_handler(RegraViolada)
def regra_violada(request, exc):
	return api.create_response(request, {'detail': str(exc)}, status=400)


class UsuarioInput(Schema):
	nome: str
	email: str
	cpf: str
	senha: str
	telefone: str


class UsuarioOutput(Schema):
	id: int
	nome: str
	email: str
	cpf: str
	telefone: str
	data_cadastro: date


class LoginOutput(UsuarioOutput):
	token: str
	expira_em: datetime


class UsuarioUpdateInput(Schema):
	nome: str | None = None
	telefone: str | None = None
	senha: str | None = None
	senha_atual: str | None = None


class LoginInput(Schema):
	email: str
	senha: str


class RecuperacaoSenhaInput(Schema):
	email: str


class RedefinirSenhaInput(Schema):
	token: str
	nova_senha: str


class CategoriaInput(Schema):
	nome: str
	descricao: str


class CategoriaOutput(Schema):
	id: int
	nome: str
	descricao: str


class FerramentaInput(Schema):
	nome: str
	marca: str
	modelo: str
	estado_conservacao: str
	descricao: str
	itens_inclusos: str = ''
	preco_diaria: float
	preco_semanal: float | None = None
	periodo_minimo: int = 1
	exige_caucao: bool = False
	politica_cancelamento: str = 'Flexível'
	endereco: str
	bairro: str
	cidade: str
	entrega: bool = False
	foto_ids: list[int]
	disponibilidade: bool = True
	usuario_id: int
	categoria_id: int


class FerramentaUpdateInput(Schema):
	nome: str | None = None
	marca: str | None = None
	modelo: str | None = None
	estado_conservacao: str | None = None
	descricao: str | None = None
	itens_inclusos: str | None = None
	preco_diaria: float | None = None
	preco_semanal: float | None = None
	periodo_minimo: int | None = None
	exige_caucao: bool | None = None
	politica_cancelamento: str | None = None
	endereco: str | None = None
	bairro: str | None = None
	cidade: str | None = None
	entrega: bool | None = None
	disponibilidade: bool | None = None
	categoria_id: int | None = None


class FerramentaOutput(Schema):
	id: int
	nome: str
	marca: str
	modelo: str
	estado_conservacao: str
	descricao: str
	itens_inclusos: str
	preco_diaria: float
	preco_semanal: float
	periodo_minimo: int
	exige_caucao: bool
	politica_cancelamento: str
	entrega: bool
	status_aprovacao: str
	disponibilidade: bool
	data_cadastro: date
	usuario_id: int
	categoria_id: int
	cidade: str = ''
	bairro: str = ''
	fotos: list['FotoOutput']


class FotoOutput(Schema):
	id: int
	url: str


class AluguelInput(Schema):
	ferramenta_id: int
	data_inicio: date
	data_fim: date


class AluguelOutput(Schema):
	id: int
	ferramenta_id: int
	data_inicio: date
	data_fim: date
	valor_total: float
	status: str
	locatario_id: int
	data_criacao: datetime
	data_atualizacao: datetime


class AluguelResumoOutput(Schema):
	id: int
	ferramenta_id: int
	ferramenta_nome: str
	data_inicio: date
	data_fim: date
	valor_total: float
	locatario_id: int
	locador_id: int
	status: str
	data_criacao: datetime
	data_atualizacao: datetime
	concluido: bool
	avaliado: bool


class AluguelTransicaoInput(Schema):
	acao: str


class AluguelTransicaoOutput(Schema):
	id: int
	status: str
	data_atualizacao: datetime


class AluguelHistoricoOutput(Schema):
	id: int
	status_anterior: str | None
	status_novo: str
	data: datetime
	usuario_id: int | None


class AvaliacaoInput(Schema):
	nota: StrictInt
	comentario: str = ''


class AvaliacaoOutput(Schema):
	id: int
	aluguel_id: int
	nota: int
	comentario: str
	data: datetime
	avaliador_id: int
	avaliador_nome: str


class NegociacaoInput(Schema):
	mensagem: str = ''
	tipo: str = 'MENSAGEM'
	valor_proposto: float | None = None
	reenviar_id: int | None = None


class NegociacaoOutput(Schema):
	id: int
	aluguel_id: int
	data: str
	mensagem: str
	tipo: str
	valor_proposto: float | None = None
	usuario_id: int
	usuario_nome: str
	destinatario_id: int
	destinatario_nome: str


@api.get('/usuarios/me', response=UsuarioOutput, auth=usuario_bearer, tags=['Usuários'])
def obter_perfil(request):
	return request.auth


@api.patch('/usuarios/me', response=UsuarioOutput, auth=usuario_bearer, tags=['Usuários'])
def atualizar_perfil(request, payload: UsuarioUpdateInput):
	usuario = request.auth
	alteracoes = {}

	if payload.nome is not None:
		alteracoes['nome'] = validar_nome_usuario(payload.nome)

	if payload.telefone is not None:
		alteracoes['telefone'] = normalizar_telefone(payload.telefone)

	if payload.senha is not None:
		if not payload.senha_atual:
			raise HttpError(400, 'Informe a senha atual para definir uma nova senha.')
		if not check_password(payload.senha_atual, usuario.senha):
			raise HttpError(400, 'A senha atual está incorreta.')
		alteracoes['senha'] = make_password(validar_senha(payload.senha))

	for campo, valor in alteracoes.items():
		setattr(usuario, campo, valor)
	if alteracoes:
		usuario.save(update_fields=list(alteracoes))
	return usuario


@api.post('/usuarios', response=UsuarioOutput, tags=['Usuários'])
def criar_usuario(request, payload: UsuarioInput):
	nome = validar_nome_usuario(payload.nome)
	email = validar_email(payload.email)
	cpf = normalizar_cpf(payload.cpf)
	telefone = normalizar_telefone(payload.telefone)
	senha = validar_senha(payload.senha)
	if any(
		somente_digitos(cpf_existente or '') == cpf
		for cpf_existente in Usuario.objects.exclude(cpf__isnull=True).values_list('cpf', flat=True)
	):
		raise HttpError(400, 'Este CPF já está cadastrado. Faça login ou utilize outro CPF.')
	try:
		with transaction.atomic():
			return Usuario.objects.create(
				nome=nome,
				email=email,
				cpf=cpf,
				senha=make_password(senha),
				telefone=telefone,
				data_cadastro=date.today(),
			)
	except IntegrityError:
		if Usuario.objects.filter(cpf=cpf).exists():
			raise HttpError(400, 'Este CPF já está cadastrado. Faça login ou utilize outro CPF.')
		if Usuario.objects.filter(email=email).exists():
			raise HttpError(400, 'Este e-mail já está cadastrado. Faça login ou utilize outro e-mail.')
		raise HttpError(400, 'Não foi possível concluir o cadastro. Verifique os dados e tente novamente.')


@api.post('/login', response=LoginOutput, tags=['Autenticação'])
def login(request, payload: LoginInput):
	usuario = Usuario.objects.filter(email=payload.email.strip().lower()).first()

	senha_correta = check_password(payload.senha, usuario.senha if usuario else HASH_FALSO)
	if usuario is None or not senha_correta:
		raise HttpError(401, 'E-mail ou senha inválidos.')

	token, expira_em = criar_token(usuario)
	return {
		'id': usuario.id,
		'nome': usuario.nome,
		'email': usuario.email,
		'cpf': usuario.cpf,
		'telefone': usuario.telefone,
		'data_cadastro': usuario.data_cadastro,
		'token': token,
		'expira_em': expira_em,
	}


@api.post('/recuperar-senha', tags=['Autenticação'])
def solicitar_recuperacao_senha(request, payload: RecuperacaoSenhaInput):
	try:
		email = validar_email(payload.email)
	except RegraViolada:
		raise HttpError(400, 'Informe um e-mail válido, por exemplo: nome@email.com.')
	usuario = Usuario.objects.filter(email__iexact=email).first()
	if usuario is not None:
		uid = urlsafe_base64_encode(force_bytes(usuario.pk))
		token = password_reset_token_generator.make_token(usuario)
		codigo = f'{uid}:{token}'
		validade_minutos = max(1, (settings.PASSWORD_RESET_TIMEOUT + 59) // 60)
		try:
			enviado = send_mail(
				'Recuperação de senha do ToolRent',
				(
					'Recebemos uma solicitação para redefinir sua senha do ToolRent.\n\n'
					f'Código de recuperação: {codigo}\n\n'
					f'Este código expira em {validade_minutos} minutos e só pode ser usado uma vez. '
					'Se você não solicitou a recuperação, ignore esta mensagem.'
				),
				None,
				[usuario.email],
			)
		except (OSError, smtplib.SMTPException):
			logger.exception('Não foi possível enviar o e-mail de recuperação de senha.')
		else:
			if not enviado:
				logger.error('O backend de e-mail não aceitou o envio da recuperação de senha.')

	return {
		'message': 'Se o e-mail estiver cadastrado, enviaremos as instruções de recuperação.'
	}


@api.post('/redefinir-senha', tags=['Autenticação'])
def redefinir_senha(request, payload: RedefinirSenhaInput):
	nova_senha = validar_senha(payload.nova_senha)
	try:
		uid, token = payload.token.strip().split(':', 1)
		usuario_id = force_str(urlsafe_base64_decode(uid))
	except (binascii.Error, TypeError, ValueError):
		raise HttpError(400, 'O código de recuperação é inválido ou expirou.')

	with transaction.atomic():
		usuario = Usuario.objects.select_for_update().filter(pk=usuario_id).first()
		if usuario is None or not password_reset_token_generator.check_token(usuario, token):
			raise HttpError(400, 'O código de recuperação é inválido ou expirou.')

		usuario.senha = make_password(nova_senha)
		usuario.save(update_fields=['senha'])
	return {'message': 'Senha redefinida com sucesso. Faça login com a nova senha.'}


@api.get('/categorias', response=list[CategoriaOutput], tags=['Categorias'])
def listar_categorias(request):
	return Categoria.objects.all()


@api.post('/categorias', response=CategoriaOutput, tags=['Categorias'])
def criar_categoria(request, payload: CategoriaInput):
	return Categoria.objects.create(**payload.dict())


@api.get('/ferramentas', response=list[FerramentaOutput], tags=['Ferramentas'])
def listar_ferramentas(request):
	ferramentas = (
		Ferramenta.objects
		.select_related('usuario', 'categoria', 'localizacao')
		.prefetch_related('fotos')
	)

	texto = request.GET.get('texto', '').strip()
	categoria_id = request.GET.get('categoria_id', '').strip()
	disponibilidade = request.GET.get('disponibilidade', '').strip().lower()
	preco_min = request.GET.get('preco_min', '').strip()
	preco_max = request.GET.get('preco_max', '').strip()
	ordenar = request.GET.get('ordenar', 'padrao').strip()
	excluir_usuario_id = request.GET.get('excluir_usuario_id', '').strip()
	cidade = request.GET.get('cidade', '').strip()
	bairro = request.GET.get('bairro', '').strip()

	if len(texto) > 200:
		raise HttpError(400, 'A busca deve ter no máximo 200 caracteres.')
	if len(cidade) > 100 or len(bairro) > 100:
		raise HttpError(400, 'Cidade e bairro devem ter no máximo 100 caracteres.')

	if texto:
		ferramentas = ferramentas.filter(
			Q(nome__icontains=texto)
			| Q(marca__icontains=texto)
			| Q(modelo__icontains=texto)
			| Q(descricao__icontains=texto)
			| Q(itens_inclusos__icontains=texto)
		)

	if categoria_id:
		try:
			categoria_id = int(categoria_id)
		except ValueError:
			raise HttpError(400, 'Selecione uma categoria válida.')
		if categoria_id <= 0 or not Categoria.objects.filter(id=categoria_id).exists():
			raise HttpError(400, 'Selecione uma categoria válida.')
		ferramentas = ferramentas.filter(categoria_id=categoria_id)

	if disponibilidade:
		if disponibilidade not in ('true', 'false'):
			raise HttpError(400, 'Filtro de disponibilidade inválido.')
		ferramentas = ferramentas.filter(disponibilidade=(disponibilidade == 'true'))

	if cidade:
		ferramentas = ferramentas.filter(localizacao__cidade__icontains=cidade)
	if bairro:
		ferramentas = ferramentas.filter(localizacao__bairro__icontains=bairro)

	def validar_preco(valor, nome):
		if not valor:
			return None
		try:
			preco = Decimal(valor)
		except InvalidOperation:
			raise HttpError(400, f'Informe uma faixa de preço válida para {nome}.')
		if not preco.is_finite() or preco < 0:
			raise HttpError(400, f'Informe uma faixa de preço válida para {nome}.')
		return preco

	preco_minimo = validar_preco(preco_min, 'o mínimo')
	preco_maximo = validar_preco(preco_max, 'o máximo')
	if preco_minimo is not None and preco_maximo is not None and preco_minimo > preco_maximo:
		raise HttpError(400, 'A faixa máxima deve ser maior ou igual à mínima.')
	if preco_minimo is not None:
		ferramentas = ferramentas.filter(preco_diaria__gte=preco_minimo)
	if preco_maximo is not None:
		ferramentas = ferramentas.filter(preco_diaria__lte=preco_maximo)

	if ordenar not in ('padrao', 'menor', 'maior'):
		raise HttpError(400, 'Selecione uma ordenação válida.')
	if ordenar == 'menor':
		ferramentas = ferramentas.order_by('preco_diaria')
	elif ordenar == 'maior':
		ferramentas = ferramentas.order_by('-preco_diaria')

	if excluir_usuario_id:
		try:
			excluir_usuario_id = int(excluir_usuario_id)
		except ValueError:
			raise HttpError(400, 'Usuário inválido.')
		if excluir_usuario_id <= 0:
			raise HttpError(400, 'Usuário inválido.')
		ferramentas = ferramentas.exclude(usuario_id=excluir_usuario_id)

	return [serializar_ferramenta(request, ferramenta) for ferramenta in ferramentas]


@api.get('/minhas-ferramentas', response=list[FerramentaOutput], auth=usuario_bearer, tags=['Ferramentas'])
def listar_minhas_ferramentas(request):
	ferramentas = (
		Ferramenta.objects
		.filter(usuario=request.auth)
		.select_related('usuario', 'categoria', 'localizacao')
		.prefetch_related('fotos')
	)
	return [serializar_ferramenta(request, ferramenta) for ferramenta in ferramentas]


def serializar_ferramenta(request, ferramenta):
	localizacao = getattr(ferramenta, 'localizacao', None)
	fotos = []
	for foto in sorted(ferramenta.fotos.all(), key=lambda item: item.id):
		url = foto.url or (foto.arquivo.url if foto.arquivo else '')
		if not url or url.startswith('blob:'):
			continue
		fotos.append({'id': foto.id, 'url': request.build_absolute_uri(url) if not url.startswith('http') else url})

	return {
		'id': ferramenta.id,
		'nome': ferramenta.nome,
		'marca': ferramenta.marca,
		'modelo': ferramenta.modelo,
		'estado_conservacao': ferramenta.estado_conservacao,
		'descricao': ferramenta.descricao,
		'itens_inclusos': ferramenta.itens_inclusos,
		'preco_diaria': ferramenta.preco_diaria,
		'preco_semanal': ferramenta.preco_semanal,
		'periodo_minimo': ferramenta.periodo_minimo,
		'exige_caucao': ferramenta.exige_caucao,
		'politica_cancelamento': ferramenta.politica_cancelamento,
		'entrega': ferramenta.entrega,
		'status_aprovacao': ferramenta.status_aprovacao,
		'disponibilidade': ferramenta.disponibilidade,
		'data_cadastro': ferramenta.data_cadastro,
		'usuario_id': ferramenta.usuario_id,
		'categoria_id': ferramenta.categoria_id,
		'cidade': localizacao.cidade if localizacao else '',
		'bairro': localizacao.bairro if localizacao else '',
		'fotos': fotos,
	}


@api.get('/ferramentas/{ferramenta_id}', response=FerramentaOutput, tags=['Ferramentas'])
def obter_ferramenta(request, ferramenta_id: int):
	ferramenta = get_object_or_404(
		Ferramenta.objects.select_related('usuario', 'categoria').prefetch_related('fotos'),
		id=ferramenta_id,
	)
	return serializar_ferramenta(request, ferramenta)


@api.post('/fotos', response=FotoOutput, auth=usuario_bearer, tags=['Fotos'])
def enviar_foto(request, arquivo: UploadedFile = File(...)):
	validar_arquivo_foto(arquivo)
	foto = Foto.objects.create(arquivo=arquivo, enviado_por=request.auth)
	foto.url = request.build_absolute_uri(foto.arquivo.url)
	foto.save(update_fields=['url'])
	return {'id': foto.id, 'url': foto.url}


@api.delete('/fotos/{foto_id}', auth=usuario_bearer, tags=['Fotos'])
def descartar_foto(request, foto_id: int):
	with transaction.atomic():
		foto = get_object_or_404(
			Foto.objects.select_for_update(),
			id=foto_id,
			enviado_por=request.auth,
			ferramenta__isnull=True,
		)
		nome_arquivo = foto.arquivo.name if foto.arquivo else None
		armazenamento = foto.arquivo.storage if foto.arquivo else None
		foto.delete()
		if nome_arquivo and armazenamento:
			transaction.on_commit(lambda: armazenamento.delete(nome_arquivo))
	return {'sucesso': True}


@api.post('/ferramentas', response=FerramentaOutput, auth=usuario_bearer, tags=['Ferramentas'])
def criar_ferramenta(request, payload: FerramentaInput):
	if payload.usuario_id != request.auth.id:
		raise HttpError(403, 'Você só pode publicar ferramentas em sua própria conta.')

	categoria = Categoria.objects.filter(id=payload.categoria_id).first()
	if categoria is None:
		raise HttpError(400, 'Categoria não encontrada. Selecione uma categoria válida para continuar.')

	campos = validar_campos_ferramenta(
		payload.dict(exclude={'foto_ids', 'preco_semanal'}, exclude_none=True)
	)
	foto_ids = validar_foto_ids(payload.foto_ids)

	with transaction.atomic():
		fotos = list(
			Foto.objects.select_for_update().filter(
				id__in=foto_ids,
				ferramenta__isnull=True,
				enviado_por=request.auth,
			)
		)
		fotos_por_id = {foto.id: foto for foto in fotos}
		if len(fotos_por_id) != len(foto_ids):
			raise HttpError(400, 'Uma ou mais fotos são inválidas ou não pertencem a esta conta.')
		if any(not fotos_por_id[foto_id].arquivo for foto_id in foto_ids):
			raise HttpError(400, 'Uma ou mais fotos são inválidas ou não pertencem a esta conta.')

		ferramenta = Ferramenta.objects.create(
			nome=campos['nome'],
			marca=campos['marca'],
			modelo=campos['modelo'],
			estado_conservacao=campos['estado_conservacao'],
			descricao=campos['descricao'],
			itens_inclusos=campos['itens_inclusos'],
			preco_diaria=campos['preco_diaria'],
			preco_semanal=campos['preco_semanal'],
			periodo_minimo=campos['periodo_minimo'],
			exige_caucao=campos['exige_caucao'],
			politica_cancelamento=campos['politica_cancelamento'],
			entrega=campos['entrega'],
			disponibilidade=campos['disponibilidade'],
			data_cadastro=date.today(),
			usuario=request.auth,
			categoria=categoria,
		)

		Localizacao.objects.create(
			endereco=campos['endereco'],
			bairro=campos['bairro'],
			cidade=campos['cidade'],
			entrega=campos['entrega'],
			ferramenta=ferramenta,
		)
		for foto_id in foto_ids:
			foto = fotos_por_id[foto_id]
			foto.ferramenta = ferramenta
			foto.enviado_por = None
			foto.save(update_fields=['ferramenta', 'enviado_por'])

	return serializar_ferramenta(request, ferramenta)


@api.patch('/ferramentas/{ferramenta_id}', response=FerramentaOutput, auth=usuario_bearer, tags=['Ferramentas'])
def atualizar_ferramenta(request, ferramenta_id: int, payload: FerramentaUpdateInput):
	ferramenta = get_object_or_404(Ferramenta, id=ferramenta_id, usuario=request.auth)
	campos_enviados = {
		campo: valor
		for campo, valor in payload.dict(exclude_unset=True).items()
		if valor is not None
	}
	if 'preco_semanal' in campos_enviados:
		campos_enviados.pop('preco_semanal')
		if 'preco_diaria' not in campos_enviados:
			campos_enviados['preco_diaria'] = ferramenta.preco_diaria
	campos = validar_campos_ferramenta(campos_enviados)
	categoria_id = campos.pop('categoria_id', None)
	campos_localizacao = {
		campo: campos.pop(campo)
		for campo in ('endereco', 'bairro', 'cidade')
		if campo in campos
	}
	categoria = (
		get_object_or_404(Categoria, id=categoria_id)
		if categoria_id is not None
		else None
	)

	with transaction.atomic():
		for campo, valor in campos.items():
			setattr(ferramenta, campo, valor)
		if categoria is not None:
			ferramenta.categoria = categoria
		ferramenta.save()

		if campos_localizacao or 'entrega' in campos:
			localizacao = Localizacao.objects.filter(ferramenta=ferramenta).first()
			if localizacao is None:
				Localizacao.objects.create(
					endereco=campos_localizacao.get('endereco', ''),
					bairro=campos_localizacao.get('bairro', ''),
					cidade=campos_localizacao.get('cidade', ''),
					entrega=campos.get('entrega', ferramenta.entrega),
					ferramenta=ferramenta,
				)
			else:
				for campo, valor in campos_localizacao.items():
					setattr(localizacao, campo, valor)
				if 'entrega' in campos:
					localizacao.entrega = campos['entrega']
				localizacao.save()
	return serializar_ferramenta(request, ferramenta)


@api.post('/alugueis', response=AluguelOutput, auth=usuario_bearer, tags=['Aluguéis'])
def solicitar_aluguel(request, payload: AluguelInput):
	with transaction.atomic():
		ferramenta = get_object_or_404(
			Ferramenta.objects.select_for_update(),
			id=payload.ferramenta_id,
		)

		if payload.data_inicio < date.today():
			raise HttpError(400, 'A data de início não pode estar no passado.')
		if payload.data_fim <= payload.data_inicio:
			raise HttpError(400, 'A data de término deve ser posterior à data de início.')
		if (payload.data_fim - payload.data_inicio).days < ferramenta.periodo_minimo:
			raise HttpError(
				400,
				f'O período mínimo para esta ferramenta é de {ferramenta.periodo_minimo} dias.',
			)
		if not ferramenta.disponibilidade:
			raise HttpError(400, 'Esta ferramenta não está disponível para aluguel.')
		if ferramenta.usuario_id == request.auth.id:
			raise HttpError(400, 'Você não pode solicitar o aluguel do seu próprio anúncio.')
		if Aluguel.objects.filter(
			ferramenta=ferramenta,
			status__in=(Aluguel.Status.SOLICITADO, Aluguel.Status.APROVADO),
			data_inicio__lt=payload.data_fim,
			data_fim__gt=payload.data_inicio,
		).exists():
			raise HttpError(400, 'A ferramenta já possui um aluguel neste período.')

		duracao_dias = (payload.data_fim - payload.data_inicio).days
		semanas, dias_restantes = divmod(duracao_dias, 7)
		preco_semanal = ferramenta.preco_semanal or ferramenta.preco_diaria * 7
		valor_total = semanas * preco_semanal + dias_restantes * ferramenta.preco_diaria
		aluguel = Aluguel.objects.create(
			data_inicio=payload.data_inicio,
			data_fim=payload.data_fim,
			valor_total=valor_total,
			ferramenta=ferramenta,
			locatario=request.auth,
		)
		AluguelHistorico.objects.create(
			aluguel=aluguel,
			usuario=request.auth,
			status_novo=aluguel.status,
		)
	return {
		'id': aluguel.id,
		'ferramenta_id': aluguel.ferramenta_id,
		'data_inicio': aluguel.data_inicio,
		'data_fim': aluguel.data_fim,
		'valor_total': aluguel.valor_total,
		'status': aluguel.status,
		'locatario_id': aluguel.locatario_id,
		'data_criacao': aluguel.data_criacao,
		'data_atualizacao': aluguel.data_atualizacao,
	}


@api.get('/alugueis', response=list[AluguelResumoOutput], auth=usuario_bearer, tags=['Aluguéis'])
def listar_meus_alugueis(request):
	alugueis = Aluguel.objects.filter(
		Q(locatario=request.auth) | Q(ferramenta__usuario=request.auth),
	).select_related(
		'ferramenta',
	).prefetch_related(
		Prefetch(
			'avaliacoes',
			queryset=Avaliacao.objects.filter(avaliador=request.auth),
			to_attr='avaliacoes_do_usuario',
		),
	).order_by(
		'-data_inicio',
		'-id',
	)
	return [
		{
			'id': aluguel.id,
			'ferramenta_id': aluguel.ferramenta_id,
			'ferramenta_nome': aluguel.ferramenta.nome,
			'data_inicio': aluguel.data_inicio,
			'data_fim': aluguel.data_fim,
			'valor_total': aluguel.valor_total,
			'locatario_id': aluguel.locatario_id,
			'locador_id': aluguel.ferramenta.usuario_id,
			'status': aluguel.status,
			'data_criacao': aluguel.data_criacao,
			'data_atualizacao': aluguel.data_atualizacao,
			'concluido': aluguel.status == Aluguel.Status.CONCLUIDO,
			'avaliado': bool(aluguel.avaliacoes_do_usuario),
		}
		for aluguel in alugueis
	]


@api.post(
	'/alugueis/{aluguel_id}/transicao',
	response=AluguelTransicaoOutput,
	auth=usuario_bearer,
	tags=['Aluguéis'],
)
def transicionar_aluguel(request, aluguel_id: int, payload: AluguelTransicaoInput):
	acao = payload.acao.strip().upper()
	transicoes = {
		'APROVAR': (Aluguel.Status.SOLICITADO, Aluguel.Status.APROVADO),
		'RECUSAR': (Aluguel.Status.SOLICITADO, Aluguel.Status.RECUSADO),
		'CONCLUIR': (Aluguel.Status.APROVADO, Aluguel.Status.CONCLUIDO),
	}
	if acao not in transicoes and acao != 'CANCELAR':
		raise HttpError(400, 'Ação de aluguel inválida.')

	with transaction.atomic():
		aluguel = get_object_or_404(
			Aluguel.objects.select_for_update().select_related('ferramenta').filter(
				Q(locatario=request.auth) | Q(ferramenta__usuario=request.auth),
			),
			id=aluguel_id,
		)
		locador_id = aluguel.ferramenta.usuario_id
		locatario_id = aluguel.locatario_id

		if acao in ('APROVAR', 'RECUSAR') and request.auth.id != locador_id:
			raise HttpError(403, 'Somente o locador responsável pode aprovar ou recusar.')
		if acao == 'CANCELAR':
			if aluguel.status == Aluguel.Status.SOLICITADO:
				if request.auth.id != locatario_id:
					raise HttpError(403, 'Somente o locatário pode cancelar uma solicitação pendente.')
			elif aluguel.status == Aluguel.Status.APROVADO:
				if date.today() >= aluguel.data_inicio:
					raise HttpError(409, 'Um aluguel aprovado só pode ser cancelado antes do início do período.')
			else:
				raise HttpError(409, 'Esta ação não é permitida no estado atual do aluguel.')
			novo_status = Aluguel.Status.CANCELADO
		else:
			status_esperado, novo_status = transicoes[acao]
			if aluguel.status != status_esperado:
				raise HttpError(409, 'Esta ação não é permitida no estado atual do aluguel.')
			if acao == 'CONCLUIR' and date.today() < aluguel.data_fim:
				raise HttpError(409, 'O aluguel só pode ser concluído após o término do período.')

		status_anterior = aluguel.status
		aluguel.status = novo_status
		aluguel.save(update_fields=['status', 'data_atualizacao'])
		AluguelHistorico.objects.create(
			aluguel=aluguel,
			usuario=request.auth,
			status_anterior=status_anterior,
			status_novo=novo_status,
		)

	return {
		'id': aluguel.id,
		'status': aluguel.status,
		'data_atualizacao': aluguel.data_atualizacao,
	}


@api.get(
	'/alugueis/{aluguel_id}/historico',
	response=list[AluguelHistoricoOutput],
	auth=usuario_bearer,
	tags=['Aluguéis'],
)
def listar_historico_aluguel(request, aluguel_id: int):
	aluguel = get_object_or_404(
		Aluguel.objects.filter(
			Q(locatario=request.auth) | Q(ferramenta__usuario=request.auth),
		),
		id=aluguel_id,
	)
	return [
		{
			'id': item.id,
			'status_anterior': item.status_anterior,
			'status_novo': item.status_novo,
			'data': item.data,
			'usuario_id': item.usuario_id,
		}
		for item in aluguel.historico.order_by('data', 'id')
	]


def serializar_avaliacao(avaliacao):
	return {
		'id': avaliacao.id,
		'aluguel_id': avaliacao.aluguel_id,
		'nota': avaliacao.nota,
		'comentario': avaliacao.comentario,
		'data': avaliacao.data,
		'avaliador_id': avaliacao.avaliador_id,
		'avaliador_nome': avaliacao.avaliador.nome,
	}


@api.get(
	'/alugueis/{aluguel_id}/avaliacoes',
	response=list[AvaliacaoOutput],
	auth=usuario_bearer,
	tags=['Avaliações'],
)
def listar_avaliacoes_aluguel(request, aluguel_id: int):
	aluguel = get_object_or_404(
		Aluguel.objects.filter(
			Q(locatario=request.auth) | Q(ferramenta__usuario=request.auth),
		),
		id=aluguel_id,
	)
	avaliacoes = Avaliacao.objects.filter(
		aluguel=aluguel,
	).select_related('avaliador').order_by('data', 'id')
	return [serializar_avaliacao(avaliacao) for avaliacao in avaliacoes]


@api.post(
	'/alugueis/{aluguel_id}/avaliacoes',
	response=AvaliacaoOutput,
	auth=usuario_bearer,
	tags=['Avaliações'],
)
def criar_avaliacao(request, aluguel_id: int, payload: AvaliacaoInput):
	participantes = Aluguel.objects.filter(
		Q(locatario=request.auth) | Q(ferramenta__usuario=request.auth),
	)
	aluguel = get_object_or_404(
		participantes.select_related('ferramenta'),
		id=aluguel_id,
	)
	if payload.nota < 1 or payload.nota > 5:
		raise HttpError(400, 'A nota deve estar entre 1 e 5.')
	comentario = payload.comentario.strip()
	if len(comentario) > 500:
		raise HttpError(400, 'O comentário deve ter no máximo 500 caracteres.')
	if aluguel.status != Aluguel.Status.CONCLUIDO:
		raise HttpError(409, 'Só é possível avaliar um aluguel concluído.')

	try:
		with transaction.atomic():
			aluguel = get_object_or_404(
				Aluguel.objects.select_for_update().select_related('ferramenta').filter(
					Q(locatario=request.auth) | Q(ferramenta__usuario=request.auth),
				),
				id=aluguel_id,
			)
			if aluguel.status != Aluguel.Status.CONCLUIDO:
				raise HttpError(409, 'Só é possível avaliar um aluguel concluído.')
			if Avaliacao.objects.filter(aluguel=aluguel, avaliador=request.auth).exists():
				raise HttpError(409, 'Este aluguel já foi avaliado.')
			avaliacao = Avaliacao.objects.create(
				aluguel=aluguel,
				avaliador=request.auth,
				nota=payload.nota,
				comentario=comentario,
			)
	except IntegrityError:
		raise HttpError(409, 'Você já avaliou este aluguel.')

	avaliacao = Avaliacao.objects.select_related('avaliador').get(id=avaliacao.id)
	return serializar_avaliacao(avaliacao)


def serializar_negociacao(negociacao):
	return {
		'id': negociacao.id,
		'aluguel_id': negociacao.aluguel_id,
		'data': negociacao.data.isoformat(),
		'mensagem': negociacao.mensagem,
		'tipo': negociacao.tipo,
		'valor_proposto': (
			float(negociacao.valor_proposto)
			if negociacao.valor_proposto is not None
			else None
		),
		'usuario_id': negociacao.usuario_id,
		'usuario_nome': negociacao.usuario.nome,
		'destinatario_id': negociacao.destinatario_id,
		'destinatario_nome': negociacao.destinatario.nome,
	}


@api.get(
	'/alugueis/{aluguel_id}/conversa',
	response=list[NegociacaoOutput],
	auth=usuario_bearer,
	tags=['Negociações'],
)
def listar_conversa_aluguel(request, aluguel_id: int):
	aluguel = get_object_or_404(
		Aluguel.objects.filter(
			Q(locatario=request.auth) | Q(ferramenta__usuario=request.auth),
		),
		id=aluguel_id,
	)
	negociacoes = Negociacao.objects.filter(
		aluguel=aluguel,
	).select_related(
		'usuario',
		'destinatario',
	).order_by(
		'data',
		'id',
	)
	return [serializar_negociacao(negociacao) for negociacao in negociacoes]


@api.post(
	'/alugueis/{aluguel_id}/conversa',
	response=NegociacaoOutput,
	auth=usuario_bearer,
	tags=['Negociações'],
)
def enviar_negociacao(request, aluguel_id: int, payload: NegociacaoInput):
	with transaction.atomic():
		aluguel = get_object_or_404(
			Aluguel.objects.select_for_update().select_related(
				'ferramenta',
				'locatario',
				'ferramenta__usuario',
			).filter(
				Q(locatario=request.auth) | Q(ferramenta__usuario=request.auth),
			),
			id=aluguel_id,
		)
		if aluguel.status in (
			Aluguel.Status.RECUSADO,
			Aluguel.Status.CANCELADO,
			Aluguel.Status.CONCLUIDO,
		):
			raise HttpError(409, 'A conversa deste aluguel foi encerrada e não aceita novos envios.')

		locador = aluguel.ferramenta.usuario
		destinatario = (
			aluguel.locatario
			if request.auth.id == locador.id
			else locador
		)

		if payload.reenviar_id is not None:
			original = get_object_or_404(
				Negociacao.objects.select_related('usuario', 'destinatario'),
				id=payload.reenviar_id,
				aluguel=aluguel,
				usuario=request.auth,
			)
			negociacao = Negociacao.objects.create(
				aluguel=aluguel,
				usuario=request.auth,
				destinatario=destinatario,
				mensagem=original.mensagem,
				tipo=original.tipo,
				valor_proposto=original.valor_proposto,
			)
		else:
			tipo = payload.tipo.strip().upper()
			mensagem = payload.mensagem.strip()
			if tipo not in ('MENSAGEM', 'PROPOSTA'):
				raise HttpError(400, 'Selecione uma mensagem ou proposta válida.')
			if len(mensagem) > 500:
				raise HttpError(400, 'A mensagem deve ter no máximo 500 caracteres.')
			if tipo == 'MENSAGEM' and not mensagem:
				raise HttpError(400, 'Escreva uma mensagem antes de enviar.')

			valor_proposto = None
			if tipo == 'PROPOSTA':
				try:
					valor_proposto = Decimal(str(payload.valor_proposto))
				except (InvalidOperation, TypeError):
					raise HttpError(400, 'Informe um valor válido para a proposta.')
				if (
					not valor_proposto.is_finite()
					or valor_proposto <= 0
					or valor_proposto > Decimal('99999999.99')
				):
					raise HttpError(400, 'O valor da proposta deve ser maior que zero.')
				if valor_proposto.quantize(Decimal('0.01')) != valor_proposto:
					raise HttpError(400, 'A proposta deve ter no máximo duas casas decimais.')

			if Negociacao.objects.filter(
				aluguel=aluguel,
				usuario=request.auth,
				tipo=tipo,
				mensagem=mensagem,
				valor_proposto=valor_proposto,
			).exists():
				raise HttpError(
					409,
					'Este envio já existe nesta conversa. Use a ação explícita de reenviar.',
				)

			negociacao = Negociacao.objects.create(
				aluguel=aluguel,
				usuario=request.auth,
				destinatario=destinatario,
				mensagem=mensagem,
				tipo=tipo,
				valor_proposto=valor_proposto,
			)

		negociacao = Negociacao.objects.select_related(
			'usuario',
			'destinatario',
		).get(id=negociacao.id)
	return serializar_negociacao(negociacao)


@api.delete('/ferramentas/{ferramenta_id}', auth=usuario_bearer, tags=['Ferramentas'])
def excluir_ferramenta(request, ferramenta_id: int):
	ferramenta = get_object_or_404(Ferramenta, id=ferramenta_id, usuario=request.auth)
	try:
		ferramenta.delete()
	except ProtectedError:
		raise HttpError(
			409,
			'Este anúncio possui aluguéis e não pode ser excluído. Marque-o como indisponível.',
		)
	return {'sucesso': True}