import { BONUS_GAME_DURATION_MS } from '../lib/bonus';
import type { MiniGameEngine, MiniGameHud } from './types';

const FACES = ['🐨', '🦘', '🐸', '🎈', '⭐', '🍃'];

interface Card {
  face: string;
  open: boolean;
  matched: boolean;
}

export class MemoryMatchEngine implements MiniGameEngine {
  private width = 360;
  private height = 480;
  private elapsed = 0;
  private score = 0;
  private lockUntil = 0;
  private first: number | null = null;
  private cards: Card[] = [];
  private readonly durationMs: number;

  constructor(durationMs = BONUS_GAME_DURATION_MS) {
    this.durationMs = durationMs;
    this.cards = [...FACES, ...FACES]
      .map((face) => ({ face, open: false, matched: false, sort: Math.random() }))
      .sort((a, b) => a.sort - b.sort)
      .map(({ face, open, matched }) => ({ face, open, matched }));
  }

  resize(width: number, height: number): void {
    this.width = Math.max(280, width);
    this.height = Math.max(280, height);
  }

  pointerDown(x: number, y: number): void {
    if (this.elapsed < this.lockUntil) return;
    const index = this.cardIndexAt(x, y);
    if (index < 0) return;
    const card = this.cards[index]!;
    if (card.open || card.matched) return;
    card.open = true;
    if (this.first === null) {
      this.first = index;
      return;
    }
    const other = this.cards[this.first]!;
    if (other.face === card.face) {
      other.matched = true;
      card.matched = true;
      this.score += 20;
      this.first = null;
      return;
    }
    this.lockUntil = this.elapsed + 650;
    const previous = this.first;
    this.first = null;
    window.setTimeout(() => {
      this.cards[previous]!.open = false;
      card.open = false;
    }, 650);
  }

  pointerMove(): void {}
  pointerUp(): void {}
  keyDown(): void {}
  keyUp(): void {}

  update(dt: number): void {
    if (this.isFinished()) return;
    this.elapsed += dt * 1000;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#fff4d6';
    ctx.fillRect(0, 0, this.width, this.height);
    const layout = this.layout();
    this.cards.forEach((card, index) => {
      const col = index % 4;
      const row = Math.floor(index / 4);
      const x = layout.originX + col * (layout.cardW + 8);
      const y = layout.originY + row * (layout.cardH + 8);
      ctx.fillStyle = card.open || card.matched ? '#ffffff' : '#7eb6e8';
      ctx.fillRect(x, y, layout.cardW, layout.cardH);
      if (card.open || card.matched) {
        ctx.font = `${Math.floor(layout.cardH * 0.45)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(card.face, x + layout.cardW / 2, y + layout.cardH * 0.66);
      }
    });
  }

  hud(): MiniGameHud {
    return {
      score: this.score,
      shields: 3,
      secondsLeft: Math.max(0, Math.ceil((this.durationMs - this.elapsed) / 1000)),
    };
  }

  isFinished(): boolean {
    return this.elapsed >= this.durationMs || this.cards.every((card) => card.matched);
  }

  private layout() {
    const cardW = Math.floor((this.width - 48) / 4);
    const cardH = Math.floor((this.height - 56) / 3);
    return {
      cardW,
      cardH,
      originX: (this.width - (cardW * 4 + 24)) / 2,
      originY: (this.height - (cardH * 3 + 16)) / 2,
    };
  }

  private cardIndexAt(x: number, y: number): number {
    const layout = this.layout();
    for (let index = 0; index < this.cards.length; index += 1) {
      const col = index % 4;
      const row = Math.floor(index / 4);
      const left = layout.originX + col * (layout.cardW + 8);
      const top = layout.originY + row * (layout.cardH + 8);
      if (x >= left && x <= left + layout.cardW && y >= top && y <= top + layout.cardH) return index;
    }
    return -1;
  }
}
