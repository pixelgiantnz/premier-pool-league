import type { BallGroup } from "./types";

export const SOLID_BALLS = [1, 2, 3, 4, 5, 6, 7] as const;
export const STRIPE_BALLS = [9, 10, 11, 12, 13, 14, 15] as const;
export const ALL_BALLS = [
  ...SOLID_BALLS,
  8,
  ...STRIPE_BALLS,
] as const;

export function isValidBall(ball: number): boolean {
  return ball >= 1 && ball <= 15;
}

export function ballGroupForNumber(ball: number): BallGroup | "eight" {
  if (ball === 8) return "eight";
  if (ball >= 1 && ball <= 7) return "solids";
  if (ball >= 9 && ball <= 15) return "stripes";
  throw new Error(`Invalid ball number: ${ball}`);
}

export function ballsForGroup(group: BallGroup): readonly number[] {
  return group === "solids" ? SOLID_BALLS : STRIPE_BALLS;
}

export function opponentGroup(group: BallGroup): BallGroup {
  return group === "solids" ? "stripes" : "solids";
}
