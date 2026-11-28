export const SESSION_DURATION_MS = 24 * 60 * 60 * 1000;

export function isSessionExpired(expiresAt: number, now = Date.now()) {
    return !Number.isFinite(expiresAt) || expiresAt <= now;
}
