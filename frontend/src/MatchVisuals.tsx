import { useEffect, useState } from 'react';
import type { Application, Match, Slot } from './types';
import { SHORT_DAYS, date } from './utils';

const minutes = (v: string) => {
  const [h, m] = v.split(':').map(Number);
  return h * 60 + m;
};
export function matchSummary(match: Match): string {
  if (match.status === 'NO_AVAILABILITY') return 'Добавьте свободные часы для подбора';
  const missing = match.days.flatMap((d) =>
    d.missingIntervals.map((s) => `${SHORT_DAYS[d.dayOfWeek - 1]} ${s.start}–${s.end}`),
  );
  const hours = match.days
    .flatMap((d) =>
      d.vacancyIntervals.map((s) => `${SHORT_DAYS[d.dayOfWeek - 1]} ${s.start}–${s.end}`),
    )
    .join(', ');
  return match.matched
    ? `Подходит: ${hours || 'все рабочие часы входят в ваш график'}`
    : missing.length
      ? `Не хватает времени: ${missing.join(', ')}`
      : match.reasons[0] || 'Есть расхождение в графике';
}
export function WeekTimeline({
  availability,
  schedule,
  match,
}: {
  availability: Slot[];
  schedule: Slot[];
  match?: Match;
}) {
  const bar = (s: Slot, cls: string, i: number) => (
    <i
      key={i}
      className={cls}
      style={{
        left: `${minutes(s.start) / 14.4}%`,
        width: `${(minutes(s.end) - minutes(s.start)) / 14.4}%`,
      }}
      title={`${s.start}–${s.end}`}
    />
  );
  return (
    <div className="week-timeline">
      <div className="timeline-legend">
        <span>
          <i className="free" />
          Ваше время
        </span>
        <span>
          <i className="work" />
          Часы вакансии
        </span>
        <span>
          <i className="missing" />
          Не хватает времени
        </span>
      </div>
      <div className="timeline-axis">
        <span>00:00</span>
        <span>12:00</span>
        <span>24:00</span>
      </div>
      {SHORT_DAYS.map((day, index) => {
        const n = index + 1;
        const mine = availability.filter((s) => s.dayOfWeek === n),
          work = schedule.filter((s) => s.dayOfWeek === n);
        const gaps = match?.days.find((d) => d.dayOfWeek === n)?.missingIntervals || [];
        return (
          <div className="timeline-day" key={day}>
            <strong>{day}</strong>
            <div>
              <div className="timeline-track">{mine.map((s, i) => bar(s, 'free', i))}</div>
              <div className="timeline-track">
                {work.map((s, i) => bar(s, 'work', i))}
                {gaps.map((s, i) => bar(s, 'missing', i))}
              </div>
            </div>
            <small>{work.length ? work.map((s) => `${s.start}–${s.end}`).join(', ') : '—'}</small>
          </div>
        );
      })}
      <p className="muted">
        Совпадение означает, что все часы вакансии входят в ваше свободное время
      </p>
    </div>
  );
}
export function ResponseTimeline({ application: a }: { application: Application }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);
  const start = new Date(a.createdAt).getTime(),
    end = new Date(a.deadlineAt).getTime();
  const overdue = a.status === 'PENDING' && now > end;
  const remaining = Math.max(0, Math.ceil((end - now) / 60000));
  const label =
    a.status === 'PENDING'
      ? overdue
        ? 'Плановый срок ответа истёк'
        : `До ответа: ${Math.floor(remaining / 60)} ч ${remaining % 60} мин`
      : a.statusLabel;
  const progress =
    a.status === 'PENDING'
      ? Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100))
      : 100;
  return (
    <div className={`response-timeline ${overdue ? 'is-overdue' : ''}`}>
      <strong>{label}</strong>
      <div
        className="response-track"
        role="progressbar"
        aria-label="Плановый срок ответа"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress)}
      >
        <i style={{ width: `${progress}%` }} />
      </div>
      <div className="response-dates">
        <span>Отклик · {date(a.createdAt, true)}</span>
        <span>
          {a.status === 'PENDING'
            ? `Плановый ответ · ${date(a.deadlineAt, true)}`
            : a.decidedAt
              ? `Решение · ${date(a.decidedAt, true)}`
              : 'Отклик отозван'}
        </span>
      </div>
      {overdue && <small>Компания пока не приняла решение. Это не означает отказ</small>}
    </div>
  );
}
