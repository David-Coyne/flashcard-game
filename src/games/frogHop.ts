import { BONUS_GAME_DURATION_MS } from '../lib/bonus';
import type { MiniGameEngine, MiniGameHud } from './types';

interface Bug {
  x: number;
  y: number;
  taken: boolean;
}

export class FrogHopEngine implements MiniGameEngine {
  private width = 360;
  private height = 480;
  private frogX = 180;
  private frogY = 400;
  private elapsed = 0;
  private score = 0;
  private bugs: Bug[] = [];
  private readonly durationMs: number;

  constructor(durationMs = BONUS_GAME_DURATION_MS) {
    this.durationMs = durationMs;
  }

  resize(width: number, height: number): void {
    this.width = Math.max(280, width);
    this.height = Math.max(280, height);
    this.frogY = this.height - 70;
    if (this.bugs.length === 0) this.spawnBugs();
  }

  pointerDown(x: number, y: number): void {
    this.frogX = x;
    this.frogY = Math.min(this.height - 40, Math.max(40, y));
    this.score += 1;
    for (const bug of this.bugs) {
      if (!bug.taken && Math.hypot(bug.x - this.frogX, bug.y - this.frogY) < 28) {
        bug.taken = true;
        this.score += 10;
      }
    }
    if (this.bugs.every((bug) => bug.taken)) this.spawnBugs();
  }

  pointerMove(): void {}
  pointerUp(): void {}

  keyDown(key: string): void {
    if (key === 'ArrowLeft') this.frogX -= 24;
    if (key === 'ArrowRight') this.frogX += 24;
    if (key === 'ArrowUp') this.frogY -= 24;
    if (key === ' ' || key === 'Spacebar') this.pointerDown(this.frogX, this.frogY - 36);
  }

  keyUp(): void {}

  update(dt: number): void {
    if (this.isFinished()) return;
    this.elapsed += dt * 1000;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#8fd3c8';
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.fillStyle = '#5aa86a';
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.ellipse(50 + i * 70, this.height - 80 - (i % 2) * 70, 28, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = '28px sans-serif';
    ctx.textAlign = 'center';
    for (const bug of this.bugs) {
      if (!bug.taken) ctx.fillText('🐞', bug.x, bug.y);
    }
    ctx.font = '40px sans-serif';
    ctx.fillText('🐸', this.frogX, this.frogY);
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

  private spawnBugs(): void {
    this.bugs = Array.from({ length: 4 }, () => ({
      x: 30 + Math.random() * (this.width - 60),
      y: 50 + Math.random() * (this.height - 140),
      taken: false,
    }));
  }
}
