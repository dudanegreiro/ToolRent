import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
    createRemoteCache,
    REMOTE_CACHE_MAX_AGE_MS,
    remoteCacheKey,
} from '../src/shared/remoteCache.ts';
import { apiRequest } from '../src/shared/apiRequest.ts';
import {
    getOfflineStatus,
    resetOfflineStatus,
    updateOfflineStatus,
} from '../src/shared/offlineStatus.ts';

function createMemoryStorage() {
    const values = new Map();
    return {
        values,
        async getItem(key) {
            return values.get(key) ?? null;
        },
        async setItem(key, value) {
            values.set(key, value);
        },
        async removeItem(key) {
            values.delete(key);
        },
        async getAllKeys() {
            return [...values.keys()];
        },
    };
}

test('remote cache saves timestamps and returns unexpired data', async () => {
    const storage = createMemoryStorage();
    let now = 1_000;
    const cache = createRemoteCache(storage, () => now);
    const key = remoteCacheKey('user-1', '/alugueis');

    const saved = await cache.save(key, [{ id: 1 }]);

    assert.deepEqual(await cache.get(key), saved);
    assert.equal(saved.lastReadAt, now);
    assert.equal(saved.copiedAt, now);

    now += REMOTE_CACHE_MAX_AGE_MS + 1;
    assert.equal(await cache.get(key), null);
    assert.equal(storage.values.has(key), true);
});

test('remote cache invalidates only the selected account', async () => {
    const storage = createMemoryStorage();
    const cache = createRemoteCache(storage, () => 1_000);
    const accountOneKey = remoteCacheKey('user-1', '/alugueis');
    const accountTwoKey = remoteCacheKey('user-2', '/alugueis');

    await cache.save(accountOneKey, [{ id: 1 }]);
    await cache.save(accountTwoKey, [{ id: 2 }]);
    await cache.invalidateUser('user-1');

    assert.equal(await cache.get(accountOneKey), null);
    assert.deepEqual((await cache.get(accountTwoKey))?.data, [{ id: 2 }]);
});

test('offline GET returns the saved copy, reports its timestamps, and preserves it', async () => {
    const storage = createMemoryStorage();
    const cache = createRemoteCache(storage, () => 10_000);
    const dependencies = {
        apiUrl: 'https://api.example.test',
        async getSession() {
            return { usuarioId: 'user-1', token: 'test-token' };
        },
        async fetcher() {
            throw new TypeError('network unavailable');
        },
        cache,
        updateStatus: updateOfflineStatus,
    };
    const savedData = [{ id: 4, nome: 'Furadeira' }];
    const key = remoteCacheKey('user-1', 'https://api.example.test/ferramentas');
    const saved = await cache.save(key, savedData);
    resetOfflineStatus();

    const result = await apiRequest('/ferramentas', { method: 'GET' }, dependencies);

    assert.deepEqual(result, savedData);
    assert.deepEqual(await cache.get(key), saved);
    assert.equal(getOfflineStatus().offline, true);
    assert.equal(getOfflineStatus().lastReadAt, saved.lastReadAt);
    assert.equal(getOfflineStatus().copiedAt, saved.copiedAt);
    assert.equal(getOfflineStatus().message, null);
    resetOfflineStatus();
});

test('offline write is rejected as unconfirmed and does not invalidate saved data', async () => {
    const storage = createMemoryStorage();
    const cache = createRemoteCache(storage, () => 10_000);
    const dependencies = {
        apiUrl: 'https://api.example.test',
        async getSession() {
            return { usuarioId: 'user-1', token: 'test-token' };
        },
        async fetcher() {
            throw new TypeError('network unavailable');
        },
        cache,
        updateStatus: updateOfflineStatus,
    };
    const key = remoteCacheKey('user-1', 'https://api.example.test/ferramentas');
    const savedData = [{ id: 4, nome: 'Furadeira' }];
    await cache.save(key, savedData);
    resetOfflineStatus();

    await assert.rejects(
        apiRequest('/ferramentas', {
            method: 'POST',
            body: JSON.stringify({ nome: 'Nova ferramenta' }),
        }, dependencies),
        { message: 'A alteração não foi confirmada porque não foi possível conectar ao servidor.' },
    );

    assert.deepEqual((await cache.get(key))?.data, savedData);
    assert.equal(getOfflineStatus().offline, true);
    assert.match(getOfflineStatus().message, /não foi confirmada/);
    resetOfflineStatus();
});

test('offline GET without a valid copy returns a clear error', async () => {
    const cache = createRemoteCache(createMemoryStorage(), () => 10_000);
    const dependencies = {
        apiUrl: 'https://api.example.test',
        async getSession() {
            return null;
        },
        async fetcher() {
            throw new TypeError('network unavailable');
        },
        cache,
        updateStatus: updateOfflineStatus,
    };
    resetOfflineStatus();

    await assert.rejects(
        apiRequest('/categorias', { method: 'GET' }, dependencies),
        { message: 'Sem conexão e não há uma cópia local válida para esta consulta.' },
    );

    assert.equal(getOfflineStatus().offline, true);
    assert.match(getOfflineStatus().message, /não há uma cópia local válida/);
    resetOfflineStatus();
});
