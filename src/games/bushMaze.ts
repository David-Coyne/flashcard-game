import { BONUS_GAME_DURATION_MS } from '../lib/bonus';
import type { MiniGameEngine, MiniGameHud } from './types';

const MAZE = [
  '#########',
  '#S  #   #',
  '# # # # #',
  '# #   # #',
  '# ##### #',
  '#     #E#',
  '#########',
];

export class BushMazeEngine implements MiniGameEngine {
  private width = 360;
  private height = 480;
  private elapsed = 0;
  private score = 0;
  private col = 1;
  private row = 1;
  private readonly durationMs: number;

  constructor(durationMs = BONUS_GAME_DURATION_MS) {
    this.durationMs = durationMs;
  }

  resize(width: number, height: number): void {
    this.width = Math.max(280, width);
    this.height = Math.max(280, height);
  }

  pointerDown(x: number, y: number): void {
    const cell = this.cellSize();
    const originX = (this.width - cell * MAZE[0]!.length) / 2;
    const originY = (this.height - cell * MAZE.length) / 2;
    const targetCol = Math.floor((x - originX) / cell);
    const targetRow = Math.floor((y - originY) / cell);
    if (Math.abs(targetCol - this.col) + Math.abs(targetRow - this.row) === 1) {
      this.tryMove(targetCol - this.col, targetRow - this.row);
    }
  }

  pointerMove(): void {}
  pointerUp(): void {}

  keyDown(key: string): void {
    if (key === 'ArrowLeft') this.tryMove(-1, 0);
    if (key === 'ArrowRight') this.tryMove(1, 0);
    if (key === 'ArrowUp') this.tryMove(0, -1);
    if (key === 'ArrowDown') this.tryMove(0, 1);
  }

  keyUp(): void {}

  update(dt: number): void {
    if (this.isFinished()) return;
    this.elapsed += dt * 1000;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#e7f6d8';
    ctx.fillRect(0, 0, this.width, this.height);
    const cell = this.cellSize();
    const originX = (this.width - cell * MAZE[0]!.length) / 2;
    const originY = (this.height - cell * MAZE.length) / 2;
    for (let row = 0; row < MAZE.length; row += 1) {
      for (let col = 0; col < MAZE[row]!.length; col += 1) {
        const tile = MAZE[row]![col];
        ctx.fillStyle = tile === '#' ? '#3f8f4a' : '#fff8e8';
        ctx.fillRect(originX + col * cell, originY + row * cell, cell - 2, cell - 2);
        if (tile === 'E') {
          ctx.font = `${Math.floor(cell * 0.55)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText('⭐', originX + col * cell + cell / 2, originY + row * cell + cell * 0.68);
        }
      }
    }
    ctx.font = `${Math.floor(cell * 0.55)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('🦘', originX + this.col * cell + cell / 2, originY + this.row * cell + cell * 0.68);
  }

  hud(): MiniGameHud {
    return {
      score: this.score,
      shields: 3,
      secondsLeft: Math.max(0, Math.ceil((this.durationMs - this.elapsed) / 1000)),
    };
  }

  isFinished(): boolean {
    return this.elapsed >= this.durationMs || MAZE[this.row]![this.col] === 'E';
  }

  private cellSize(): number {
    return Math.floor(Math.min(this.width, this.height) / 9);
  }

  private tryMove(dx: number, dy: number): void {
    const nextCol = this.col + dx;
    const nextRow = this.row + dy;
    const tile = MAZE[nextRow]?.[nextCol];
    if (!tile || tile === '#') return;
    this.col = nextCol;
    this.row = nextRow;
    this.score += 5;
    if (tile === 'E') this.score += 50;
  }
}
