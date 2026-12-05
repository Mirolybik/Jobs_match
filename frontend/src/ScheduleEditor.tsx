import type { Slot } from './types';
import { DAYS, SHORT_DAYS } from './utils';
import { Icon } from './ui';

export function ScheduleEditor({ slots, onChange, emptyLabel = 'Выберите дни, когда готовы работать' }: {
  slots: Slot[];
  onChange: (slots: Slot[]) => void;
  emptyLabel?: string;
}) {
  const update = (index: number, key: 'start' | 'end', value: string) =>
    onChange(slots.map((s, i) => i === index ? { ...s, [key]: value } : s));
  return <div className="schedule-editor">
    <div className="schedule-days" role="group" aria-label="Дни недели">
      {DAYS.map((day, index) => {
        const active = slots.some(s => s.dayOfWeek === index + 1);
        return <button type="button" key={day} className="schedule-day" aria-pressed={active}
          aria-label={day} disabled={!active && slots.length >= 50} onClick={() => onChange(active
            ? slots.filter(s => s.dayOfWeek !== index + 1)
            : [...slots, { dayOfWeek: index + 1, start: '18:00', end: '22:00' }])}>
          <span>{SHORT_DAYS[index]}</span><Icon name={active ? 'check' : 'plus'} size={22} />
        </button>;
      })}
    </div>
    <div className="schedule-intervals">
      {!slots.length && <p className="schedule-empty"><Icon name="calendar" size={23} />{emptyLabel}</p>}
      {DAYS.map((day, index) => {
        const daySlots = slots.map((s, i) => ({ ...s, index: i })).filter(s => s.dayOfWeek === index + 1);
        if (!daySlots.length) return null;
        return <div className="schedule-day-row" key={day}>
          <div className="schedule-day-label"><Icon name="clock" size={20} /><strong>{day}</strong></div>
          <div className="schedule-day-inputs">
            {daySlots.map((s, i) => <div className="interval" key={s.index}>
              <input aria-label={`${day}: начало интервала ${i + 1}`} value={s.start}
                onChange={e => update(s.index, 'start', e.target.value)} placeholder="18:00" inputMode="numeric" maxLength={5} />
              <span className="muted">—</span>
              <input aria-label={`${day}: окончание интервала ${i + 1}`} value={s.end}
                onChange={e => update(s.index, 'end', e.target.value)} placeholder="22:00" inputMode="numeric" maxLength={5} />
              {daySlots.length > 1 && <button className="icon-button" type="button"
                aria-label={`Удалить интервал ${i + 1}: ${day}`} onClick={() => onChange(slots.filter((_, j) => j !== s.index))}>
                <Icon name="x" size={16} /></button>}
            </div>)}
            <button className="schedule-add" type="button" disabled={slots.length >= 50}
              aria-label={`Добавить интервал: ${day}`}
              onClick={() => onChange([...slots, { dayOfWeek: index + 1, start: '10:00', end: '14:00' }])}>
              <Icon name="plus" size={16} /><span>Интервал</span></button>
          </div>
          <span className="schedule-repeat">Каждую неделю</span>
        </div>;
      })}
    </div>
  </div>;
}
