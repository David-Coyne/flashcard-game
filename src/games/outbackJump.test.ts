import { describe, expect, it } from 'vitest';
import { OutbackJumpEngine } from './outbackJump';
import { StarBlastersEngine } from './starBlasters';

describe('bonus mini-game engines', () => {
  it('awards Outback Jump points over time instead of staying stuck on zero', () => {
    const game = new OutbackJumpEngine('🐨', 38000);
    game.resize(360, 480);
    for (let i = 0; i < 60; i += 1) game.update(1 / 60);
    expect(game.hud().score).toBeGreaterThan(0);
    expect(game.hud().secondsLeft).toBeLessThan(38);
    expect(game.isFinished()).toBe(false);
  });

  it('lets Star Blasters auto-fire and finish after the reward timer', () => {
    const game = new StarBlastersEngine(1000);
    game.resize(360, 480);
    game.update(0.5);
    game.update(0.6);
    expect(game.isFinished()).toBe(true);
    expect(game.hud().secondsLeft).toBe(0);
  });
});
