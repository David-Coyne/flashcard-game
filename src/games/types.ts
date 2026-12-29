export interface MiniGameHud {
  score: number;
  shields: number;
  secondsLeft: number;
}

export interface MiniGameEngine {
  resize(width: number, height: number): void;
  update(dt: number): void;
  draw(ctx: CanvasRenderingContext2D): void;
  pointerDown(x: number, y: number): void;
  pointerMove(x: number, y: number): void;
  pointerUp(): void;
  keyDown(key: string): void;
  keyUp(key: string): void;
  hud(): MiniGameHud;
  isFinished(): boolean;
}
