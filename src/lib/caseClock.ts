import { CLOCK_TARGET_DAYS } from "./constants";
import type { ClockState } from "../types";

const DAY_MS = 86_400_000;

export type ClockHealth = "ok" | "due-soon" | "overdue" | "paused";

export interface ClockReading {
  targetDays: number;
  dueAt: Date;
  daysLeft: number;
  used: number;
  health: ClockHealth;
}

export function readClock(
  clock: ClockState,
  now: Date = new Date(),
): ClockReading {
  const targetDays = CLOCK_TARGET_DAYS[clock.stage];

  const startedMs = new Date(clock.stageStartedAt).getTime();
  const pausedMs = clock.pausedAt
    ? new Date(clock.pausedAt).getTime()
    : now.getTime();

  const daysUsed = Math.max(
    0,
    (pausedMs - startedMs) / DAY_MS - clock.pausedDays,
  );

  const daysLeft = Math.ceil(targetDays - daysUsed);

  const dueAt = new Date(startedMs + (targetDays + clock.pausedDays) * DAY_MS);

  let health: ClockHealth = "ok";

  if (clock.pausedAt) {
    health = "paused";
  } else if (daysLeft <= 0) {
    health = "overdue";
  } else if (daysLeft <= 3) {
    health = "due-soon";
  }

  return {
    targetDays,
    dueAt,
    daysLeft,
    used: daysUsed / targetDays,
    health,
  };
}

export function clockLabel(reading: ClockReading): string {
  if (reading.health === "paused") return "Paused";

  if (reading.health === "overdue") {
    const days = Math.abs(reading.daysLeft);
    return `${days} day${days === 1 ? "" : "s"} overdue`;
  }

  return `${reading.daysLeft} day${reading.daysLeft === 1 ? "" : "s"} left`;
}
