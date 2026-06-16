import { add, scale, sub, Vector2 } from "./Vector2";

export interface IkResult {
  knee: Vector2;
  foot: Vector2;
}

export function solveTwoBoneIk(
  hip: Vector2,
  foot: Vector2,
  upperLength: number,
  lowerLength: number,
  bendSide: -1 | 1,
): IkResult {
  const target = sub(foot, hip);
  const distance = Math.max(0.001, Math.min(target.length(), upperLength + lowerLength - 0.001));
  const direction = target.clone().normalize();
  const perpendicular = direction.perpendicular(bendSide);

  const a =
    (upperLength * upperLength - lowerLength * lowerLength + distance * distance) /
    (2 * distance);
  const h = Math.sqrt(Math.max(0, upperLength * upperLength - a * a));
  const knee = add(add(hip, scale(direction, a)), scale(perpendicular, h));
  return { knee, foot };
}
