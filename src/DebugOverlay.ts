import { MouseTracker } from "./MouseTracker";
import { Spider } from "./Spider";

export class DebugOverlay {
  enabled = false;

  toggle(): void {
    this.enabled = !this.enabled;
  }

  render(ctx: CanvasRenderingContext2D, spider: Spider, mouse: MouseTracker): void {
    if (!this.enabled) return;

    ctx.save();
    ctx.font = "13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.textBaseline = "top";

    const lines = [
      `state: ${spider.state}`,
      `mouse distance: ${spider.brain.mouseDistance.toFixed(1)}`,
      `velocity: ${spider.velocity.length().toFixed(1)} px/s`,
      `position: ${spider.position.x.toFixed(0)}, ${spider.position.y.toFixed(0)}`,
      `legs stepping: ${spider.legs.filter((leg) => leg.isStepping).length}`,
      "D debug   R reset   Space pause",
    ];

    ctx.fillStyle = "rgba(8, 10, 12, 0.74)";
    ctx.fillRect(16, 16, 320, 118);
    ctx.fillStyle = "#d9f7ff";
    lines.forEach((line, index) => ctx.fillText(line, 28, 28 + index * 17));

    ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
    ctx.beginPath();
    ctx.arc(mouse.position.x, mouse.position.y, 8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }
}
