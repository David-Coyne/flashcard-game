import type { MiniGameId } from '../lib/types';
import { BalloonPopEngine } from './balloonPop';
import { BushMazeEngine } from './bushMaze';
import { FrogHopEngine } from './frogHop';
import { KoalaCatchEngine } from './koalaCatch';
import { MemoryMatchEngine } from './memoryMatch';
import { OutbackJumpEngine } from './outbackJump';
import { StarBlastersEngine } from './starBlasters';
import type { MiniGameEngine } from './types';

export function createMiniGameEngine(gameId: MiniGameId, avatar: string): MiniGameEngine {
  if (gameId === 'outbackJump') return new OutbackJumpEngine(avatar);
  if (gameId === 'starBlasters') return new StarBlastersEngine();
  if (gameId === 'balloonPop') return new BalloonPopEngine();
  if (gameId === 'koalaCatch') return new KoalaCatchEngine();
  if (gameId === 'bushMaze') return new BushMazeEngine();
  if (gameId === 'memoryMatch') return new MemoryMatchEngine();
  return new FrogHopEngine();
}
