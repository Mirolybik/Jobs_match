import { ValidationError } from '../errors/domain.error';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Строка YYYY-MM-DD -> дата на UTC-полночь (не зависит от часового пояса сервера). */
export function parseDateOnly(value: string): Date {
  const match = DATE_PATTERN.exec(value);
  if (!match) {
    throw new ValidationError('Дата должна быть в формате YYYY-MM-DD');
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new ValidationError('Некорректная дата');
  }

  return date;
}

/** Дата -> YYYY-MM-DD. */
export function formatDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** ISO-день недели: 1 = понедельник, 7 = воскресенье. */
export function isoDayOfWeek(date: Date): number {
  const day = date.getUTCDay();
  return day === 0 ? 7 : day;
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * MS_PER_DAY);
}

/** Понедельник недели, в которую попадает дата. */
export function startOfIsoWeek(date: Date): Date {
  return addDays(date, -(isoDayOfWeek(date) - 1));
}

export function addMinutesToDate(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60 * 1000);
}

export function daysBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / MS_PER_DAY);
}

/** Перебирает даты периода включительно. */
export function eachDate(from: Date, to: Date): Date[] {
  const days = daysBetween(from, to);
  if (days < 0) {
    throw new ValidationError('Начало периода позже окончания');
  }
  return Array.from({ length: days + 1 }, (_, index) => addDays(from, index));
}
