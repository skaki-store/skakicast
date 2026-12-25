import { mockIPC } from '@tauri-apps/api/mocks';
import { beforeEach, expect, it, vi } from 'vitest';
import { useFavoritesStore } from '../src/stores/favorites';
import { useStatusStore } from '../src/stores/status';
import { UploadQueue } from '../src/upload-queue';
import { connected, fetchMock, json, SITE, USER } from './helpers';

const saved = new Map<string, string>();

beforeEach(() => {
  saved.clear();
  fetchMock.mockReset().mockResolvedValue(json({}));
  mockIPC((cmd, payload) => {
    const { site, token } = payload as { site: string; token: string };
    if (cmd === 'save_token') saved.set(site, token);
    if (cmd === 'delete_token') saved.delete(site);
    if (cmd === 'load_token') return saved.get(site) ?? null;
  });
});

function watchSomething() {
  const unlisten = vi.fn();
  const uploads = new UploadQueue(vi.fn(), vi.fn(), { failed: vi.fn(), recovered: vi.fn() });
  useStatusStore().startRound(1, 2, { folder: '/x', uploads, unlisten });
  useFavoritesStore().togglePin(1, 'Open');
  return unlisten;
}

it('keeps folders open when the same site is connected again', async () => {
  const user = connected();
  const unlisten = watchSomething();
  await user.connectionLost('secret');
  expect(user.isConnected()).toBe(false);
  await user.connect({ ...SITE, base: 'https://www.club.example', url: 'https://www.club.example' }, USER, 'new');
  expect(unlisten).not.toHaveBeenCalled();
  expect(saved.get('https://www.club.example')).toBe('new');
});

it('drops everything of the old site when another one is connected', async () => {
  const user = connected();
  const unlisten = watchSomething();
  await user.connect({ ...SITE, base: 'https://other.example', url: 'https://other.example' }, USER, 'new');
  expect(unlisten).toHaveBeenCalled();
  expect(useStatusStore().activeCount).toBe(0);
  expect(useFavoritesStore().pinnedBroadcasts).toEqual([]);
  expect(user.site?.base).toBe('https://other.example');
});

it('disconnects even when the site is offline', async () => {
  const user = connected();
  saved.set(SITE.base, 'secret');
  const unlisten = watchSomething();
  fetchMock.mockRejectedValue(new Error('offline'));
  await user.disconnect();
  expect(unlisten).toHaveBeenCalled();
  expect(saved.size).toBe(0);
  expect([user.site, user.user, user.token]).toEqual([null, null, null]);
});

it('ignores the refusal of an old token', async () => {
  const user = connected();
  await user.connectionLost('older');
  expect(user.isConnected()).toBe(true);
});

it('loads the token at start', async () => {
  const user = connected();
  user.token = null;
  saved.set(SITE.base, 'kept');
  fetchMock.mockResolvedValue(json(USER));
  await user.restore();
  expect(user.token).toBe('kept');
});
