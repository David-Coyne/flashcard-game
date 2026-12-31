import { BONUS_GAME_DURATION_MS } from '../lib/bonus';
import type { MiniGameEngine, MiniGameHud } from './types';

interface Balloon {
  x: number;
  y: number;
  r: number;
  vy: number;
  hue: number;
  popped: boolean;
}

export class BalloonPopEngine implements MiniGameEngine {
  private width = 360;
  private height = 480;
  private elapsed = 0;
  private score = 0;
  private spawnIn = 0.2;
  private balloons: Balloon[] = [];
  private readonly durationMs: number;

  constructor(durationMs = BONUS_GAME_DURATION_MS) {
    this.durationMs = durationMs;
  }

  resize(width: number, height: number): void {
    this.width = Math.max(280, width);
    this.height = Math.max(280, height);
  }

  pointerDown(x: number, y: number): void {
    for (const balloon of this.balloons) {
      if (balloon.popped) continue;
      const dx = balloon.x - x;
      const dy = balloon.y - y;
      if (dx * dx + dy * dy <= (balloon.r + 8) * (balloon.r + 8)) {
        balloon.popped = true;
        this.score += 10;
        return;
      }
    }
  }

  pointerMove(): void {}
  pointerUp(): void {}
  keyDown(): void {}
  keyUp(): void {}

  update(dt: number): void {
    if (this.isFinished()) return;
    this.elapsed += dt * 1000;
    this.spawnIn -= dt;
    if (this.spawnIn <= 0) {
      this.balloons.push({
        x: 30 + Math.random() * (this.width - 60),
        y: this.height + 20,
        r: 18 + Math.random() * 10,
        vy: 50 + Math.random() * 40,
        hue: Math.floor(Math.random() * 360),
        popped: false,
      });
      this.spawnIn = 0.45;
    }
    for (const balloon of this.balloons) {
      if (!balloon.popped) balloon.y -= balloon.vy * dt;
    }
    this.balloons = this.balloons.filter((balloon) => !balloon.popped && balloon.y + balloon.r > -10);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#bfe7ff';
    ctx.fillRect(0, 0, this.width, this.height);
    for (const balloon of this.balloons) {
      ctx.beginPath();
      ctx.fillStyle = `hsl(${balloon.hue} 80% 62%)`;
      ctx.ellipse(balloon.x, balloon.y, balloon.r * 0.82, balloon.r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(40,40,40,0.25)';
      ctx.beginPath();
      ctx.moveTo(balloon.x, balloon.y + balloon.r);
      ctx.lineTo(balloon.x, balloon.y + balloon.r + 18);
      ctx.stroke();
    }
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
