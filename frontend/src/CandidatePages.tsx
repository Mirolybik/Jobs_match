import { ResponseTimeline } from './MatchVisuals';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { allPages, api, patch } from './api';
import { useAuth } from './auth';
import { Verified } from './CommunityContext';
import type { Application, Candidate, Complaint, Slot } from './types';
import { cleanSlots, date, errorMessage, money, scheduleError } from './utils';
import { Link } from './router';
import {
  Alert,
  Badge,
  Button,
  Empty,
  ErrorPanel,
  Field,
  Icon,
  Intro,
  Modal,
  ScheduleList,
  Skeleton,
  Textarea,
  useResource,
  useToast,
} from './ui';
import { ScheduleEditor } from './ScheduleEditor';

export function SchedulePage({ onChanged }: { onChanged: () => void }) {
  const { user, reload } = useAuth(),
    toast = useToast();
  const [slots, setSlots] = useState<Slot[]>(
    cleanSlots(user?.candidateProfile?.availability || []),
  );
  const [saved, setSaved] = useState(
      JSON.stringify(cleanSlots(user?.candidateProfile?.availability || [])),
    ),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const dirty = JSON.stringify(cleanSlots(slots)) !== saved;
  const preset = (kind: string) =>
    setSlots(
      kind === 'evening'
        ? [1, 2, 3, 4, 5].map((dayOfWeek) => ({
            dayOfWeek,
            start: '18:00',
            end: '22:00',
          }))
        : kind === 'weekend'
          ? [6, 7].map((dayOfWeek) => ({
              dayOfWeek,
              start: '10:00',
              end: '18:00',
            }))
          : [],
    );
  async function save(e: FormEvent) {
    e.preventDefault();
    const issue = scheduleError(slots);
    if (issue) {
      setError(issue);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const profile = await api<Candidate>('/candidates/me/availability', {
        method: 'PUT',
        body: JSON.stringify({ intervals: cleanSlots(slots) }),
      });
      setSlots(cleanSlots(profile.availability));
      setSaved(JSON.stringify(cleanSlots(profile.availability)));
      await reload();
      onChanged();
      toast('График сохранён. Теперь можно проверить совпадения.');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Intro eyebrow="Ваш личный кабинет" title="Когда вам удобно работать?">
        Выберите свободные дни. Один раз — для всех вакансий.
      </Intro>
      <form className="schedule-workspace" onSubmit={save}>
        <div className="schedule-toolbar">
          <div className="preset-row">
            <span>Быстро заполнить</span>
            <button type="button" className="chip" onClick={() => preset('evening')}>
              По вечерам
            </button>
            <button type="button" className="chip" onClick={() => preset('weekend')}>
              Выходные
            </button>
            <button type="button" className="text-link" onClick={() => preset('clear')}>
              Очистить
            </button>
          </div>
          {dirty && <Badge tone="neutral">Есть изменения</Badge>}
        </div>
        <ScheduleEditor slots={slots} onChange={setSlots} />
        <p className="schedule-time-note">
          <Icon name="info" size={16} />
          Время по городу работы. Ночную смену разделите на интервалы до 24:00 и после 00:00.
        </p>
        {error && <Alert>{error}</Alert>}
        <div className="schedule-save-bar">
          <span>
            <Icon name="shield" size={19} />
            {dirty ? 'Сохраните изменения в профиле' : 'Ваш график сохранён в профиле'}
          </span>
          <Button type="submit" variant="dark" busy={busy} disabled={!dirty}>
            Сохранить график <span aria-hidden="true">↗</span>
          </Button>
        </div>
      </form>
      <div className="workspace-next-step">
        <div>
          <span className="eyebrow">Следующий шаг</span>
          <h2>Проверьте совпадения</h2>
          <p>Увидите подходящие часы, ставку и причины расхождений рядом с вакансией.</p>
        </div>
        <Link to="/vacancies" className="button button-ghost">
          Перейти к вакансиям ↗
        </Link>
      </div>
      <div className="schedule-profile-note">
        <span>
          Минимальная ставка:{' '}
          <strong>
            {user?.candidateProfile?.minHourlyRate != null
              ? money(user.candidateProfile.minHourlyRate) + ' / ч'
              : 'не указана'}
          </strong>
        </span>
        <Link to="/profile" className="text-link">
          Изменить в профиле ↗
        </Link>
      </div>
    </>
  );
}
export function ProfilePage() {
  const { user, reload } = useAuth(),
    toast = useToast();
  const p = user!.candidateProfile!;
  const [form, setForm] = useState({
      fullName: p.fullName,
      phone: p.phone || '',
      city: p.city,
      about: p.about || '',
      minHourlyRate: p.minHourlyRate == null ? '' : String(p.minHourlyRate),
    }),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const change =
    (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await patch<Candidate>('/candidates/me', {
        fullName: form.fullName.trim(),
        city: form.city.trim(),
        phone: form.phone.trim() || null,
        about: form.about.trim() || null,
        minHourlyRate: form.minHourlyRate === '' ? null : Number(form.minHourlyRate),
      });
      await reload();
      toast('Профиль сохранён');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Intro eyebrow="Личный кабинет" title="Пара слов о вас">
        Работодатель увидит контакты после вашего отклика.
      </Intro>
      <div className="profile-layout">
        <form className="panel form-stack" onSubmit={save}>
          <h2>Ваш профиль</h2>
          <div className="form-grid">
            <Field
              label="Имя и фамилия"
              value={form.fullName}
              onChange={change('fullName')}
              required
              minLength={2}
              maxLength={120}
            />
            <Field
              label="Город"
              value={form.city}
              onChange={change('city')}
              required
              minLength={2}
              maxLength={120}
            />
            <Field
              label="Телефон"
              value={form.phone}
              onChange={change('phone')}
              type="tel"
              maxLength={20}
              placeholder="+7 999 123-45-67"
            />
            <Field
              label="Минимальная ставка, ₽/ч"
              type="number"
              min={0}
              max={1000000}
              step="0.01"
              value={form.minHourlyRate}
              onChange={change('minHourlyRate')}
              placeholder="Например, 350"
            />
          </div>
          <Textarea
            label="О себе"
            value={form.about}
            onChange={change('about')}
            maxLength={2000}
            rows={4}
            placeholder="Опыт, навыки и что вам интересно"
          />
          {error && <Alert>{error}</Alert>}
          <Button type="submit" busy={busy}>
            Сохранить профиль
          </Button>
        </form>
        <aside>
          <div className="panel">
            <div className="section-label">
              <Icon name="user" />
              <h3>Аккаунт</h3>
            </div>
            <p>{user!.email}</p>
            <Badge tone="neutral">Соискатель</Badge>
            <p className="muted">Входите с этой почтой и своим паролем.</p>
          </div>
          <div className="panel profile-time">
            <h3>Ваш график</h3>
            <ScheduleList slots={p.availability} />
            <Link to="/schedule" className="text-link">
              Редактировать свободные часы
            </Link>
          </div>
        </aside>
      </div>
    </>
  );
}
export function ApplicationsPage({
  onOpen,
  revision,
}: {
  onOpen: (id: string) => void;
  revision: number;
}) {
  const { user } = useAuth();
  const [filter, setFilter] = useState('ALL');
  const result = useResource(
    (signal) => allPages<Application>('/applications/me', {}, signal),
    [user?.id, revision],
  );
  const rows = (result.data || []).filter((a) =>
    filter === 'ALL' || filter === 'OVERDUE'
      ? filter === 'ALL' || a.responseOverdue
      : a.status === filter,
  );
  return (
    <>
      <Intro eyebrow="Личный кабинет" title="Каждый отклик на виду">
        Ответ компании, срок решения и условия, которые вы выбрали.
      </Intro>
      <div className="tabs-row">
        {[
          ['ALL', 'Все отклики'],
          ['PENDING', 'Ожидают ответа'],
          ['INVITED', 'Приглашения'],
          ['COMPLETED', 'Работа выполнена'],
          ['OVERDUE', 'Срок истёк'],
          ['REJECTED', 'Отказы'],
          ['WITHDRAWN', 'Отозванные'],
        ].map(([value, label]) => (
          <button
            className={`chip ${filter === value ? 'selected' : ''}`}
            key={value}
            onClick={() => setFilter(value)}
          >
            {label}
            {result.data && (
              <span>
                {
                  result.data.filter((a) =>
                    value === 'ALL'
                      ? true
                      : value === 'OVERDUE'
                        ? a.responseOverdue
                        : a.status === value,
                  ).length
                }
              </span>
            )}
          </button>
        ))}
      </div>
      {result.loading ? (
        <Skeleton />
      ) : result.error ? (
        <ErrorPanel error={result.error} retry={result.retry} />
      ) : !rows.length ? (
        <div className="panel">
          <Empty
            title="Здесь пока нет откликов"
            icon="file"
            action={
              <Link to="/vacancies" className="button button-primary">
                Найти подходящую работу
              </Link>
            }
          >
            Отправьте отклик на вакансию — сохраним её условия и покажем ответ компании.
          </Empty>
        </div>
      ) : (
        <div className="application-list">
          {rows.map((a) => (
            <article className="application-row panel" key={a.id}>
              <div className="application-main">
                <span className="company-name">
                  {a.vacancy.company.name} <Verified company={a.vacancy.company} />
                </span>
                <button className="title-button" onClick={() => onOpen(a.id)}>
                  <h3>{a.vacancy.title}</h3>
                </button>
                <span className="muted">
                  Отклик от {date(a.createdAt)} · {a.snapshot.city}
                </span>
              </div>
              <div className="application-conditions">
                <strong>
                  {money(a.snapshot.hourlyRate)} <small>/ ч</small>
                </strong>
                <span>{a.snapshot.weeklyHours} ч в неделю</span>
                <span className="snapshot-label">
                  <Icon name="shield" size={15} />
                  Условия сохранены
                </span>
              </div>
              <div className="application-status">
                <Badge
                  tone={
                    a.status === 'INVITED' || a.status === 'COMPLETED'
                      ? 'match'
                      : a.status === 'REJECTED'
                        ? 'mismatch'
                        : 'neutral'
                  }
                >
                  {a.statusLabel}
                </Badge>
                <span className={a.responseOverdue ? 'overdue' : 'muted'}>
                  {a.responseOverdue
                    ? 'Срок ответа истёк'
                    : a.status === 'PENDING'
                      ? `Ответ до ${date(a.deadlineAt, true)}`
                      : a.decidedAt
                        ? date(a.decidedAt)
                        : ''}
                </span>
              </div>
              <ResponseTimeline application={a} />
              <Button variant="ghost" onClick={() => onOpen(a.id)}>
                Открыть
              </Button>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
export function ComplaintsPage({ revision }: { revision: number }) {
  const { user } = useAuth();
  const result = useResource(
    (signal) => allPages<Complaint>('/complaints/me', {}, signal),
    [user?.id, revision],
  );
  return (
    <>
      <Intro title="Ваши обращения">Покажем статус рассмотрения и комментарий модератора.</Intro>
      {result.loading ? (
        <Skeleton />
      ) : result.error ? (
        <ErrorPanel error={result.error} retry={result.retry} />
      ) : !result.data?.length ? (
        <div className="panel">
          <Empty title="Обращений пока нет" icon="shield">
            О проблеме можно сообщить в карточке вакансии или отклика.
          </Empty>
        </div>
      ) : (
        <div className="stack">
          {result.data.map((c) => (
            <article className="panel complaint-card" key={c.id}>
              <div className="spread">
                <h3>{c.reason}</h3>
                <Badge
                  tone={
                    c.status === 'OPEN' ? 'neutral' : c.status === 'RESOLVED' ? 'match' : 'mismatch'
                  }
                >
                  {c.statusLabel}
                </Badge>
              </div>
              <p className="muted">
                {c.vacancy?.title || 'Обращение по отклику'} · {date(c.createdAt, true)}
              </p>
              {c.comment && <p>{c.comment}</p>}
              {c.resolutionComment && (
                <div className="moderator-reply">
                  <strong>Ответ модератора</strong>
                  <p>{c.resolutionComment}</p>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </>
  );
}
export function ComplaintDialog({
  target,
  onClose,
  onChanged,
}: {
  target: { vacancyId?: string; applicationId?: string };
  onClose: () => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const [reason, setReason] = useState('Недостоверные условия'),
    [comment, setComment] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function send(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/complaints', {
        method: 'POST',
        body: JSON.stringify({
          ...target,
          reason,
          ...(comment.trim() ? { comment: comment.trim() } : {}),
        }),
      });
      toast('Обращение отправлено модератору');
      onChanged();
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title="Сообщить о проблеме"
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form className="modal-body form-stack" onSubmit={send}>
        <p className="muted">
          Модератор проверит обращение. Результат появится в разделе «Мои обращения».
        </p>
        <Field
          label="Причина"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          minLength={3}
          maxLength={200}
          required
        />
        <Textarea
          label="Что произошло"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={4}
          maxLength={2000}
          placeholder="Расскажите о ситуации, чтобы мы могли разобраться"
        />
        {error && <Alert>{error}</Alert>}
        <Button type="submit" busy={busy}>
          Отправить обращение
        </Button>
      </form>
    </Modal>
  );
}
