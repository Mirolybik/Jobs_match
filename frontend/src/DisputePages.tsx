import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from './auth';
import { community } from './community-api';
import type { Dispute } from './community-api';
import { useCommunity, useLiveResource } from './CommunityContext';
import { Link, navigate } from './router';
import { date, errorMessage, roleName } from './utils';
import {
  Alert,
  Badge,
  Button,
  Empty,
  ErrorPanel,
  Field,
  Intro,
  Modal,
  Pager,
  Select,
  Skeleton,
  Textarea,
  useToast,
} from './ui';

export function CreateDisputeDialog({
  applicationId,
  onClose,
}: {
  applicationId: string;
  onClose: () => void;
}) {
  const [reason, setReason] = useState(''),
    [description, setDescription] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const { refreshCounts } = useCommunity();
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const d = await community.createDispute(applicationId, reason, description);
      refreshCounts();
      onClose();
      navigate(`/disputes/${d.id}`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title="Открыть спор по работе"
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form className="modal-body form-stack" onSubmit={save}>
        <p>
          Опишите, что произошло и какого решения вы ждёте. Обращение увидят вторая сторона и
          администратор.
        </p>
        <Field
          label="Причина спора"
          minLength={3}
          maxLength={200}
          required
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <Textarea
          label="Подробности"
          minLength={10}
          maxLength={4000}
          rows={5}
          required
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        {error && <Alert>{error}</Alert>}
        <Button type="submit" busy={busy}>
          Отправить на рассмотрение
        </Button>
      </form>
    </Modal>
  );
}
export function DisputesPage({ id }: { id?: string }) {
  const { user } = useAuth();
  const admin = user?.role === 'ADMIN';
  return id ? <DisputeDetails key={id} id={id} admin={admin} /> : <DisputeList admin={admin} />;
}
function DisputeList({ admin }: { admin: boolean }) {
  const [status, setStatus] = useState(''),
    [page, setPage] = useState(1);
  const result = useLiveResource(
    (signal) => community.disputes(admin, status, page, signal),
    [admin, status, page],
    20000,
  );
  return (
    <>
      <Intro
        eyebrow={admin ? 'Арбитраж сервиса' : 'Помощь по работе'}
        title={admin ? 'Разрешение споров' : 'Мои споры'}
      >
        {admin
          ? 'Изучите обращение и переписку обеих сторон, затем сохраните решение.'
          : 'Обсуждения спорных ситуаций с работодателем или соискателем. Спор открывается из приглашённого или завершённого отклика.'}
      </Intro>
      <div className="community-filter">
        <Select
          label="Статус спора"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Все споры</option>
          <option value="OPEN">Открытые</option>
          <option value="IN_REVIEW">На рассмотрении</option>
          <option value="RESOLVED">Решённые</option>
          <option value="REJECTED">Отклонённые</option>
        </Select>
      </div>
      {result.loading ? (
        <Skeleton />
      ) : result.error && !result.data ? (
        <ErrorPanel error={result.error} retry={result.retry} />
      ) : (
        result.data && (
          <>
            {!result.data.meta.total ? (
              <div className="panel">
                <Empty title="Споров пока нет" icon="shield">
                  Если возникнет проблема по работе, её можно передать администратору из карточки
                  отклика.
                </Empty>
              </div>
            ) : (
              <div className="community-cards">
                {result.data.items.map((d) => (
                  <article className="panel dispute-card" key={d.id}>
                    <div className="spread">
                      <Badge tone={d.status === 'RESOLVED' ? 'match' : 'neutral'}>
                        {d.statusLabel}
                      </Badge>
                      <small>{date(d.createdAt)}</small>
                    </div>
                    <h2>{d.reason}</h2>
                    <p>
                      {d.application.vacancy.title} · {d.application.vacancy.company.name}
                    </p>
                    <p className="muted">
                      {d.application.candidate.fullName} · {d.messageCount} сообщений
                    </p>
                    <Link
                      className="button button-dark"
                      to={`${admin ? '/admin' : ''}/disputes/${d.id}`}
                    >
                      Открыть спор
                    </Link>
                  </article>
                ))}
              </div>
            )}
            <Pager page={page} pages={result.data.meta.pages} onChange={setPage} />
          </>
        )
      )}
    </>
  );
}
function DisputeDetails({ id, admin }: { id: string; admin: boolean }) {
  const { user } = useAuth(),
    { refreshCounts } = useCommunity(),
    toast = useToast();
  const result = useLiveResource(
    (signal) => community.dispute(admin, id, signal),
    [admin, id],
    10000,
  );
  const messages = useLiveResource(
    (signal) => community.disputeMessages(admin, id, signal),
    [admin, id],
    10000,
  );
  const [body, setBody] = useState(''),
    [internal, setInternal] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [decision, setDecision] = useState<'RESOLVED' | 'REJECTED'>('RESOLVED'),
    [favor, setFavor] = useState<'CANDIDATE' | 'EMPLOYER' | 'NONE'>('NONE'),
    [comment, setComment] = useState(''),
    [deciding, setDeciding] = useState(false),
    [decisionError, setDecisionError] = useState('');
  const d = result.data,
    closed = d?.status === 'RESOLVED' || d?.status === 'REJECTED';
  async function send(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    setError('');
    try {
      await community.disputeMessage(admin, id, body, internal);
      setBody('');
      messages.retry();
      result.retry();
      refreshCounts();
    } catch (e) {
      setError(errorMessage(e));
      result.retry();
    } finally {
      setBusy(false);
    }
  }
  async function decide(status: 'IN_REVIEW' | 'RESOLVED' | 'REJECTED') {
    if (status !== 'IN_REVIEW' && !comment.trim()) {
      setDecisionError('Объясните решение участникам.');
      return;
    }
    setDeciding(true);
    setDecisionError('');
    try {
      await community.decideDispute(id, {
        status,
        ...(status !== 'IN_REVIEW' ? { resolutionComment: comment.trim() } : {}),
        ...(status === 'RESOLVED' ? { resolvedInFavorOf: favor } : {}),
      });
      result.retry();
      refreshCounts();
      toast('Статус спора обновлён');
    } catch (e) {
      setDecisionError(errorMessage(e));
      result.retry();
    } finally {
      setDeciding(false);
    }
  }
  return (
    <>
      <Link className="text-link community-back" to={admin ? '/admin/disputes' : '/disputes'}>
        ← Все споры
      </Link>
      {result.loading ? (
        <Skeleton />
      ) : result.error && !d ? (
        <ErrorPanel error={result.error} retry={result.retry} />
      ) : (
        d && (
          <>
            <Intro eyebrow="Обращение по работе" title={d.reason}>
              {d.application.vacancy.title} · {d.application.vacancy.company.name}
            </Intro>
            <div className="community-split dispute-layout">
              <div className="stack">
                <section className="panel">
                  <div className="spread">
                    <Badge tone={d.status === 'RESOLVED' ? 'match' : 'neutral'}>
                      {d.statusLabel}
                    </Badge>
                    <span className="muted">{date(d.createdAt, true)}</span>
                  </div>
                  <p className="preserve-lines">{d.description}</p>
                  <p className="muted">Соискатель: {d.application.candidate.fullName}</p>
                  <Link className="text-link" to={`/activity/applications/${d.applicationId}`}>
                    Сохранённые условия отклика ↗
                  </Link>
                  {d.resolutionComment && (
                    <Alert tone="info">
                      <strong>Решение администратора</strong>
                      <p>{d.resolutionComment}</p>
                      {d.resolvedInFavorOf && (
                        <span>
                          В пользу:{' '}
                          {d.resolvedInFavorOf === 'NONE'
                            ? 'без выбора стороны'
                            : roleName(d.resolvedInFavorOf).toLowerCase()}
                        </span>
                      )}
                    </Alert>
                  )}
                </section>
                <section className="panel">
                  <h2>Обсуждение</h2>
                  {messages.loading ? (
                    <Skeleton count={1} />
                  ) : messages.error && !messages.data ? (
                    <ErrorPanel error={messages.error} retry={messages.retry} />
                  ) : (
                    <div className="dispute-messages" role="log" aria-label="Обсуждение спора">
                      {messages.data?.items.length ? (
                        messages.data.items.map((m) => (
                          <article
                            className={`dispute-message ${m.isInternal ? 'internal' : ''}`}
                            key={m.id}
                          >
                            <div className="spread">
                              <strong>
                                {m.author.id === user?.id ? 'Вы' : roleName(m.authorRole)}
                              </strong>
                              {m.isInternal && <Badge>Внутренняя заметка</Badge>}
                            </div>
                            <p className="preserve-lines">{m.body}</p>
                            <small>{date(m.createdAt, true)}</small>
                          </article>
                        ))
                      ) : (
                        <p className="muted">Сообщений пока нет.</p>
                      )}
                    </div>
                  )}
                  {!closed && (
                    <form className="form-stack" onSubmit={send}>
                      <Textarea
                        label={
                          internal && admin
                            ? 'Внутренняя заметка (только администраторам)'
                            : 'Сообщение участникам'
                        }
                        rows={3}
                        maxLength={4000}
                        required
                        value={body}
                        onChange={(e) => setBody(e.target.value)}
                      />
                      {admin && (
                        <label className="community-checkbox">
                          <input
                            type="checkbox"
                            checked={internal}
                            onChange={(e) => setInternal(e.target.checked)}
                          />
                          Внутренняя заметка — участники её не увидят
                        </label>
                      )}
                      {error && <Alert>{error}</Alert>}
                      <Button type="submit" busy={busy} disabled={!body.trim()}>
                        Отправить
                      </Button>
                    </form>
                  )}
                  {closed && (
                    <p className="community-note">
                      Спор закрыт. Новые сообщения и изменение решения недоступны.
                    </p>
                  )}
                </section>
              </div>
              {admin && !closed && (
                <form
                  className="panel form-stack dispute-decision"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void decide(decision);
                  }}
                >
                  <h2>Рассмотрение</h2>
                  {d.status === 'OPEN' && (
                    <Button
                      type="button"
                      variant="ghost"
                      busy={deciding}
                      onClick={() => void decide('IN_REVIEW')}
                    >
                      Взять в работу
                    </Button>
                  )}
                  <Select
                    label="Решение"
                    value={decision}
                    onChange={(e) => setDecision(e.target.value as typeof decision)}
                  >
                    <option value="RESOLVED">Решить спор</option>
                    <option value="REJECTED">Отклонить спор</option>
                  </Select>
                  {decision === 'RESOLVED' && (
                    <Select
                      label="В чью пользу"
                      value={favor}
                      onChange={(e) => setFavor(e.target.value as typeof favor)}
                    >
                      <option value="NONE">Без выбора стороны</option>
                      <option value="CANDIDATE">Соискатель</option>
                      <option value="EMPLOYER">Работодатель</option>
                    </Select>
                  )}
                  <Textarea
                    label="Объяснение решения"
                    rows={5}
                    maxLength={4000}
                    required
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                  />
                  <p className="community-note">
                    Обе стороны получат это решение. После закрытия изменить спор нельзя.
                  </p>
                  {decisionError && <Alert>{decisionError}</Alert>}
                  <Button type="submit" busy={deciding}>
                    Закрыть спор с решением
                  </Button>
                </form>
              )}
            </div>
          </>
        )
      )}
    </>
  );
}
