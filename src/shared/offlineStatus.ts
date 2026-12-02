export type OfflineStatus = {
    offline: boolean;
    lastReadAt: number | null;
    copiedAt: number | null;
    message: string | null;
};

const initialStatus: OfflineStatus = {
    offline: false,
    lastReadAt: null,
    copiedAt: null,
    message: null,
};

let status = initialStatus;
const listeners = new Set<() => void>();

export function getOfflineStatus(): OfflineStatus {
    return status;
}

export function subscribeOfflineStatus(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export function updateOfflineStatus(nextStatus: Partial<OfflineStatus>): void {
    status = { ...status, ...nextStatus };
    listeners.forEach((listener) => listener());
}

export function resetOfflineStatus(): void {
    status = initialStatus;
    listeners.forEach((listener) => listener());
}
