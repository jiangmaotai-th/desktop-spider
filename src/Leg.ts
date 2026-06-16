import { easeInOutCubic } from "./math/easing";
import { add, lerpVec, scale, sub, Vector2 } from "./math/Vector2";
import { solveTwoBoneIk } from "./math/ik";

export interface LegUpdateContext {
  bodyPosition: Vector2;
  rotation: number;
  moveDirection: Vector2;
  speed01: number;
  dt: number;
  now: number;
  legsStepping: number;
  flee: boolean;
}

const UPPER_LENGTH = 22;
const LOWER_LENGTH = 27;
const STEP_HEIGHT = 8;
const STEP_TRIGGER_DISTANCE = 15;
const MAX_STEPPING = 3;

export class Leg {
  index: number;
  side: -1 | 1;
  hipOffset: Vector2;
  footPosition: Vector2;
  targetFootPosition: Vector2;
  naturalFootOffset: Vector2;
  isStepping = false;
  stepProgress = 0;
  stepDelay = 0;

  private stepStart = Vector2.zero();
  private stepDuration = 0.18;
  private randomSeed = Math.random() * 1000;

  constructor(index: number, hipOffset: Vector2, naturalFootOffset: Vector2, initialBody: Vector2, rotation: number) {
    this.index = index;
    this.side = hipOffset.y < 0 ? -1 : 1;
    this.hipOffset = hipOffset;
    this.naturalFootOffset = naturalFootOffset;
    this.footPosition = add(initialBody, naturalFootOffset.rotated(rotation));
    this.targetFootPosition = this.footPosition.clone();
    this.stepDelay = this.initialPhaseDelay(index);
  }

  update(context: LegUpdateContext): void {
    const hip = this.getHipPosition(context.bodyPosition, context.rotation);
    const desired = this.computeDesiredFoot(context);

    if (this.stepDelay > 0) this.stepDelay -= context.dt;

    if (this.isStepping) {
      this.stepProgress += context.dt / this.stepDuration;
      const t = Math.min(1, this.stepProgress);
      const eased = easeInOutCubic(t);
      const flat = lerpVec(this.stepStart, this.targetFootPosition, eased);
      const lift = Math.sin(Math.PI * t) * STEP_HEIGHT * (0.9 + context.speed01 * 0.9);
      this.footPosition.copy(flat).add(new Vector2(0, -lift));

      if (t >= 1) {
        this.isStepping = false;
        this.footPosition.copy(this.targetFootPosition);
        this.stepProgress = 0;
      }
      return;
    }

    this.targetFootPosition = desired;
    const distanceFromComfort = this.footPosition.distanceTo(desired);
    const hipStretch = this.footPosition.distanceTo(hip);
    const trigger = STEP_TRIGGER_DISTANCE * (0.8 + context.speed01 * 0.45);
    const canStep = context.legsStepping < MAX_STEPPING && this.stepDelay <= 0;

    if ((distanceFromComfort > trigger || hipStretch > UPPER_LENGTH + LOWER_LENGTH - 7) && canStep) {
      this.startStep(desired, context);
      return;
    }

    if (context.speed01 < 0.08) {
      this.footPosition = lerpVec(this.footPosition, desired, context.dt * 0.75);
    }
  }

  render(ctx: CanvasRenderingContext2D, bodyPosition: Vector2, rotation: number, debug = false): void {
    const hip = this.getHipPosition(bodyPosition, rotation);
    const ik = solveTwoBoneIk(hip, this.footPosition, UPPER_LENGTH, LOWER_LENGTH, this.side);
    const alpha = this.side < 0 ? 0.88 : 0.78;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.strokeStyle = `rgba(28, 24, 21, ${alpha})`;
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(hip.x, hip.y);
    ctx.lineTo(ik.knee.x, ik.knee.y);
    ctx.stroke();

    ctx.strokeStyle = `rgba(8, 7, 6, ${alpha})`;
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(ik.knee.x, ik.knee.y);
    ctx.lineTo(ik.foot.x, ik.foot.y);
    ctx.stroke();

    ctx.fillStyle = "rgba(6, 5, 4, 0.95)";
    ctx.beginPath();
    ctx.arc(ik.knee.x, ik.knee.y, 0.95, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ik.foot.x, ik.foot.y, 0.6, 0, Math.PI * 2);
    ctx.fill();

    if (debug) {
      ctx.fillStyle = "#3de2ff";
      ctx.fillRect(hip.x - 1.5, hip.y - 1.5, 3, 3);
      ctx.fillStyle = "#ffbf36";
      ctx.fillRect(this.footPosition.x - 1.5, this.footPosition.y - 1.5, 3, 3);
    }

    ctx.restore();
  }

  getHipPosition(bodyPosition: Vector2, rotation: number): Vector2 {
    return add(bodyPosition, this.hipOffset.rotated(rotation));
  }

  private startStep(target: Vector2, context: LegUpdateContext): void {
    this.isStepping = true;
    this.stepProgress = 0;
    this.stepStart = this.footPosition.clone();
    this.targetFootPosition = target.clone();
    this.stepDuration = Math.max(0.07, 0.2 - context.speed01 * 0.075) / (context.flee ? 1.6 : 1);
    this.stepDelay = 0.075 + Math.random() * 0.045;
  }

  private computeDesiredFoot(context: LegUpdateContext): Vector2 {
    const rotatedNatural = this.naturalFootOffset.rotated(context.rotation);
    const forward = context.moveDirection.lengthSq() > 0.01 ? context.moveDirection.clone().normalize() : Vector2.fromAngle(context.rotation);
    const stride = scale(forward, (6 + context.speed01 * 13) * (context.flee ? 1.15 : 1));
    const sideways = forward.perpendicular(this.side).scale(2 * context.speed01);
    const noise = new Vector2(
      Math.sin(context.now * 1.7 + this.randomSeed) * 0.7,
      Math.cos(context.now * 1.3 + this.randomSeed * 0.7) * 0.7,
    );
    return add(add(add(context.bodyPosition, rotatedNatural), stride), add(sideways, noise));
  }

  private initialPhaseDelay(index: number): number {
    const groupA = [0, 3, 6];
    const groupB = [1, 4, 7];
    if (groupA.includes(index)) return 0;
    if (groupB.includes(index)) return 0.1;
    return 0.2 + (index % 2) * 0.08;
  }
}
