export class Vector2 {
  x: number;
  y: number;

  constructor(x = 0, y = 0) {
    this.x = x;
    this.y = y;
  }

  static zero(): Vector2 {
    return new Vector2(0, 0);
  }

  static fromAngle(angle: number, length = 1): Vector2 {
    return new Vector2(Math.cos(angle) * length, Math.sin(angle) * length);
  }

  clone(): Vector2 {
    return new Vector2(this.x, this.y);
  }

  set(x: number, y: number): this {
    this.x = x;
    this.y = y;
    return this;
  }

  copy(other: Vector2): this {
    this.x = other.x;
    this.y = other.y;
    return this;
  }

  add(other: Vector2): this {
    this.x += other.x;
    this.y += other.y;
    return this;
  }

  sub(other: Vector2): this {
    this.x -= other.x;
    this.y -= other.y;
    return this;
  }

  scale(value: number): this {
    this.x *= value;
    this.y *= value;
    return this;
  }

  length(): number {
    return Math.hypot(this.x, this.y);
  }

  lengthSq(): number {
    return this.x * this.x + this.y * this.y;
  }

  normalize(): this {
    const len = this.length();
    if (len > 0.00001) {
      this.x /= len;
      this.y /= len;
    }
    return this;
  }

  limited(max: number): Vector2 {
    const len = this.length();
    if (len <= max || len < 0.00001) return this.clone();
    return this.clone().scale(max / len);
  }

  distanceTo(other: Vector2): number {
    return Math.hypot(this.x - other.x, this.y - other.y);
  }

  angle(): number {
    return Math.atan2(this.y, this.x);
  }

  rotated(angle: number): Vector2 {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return new Vector2(this.x * c - this.y * s, this.x * s + this.y * c);
  }

  perpendicular(sign = 1): Vector2 {
    return new Vector2(-this.y * sign, this.x * sign);
  }
}

export function add(a: Vector2, b: Vector2): Vector2 {
  return new Vector2(a.x + b.x, a.y + b.y);
}

export function sub(a: Vector2, b: Vector2): Vector2 {
  return new Vector2(a.x - b.x, a.y - b.y);
}

export function scale(v: Vector2, value: number): Vector2 {
  return new Vector2(v.x * value, v.y * value);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpVec(a: Vector2, b: Vector2, t: number): Vector2 {
  return new Vector2(lerp(a.x, b.x, t), lerp(a.y, b.y, t));
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function wrapAngle(angle: number): number {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}
