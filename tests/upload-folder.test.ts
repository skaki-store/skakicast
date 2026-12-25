import { mockIPC } from '@tauri-apps/api/mocks';
import { beforeEach, expect, it } from 'vitest';
import { useLogStore } from '../src/stores/logs';
import { uploadFolderToRound } from '../src/upload';
import { connected, fetchMock, json, lastRequest } from './helpers';

let files: Record<string, string>;

beforeEach(() => {
  fetchMock.mockReset();
  connected();
  mockIPC((cmd, payload) => {
    if (cmd === 'plugin:path|join') return (payload as { paths: string[] }).paths.join('/');
    if (cmd === 'plugin:fs|read_dir')
      return Object.keys(files).map(name => ({ name, isFile: true, isDirectory: false, isSymlink: false }));
    if (cmd === 'plugin:fs|read_text_file') {
      const text = files[(payload as { path: string }).path.split('/').pop()!];
      return Array.from(new TextEncoder().encode(text));
    }
    throw new Error(`Unexpected IPC call: ${cmd}`);
  });
  (globalThis as any).__TAURI_INTERNALS__.plugins = { path: { sep: '/' } };
});

const pgn = (white: string, moves: string) => `[White "${white}"]\n[Black "B"]\n\n${moves} *`;
const messages = () => useLogStore().logs.map(log => log.message);

it('uploads all good games and logs each problem once', async () => {
  files = { 'game-2.pgn': pgn('Two', '1. d4'), 'game-1.pgn': pgn('One', '1. e4'), 'game-3.pgn': pgn('Bad', '1. e5') };
  fetchMock.mockImplementation(async () =>
    json({
      games: [
        { tags: { White: 'One', Black: 'B' }, moves: 1, error: null },
        { tags: { White: 'Two', Black: 'B' }, moves: 1, error: 'Refused' },
      ],
    }),
  );
  await uploadFolderToRound(901, '/round');
  const body = String(lastRequest().init.body);
  expect(body.indexOf('One')).toBeLessThan(body.indexOf('Two'));
  expect(body).not.toContain('Bad');
  expect(messages()).toEqual([
    'Uploaded 1 games, 1 moves',
    'game-3.pgn: Bad vs B: illegal move 1. e5, Two vs B: Refused',
  ]);

  await uploadFolderToRound(901, '/round');
  expect(messages().filter(m => m.includes('Refused'))).toHaveLength(1);
});

it('sends nothing when there is no game', async () => {
  files = { 'empty.pgn': '' };
  await uploadFolderToRound(902, '/round');
  expect(fetchMock).not.toHaveBeenCalled();
  expect(messages()).toEqual([]);
});

it('fails when the site refuses, so that the queue tries again', async () => {
  files = { 'games.pgn': pgn('One', '1. e4') };
  fetchMock.mockImplementation(async () => json({ message: 'Try later' }, 503));
  await expect(uploadFolderToRound(903, '/round')).rejects.toThrow('Try later');
});
