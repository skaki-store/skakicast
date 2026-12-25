import { parsePgn, startingPosition } from 'chessops/pgn';
import { parseSan } from 'chessops/san';

export type CheckedPgn = {
  /** PGN text of the games without an illegal move, unchanged */
  games: string[];
  problems: string[];
};

const TAG_LINE = /^\s*\[\s*(\w+)\s+"/;

/** A tag line after moves starts a new game, so a cut-off comment can't swallow the next game. */
export function splitGames(pgn: string): string[] {
  const games: string[][] = [[]];
  let seen = new Set<string>();
  let hasMoves = false;

  for (const line of pgn.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const tag = TAG_LINE.exec(line)?.[1];
    if (tag) {
      if (hasMoves || seen.has(tag)) {
        games.push([]);
        seen = new Set();
        hasMoves = false;
      }
      seen.add(tag);
    } else if (line.trim()) {
      hasMoves = true;
    }
    games[games.length - 1].push(line);
  }

  return games.map(lines => lines.join('\n').trim()).filter(Boolean);
}

/**
 * Boards misread pieces now and then. A game with an illegal move is held back, so the site keeps
 * showing its last correct position while the other games go on.
 */
export function checkPgn(pgn: string): CheckedPgn {
  const checked: CheckedPgn = { games: [], problems: [] };
  for (const text of splitGames(pgn)) {
    const problem = TAG_LINE.test(text) ? findProblem(text) : 'no PGN game found';
    if (problem) checked.problems.push(problem);
    else checked.games.push(text);
  }
  return checked;
}

function findProblem(text: string): string | null {
  const game = parsePgn(text)[0];
  if (!game) return 'no PGN game found';

  const name = `${game.headers.get('White') ?? '?'} vs ${game.headers.get('Black') ?? '?'}`;
  return startingPosition(game.headers).unwrap(
    position => {
      for (const node of game.moves.mainline()) {
        const move = parseSan(position, node.san);
        if (!move) {
          const number = `${position.fullmoves}${position.turn === 'white' ? '.' : '...'}`;
          return `${name}: illegal move ${number} ${node.san}`;
        }
        position.play(move);
      }
      return null;
    },
    () => `${name}: the starting position is not valid`,
  );
}
