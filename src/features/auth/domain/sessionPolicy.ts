const PRIVATE_ROUTES = new Set([
    'perfil',
    'meus-anuncios',
    'alugueis',
    'aluguel-conversa',
    'solicitar-aluguel',
    'anuncio',
    'anuncio-detalhes',
    'anuncio-fotos',
    'anuncio-preco',
    'anuncio-localizacao',
    'anuncio-revisao',
]);

export function isPrivateRoute(segments: readonly string[]) {
    return PRIVATE_ROUTES.has(segments[0] ?? '');
}

export function shouldRedirectToLogin(segments: readonly string[], hasActiveSession: boolean) {
    return isPrivateRoute(segments) && !hasActiveSession;
}
