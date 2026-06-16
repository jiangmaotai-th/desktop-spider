import { Leg } from "./Leg";
import { clamp, lerp, scale, sub, Vector2, wrapAngle } from "./math/Vector2";
import type { MouseTracker } from "./MouseTracker";

export type SpiderState = "idle" | "wander" | "approachMouse" | "flee";

const DANGER_RADIUS = 90;
const VISION_RADIUS = 360;
const MARGIN = 42;

export class Spider {
  position: Vector2;
  velocity = Vector2.zero();
  acceleration = Vector2.zero();
  rotation = -Math.PI / 2;
  state: SpiderState = "idle";
  legs: Leg[] = [];
  brain = { mouseDistance: 0 };

  private target = Vector2.zero();
  private segmentStart = Vector2.zero();
  private segmentDistance = 1;
  private heading = -Math.PI / 2;
  private walkSpeed = 20;
  private speedMultiplier = 1;
  private pauseRemaining = 0.55;
  private gaitTime = 0;
  private visualSpeed = 0;
  private randomSeed = Math.random() * 1000;
  private pathCurve = 0;
  private intent: Exclude<SpiderState, "idle"> = "wander";
  private lastIntent: Exclude<SpiderState, "idle"> = "wander";
  private fleeCooldown = 0;

  constructor(x: number, y: number) {
    this.position = new Vector2(x, y);
    this.target = this.position.clone();
    this.segmentStart = this.position.clone();
    this.createLegs();
  }

  update(dt: number, now: number, mouse: MouseTracker, bounds: DOMRect): void {
    this.fleeCooldown -= dt;
    const mouseDistance = this.position.distanceTo(mouse.position);
    this.brain.mouseDistance = mouseDistance;
    this.intent = this.intentFromMouse(mouseDistance);

    if (this.intent === "flee" && this.fleeCooldown <= 0) {
      this.chooseFleeTarget(mouse.position, bounds);
    } else if (this.intent !== this.lastIntent && this.state !== "flee") {
      this.pauseRemaining = Math.min(this.pauseRemaining, 0.15);
      this.chooseTargetForIntent(mouse, bounds);
    }
    this.lastIntent = this.intent;

    if (this.pauseRemaining > 0 && this.state !== "flee") {
      this.state = "idle";
      this.pauseRemaining -= dt;
      this.velocity.scale(Math.pow(0.01, dt));
      this.acceleration.set(0, 0);
      if (this.pauseRemaining <= 0) this.chooseTargetForIntent(mouse, bounds);
    } else {
      this.walkTowardTarget(dt, bounds, mouse);
    }

    const speed = this.velocity.length();
    this.visualSpeed = lerp(this.visualSpeed, speed, 1 - Math.exp(-8 * dt));
    const gaitRate = this.state === "idle" ? 1.0 : 4.0 + clamp(speed / 45, 0, 1) * 4.8;
    this.gaitTime += dt * gaitRate;

    const speed01 = clamp(speed / 76, 0, 1);
    const movingDirection = speed > 1 ? this.velocity.clone().normalize() : Vector2.fromAngle(this.rotation);
    const steppingCount = () => this.legs.filter((leg) => leg.isStepping).length;
    for (const leg of this.legs) {
      leg.update({
        bodyPosition: this.position,
        rotation: this.rotation,
        moveDirection: movingDirection,
        speed01,
        dt,
        now,
        legsStepping: steppingCount(),
        flee: this.state === "flee",
      });
    }
  }

  render(ctx: CanvasRenderingContext2D, debug = false): void {
    const speed01 = clamp(this.visualSpeed / 48, 0, 1);
    const movementJitter = this.state === "idle" ? 0.05 : 0.22 + speed01 * 0.16;
    const jitterX = Math.sin(this.gaitTime * Math.PI * 2) * movementJitter;
    const jitterY = Math.cos(this.gaitTime * Math.PI * 4) * movementJitter * 0.45;
    const bodyCenter = this.position.clone().add(new Vector2(jitterX, jitterY));

    for (const leg of this.legs.filter((leg) => leg.side < 0)) leg.render(ctx, bodyCenter, this.rotation, debug);

    ctx.save();
    ctx.translate(bodyCenter.x, bodyCenter.y);
    const stepTilt = this.state === "idle" ? Math.sin(this.gaitTime * Math.PI * 2) * 0.004 : Math.sin(this.gaitTime * Math.PI * 2) * 0.02;
    ctx.rotate(this.rotation + stepTilt);
    this.renderBody(ctx, speed01);
    if (debug) this.renderDebugAxis(ctx);
    ctx.restore();

    for (const leg of this.legs.filter((leg) => leg.side > 0)) leg.render(ctx, bodyCenter, this.rotation, debug);
  }

  reset(x: number, y: number): void {
    this.position.set(x, y);
    this.velocity.set(0, 0);
    this.acceleration.set(0, 0);
    this.rotation = -Math.PI / 2;
    this.heading = -Math.PI / 2;
    this.target.copy(this.position);
    this.segmentStart.copy(this.position);
    this.segmentDistance = 1;
    this.pauseRemaining = 0.45;
    this.speedMultiplier = 1;
    this.state = "idle";
    this.intent = "wander";
    this.lastIntent = "wander";
    this.legs = [];
    this.createLegs();
  }

  private createLegs(): void {
    const hips = [
      new Vector2(-12, -7),
      new Vector2(-5, -11),
      new Vector2(5, -11),
      new Vector2(13, -7),
      new Vector2(-12, 7),
      new Vector2(-5, 11),
      new Vector2(5, 11),
      new Vector2(13, 7),
    ];
    const feet = [
      new Vector2(-34, -30),
      new Vector2(-18, -39),
      new Vector2(14, -39),
      new Vector2(35, -27),
      new Vector2(-34, 30),
      new Vector2(-18, 39),
      new Vector2(14, 39),
      new Vector2(35, 27),
    ];
    this.legs = hips.map((hip, index) => new Leg(index, hip, feet[index], this.position, this.rotation));
  }

  private intentFromMouse(mouseDistance: number): Exclude<SpiderState, "idle"> {
    if (mouseDistance < DANGER_RADIUS) return "flee";
    if (mouseDistance < VISION_RADIUS) return "approachMouse";
    return "wander";
  }

  private chooseTargetForIntent(mouse: MouseTracker, bounds: DOMRect): void {
    if (this.intent === "approachMouse") {
      this.chooseApproachTarget(mouse, bounds);
      return;
    }
    this.chooseWanderTarget(bounds);
  }

  private walkTowardTarget(dt: number, bounds: DOMRect, mouse: MouseTracker): void {
    const toTarget = sub(this.target, this.position);
    const distance = toTarget.length();

    if (distance < 4) {
      const wasFleeing = this.state === "flee";
      this.velocity.scale(wasFleeing ? 0.32 : 0.22);
      this.speedMultiplier = 1;
      this.state = this.intent;
      this.pauseRemaining = wasFleeing ? randomRange(0.08, 0.32) : randomRange(0.22, 1.8);
      if (wasFleeing && this.position.distanceTo(mouse.position) < DANGER_RADIUS) this.chooseFleeTarget(mouse.position, bounds);
      return;
    }

    const progress = clamp(1 - distance / Math.max(1, this.segmentDistance), 0, 1);
    const desiredDirection = toTarget.normalize();
    const curvedDirection = desiredDirection
      .clone()
      .add(desiredDirection.perpendicular(1).scale(Math.sin(progress * Math.PI) * this.pathCurve))
      .normalize();
    const ease = 0.38 + Math.sin(progress * Math.PI) * 0.78;
    const stepPulse = 0.72 + Math.sin(this.gaitTime * Math.PI * 2) * 0.28;
    const desiredVelocity = curvedDirection.scale(this.walkSpeed * this.speedMultiplier * ease * stepPulse);

    const steering = sub(desiredVelocity, this.velocity).scale(this.state === "flee" ? 7.5 : 3.8);
    this.acceleration.copy(steering.limited((this.state === "flee" ? 190 : 62) * this.speedMultiplier));
    this.velocity.add(scale(this.acceleration, dt));
    this.velocity.copy(this.velocity.limited(this.walkSpeed * this.speedMultiplier * (this.state === "flee" ? 1.25 : 1.12)));

    const wobble = Math.sin(this.gaitTime * 6.5 + this.randomSeed) * (this.state === "flee" ? 0.28 : 0.18);
    this.position.add(scale(this.velocity, dt).add(desiredDirection.perpendicular(1).scale(wobble)));
    this.keepInside(bounds);

    if (this.velocity.length() > 1.1) {
      const desiredAngle = this.velocity.angle();
      const turnRate = this.state === "flee" ? 0.14 : 0.08;
      this.rotation += wrapAngle(desiredAngle - this.rotation) * turnRate;
      this.heading = this.rotation;
    }
  }

  private chooseWanderTarget(bounds: DOMRect): void {
    const nearEdge = this.isNearEdge(bounds);
    const centerAngle = sub(new Vector2(bounds.width / 2, bounds.height / 2), this.position).angle();
    const bigTurn = Math.random() < 0.16;
    const turn = randomRange(bigTurn ? -155 : -70, bigTurn ? 155 : 70) * (Math.PI / 180);
    this.heading = nearEdge ? centerAngle + randomRange(-0.55, 0.55) : this.heading + turn;
    this.setTarget(this.position.clone().add(Vector2.fromAngle(this.heading, randomRange(28, 92))), bounds);
    this.walkSpeed = randomRange(16, 28);
    this.speedMultiplier = randomRange(0.8, 1.25);
    this.state = "wander";
    this.pathCurve = randomRange(-0.2, 0.2);
    this.randomSeed = Math.random() * 1000;
  }

  private chooseApproachTarget(mouse: MouseTracker, bounds: DOMRect): void {
    this.setTarget(mouse.position.clone().add(new Vector2(randomRange(-70, 70), randomRange(-70, 70))), bounds);
    this.walkSpeed = randomRange(17, 30);
    this.speedMultiplier = randomRange(0.95, 1.35);
    this.state = "approachMouse";
    this.pathCurve = randomRange(-0.18, 0.18);
    this.randomSeed = Math.random() * 1000;
  }

  private chooseFleeTarget(mousePosition: Vector2, bounds: DOMRect): void {
    const away = sub(this.position, mousePosition);
    if (away.length() < 0.001) away.set(Math.random() - 0.5, Math.random() - 0.5);
    away.normalize();
    this.setTarget(this.position.clone().add(scale(away, randomRange(120, 210))), bounds);
    this.walkSpeed = randomRange(22, 34);
    this.speedMultiplier = randomRange(2.15, 2.7);
    this.pauseRemaining = 0;
    this.state = "flee";
    this.heading = away.angle();
    this.pathCurve = randomRange(-0.14, 0.14);
    this.randomSeed = Math.random() * 1000;
    this.fleeCooldown = 0.5;
  }

  private setTarget(rawTarget: Vector2, bounds: DOMRect): void {
    this.target.set(
      clamp(rawTarget.x, MARGIN, bounds.width - MARGIN),
      clamp(rawTarget.y, MARGIN, bounds.height - MARGIN),
    );
    this.segmentStart.copy(this.position);
    this.segmentDistance = Math.max(1, this.segmentStart.distanceTo(this.target));
  }

  private isNearEdge(bounds: DOMRect): boolean {
    return (
      this.position.x < MARGIN * 2 ||
      this.position.x > bounds.width - MARGIN * 2 ||
      this.position.y < MARGIN * 2 ||
      this.position.y > bounds.height - MARGIN * 2
    );
  }

  private keepInside(bounds: DOMRect): void {
    if (this.position.x < MARGIN) {
      this.position.x = MARGIN;
      this.velocity.x = Math.abs(this.velocity.x) * 0.24;
      this.heading = 0;
    } else if (this.position.x > bounds.width - MARGIN) {
      this.position.x = bounds.width - MARGIN;
      this.velocity.x = -Math.abs(this.velocity.x) * 0.24;
      this.heading = Math.PI;
    }

    if (this.position.y < MARGIN) {
      this.position.y = MARGIN;
      this.velocity.y = Math.abs(this.velocity.y) * 0.24;
      this.heading = Math.PI / 2;
    } else if (this.position.y > bounds.height - MARGIN) {
      this.position.y = bounds.height - MARGIN;
      this.velocity.y = -Math.abs(this.velocity.y) * 0.24;
      this.heading = -Math.PI / 2;
    }
  }

  private renderBody(ctx: CanvasRenderingContext2D, speed01: number): void {
    const breathe = 1 + Math.sin(this.gaitTime * Math.PI * 0.75) * 0.018;
    const gradient = ctx.createRadialGradient(-4, -3, 1, 0, 0, 20);
    gradient.addColorStop(0, "rgba(88, 80, 72, 0.95)");
    gradient.addColorStop(0.45, "rgba(30, 26, 23, 0.96)");
    gradient.addColorStop(1, "rgba(8, 7, 6, 0.98)");

    ctx.save();
    ctx.scale(1 + speed01 * 0.03, breathe);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(-5, 0, 15, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(18, 16, 14, 0.98)";
    ctx.beginPath();
    ctx.ellipse(12, 0, 10, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(160, 150, 132, 0.22)";
    ctx.beginPath();
    ctx.ellipse(-9, -3, 5, 2.5, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private renderDebugAxis(ctx: CanvasRenderingContext2D): void {
    ctx.strokeStyle = "rgba(61, 226, 255, 0.85)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(28, 0);
    ctx.stroke();
  }
}

function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}
