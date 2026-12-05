import type { Slot } from './types';
export const DAYS = [
  'Понедельник',
  'Вторник',
  'Среда',
  'Четверг',
  'Пятница',
  'Суббота',
  'Воскресенье',
];
export const SHORT_DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
export const money = (n: number) =>
  new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(n) + ' ₽';
export const date = (s: string, time = false) =>
  new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    ...(time ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(new Date(s));
export const initials = (name: string) =>
  name
    .split(/[\s@«»]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase();
export const roleName = (r: string) =>
  ({ CANDIDATE: 'Соискатель', EMPLOYER: 'Работодатель', ADMIN: 'Администратор' })[r] || r;
export const vacancyLabel = (s: string) =>
  ({
    DRAFT: 'Черновик',
    PUBLISHED: 'Опубликована',
    CLOSED: 'Закрыта',
    REMOVED: 'Снята модератором',
  })[s] || s;
export function minutes(time: string): number {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/.test(time)) return NaN;
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}
export const cleanSlots = (slots: Slot[]) =>
  slots.map(({ dayOfWeek, start, end }) => ({ dayOfWeek, start, end }));
export function scheduleError(slots: Slot[], required = false) {
  if (required && !slots.length) return 'Добавьте хотя бы один рабочий интервал.';
  if (slots.length > 50) return 'Можно добавить не более 50 интервалов.';
  for (const slot of slots) {
    const start = minutes(slot.start),
      end = minutes(slot.end);
    if (!Number.isFinite(start) || !Number.isFinite(end))
      return 'Введите время в формате ЧЧ:ММ, например 18:00.';
    if (start >= end) return `${DAYS[slot.dayOfWeek - 1]}: окончание должно быть позже начала.`;
  }
  return '';
}
export function scheduleLines(slots: Slot[]) {
  const grouped = new Map<string, number[]>();
  for (const d of Array.from(new Set(slots.map((s) => s.dayOfWeek))).sort()) {
    const times = slots
      .filter((s) => s.dayOfWeek === d)
      .map((s) => `${s.start}–${s.end}`)
      .join(', ');
    grouped.set(times, [...(grouped.get(times) || []), d]);
  }
  return [...grouped].map(([times, days]) => ({
    days: days.map((d) => SHORT_DAYS[d - 1]).join(', '),
    times,
  }));
}
export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'Не удалось выполнить действие. Попробуйте ещё раз.';
export function plural(n: number, forms: [string, string, string]) {
  const a = Math.abs(n) % 100,
    b = a % 10;
  return forms[a > 10 && a < 20 ? 2 : b === 1 ? 0 : b >= 2 && b <= 4 ? 1 : 2];
}
