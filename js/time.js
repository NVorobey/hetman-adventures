// Ігровий час. Рахуємо в годинах; лічильник тижнів = скільки тижнів лишилось (з округленням угору).
import { CONFIG } from './config.js';

export const HOURS_PER_WEEK = CONFIG.hoursPerDay * CONFIG.daysPerWeek;

export function createClock(totalWeeks) {
  return { hoursLeft: totalWeeks * HOURS_PER_WEEK };
}

export function spendHours(clock, hours) {
  clock.hoursLeft = Math.max(0, clock.hoursLeft - hours);
}

export function weeksLeft(clock) {
  return Math.ceil(clock.hoursLeft / HOURS_PER_WEEK);
}

// Скільки годин лишилось до того, як лічильник тижнів зменшиться.
export function hoursToNextWeek(clock) {
  const r = clock.hoursLeft % HOURS_PER_WEEK;
  return r === 0 && clock.hoursLeft > 0 ? HOURS_PER_WEEK : r;
}

export function isTimeOver(clock) {
  return clock.hoursLeft <= 0;
}
