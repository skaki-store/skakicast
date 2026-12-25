import { cancel, onUrl, start } from '@fabianlars/tauri-plugin-oauth';
import { openUrl } from '@tauri-apps/plugin-opener';
import { hostname } from '@tauri-apps/plugin-os';
import pkceChallenge from 'pkce-challenge';
import { discover, exchangeCode } from './client';
import type { Site, SiteUser } from './types';
import { getQueryParam } from './url';

const DONE_PAGE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>SkakiCast</title>
    <style>
      body { background: rgb(31 41 55); color: rgb(229 231 235); font: 1.5rem Arial, sans-serif; text-align: center; margin-top: 6rem; }
    </style>
  </head>
  <body>You can close this window and return to SkakiCast.</body>
</html>`;

export type Connection = { site: Site; user: SiteUser; token: string };

function randomState(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Ask the user to approve this computer in their browser, then fetch a token. Resolves to null
 * when `signal` is aborted.
 */
export async function connectToSite(address: string, signal: AbortSignal): Promise<Connection | null> {
  const { site, info } = await discover(address);
  if (signal.aborted) return null;

  // The browser will open this address, so it must belong to the site that was asked for.
  const connectUrl = new URL(info.connect_url);
  if (connectUrl.protocol !== new URL(site.base).protocol) {
    throw new Error('The site sent an unsafe login address');
  }

  const challenge = await pkceChallenge(128);
  const state = randomState();
  const device = (await hostname().catch(() => null)) ?? '';

  let received: (url: string | null) => void = () => undefined;
  const callback = new Promise<string | null>(resolve => (received = resolve));
  const unlisten = await onUrl(url => received(url));
  const port = await start({ response: DONE_PAGE });
  const onAbort = () => received(null);
  signal.addEventListener('abort', onAbort);

  try {
    const redirectUri = `http://127.0.0.1:${port}`;
    for (const [key, value] of Object.entries({
      redirect_uri: redirectUri,
      code_challenge: challenge.code_challenge,
      code_challenge_method: 'S256',
      state,
      device,
    })) {
      connectUrl.searchParams.set(key, value);
    }
    if (signal.aborted) return null;
    await openUrl(connectUrl.toString());

    const url = await callback;
    if (url === null) return null;

    // Any program on this computer can call the port; only the answer to our own request counts.
    if (getQueryParam('state', url) !== state) {
      throw new Error('The answer did not belong to this request. Try again.');
    }
    const code = getQueryParam('code', url);
    if (!code) {
      throw new Error(
        getQueryParam('error', url) === 'access_denied'
          ? 'The connection was cancelled in the browser'
          : 'The site did not approve the connection',
      );
    }
    const { token, user } = await exchangeCode(site, code, challenge.code_verifier, redirectUri);
    return { site, user, token };
  } finally {
    unlisten();
    signal.removeEventListener('abort', onAbort);
    await cancel(port).catch(() => undefined); // already closed after an answer
  }
}
