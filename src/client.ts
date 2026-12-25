import { fetch } from '@tauri-apps/plugin-http';
import { API_VERSION } from './config';
import { isLocalHost, siteCandidates } from './site';
import { useSettingsStore } from './stores/settings';
import { useUserStore } from './stores/user';
import type {
  PushResponse,
  RoundInfo,
  RoundStatus,
  RoundWithTournament,
  Site,
  SiteInfo,
  SiteUser,
  TokenResponse,
  Tournament,
  TournamentPage,
} from './types';

const NAMESPACE = '/skakicast/v1';

/** `status` is 0 when the site could not be reached at all. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

type Options = {
  query?: Record<string, string | number>;
  json?: Record<string, unknown>;
  text?: string;
};

export function apiUrl(site: Pick<Site, 'base' | 'pretty'>, path: string, query: Options['query'] = {}): string {
  const params = new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)])).toString();
  return site.pretty
    ? `${site.base}/wp-json${NAMESPACE}${path}${params && `?${params}`}`
    : `${site.base}/?rest_route=${NAMESPACE}${path}${params && `&${params}`}`;
}

async function send(url: string, init: RequestInit & { maxRedirections?: number }): Promise<Response> {
  try {
    return await fetch(url, { connectTimeout: 15_000, signal: AbortSignal.timeout(60_000), ...init });
  } catch (error) {
    throw new ApiError(
      0,
      'unreachable',
      `The site could not be reached (${error instanceof Error ? error.message : error})`,
    );
  }
}

async function request<T>(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  options: Options = {},
): Promise<T> {
  const settings = useSettingsStore();
  const user = useUserStore();
  if (!user.site || !user.token) {
    throw new ApiError(401, 'gcast_token', 'Not connected to a site');
  }
  const token = user.token;

  const headers = new Headers({
    Accept: 'application/json',
    'User-Agent': settings.version,
    'X-SkakiCast-Token': token,
  });
  // Some hosts block PATCH and DELETE. WordPress accepts the method in a header instead.
  if (method === 'PATCH' || method === 'DELETE') headers.set('X-HTTP-Method-Override', method);
  if (options.json) headers.set('Content-Type', 'application/json');
  if (options.text !== undefined) headers.set('Content-Type', 'text/plain; charset=utf-8');

  const response = await send(apiUrl(user.site, path, options.query), {
    method: method === 'GET' ? 'GET' : 'POST',
    headers,
    body: options.text ?? (options.json && JSON.stringify(options.json)),
    maxRedirections: 0, // a redirect could carry the token to another site
  });

  const data = await response.json().catch(() => null);
  if (response.ok && data !== null) {
    return data as T;
  }
  if (response.status >= 300 && response.status < 400) {
    throw new ApiError(response.status, 'redirect', 'The address of the site has changed. Connect to it again.');
  }
  const code = typeof data?.code === 'string' ? data.code : '';
  const message = typeof data?.message === 'string' ? data.message : `The site answered with error ${response.status}`;
  if (response.status === 401 && code === 'gcast_token') {
    await user.connectionLost(token);
  }
  throw new ApiError(response.status, code, message);
}

/** Find the plugin at the address the user typed. */
export async function discover(input: string): Promise<{ site: Site; info: SiteInfo }> {
  let candidates: string[];
  try {
    candidates = siteCandidates(input);
  } catch {
    throw new ApiError(0, 'url', 'This is not a valid web address');
  }

  let failure: unknown;
  let answered = false;
  // ?rest_route= answers under any path of a site, so try it only after the normal addresses
  for (const pretty of [true, false]) {
    for (const base of candidates) {
      let response: Response;
      try {
        response = await send(apiUrl({ base, pretty }, '/info'), { headers: { Accept: 'application/json' } });
      } catch (error) {
        failure = error;
        continue;
      }
      answered = true;
      const info = (await response.json().catch(() => null)) as SiteInfo | null;
      if (!response.ok || info?.name !== 'SkakiCast') continue;
      if (info.api !== API_VERSION) {
        throw new ApiError(
          0,
          'version',
          info.api > API_VERSION
            ? 'This app is too old for the site. Download the newest version.'
            : 'The SkakiCast plugin on the site is too old. Ask its administrator to update it.',
        );
      }
      // Follow the site to its real address (for example www.), so later requests aren't redirected.
      const found = (response.url || apiUrl({ base, pretty }, '/info')).split(
        pretty ? '/wp-json/' : '/?rest_route=',
      )[0];
      const { protocol, hostname } = new URL(found);
      if (protocol !== 'https:' && !isLocalHost(hostname)) {
        throw new ApiError(0, 'https', 'This site does not use HTTPS, so connecting to it would not be safe');
      }
      return { site: { base: found, pretty, name: info.site_name, url: info.site_url }, info };
    }
  }
  if (!answered && failure) throw failure;
  throw new ApiError(0, 'no_plugin', 'The SkakiCast plugin was not found on this site. Is it installed and activated?');
}

export async function exchangeCode(
  site: Site,
  code: string,
  verifier: string,
  redirectUri: string,
): Promise<TokenResponse> {
  const response = await send(apiUrl(site, '/token'), {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, code_verifier: verifier, redirect_uri: redirectUri }),
    maxRedirections: 0,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || typeof data?.token !== 'string') {
    throw new ApiError(
      response.status,
      data?.code ?? '',
      data?.message ?? `The site answered with error ${response.status}`,
    );
  }
  return data as TokenResponse;
}

export const api = {
  me: () => request<SiteUser>('GET', '/me'),
  deleteToken: () => request<{ deleted: boolean }>('DELETE', '/token'),
  tournaments: (page: number) => request<TournamentPage>('GET', '/events', { query: { page } }),
  tournament: (id: number) => request<Tournament>('GET', `/events/${id}`),
  createTournament: (json: { name: string; description: string; delay: number }) =>
    request<Tournament>('POST', '/events', { json }),
  createRound: (eventId: number, json: { name: string; starts_at: number | null }) =>
    request<RoundInfo>('POST', `/events/${eventId}/rounds`, { json }),
  round: (id: number) => request<RoundWithTournament>('GET', `/rounds/${id}`),
  setRoundStatus: (id: number, status: RoundStatus) =>
    request<RoundInfo>('PATCH', `/rounds/${id}`, { json: { status } }),
  resetRound: (id: number) => request<RoundInfo>('POST', `/rounds/${id}/reset`, { json: {} }),
  push: (id: number, pgn: string) => request<PushResponse>('POST', `/rounds/${id}/push`, { text: pgn }),
};
