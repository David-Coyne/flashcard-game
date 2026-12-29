import { BONUS_GAME_DURATION_MS } from '../lib/bonus';
import type { MiniGameEngine, MiniGameHud } from './types';

interface Obstacle {
  x: number;
  w: number;
  h: number;
  kind: 'log' | 'rock';
}

interface Star {
  x: number;
  y: number;
  taken: boolean;
}

export class OutbackJumpEngine implements MiniGameEngine {
  private width = 360;
  private height = 480;
  private groundY = 400;
  private playerY = 400;
  private playerVy = 0;
  private jumpsLeft = 2;
  private onGround = true;
  private shields = 3;
  private starScore = 0;
  private invincibleUntil = 0;
  private elapsed = 0;
  private score = 0;
  private distanceScore = 0;
  private scroll = 0;
  private spawnIn = 0.6;
  private starIn = 0.9;
  private obstacles: Obstacle[] = [];
  private stars: Star[] = [];
  private readonly avatar: string;
  private readonly durationMs: number;

  constructor(avatar: string, durationMs = BONUS_GAME_DURATION_MS) {
    this.avatar = avatar || '🦘';
    this.durationMs = durationMs;
  }

  resize(width: number, height: number): void {
    this.width = Math.max(280, width);
    this.height = Math.max(280, height);
    this.groundY = this.height - 56;
    if (this.onGround) this.playerY = this.groundY;
  }

  pointerDown(): void {
    this.jump();
  }

  pointerMove(): void {}

  pointerUp(): void {}

  keyDown(key: string): void {
    if (key === ' ' || key === 'ArrowUp' || key === 'Spacebar') this.jump();
  }

  keyUp(): void {}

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
    while (remaining > 0 && this.elapsed < this.durationMs + 50) {
      const step = Math.min(0.05, remaining);
      remaining -= step;
      this.scroll += 150 * step;
      this.distanceScore += 18 * step;
      this.score = Math.floor(this.distanceScore) + this.starScore;

      this.playerVy += 1650 * step;
      this.playerY += this.playerVy * step;
      if (this.playerY >= this.groundY) {
        this.playerY = this.groundY;
        this.playerVy = 0;
        this.onGround = true;
        this.jumpsLeft = 2;
      } else {
        this.onGround = false;
      }

      this.spawnIn -= step;
      if (this.spawnIn <= 0) {
        const kind = Math.random() > 0.5 ? 'log' : 'rock';
        this.obstacles.push({
          x: this.width + 20,
          w: kind === 'log' ? 54 : 40,
          h: kind === 'log' ? 28 : 36,
          kind,
        });
        this.spawnIn = 1.05 + Math.random() * 0.55;
      }

      this.starIn -= step;
      if (this.starIn <= 0) {
        this.stars.push({
          x: this.width + 16,
          y: this.groundY - 70 - Math.random() * 90,
          taken: false,
        });
        this.starIn = 0.85 + Math.random() * 0.5;
      }

      const speed = 170 + Math.min(70, this.elapsed / 400);
      for (const obstacle of this.obstacles) obstacle.x -= speed * step;
      for (const star of this.stars) star.x -= speed * step;
      this.obstacles = this.obstacles.filter((item) => item.x + item.w > -20);
      this.stars = this.stars.filter((item) => item.x > -20 && !item.taken);

      this.checkHits();
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const sky = ctx.createLinearGradient(0, 0, 0, this.height);
    sky.addColorStop(0, '#7ec8ff');
    sky.addColorStop(0.62, '#ffe7a8');
    sky.addColorStop(1, '#f4c27a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.fillStyle = '#f7d48a';
    ctx.beginPath();
    ctx.arc(this.width - 48, 52, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d9a15a';
    ctx.fillRect(0, this.groundY + 18, this.width, this.height - this.groundY);
    ctx.fillStyle = '#c9843d';
    for (let x = -((this.scroll * 0.6) % 40); x < this.width; x += 40) {
      ctx.fillRect(x, this.groundY + 18, 22, 8);
    }

    for (const star of this.stars) {
      ctx.font = '28px sans-serif';
      ctx.fillText('⭐', star.x, star.y);
    }

    for (const obstacle of this.obstacles) {
      ctx.font = obstacle.kind === 'log' ? '34px sans-serif' : '32px sans-serif';
      ctx.fillText(obstacle.kind === 'log' ? '🪵' : '🪨', obstacle.x, this.groundY + 16);
    }

    const blink = this.elapsed < this.invincibleUntil && Math.floor(this.elapsed / 80) % 2 === 0;
    if (!blink) {
      ctx.font = '42px sans-serif';
      ctx.fillText(this.avatar, this.playerX() - 8, this.playerY + 8);
    }
  }

  private playerX(): number {
    return Math.max(36, this.width * 0.18);
  }

  private jump(): void {
    if (this.isFinished() || this.jumpsLeft <= 0) return;
    this.playerVy = this.onGround ? -620 : -540;
    this.jumpsLeft -= 1;
    this.onGround = false;
  }

  private checkHits(): void {
    const px = this.playerX();
    const py = this.playerY;
    for (const star of this.stars) {
      if (star.taken) continue;
      if (Math.abs(star.x - px) < 28 && Math.abs(star.y - py) < 32) {
        star.taken = true;
        this.starScore += 25;
        this.score = Math.floor(this.distanceScore) + this.starScore;
      }
    }

    if (this.elapsed < this.invincibleUntil) return;
    for (const obstacle of this.obstacles) {
      const hitX = px + 10 > obstacle.x && px - 8 < obstacle.x + obstacle.w;
      const hitY = py > this.groundY - obstacle.h - 6;
      if (hitX && hitY) {
        this.shields = Math.max(0, this.shields - 1);
        this.invincibleUntil = this.elapsed + 1200;
        this.playerVy = -380;
        this.playerY = Math.min(this.playerY, this.groundY - 24);
        if (this.shields === 0) this.shields = 3;
        break;
      }
    }
  }
}
