import { BONUS_GAME_DURATION_MS } from '../lib/bonus';
import type { MiniGameEngine, MiniGameHud } from './types';

interface Bullet {
  x: number;
  y: number;
}

interface Enemy {
  x: number;
  y: number;
  r: number;
  vy: number;
  hue: number;
  kind: 'bubble' | 'star';
}

export class StarBlastersEngine implements MiniGameEngine {
  private width = 360;
  private height = 480;
  private shipX = 180;
  private targetX = 180;
  private moveDir = 0;
  private shields = 3;
  private invincibleUntil = 0;
  private elapsed = 0;
  private score = 0;
  private fireIn = 0;
  private spawnIn = 0.35;
  private bullets: Bullet[] = [];
  private enemies: Enemy[] = [];
  private readonly durationMs: number;

  constructor(durationMs = BONUS_GAME_DURATION_MS) {
    this.durationMs = durationMs;
  }

  resize(width: number, height: number): void {
    this.width = Math.max(280, width);
    this.height = Math.max(280, height);
    this.shipX = Math.min(this.width - 28, Math.max(28, this.shipX));
    this.targetX = this.shipX;
  }

  pointerDown(x: number): void {
    this.targetX = x;
  }

  pointerMove(x: number): void {
    this.targetX = x;
  }

  pointerUp(): void {}

  keyDown(key: string): void {
    if (key === 'ArrowLeft') this.moveDir = -1;
    if (key === 'ArrowRight') this.moveDir = 1;
  }

  keyUp(key: string): void {
    if ((key === 'ArrowLeft' && this.moveDir < 0) || (key === 'ArrowRight' && this.moveDir > 0)) {
      this.moveDir = 0;
    }
  }

  setMoveDir(dir: number): void {
    this.moveDir = dir;
  }

  hud(): MiniGameHud {
    return {
      score: this.score,
      shields: this.shields,
      secondsLeft: Math.max(0, Math.ceil((this.durationMs - this.elapsed) / 1000)),
    };
  }

  isFinished(): boolean {
    return this.elapsed >= this.durationMs;
  }

  update(dt: number): void {
    if (this.isFinished()) return;
    let remaining = Math.max(0, dt);
    this.elapsed += remaining * 1000;
    while (remaining > 0) {
      const step = Math.min(0.05, remaining);
      remaining -= step;

      if (this.moveDir !== 0) this.targetX += this.moveDir * 280 * step;
      this.targetX = Math.min(this.width - 28, Math.max(28, this.targetX));
      this.shipX += (this.targetX - this.shipX) * Math.min(1, 14 * step);

      this.fireIn -= step;
      if (this.fireIn <= 0) {
        this.bullets.push({ x: this.shipX, y: this.height - 78 });
        this.fireIn = 0.22;
      }

      this.spawnIn -= step;
      if (this.spawnIn <= 0) {
        this.enemies.push({
          x: 28 + Math.random() * (this.width - 56),
          y: -20,
          r: 16 + Math.random() * 10,
          vy: 70 + Math.random() * 50 + this.elapsed / 900,
          hue: Math.floor(Math.random() * 360),
          kind: Math.random() > 0.45 ? 'bubble' : 'star',
        });
        this.spawnIn = 0.42 + Math.random() * 0.28;
      }

      for (const bullet of this.bullets) bullet.y -= 420 * step;
      for (const enemy of this.enemies) enemy.y += enemy.vy * step;
      this.bullets = this.bullets.filter((bullet) => bullet.y > -12);

      for (const enemy of this.enemies) {
        for (const bullet of this.bullets) {
          const dx = enemy.x - bullet.x;
          const dy = enemy.y - bullet.y;
          if (dx * dx + dy * dy < (enemy.r + 14) * (enemy.r + 14)) {
            enemy.y = this.height + 40;
            bullet.y = -40;
            this.score += enemy.kind === 'star' ? 15 : 10;
          }
        }
      }

      if (this.elapsed >= this.invincibleUntil) {
        for (const enemy of this.enemies) {
          const dx = enemy.x - this.shipX;
          const dy = enemy.y - (this.height - 58);
          if (dx * dx + dy * dy < (enemy.r + 18) * (enemy.r + 18) || enemy.y > this.height - 36) {
            this.shields = Math.max(0, this.shields - 1);
            this.invincibleUntil = this.elapsed + 1100;
            enemy.y = this.height + 40;
            if (this.shields === 0) this.shields = 3;
            break;
          }
        }
      }

      this.enemies = this.enemies.filter((enemy) => enemy.y < this.height + 30);
      this.bullets = this.bullets.filter((bullet) => bullet.y > -20);
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const sky = ctx.createLinearGradient(0, 0, 0, this.height);
    sky.addColorStop(0, '#1b2a6b');
    sky.addColorStop(1, '#4f7dff');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 18; i += 1) {
      const x = ((i * 73) % this.width) + ((this.elapsed / 40) % 12);
      const y = (i * 47 + this.elapsed / 18) % this.height;
      ctx.fillRect(x, y, 2, 2);
    }

    for (const enemy of this.enemies) {
      ctx.beginPath();
      ctx.fillStyle = enemy.kind === 'star' ? '#ffe066' : `hsl(${enemy.hue} 90% 70%)`;
      ctx.arc(enemy.x, enemy.y, enemy.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `${Math.round(enemy.r)}px sans-serif`;
      ctx.fillText(enemy.kind === 'star' ? '⭐' : '👾', enemy.x - enemy.r * 0.55, enemy.y + enemy.r * 0.35);
    }

    ctx.fillStyle = '#fff4a8';
    for (const bullet of this.bullets) {
      ctx.fillRect(bullet.x - 3, bullet.y - 10, 6, 14);
    }

    const blink = this.elapsed < this.invincibleUntil && Math.floor(this.elapsed / 80) % 2 === 0;
    if (!blink) {
      ctx.font = '40px sans-serif';
      ctx.fillText('🚀', this.shipX - 18, this.height - 42);
    }
  }
}
