import { cancel, onUrl, start } from '@fabianlars/tauri-plugin-oauth';
import { openUrl } from '@tauri-apps/plugin-opener';
import { beforeEach, expect, it, vi } from 'vitest';
import { verifyChallenge } from 'pkce-challenge';
import { connectToSite } from '../src/connect';
import { fetchMock, json, USER } from './helpers';

vi.mock('@fabianlars/tauri-plugin-oauth', () => ({
  start: vi.fn(async () => 4711),
  cancel: vi.fn(async () => {}),
  onUrl: vi.fn(),
}));
vi.mock('@tauri-apps/plugin-opener', () => ({ openUrl: vi.fn() }));
vi.mock('@tauri-apps/plugin-os', () => ({ hostname: vi.fn(async () => 'ARBITER-PC') }));

const unlisten = vi.fn();
let answer: (url: string) => void;

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(onUrl).mockImplementation(async callback => {
    answer = callback;
    return unlisten;
  });
  fetchMock.mockImplementation(async url =>
    String(url).endsWith('/info')
      ? json(
          {
            name: 'SkakiCast',
            api: 1,
            site_name: 'Club',
            site_url: 'https://club.example',
            connect_url: 'https://club.example/wp-admin/admin.php?page=skakicast-connect',
          },
          200,
          String(url),
        )
      : json({ token: 'fresh', user: USER }),
  );
});

/** Plays the browser: returns what the consent page received. */
function browser(reply: (query: URLSearchParams) => string | null) {
  let query = new URLSearchParams();
  vi.mocked(openUrl).mockImplementation(async url => {
    query = new URL(String(url)).searchParams;
    const params = reply(query);
    if (params !== null) answer(`${query.get('redirect_uri')}/?${params}`);
  });
  return () => query;
}

it('connects with PKCE and state', async () => {
  const query = browser(q => `code=abc&state=${q.get('state')}`);
  const result = await connectToSite('club.example', new AbortController().signal);

  expect(result).toMatchObject({ token: 'fresh', user: USER, site: { base: 'https://club.example' } });
  expect(query().get('page')).toBe('skakicast-connect');
  expect(query().get('device')).toBe('ARBITER-PC');
  expect(query().get('redirect_uri')).toBe('http://127.0.0.1:4711');
  expect(query().get('state')).toMatch(/^[0-9a-f]{64}$/);

  const [url, init] = fetchMock.mock.lastCall!;
  expect(url).toBe('https://club.example/wp-json/skakicast/v1/token');
  const body = JSON.parse(String(init!.body));
  expect(body).toMatchObject({ code: 'abc', redirect_uri: 'http://127.0.0.1:4711' });
  expect(await verifyChallenge(body.code_verifier, query().get('code_challenge')!)).toBe(true);
  expect(unlisten).toHaveBeenCalled();
});

it.each([
  ['a foreign state', () => 'code=abc&state=wrong', 'did not belong'],
  ['a missing state', () => 'code=abc', 'did not belong'],
  ['a refusal', (q: URLSearchParams) => `error=access_denied&state=${q.get('state')}`, 'cancelled in the browser'],
])('stops on %s', async (_, reply, message) => {
  browser(reply);
  await expect(connectToSite('club.example', new AbortController().signal)).rejects.toThrow(message);
  expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/token'))).toBe(false);
  expect(cancel).toHaveBeenCalledWith(4711);
});

it('can be cancelled while waiting for the browser', async () => {
  browser(() => null);
  const controller = new AbortController();
  const result = connectToSite('club.example', controller.signal);
  await vi.waitFor(() => expect(openUrl).toHaveBeenCalled());
  controller.abort();
  expect(await result).toBeNull();
  expect(start).toHaveBeenCalledTimes(1);
  expect(cancel).toHaveBeenCalledWith(4711);
});
