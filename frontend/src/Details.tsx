import { useState } from 'react';
import { api, post } from './api';
import { useAuth } from './auth';
import type { Application, Match, Vacancy } from './types';
import { date, errorMessage, money, DAYS } from './utils';
import { CompanyMark, MatchBadge } from './Catalog';
import {
  Alert,
  Badge,
  Button,
  Confirm,
  ErrorPanel,
  Icon,
  Modal,
  ScheduleList,
  Skeleton,
  useResource,
  useToast,
} from './ui';
import { Link, navigate } from './router';
import { FavoriteButton, Verified, useCommunity } from './CommunityContext';
import { community } from './community-api';
import { ApplicationReviews, CompanyReviewsDialog, ReviewsPage } from './ReviewPages';
import { CreateDisputeDialog } from './DisputePages';
import { WeekTimeline, ResponseTimeline } from './MatchVisuals';

export function MatchDetails({
  match,
  vacancy,
  availability,
}: {
  match?: Match;
  vacancy: Vacancy;
  availability?: import('./types').Slot[];
}) {
  return (
    <div className="match-detail">
      <div className="section-label">
        <Icon name="calendar" />
        <h3>Совпадение графиков</h3>
      </div>
      <WeekTimeline availability={availability || []} schedule={vacancy.schedule} match={match} />
      <div className="match-table">
        <div className="match-table-heading">
          <span>День</span>
          <span>Ваше время</span>
          <span>Рабочие часы</span>
        </div>
        {Array.from(new Set(vacancy.schedule.map((s) => s.dayOfWeek)))
          .sort()
          .map((day) => {
            const needed = vacancy.schedule.filter((s) => s.dayOfWeek === day),
              mine = (availability || []).filter((s) => s.dayOfWeek === day),
              dayMatch = match?.days.find((d) => d.dayOfWeek === day);
            return (
              <div
                className={`match-table-row ${dayMatch?.matched ? 'row-matched' : dayMatch ? 'row-mismatched' : ''}`}
                key={day}
              >
                <strong>{DAYS[day - 1]}</strong>
                <span>
                  {mine.length ? mine.map((s) => `${s.start}–${s.end}`).join(', ') : 'Не указано'}
                </span>
                <span>{needed.map((s) => `${s.start}–${s.end}`).join(', ')}</span>
              </div>
            );
          })}
      </div>
      {match?.reasons.map((r) => (
        <p className={`match-reason ${match.matched ? 'positive' : ''}`} key={r}>
          <Icon name={match.matched ? 'check' : 'info'} size={18} />
          {r}
        </p>
      ))}
      {match?.warnings.map((w) => (
        <Alert tone="info" key={w}>
          {w}
        </Alert>
      ))}
    </div>
  );
}
export function VacancyDetails({
  id,
  applied,
  onClose,
  onAuth,
  onChanged,
  onComplaint,
}: {
  id: string;
  applied: boolean;
  onClose: () => void;
  onAuth: () => void;
  onChanged: () => void;
  onComplaint: (vacancyId: string) => void;
}) {
  const { user } = useAuth(),
    toast = useToast();
  const result = useResource(
    (signal) => api<Vacancy>(`/vacancies/${id}`, { signal }),
    [id, user?.id],
  );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [sent, setSent] = useState(false),
    [confirmApply, setConfirmApply] = useState(false),
    [companyReviews, setCompanyReviews] = useState(false);
  const v = result.data;
  const apply = async () => {
    setBusy(true);
    setError('');
    try {
      await post<Application>(`/vacancies/${id}/applications`);
      setSent(true);
      setConfirmApply(false);
      onChanged();
      toast('Отклик отправлен. Условия вакансии сохранены.');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const blocked = v?.match?.status === 'MISMATCHED' || v?.match?.status === 'NO_AVAILABILITY';
  return (
    <Modal title="Вакансия" onClose={onClose} wide>
      {result.loading ? (
        <div className="modal-body">
          <Skeleton count={2} />
        </div>
      ) : result.error ? (
        <ErrorPanel error={result.error} retry={result.retry} />
      ) : (
        v && (
          <div className="modal-body vacancy-detail">
            <div className="detail-company">
              <CompanyMark name={v.company.name} large />
              <div>
                <p>
                  {v.company.name} <Verified company={v.company} />
                </p>
                <button className="text-link" onClick={() => setCompanyReviews(true)}>
                  Отзывы о компании ↗
                </button>
                <span className="muted">{v.city}</span>
              </div>
              {user?.role === 'CANDIDATE' && <MatchBadge vacancy={v} />}
            </div>
            <div className="spread">
              <h2 className="detail-title">{v.title}</h2>
              {user?.role === 'CANDIDATE' && <FavoriteButton id={v.id} />}
            </div>
            {companyReviews && (
              <CompanyReviewsDialog id={v.company.id} onClose={() => setCompanyReviews(false)} />
            )}
            <div className="detail-stats">
              <div>
                <strong>
                  {money(v.hourlyRate)}
                  <small>/ час</small>
                </strong>
                <span>Почасовая ставка</span>
              </div>
              <div>
                <strong>{v.weeklyHours} ч</strong>
                <span>Рабочих часов в неделю</span>
              </div>
              <div>
                <strong>≈ {money(v.estimatedWeeklyPay)}</strong>
                <span>За неделю по этому графику</span>
              </div>
            </div>
            <div className="detail-columns">
              <section>
                <h3>О работе</h3>
                <p className="preserve-lines">{v.description}</p>
                <h3>Где работать</h3>
                <p className="icon-text">
                  <Icon name="pin" />
                  {v.city}, {v.address}
                </p>
                <h3>Когда ждать ответ</h3>
                <p>
                  Компания планирует ответить в течение {v.responseDeadlineHours} ч после отклика.
                </p>
              </section>
              <aside className="detail-schedule">
                <h3>Рабочий график</h3>
                <ScheduleList slots={v.schedule} />
                {v.company.description && (
                  <>
                    <h3>О компании</h3>
                    <p className="preserve-lines">{v.company.description}</p>
                  </>
                )}
              </aside>
            </div>
            {user?.role === 'CANDIDATE' && (
              <MatchDetails
                match={v.match}
                vacancy={v}
                availability={user.candidateProfile?.availability}
              />
            )}
            {confirmApply && (
              <section className="apply-confirm panel" aria-label="Подтверждение условий">
                <span className="eyebrow">ПЕРЕД ОТПРАВКОЙ</span>
                <h3>Проверьте условия отклика</h3>
                <p>
                  Сохраним условия, действующие на сервере в момент отправки. Они останутся в вашем
                  отклике
                </p>
                <div className="snapshot-grid">
                  <div>
                    <span>Ставка</span>
                    <strong>{money(v.hourlyRate)} / ч</strong>
                  </div>
                  <div>
                    <span>Занятость</span>
                    <strong>{v.weeklyHours} ч в неделю</strong>
                  </div>
                  <div>
                    <span>Плановый ответ</span>
                    <strong>В течение {v.responseDeadlineHours} ч</strong>
                  </div>
                </div>
                <ScheduleList slots={v.schedule} />
                <p>
                  {v.city}, {v.address}
                </p>
                <div className="form-actions">
                  <Button onClick={apply} busy={busy}>
                    Подтвердить и отправить
                  </Button>
                  <Button variant="ghost" disabled={busy} onClick={() => setConfirmApply(false)}>
                    Вернуться
                  </Button>
                </div>
              </section>
            )}
            {error && <Alert>{error}</Alert>}
            {v.status !== 'PUBLISHED' ? (
              <Alert tone="info">Эта вакансия больше не принимает отклики.</Alert>
            ) : sent || applied ? (
              <Alert tone="success">
                Вы уже откликнулись на эту вакансию. Решение компании появится в разделе «Мои
                отклики».
              </Alert>
            ) : user?.role === 'CANDIDATE' ? (
              <div className="apply-block">
                <div className="icon-text">
                  <Icon name="shield" />
                  <span>
                    Сохраним ставку, часы и адрес
                    <br />
                    на момент отправки отклика.
                  </span>
                </div>
                {blocked ? (
                  <Link to="/schedule" onClick={onClose} className="button button-primary">
                    Изменить мой график
                  </Link>
                ) : (
                  <Button busy={busy} onClick={() => setConfirmApply(true)}>
                    Откликнуться
                  </Button>
                )}
              </div>
            ) : !user ? (
              <div className="apply-block">
                <p>Войдите, чтобы сверить график и откликнуться.</p>
                <Button onClick={onAuth}>Войти и сверить график</Button>
              </div>
            ) : null}
            {user && user.role !== 'ADMIN' && (
              <button className="text-link subtle" onClick={() => onComplaint(id)}>
                Пожаловаться на вакансию
              </button>
            )}
          </div>
        )
      )}
    </Modal>
  );
}
export function ApplicationDetails({
  id,
  onClose,
  onChanged,
  onComplaint,
}: {
  id: string;
  onClose: () => void;
  onChanged: () => void;
  onComplaint: (applicationId: string) => void;
}) {
  const { user } = useAuth(),
    toast = useToast();
  const result = useResource((signal) => api<Application>(`/applications/${id}`, { signal }), [id]);
  const [action, setAction] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const { refreshCounts } = useCommunity();
  const [dispute, setDispute] = useState(false);
  const [candidateReviews, setCandidateReviews] = useState(false);
  const a = result.data;
  const perform = async (verb: string) => {
    setBusy(true);
    setError('');
    try {
      await post(`/applications/${id}/${verb}`);
      toast(
        verb === 'invite'
          ? 'Приглашение отправлено'
          : verb === 'reject'
            ? 'Решение сохранено'
            : verb === 'complete'
              ? 'Работа отмечена выполненной'
              : 'Отклик отозван',
      );
      result.retry();
      onChanged();
      refreshCounts();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title="Карточка отклика" onClose={onClose} wide>
      {result.loading ? (
        <div className="modal-body">
          <Skeleton count={2} />
        </div>
      ) : result.error ? (
        <ErrorPanel error={result.error} retry={result.retry} />
      ) : (
        a && (
          <div className="modal-body application-detail">
            <div className="detail-company">
              <CompanyMark name={a.vacancy.company.name} />
              <div>
                <p>{a.vacancy.company.name}</p>
                <span className="muted">Отклик от {date(a.createdAt, true)}</span>
              </div>
              <Badge
                tone={
                  a.status === 'INVITED'
                    ? 'match'
                    : a.status === 'REJECTED'
                      ? 'mismatch'
                      : 'neutral'
                }
              >
                {a.statusLabel}
              </Badge>
            </div>
            <h2 className="detail-title">{a.vacancy.title}</h2>
            <Verified company={a.vacancy.company} />
            <ResponseTimeline application={a} />
            {a.responseOverdue && (
              <Alert tone="info">Срок ответа истёк. Компания пока не приняла решение.</Alert>
            )}
            {a.candidate && (
              <section className="candidate-contact">
                <div>
                  <span className="eyebrow">Соискатель</span>
                  <h3>{a.candidate.fullName}</h3>
                  <p>{a.candidate.city}</p>
                  <button className="text-link" onClick={() => setCandidateReviews((v) => !v)}>
                    {candidateReviews ? 'Скрыть отзывы' : 'Отзывы о соискателе ↗'}
                  </button>
                  {candidateReviews && <ReviewsPage candidateId={a.candidate.id} embedded />}
                  {a.candidate.about && <p>{a.candidate.about}</p>}
                </div>
                <div>
                  <a href={`mailto:${a.candidate.email}`}>{a.candidate.email}</a>
                  {a.candidate.phone && (
                    <a href={`tel:${a.candidate.phone.replace(/[^+\d]/g, '')}`}>
                      {a.candidate.phone}
                    </a>
                  )}
                </div>
              </section>
            )}
            <section className="snapshot-panel">
              <div className="snapshot-heading">
                <div className="section-label">
                  <Icon name="shield" />
                  <h3>Сохранённые условия</h3>
                </div>
                <span>На {date(a.snapshot.takenAt, true)}</span>
              </div>
              <div className="snapshot-grid">
                <div>
                  <span>Ставка при отклике</span>
                  <strong>{money(a.snapshot.hourlyRate)} / ч</strong>
                </div>
                <div>
                  <span>Часы в неделю</span>
                  <strong>{a.snapshot.weeklyHours} ч</strong>
                </div>
                <div>
                  <span>Оценка за неделю</span>
                  <strong>{money(a.snapshot.estimatedWeeklyPay)}</strong>
                </div>
              </div>
              <ScheduleList slots={a.snapshot.schedule} />
              <p className="icon-text">
                <Icon name="pin" size={18} />
                {a.snapshot.city}, {a.snapshot.address}
              </p>
              <p className="muted">
                Плановый срок ответа: {a.snapshot.deadlineHours} ч. До {date(a.deadlineAt, true)}.
              </p>
            </section>
            {a.vacancy.hourlyRate !== a.snapshot.hourlyRate && (
              <Alert tone="info">
                Текущая ставка вакансии: {money(a.vacancy.hourlyRate)} / ч. В отклике сохранилась
                ставка {money(a.snapshot.hourlyRate)} / ч.
              </Alert>
            )}
            {a.match && (
              <section>
                <h3>Текущая сверка графика</h3>
                {a.match.reasons.map((r) => (
                  <p key={r} className="muted">
                    {r}
                  </p>
                ))}
              </section>
            )}
            <section>
              <h3>История отклика</h3>
              <div className="history-list">
                {a.history?.length ? (
                  a.history.map((h) => (
                    <div key={h.id}>
                      <span className="history-dot" />
                      <div>
                        <strong>{h.statusLabel}</strong>
                        <span>
                          {date(h.createdAt, true)}
                          {h.actor
                            ? ` · ${h.actor.role === 'EMPLOYER' ? 'Работодатель' : h.actor.role === 'CANDIDATE' ? 'Соискатель' : 'Администратор'}`
                            : ''}
                        </span>
                        {h.comment && <p>{h.comment}</p>}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="muted">История пока пуста</p>
                )}
              </div>
            </section>
            <ApplicationReviews
              applicationId={id}
              canReview={!!a.canReview}
              onChanged={() => {
                result.retry();
                onChanged();
              }}
            />
            {error && <Alert>{error}</Alert>}
            <div className="button-row">
              {user?.role === 'EMPLOYER' && a.canComplete && (
                <Button busy={busy} onClick={() => setAction('complete')}>
                  Работа выполнена
                </Button>
              )}
              {user?.role !== 'ADMIN' && ['PENDING', 'INVITED', 'COMPLETED'].includes(a.status) && (
                <Button
                  variant="ghost"
                  busy={busy}
                  onClick={async () => {
                    setBusy(true);
                    setError('');
                    try {
                      const c = await community.openConversation(id);
                      navigate(`/messages/${c.id}`);
                    } catch (e) {
                      setError(errorMessage(e));
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Написать
                </Button>
              )}
              {user?.role !== 'ADMIN' && ['INVITED', 'COMPLETED'].includes(a.status) && (
                <Button variant="ghost" onClick={() => setDispute(true)}>
                  Открыть спор
                </Button>
              )}
              {dispute && (
                <CreateDisputeDialog applicationId={id} onClose={() => setDispute(false)} />
              )}
              {user?.role === 'EMPLOYER' && a.canDecide && (
                <>
                  <Button busy={busy} onClick={() => perform('invite')}>
                    Пригласить
                  </Button>
                  <Button variant="ghost" disabled={busy} onClick={() => setAction('reject')}>
                    Отказать
                  </Button>
                </>
              )}
              {user?.role === 'CANDIDATE' && a.canWithdraw && (
                <Button variant="ghost" onClick={() => setAction('withdraw')}>
                  Отозвать отклик
                </Button>
              )}
              {user?.role !== 'ADMIN' && (
                <button className="text-link subtle" onClick={() => onComplaint(id)}>
                  Сообщить о проблеме
                </button>
              )}
            </div>
            {action && (
              <Confirm
                title={
                  action === 'complete'
                    ? 'Отметить работу выполненной?'
                    : action === 'withdraw'
                      ? 'Отозвать отклик?'
                      : 'Отказать соискателю?'
                }
                onClose={() => setAction('')}
                onConfirm={() => perform(action)}
              >
                {action === 'complete'
                  ? 'После подтверждения обе стороны смогут оставить отзыв. Завершение работы нельзя отменить через сервис.'
                  : action === 'withdraw'
                    ? 'Компания увидит, что вы отозвали отклик. Повторно откликнуться на эту вакансию не получится.'
                    : 'Соискатель увидит отказ в своём кабинете. Изменить это решение через сервис нельзя.'}
              </Confirm>
            )}
          </div>
        )
      )}
    </Modal>
  );
}
