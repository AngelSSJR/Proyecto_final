export const COUNTDOWN_SECONDS = 3;

export function tickCountdown(current: number, deltaSeconds: number): number {
  return Math.max(0, current - deltaSeconds);
}

export function tickMatchClock(current: number, deltaSeconds: number): number {
  return Math.max(0, current - deltaSeconds);
}
