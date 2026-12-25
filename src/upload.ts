import { readDir, readTextFile } from '@tauri-apps/plugin-fs';
import { api } from './client';
import { join, sep } from '@tauri-apps/api/path';
import { checkPgn } from './legality';
import { PgnTags } from './types';
import { useLogStore } from './stores/logs';

export const isPgnFile = (path: string): boolean => path.endsWith('.pgn');
export const isMultiGamePgn = (path: string): boolean => path === 'games.pgn' || path.endsWith(`${sep()}games.pgn`);

export async function fileList(folder: string, recursive: boolean = false): Promise<string[]> {
  const files: string[] = [];
  const entries = await readDir(folder);

  for (const entry of entries) {
    if (entry.isDirectory && recursive) {
      const subfolder = await join(folder, entry.name);
      files.push(...(await fileList(subfolder, recursive)));
    } else {
      files.push(await join(folder, entry.name));
    }
  }

  return files;
}

export function sortFiles(files: string[]): string[] {
  const gameId = (file: string) => Number.parseInt(/(\d+)\D*$/.exec(file)?.[1] ?? '0', 10);
  return files.sort((a, b) => gameId(a) - gameId(b));
}

export function filesToUpload(files: string[]): string[] {
  const pgnFiles = files.filter(isPgnFile);
  const otherPgnFiles = pgnFiles.filter(f => !isMultiGamePgn(f));

  if (otherPgnFiles.length > 0) {
    return sortFiles(otherPgnFiles);
  } else {
    return pgnFiles; // only games.pgn, or nothing
  }
}

/** Problems already logged for each round, so a repeated upload doesn't log and notify again. */
const knownProblems = new Map<number, string>();

export async function uploadFolderToRound(roundId: number, folder: string): Promise<void> {
  const files = filesToUpload(await fileList(folder, true));
  const games: string[] = [];
  const problems: string[] = [];

  for (const file of files) {
    const checked = checkPgn(await readTextFile(file));
    games.push(...checked.games);
    problems.push(...checked.problems.map(problem => `${file.split(/[\\/]/).pop()}: ${problem}`));
  }

  if (games.length > 0) {
    problems.push(...(await pushPgnToRound(roundId, games.join('\n\n'))));
  }

  const summary = problems.join('\n');
  if (summary && summary !== knownProblems.get(roundId)) {
    useLogStore().error(problems.join(', '));
  }
  knownProblems.set(roundId, summary);
}

/** Returns the problems the site found, one line per game. */
async function pushPgnToRound(roundId: number, pgn: string): Promise<string[]> {
  const logs = useLogStore();
  const { games } = await api.push(roundId, pgn);

  const successes = { games: 0, moves: 0 };
  const errors: string[] = [];

  for (const game of games) {
    if (game.error) {
      errors.push(`${pgnTag('White', game.tags)} vs ${pgnTag('Black', game.tags)}: ${game.error}`);
    } else if (game.moves > 0) {
      successes.games += 1;
      successes.moves += game.moves;
    }
  }

  if (successes.games > 0) {
    logs.info(`Uploaded ${successes.games} games, ${successes.moves} moves`);
  }
  return errors;
}

export function pgnTag(tag: string, tags: PgnTags): string {
  return tags[tag] ?? `<${tag}>`;
}
