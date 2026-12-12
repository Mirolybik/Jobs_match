import { useState } from 'react';
import type { FormEvent } from 'react';
import { community, weekRange } from './community-api';
import type { EarningsInput, EarningsItem } from './community-api';
import { useLiveResource } from './CommunityContext';
import { date, errorMessage, minutes, money, plural } from './utils';
import {
  Alert,
  Badge,
  Button,
  Confirm,
  Empty,
  ErrorPanel,
  Field,
  Intro,
  Modal,
  Select,
  Skeleton,
  Textarea,
  useToast,
} from './ui';

export function EarningsPage() {
  const [period, setPeriod] = useState(() => weekRange());
  const [draft, setDraft] = useState(period);
  const [rangeError, setRangeError] = useState('');
  const [editing, setEditing] = useState<EarningsItem | 'new' | null>(null);
  const [removing, setRemoving] = useState<EarningsItem | null>(null);
  const result = useLiveResource(
    (signal) => community.earnings(period.from, period.to, signal),
    [period.from, period.to],
  );
  const toast = useToast();
  function applyPeriod(e: FormEvent) {
    e.preventDefault();
    const days = (Date.parse(draft.to) - Date.parse(draft.from)) / 86400000 + 1;
    if (!Number.isFinite(days) || days < 1 || days > 367) {
      setRangeError('Выберите период от 1 до 367 дней.');
      return;
    }
    setRangeError('');
    setPeriod(draft);
  }
  return (
    <>
      <Intro
        eyebrow="Ваше время в цифрах"
        title="Планировщик заработка"
        action={<Button onClick={() => setEditing('new')}>Добавить подработку</Button>}
      >
        План по приглашениям и ваши собственные записи за выбранный период.
      </Intro>
      <form className="panel community-toolbar" onSubmit={applyPeriod}>
        <Field
          label="С даты"
          type="date"
          required
          value={draft.from}
          onChange={(e) => setDraft({ ...draft, from: e.target.value })}
        />
        <Field
          label="По дату"
          type="date"
          required
          value={draft.to}
          onChange={(e) => setDraft({ ...draft, to: e.target.value })}
        />
        <Button type="submit" variant="dark">
          Показать
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            const p = weekRange();
            setDraft(p);
            setPeriod(p);
            setRangeError('');
          }}
        >
          Текущая неделя
        </Button>
      </form>
      {rangeError && <Alert>{rangeError}</Alert>}
      {result.loading ? (
        <Skeleton />
      ) : result.error ? (
        <ErrorPanel error={result.error} retry={result.retry} />
      ) : (
        result.data && (
          <>
            <div className="earnings-summary">
              <div className="panel">
                <span>Запланировано</span>
                <strong>{money(result.data.summary.plannedAmount)}</strong>
                <small>
                  {result.data.summary.plannedCount}{' '}
                  {plural(result.data.summary.plannedCount, ['смена', 'смены', 'смен'])}
                </small>
              </div>
              <div className="panel earned">
                <span>Получено / завершено</span>
                <strong>{money(result.data.summary.receivedAmount)}</strong>
                <small>
                  {result.data.summary.receivedCount}{' '}
                  {plural(result.data.summary.receivedCount, ['смена', 'смены', 'смен'])}
                </small>
              </div>
              <div className="panel">
                <span>Всего за период</span>
                <strong>{money(result.data.summary.totalAmount)}</strong>
                <small>{Number((result.data.summary.totalMinutes / 60).toFixed(2))} ч</small>
              </div>
            </div>
            <p className="community-note">
              По приглашениям показан прогноз по недельному графику. Завершённые отклики сервер
              относит к полученным суммам — это не подтверждение банковской выплаты. Ручная запись
              не заменяет прогноз и может продублировать ту же смену.
            </p>
            {!result.data.items.length ? (
              <div className="panel">
                <Empty
                  title="План пока свободен"
                  icon="wallet"
                  action={<Button onClick={() => setEditing('new')}>Добавить первую запись</Button>}
                >
                  Здесь появятся приглашения на работу и добавленные вами подработки.
                </Empty>
              </div>
            ) : (
              <div className="earnings-days">
                {result.data.byDay
                  .filter((d) => d.items.length)
                  .map((d) => (
                    <section className="panel earnings-day" key={d.date}>
                      <div className="spread">
                        <h2>
                          {d.day}, {date(d.date + 'T12:00:00')}
                        </h2>
                        <strong>{money(d.totalAmount)}</strong>
                      </div>
                      {d.items.map((item) => (
                        <article className="earning-row" key={item.id}>
                          <div>
                            <h3>{item.vacancy?.title || item.note || 'Ручная запись'}</h3>
                            <span className="muted">
                              {item.company?.name || 'Добавлено вами'} ·{' '}
                              {item.start && item.end
                                ? `${item.start}–${item.end}`
                                : `${item.minutes} мин`}
                            </span>
                            <small>
                              {item.source === 'APPLICATION'
                                ? 'Прогноз по отклику'
                                : 'Ручная запись'}
                              {item.hourlyRate != null
                                ? ` · ${money(item.hourlyRate)} / ч`
                                : ' · фиксированная сумма'}
                            </small>
                          </div>
                          <div>
                            <strong>{money(item.amount)}</strong>
                            <Badge tone={item.status === 'RECEIVED' ? 'match' : 'neutral'}>
                              {item.statusLabel}
                            </Badge>
                          </div>
                          {item.source === 'MANUAL' && (
                            <div className="button-row">
                              <Button variant="ghost" onClick={() => setEditing(item)}>
                                Изменить
                              </Button>
                              <Button variant="ghost" onClick={() => setRemoving(item)}>
                                Удалить
                              </Button>
                            </div>
                          )}
                        </article>
                      ))}
                    </section>
                  ))}
              </div>
            )}
          </>
        )
      )}
      {editing && (
        <EarningForm
          key={typeof editing === 'string' ? editing : editing.id}
          item={editing === 'new' ? null : editing}
          defaultDate={period.from}
          onClose={() => setEditing(null)}
          onSaved={() => {
            result.retry();
            setEditing(null);
            toast('Запись сохранена');
          }}
        />
      )}
      {removing && (
        <Confirm
          title="Удалить запись о подработке?"
          danger
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            await community.deleteEarnings(removing.id);
            result.retry();
            toast('Запись удалена');
          }}
        >
          Удалится только эта ручная запись. Прогноз по откликам останется.
        </Confirm>
      )}
    </>
  );
}
function EarningForm({
  item,
  defaultDate,
  onClose,
  onSaved,
}: {
  item: EarningsItem | null;
  defaultDate: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    workDate: item?.date || defaultDate,
    duration: item && !item.start ? 'minutes' : 'time',
    start: item?.start || '18:00',
    end: item?.end || '22:00',
    minutes: String(item?.minutes || 240),
    pricing: item?.hourlyRate == null && item ? 'amount' : 'rate',
    hourlyRate: String(item?.hourlyRate ?? 400),
    amount: String(item?.amount ?? 1600),
    note: item?.note || '',
    status: item?.status || 'PLANNED',
  });
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const change =
    (key: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));
  async function save(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (
      form.duration === 'time' &&
      (!Number.isFinite(minutes(form.start)) || minutes(form.start) >= minutes(form.end))
    ) {
      setError('Окончание смены должно быть позже начала. Ночную смену разделите по дням.');
      return;
    }
    const value: EarningsInput = {
      workDate: form.workDate,
      status: form.status as EarningsInput['status'],
      ...(form.duration === 'time'
        ? { start: form.start, end: form.end }
        : { minutes: Number(form.minutes) }),
      ...(form.pricing === 'rate'
        ? { hourlyRate: Number(form.hourlyRate) }
        : { amount: Number(form.amount) }),
      note: form.note.trim(),
    };
    // Editing modes uses a full duration + pricing payload. The server clears a stored clock
    // interval on a minutes-only PATCH and recomputes amount for an explicit hourlyRate.
    setBusy(true);
    try {
      await community.saveEarnings(value, item?.id);
      onSaved();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={item ? 'Изменить подработку' : 'Новая подработка'}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form className="modal-body form-stack" onSubmit={save}>
        <Field
          label="Дата подработки"
          type="date"
          required
          value={form.workDate}
          onChange={change('workDate')}
        />
        <Select label="Продолжительность" value={form.duration} onChange={change('duration')}>
          <option value="time">Начало и окончание</option>
          <option value="minutes">В минутах</option>
        </Select>
        {form.duration === 'time' ? (
          <div className="form-grid">
            <Field
              label="Начало, ЧЧ:ММ"
              required
              pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
              value={form.start}
              onChange={change('start')}
            />
            <Field
              label="Окончание, ЧЧ:ММ"
              required
              pattern="(([01][0-9]|2[0-3]):[0-5][0-9]|24:00)"
              value={form.end}
              onChange={change('end')}
            />
          </div>
        ) : (
          <Field
            label="Минут за смену"
            type="number"
            min="1"
            max="1440"
            step="1"
            required
            value={form.minutes}
            onChange={change('minutes')}
          />
        )}
        <Select
          label="Как считать доход"
          value={form.pricing}
          onChange={change('pricing')}
          disabled={!!item}
        >
          <option value="rate">По ставке за час</option>
          <option value="amount">Фиксированная сумма</option>
        </Select>
        {form.pricing === 'rate' ? (
          <Field
            label="Ставка, ₽ / ч"
            type="number"
            min="0"
            max="1000000"
            step="0.01"
            required
            value={form.hourlyRate}
            onChange={change('hourlyRate')}
          />
        ) : (
          <Field
            label="Сумма за смену, ₽"
            type="number"
            min="0"
            max="10000000"
            step="0.01"
            required
            value={form.amount}
            onChange={change('amount')}
          />
        )}
        <Select label="Состояние записи" value={form.status} onChange={change('status')}>
          <option value="PLANNED">Запланировано</option>
          <option value="RECEIVED">Получено</option>
        </Select>
        <Textarea
          label="Заметка"
          rows={2}
          maxLength={500}
          value={form.note}
          onChange={change('note')}
        />
        {error && <Alert>{error}</Alert>}
        <Button type="submit" busy={busy}>
          Сохранить запись
        </Button>
      </form>
    </Modal>
  );
}
