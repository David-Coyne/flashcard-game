import type { ChildProfile, MiniGameBests, MiniGameId } from './types';

export const GAME_UNLOCK_EVERY = 100;

export interface MiniGameInfo {
  id: MiniGameId;
  title: string;
  blurb: string;
  art: string;
  starter: boolean;
  unlockAt: number;
}

export const MINI_GAMES: readonly MiniGameInfo[] = [
  {
    id: 'outbackJump',
    title: 'Outback Jump',
    blurb: 'Tap to hop over logs and catch stars',
    art: '🦘 ⭐',
    starter: true,
    unlockAt: 0,
  },
  {
    id: 'starBlasters',
    title: 'Star Blasters',
    blurb: 'Drag or tap arrows to blast silly aliens',
    art: '🚀 👾',
    starter: true,
    unlockAt: 0,
  },
  {
    id: 'balloonPop',
    title: 'Balloon Pop',
    blurb: 'Tap the floating balloons before they fly away',
    art: '🎈 ✨',
    starter: false,
    unlockAt: 100,
  },
  {
    id: 'koalaCatch',
    title: 'Koala Catch',
    blurb: 'Slide to catch gum leaves for the koala',
    art: '🐨 🍃',
    starter: false,
    unlockAt: 200,
  },
  {
    id: 'bushMaze',
    title: 'Bush Maze',
    blurb: 'Find the path through the friendly bush maze',
    art: '🌿 🗺️',
    starter: false,
    unlockAt: 300,
  },
  {
    id: 'memoryMatch',
    title: 'Memory Match',
    blurb: 'Flip cards and find the matching pairs',
    art: '🃏 🧠',
    starter: false,
    unlockAt: 400,
  },
  {
    id: 'frogHop',
    title: 'Frog Hop',
    blurb: 'Hop across lily pads and grab the bugs',
    art: '🐸 🪷',
    starter: false,
    unlockAt: 500,
  },
];

export const STARTER_GAME_IDS: MiniGameId[] = MINI_GAMES.filter((game) => game.starter).map(
  (game) => game.id,
);

export function emptyMiniGameBests(): MiniGameBests {
  return {
    outbackJump: 0,
    starBlasters: 0,
    balloonPop: 0,
    koalaCatch: 0,
    bushMaze: 0,
    memoryMatch: 0,
    frogHop: 0,
  };
}

export function miniGameInfo(id: MiniGameId): MiniGameInfo {
  return MINI_GAMES.find((game) => game.id === id) ?? MINI_GAMES[0]!;
}

export function unlockedGamesFor(correctTotal: number): MiniGameId[] {
  return MINI_GAMES.filter((game) => game.starter || correctTotal >= game.unlockAt).map(
    (game) => game.id,
  );
}

export function nextGameUnlock(
  profile: Pick<ChildProfile, 'bonusCorrectTotal' | 'unlockedGames'>,
): { game: MiniGameInfo; remaining: number; progress: number } | null {
  const unlocked = new Set(profile.unlockedGames);
  const next = MINI_GAMES.find((game) => !game.starter && !unlocked.has(game.id));
  if (!next) return null;
  const previousUnlock = next.unlockAt - GAME_UNLOCK_EVERY;
  const progress = Math.max(0, profile.bonusCorrectTotal - previousUnlock);
  return {
    game: next,
    remaining: Math.max(0, next.unlockAt - profile.bonusCorrectTotal),
    progress: Math.min(GAME_UNLOCK_EVERY, progress),
  };
}

export function newlyUnlockedGame(
  previousTotal: number,
  nextTotal: number,
): MiniGameId | null {
  const unlocked = MINI_GAMES.find(
    (game) => !game.starter && previousTotal < game.unlockAt && nextTotal >= game.unlockAt,
  );
  return unlocked?.id ?? null;
}

export function isMiniGameId(value: string): value is MiniGameId {
  return MINI_GAMES.some((game) => game.id === value);
}
