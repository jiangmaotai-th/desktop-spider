import { DebugOverlay } from "./DebugOverlay";
import { MouseTracker } from "./MouseTracker";
import { Spider } from "./Spider";
import "./styles.css";

const foundCanvas = document.querySelector<HTMLCanvasElement>("#spider-canvas");
if (!foundCanvas) throw new Error("Missing #spider-canvas");
const canvas = foundCanvas;

const foundContext = canvas.getContext("2d", { alpha: true });
if (!foundContext) throw new Error("Canvas 2D is not available");
const ctx = foundContext;

let width = 0;
let height = 0;
let dpr = 1;
let paused = false;

const mouse = new MouseTracker(window);
const spider = new Spider(window.innerWidth / 2, window.innerHeight / 2);
const debug = new DebugOverlay();

function resize(): void {
  dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener("resize", resize);
window.addEventListener("keydown", (event) => {
  if (event.key.toLowerCase() === "d") debug.toggle();
  if (event.key.toLowerCase() === "r") spider.reset(width / 2, height / 2);
  if (event.code === "Space") {
    paused = !paused;
    event.preventDefault();
  }
});

resize();

let last = performance.now() / 1000;

function frame(): void {
  const now = performance.now() / 1000;
  const dt = Math.min(0.034, Math.max(0.001, now - last));
  last = now;

  ctx.clearRect(0, 0, width, height);

  if (!paused) {
    spider.update(dt, now, mouse, new DOMRect(0, 0, width, height));
  }

  spider.render(ctx, debug.enabled);
  debug.render(ctx, spider, mouse);
  mouse.update(dt);

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
