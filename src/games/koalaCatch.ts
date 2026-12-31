import { BONUS_GAME_DURATION_MS } from '../lib/bonus';
import type { MiniGameEngine, MiniGameHud } from './types';

interface Leaf {
  x: number;
  y: number;
  vy: number;
}

export class KoalaCatchEngine implements MiniGameEngine {
  private width = 360;
  private height = 480;
  private playerX = 180;
  private elapsed = 0;
  private score = 0;
  private spawnIn = 0.3;
  private leaves: Leaf[] = [];
  private readonly durationMs: number;

  constructor(durationMs = BONUS_GAME_DURATION_MS) {
    this.durationMs = durationMs;
  }

  resize(width: number, height: number): void {
    this.width = Math.max(280, width);
    this.height = Math.max(280, height);
    this.playerX = Math.min(this.width - 28, Math.max(28, this.playerX));
  }

  pointerDown(x: number): void {
    this.playerX = x;
  }

  pointerMove(x: number): void {
    this.playerX = x;
  }

  pointerUp(): void {}

  keyDown(key: string): void {
    if (key === 'ArrowLeft') this.playerX -= 24;
    if (key === 'ArrowRight') this.playerX += 24;
  }

  keyUp(): void {}

  update(dt: number): void {
    if (this.isFinished()) return;
    this.elapsed += dt * 1000;
    this.playerX = Math.min(this.width - 28, Math.max(28, this.playerX));
    this.spawnIn -= dt;
    if (this.spawnIn <= 0) {
      this.leaves.push({
        x: 20 + Math.random() * (this.width - 40),
        y: -16,
        vy: 90 + Math.random() * 50,
      });
      this.spawnIn = 0.5;
    }
    const basketY = this.height - 54;
    this.leaves = this.leaves.filter((leaf) => {
      leaf.y += leaf.vy * dt;
      if (Math.abs(leaf.x - this.playerX) < 34 && Math.abs(leaf.y - basketY) < 28) {
        this.score += 10;
        return false;
      }
      return leaf.y < this.height + 20;
    });
  }

  draw(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#d9f2c8';
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.font = '42px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🐨', this.playerX, this.height - 28);
    ctx.font = '28px sans-serif';
    for (const leaf of this.leaves) ctx.fillText('🍃', leaf.x, leaf.y);
  }

  hud(): MiniGameHud {
    return {
      score: this.score,
      shields: 3,
      secondsLeft: Math.max(0, Math.ceil((this.durationMs - this.elapsed) / 1000)),
    };
  }

  isFinished(): boolean {
    return this.elapsed >= this.durationMs;
  }
}
