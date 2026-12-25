import { fetch } from '@tauri-apps/plugin-http';
import { createPinia, setActivePinia } from 'pinia';
import { vi } from 'vitest';
import { useUserStore } from '../src/stores/user';
import type { Site } from '../src/types';

export const SITE: Site = { base: 'https://club.example', pretty: true, name: 'Club', url: 'https://club.example' };
export const USER = { id: 1, name: 'Olga', can_create: true };

export const fetchMock = vi.mocked(fetch);

export function json(data: unknown, status = 200, url = ''): Response {
  const response = new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
  Object.defineProperty(response, 'url', { value: url });
  return response;
}

export function connected() {
  setActivePinia(createPinia());
  const user = useUserStore();
  user.site = SITE;
  user.user = USER;
  user.token = 'secret';
  return user;
}

export function lastRequest() {
  const [url, init] = fetchMock.mock.lastCall!;
  return { url: String(url), init: init!, headers: new Headers(init!.headers) };
}
