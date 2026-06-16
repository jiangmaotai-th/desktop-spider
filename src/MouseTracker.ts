import { Vector2 } from "./math/Vector2";

interface CursorPosition {
  x: number;
  y: number;
}

export class MouseTracker {
  position = new Vector2(window.innerWidth / 2, window.innerHeight / 2);
  previousPosition = this.position.clone();
  velocity = Vector2.zero();
  lastMoveTime = performance.now() / 1000;
  lastClickTime = -999;
  lastClickPosition = this.position.clone();
  moved = false;

  private invoke?: <T>(command: string, args?: Record<string, unknown>) => Promise<T>;
  private pollingSystemCursor = false;
  private systemCursorAvailable = false;

  constructor(target: HTMLElement | Window = window) {
    target.addEventListener("pointermove", this.onPointerMove as EventListener, { passive: true });
    target.addEventListener("pointerdown", this.onPointerDown as EventListener, { passive: true });
    void this.setupSystemCursorPolling();
  }

  update(dt: number): void {
    this.pollSystemCursor();
    this.velocity = this.position.clone().sub(this.previousPosition).scale(1 / Math.max(dt, 0.001));
    this.previousPosition.copy(this.position);
    this.moved = false;
  }

  secondsSinceMove(now: number): number {
    return now - this.lastMoveTime;
  }

  consumeClickNear(point: Vector2, radius: number): boolean {
    if (this.lastClickTime < 0) return false;
    if (this.lastClickPosition.distanceTo(point) > radius) return false;
    this.lastClickTime = -999;
    return true;
  }

  private onPointerMove = (event: PointerEvent): void => {
    this.position.set(event.clientX, event.clientY);
    this.lastMoveTime = performance.now() / 1000;
    this.moved = true;
  };

  private onPointerDown = (event: PointerEvent): void => {
    this.lastClickPosition.set(event.clientX, event.clientY);
    this.lastClickTime = performance.now() / 1000;
  };

  private async setupSystemCursorPolling(): Promise<void> {
    try {
      const api = await import("@tauri-apps/api/core");
      this.invoke = api.invoke;
      this.systemCursorAvailable = true;
    } catch {
      this.systemCursorAvailable = false;
    }
  }

  private pollSystemCursor(): void {
    if (!this.invoke || !this.systemCursorAvailable || this.pollingSystemCursor) return;

    this.pollingSystemCursor = true;
    this.invoke<CursorPosition>("get_cursor_position")
      .then((cursor) => {
        const x = Math.max(0, Math.min(window.innerWidth, cursor.x));
        const y = Math.max(0, Math.min(window.innerHeight, cursor.y));
        const movedDistance = this.position.distanceTo(new Vector2(x, y));
        this.position.set(x, y);
        if (movedDistance > 0.25) {
          this.lastMoveTime = performance.now() / 1000;
          this.moved = true;
        }
      })
      .catch(() => {
        this.systemCursorAvailable = false;
      })
      .finally(() => {
        this.pollingSystemCursor = false;
      });
  }
}
