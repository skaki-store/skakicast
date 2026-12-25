import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { checkPgn, splitGames } from '../src/legality';

const game = (white: string, moves: string, tags = '') => `[White "${white}"]\n[Black "B"]\n${tags}\n${moves}`;

it('accepts real tournament files unchanged', () => {
  const pgn = readFileSync('sample-data/tournaments/tournament-2/round-1/games.pgn', 'utf-8');
  const { games, problems } = checkPgn(pgn);
  expect(problems).toEqual([]);
  expect(games.length).toBe(pgn.match(/\[White "/g)!.length);
  expect(pgn.replace(/\r/g, '')).toContain(games[0]);
});

it('holds back only the game with the illegal move and names the move', () => {
  const { games, problems } = checkPgn(
    [game('A', '1. e4 e5 2. Ke2 Nf6 3. Ke4 *'), game('C', '1. d4 d5 *'), game('D', '1. e4 e4 *')].join('\n\n'),
  );
  expect(games).toHaveLength(1);
  expect(games[0]).toContain('"C"');
  expect(problems).toEqual(['A vs B: illegal move 3. Ke4', 'D vs B: illegal move 1... e4']);
});

it('starts from the FEN of the game', () => {
  const fen = '[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/8/R3K3 w Q - 0 1"]\n';
  expect(checkPgn(game('A', '1. O-O-O Ke7 *', fen)).problems).toEqual([]);
  expect(checkPgn(game('A', '1. e4 *', fen)).problems).toEqual(['A vs B: illegal move 1. e4']);
  expect(checkPgn(game('A', '1. e4 *', '[FEN "rubbish"]\n')).problems).toEqual([
    'A vs B: the starting position is not valid',
  ]);
});

it('reports files without a game and ignores empty ones', () => {
  expect(checkPgn('This is not PGN')).toEqual({ games: [], problems: ['no PGN game found'] });
  expect(checkPgn('\uFEFF \r\n')).toEqual({ games: [], problems: [] });
});

it('splits games even after a cut-off comment', () => {
  expect(splitGames(`${game('A', '1. e4 {[%clk 0:1')}\n${game('C', '1. d4 *')}`)).toHaveLength(2);
});
