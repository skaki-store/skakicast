import { mockIPC } from '@tauri-apps/api/mocks';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, discover } from '../src/client';
import { useLogStore } from '../src/stores/logs';
import { connected, fetchMock, json, lastRequest } from './helpers';

const INFO = {
  name: 'SkakiCast',
  version: '1.0.0',
  api: 1,
  site_name: 'Club',
  site_url: 'https://club.example',
  connect_url: 'https://club.example/wp-admin/admin.php?page=skakicast-connect',
};

const ipc = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  ipc.mockReset();
  mockIPC(ipc);
});

describe('requests', () => {
  it('sends the token in its own header and never follows redirects', async () => {
    connected();
    fetchMock.mockResolvedValue(json({ games: [] }));
    await api.push(7, '1. e4 *');
    const { url, init, headers } = lastRequest();
    expect(url).toBe('https://club.example/wp-json/skakicast/v1/rounds/7/push');
    expect(headers.get('X-SkakiCast-Token')).toBe('secret');
    expect(headers.get('Authorization')).toBeNull();
    expect(init).toMatchObject({ method: 'POST', body: '1. e4 *', maxRedirections: 0 });
  });

  it('works without pretty permalinks', async () => {
    const user = connected();
    user.site = { ...user.site!, pretty: false };
    fetchMock.mockResolvedValue(json({ events: [] }));
    await api.tournaments(2);
    expect(lastRequest().url).toBe('https://club.example/?rest_route=/skakicast/v1/events&page=2');
  });

  it('sends PATCH and DELETE as POST', async () => {
    connected();
    fetchMock.mockResolvedValue(json({}));
    await api.setRoundStatus(3, 'finished');
    expect(lastRequest().init.method).toBe('POST');
    expect(lastRequest().headers.get('X-HTTP-Method-Override')).toBe('PATCH');
  });

  it.each([
    [() => Promise.reject(new Error('dns')), 0, 'The site could not be reached (dns)'],
    [() => Promise.resolve(json({ code: 'x', message: 'Too large' }, 413)), 413, 'Too large'],
    [() => Promise.resolve(new Response('<h1>Oops</h1>', { status: 500 })), 500, 'The site answered with error 500'],
    [
      () => Promise.resolve(new Response('<p>Maintenance</p>', { status: 200 })),
      200,
      'The site answered with error 200',
    ],
    [
      () => Promise.resolve(new Response(null, { status: 301 })),
      301,
      'The address of the site has changed. Connect to it again.',
    ],
  ])('reports errors (%#)', async (answer, status, message) => {
    connected();
    fetchMock.mockImplementation(answer);
    const error = await api.me().catch(e => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status, message });
  });

  it('ends the connection only when the plugin refuses the token', async () => {
    const user = connected();
    fetchMock.mockResolvedValue(json({ code: 'other' }, 401));
    await expect(api.me()).rejects.toThrow();
    expect(user.isConnected()).toBe(true);

    fetchMock.mockResolvedValue(json({ code: 'gcast_token', message: 'gone' }, 401));
    await expect(api.me()).rejects.toThrow('gone');
    expect(user.isConnected()).toBe(false);
    expect(user.site).not.toBeNull();
    expect(ipc).toHaveBeenCalledWith('delete_token', { site: 'https://club.example' });
    expect(useLogStore().logs.slice(-1)[0].message).toContain('Connect again');
  });
});

describe('finding the plugin', () => {
  it('uses the address after redirects', async () => {
    fetchMock.mockResolvedValue(json(INFO, 200, 'https://www.club.example/wp-json/skakicast/v1/info'));
    const { site } = await discover('club.example');
    expect(site).toEqual({ base: 'https://www.club.example', pretty: true, name: 'Club', url: 'https://club.example' });
  });

  it('falls back to rest_route', async () => {
    fetchMock.mockImplementation(async url =>
      String(url).includes('rest_route') ? json(INFO, 200, String(url)) : new Response('Not found', { status: 404 }),
    );
    expect((await discover('club.example')).site).toMatchObject({ base: 'https://club.example', pretty: false });
  });

  it('finds the site from the address of a page', async () => {
    fetchMock.mockImplementation(async url =>
      String(url) === 'https://club.example/wp-json/skakicast/v1/info'
        ? json(INFO, 200, String(url))
        : new Response('', { status: 404 }),
    );
    expect((await discover('https://club.example/broadcasts/open/')).site.base).toBe('https://club.example');
  });

  it.each([
    ['another WordPress', () => json({ code: 'rest_no_route' }, 404), 'plugin was not found'],
    ['a newer plugin', () => json({ ...INFO, api: 2 }), 'too old for the site'],
    ['an older plugin', () => json({ ...INFO, api: 0 }), 'plugin on the site is too old'],
    [
      'a redirect to http',
      () => json(INFO, 200, 'http://club.example/wp-json/skakicast/v1/info'),
      'does not use HTTPS',
    ],
  ])('refuses %s', async (_, answer, message) => {
    fetchMock.mockImplementation(async () => answer());
    await expect(discover('club.example')).rejects.toThrow(message);
  });

  it('tells an unreachable site from a missing plugin', async () => {
    fetchMock.mockRejectedValue(new Error('dns'));
    await expect(discover('club.example')).rejects.toThrow('could not be reached');
  });
});
