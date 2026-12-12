import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from './auth';
import { community, mergeMessages, notificationTarget } from './community-api';
import type { ChatMessage } from './community-api';
import { Count, useCommunity, useLiveResource } from './CommunityContext';
import { Link, navigate } from './router';
import { date, errorMessage, initials } from './utils';
import {
  Alert,
  Badge,
  Button,
  Empty,
  ErrorPanel,
  Icon,
  Intro,
  Pager,
  Skeleton,
  Textarea,
  useToast,
} from './ui';

export function MessagesPage({ id }: { id?: string }) {
  return id ? <ConversationPage key={id} id={id} /> : <ConversationList />;
}
function ConversationList() {
  const [page, setPage] = useState(1);
  const result = useLiveResource((signal) => community.conversations(page, signal), [page], 20000);
  return (
    <>
      <Intro eyebrow="Всегда на связи" title="Сообщения">
        Обсуждайте условия работы прямо здесь. Новый диалог открывается из карточки отклика.
      </Intro>
      {result.loading ? (
        <Skeleton />
      ) : result.error && !result.data ? (
        <ErrorPanel error={result.error} retry={result.retry} />
      ) : (
        result.data && (
          <>
            {result.error && (
              <Alert>
                Не удалось обновить диалоги.{' '}
                <button className="text-link" onClick={result.retry}>
                  Повторить
                </button>
              </Alert>
            )}
            {!result.data.meta.total ? (
              <div className="panel">
                <Empty title="Пока нет диалогов" icon="chat">
                  Откройте отклик и нажмите «Написать», чтобы связаться со второй стороной.
                </Empty>
              </div>
            ) : (
              <div className="conversation-list">
                {result.data.items.map((c) => (
                  <Link
                    className={`panel conversation-link ${c.unreadCount ? 'unread' : ''}`}
                    key={c.id}
                    to={`/messages/${c.id}`}
                  >
                    <span className="avatar">{initials(c.counterpart.name)}</span>
                    <div>
                      <h2>{c.counterpart.name}</h2>
                      <span className="muted">{c.vacancy.title}</span>
                      <p>
                        {c.lastMessage
                          ? `${c.lastMessage.mine ? 'Вы: ' : ''}${c.lastMessage.body}`
                          : 'Начните разговор'}
                      </p>
                    </div>
                    <div className="conversation-meta">
                      <small>{date(c.lastMessageAt)}</small>
                      <Count value={c.unreadCount} />
                    </div>
                  </Link>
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
function ConversationPage({ id }: { id: string }) {
  const { refreshCounts } = useCommunity();
  const meta = useLiveResource((signal) => community.conversation(id, signal), [id], 15000);
  const latest = useLiveResource((signal) => community.messages(id, 1, signal), [id], 5000);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [olderPage, setOlderPage] = useState(1),
    [olderBusy, setOlderBusy] = useState(false),
    [oldestReached, setOldestReached] = useState(false);
  const [body, setBody] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const stream = useRef<HTMLDivElement>(null);
  const pin = useRef(true);
  const lastRead = useRef('');
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  useEffect(() => {
    if (!latest.data) return;
    setMessages((prev) => mergeMessages(prev, latest.data!.items));
    if (olderPage === 1) setOldestReached(latest.data.meta.pages <= 1);
    const unreadKey =
      latest.data.items
        .filter((m) => !m.mine && !m.read)
        .map((m) => m.id)
        .join(',') || (lastRead.current ? '' : `open:${id}`);
    if (unreadKey && unreadKey !== lastRead.current && !document.hidden) {
      lastRead.current = unreadKey;
      community
        .readConversation(id)
        .then(() => {
          if (live.current) refreshCounts();
        })
        .catch(() => {
          lastRead.current = '';
        });
    }
  }, [latest.data, id, refreshCounts, olderPage]);
  useEffect(() => {
    if (pin.current)
      stream.current?.scrollTo({
        top: stream.current.scrollHeight,
        behavior: 'instant',
      });
  }, [messages]);
  async function older() {
    setOlderBusy(true);
    setError('');
    const height = stream.current?.scrollHeight || 0;
    const top = stream.current?.scrollTop || 0;
    try {
      const next = await community.messages(id, olderPage + 1);
      if (!live.current) return;
      pin.current = false;
      setMessages((prev) => mergeMessages(next.items, prev));
      setOlderPage((p) => p + 1);
      setOldestReached(olderPage + 1 >= next.meta.pages);
      requestAnimationFrame(() => {
        if (stream.current) stream.current.scrollTop = top + stream.current.scrollHeight - height;
      });
    } catch (e) {
      if (live.current) setError(errorMessage(e));
    } finally {
      if (live.current) setOlderBusy(false);
    }
  }
  async function send(e: FormEvent) {
    e.preventDefault();
    if (!body.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      // Do not automatically retry POST: a network interruption could otherwise duplicate a message.
      const sent = await community.sendMessage(id, body);
      if (!live.current) return;
      pin.current = true;
      setMessages((prev) => mergeMessages(prev, [sent]));
      setBody('');
      latest.retry();
      meta.retry();
      refreshCounts();
    } catch (e) {
      if (live.current) setError(errorMessage(e));
    } finally {
      if (live.current) setBusy(false);
    }
  }
  if ((meta.loading && !meta.data) || (latest.loading && !latest.data)) return <Skeleton />;
  if (!meta.data && meta.error) return <ErrorPanel error={meta.error} retry={meta.retry} />;
  const c = meta.data;
  return (
    <div className="community-chat-page">
      <Link className="text-link community-back" to="/messages">
        ← Все сообщения
      </Link>
      <Intro
        eyebrow={c?.vacancy.title}
        title={c?.counterpart.name || 'Диалог'}
        action={
          c && (
            <Link className="button button-ghost" to={`/activity/applications/${c.applicationId}`}>
              Отклик
            </Link>
          )
        }
      >
        Условия и договорённости по вашей подработке.
      </Intro>
      <section className="panel chat-panel">
        {!!(latest.error || meta.error) && (
          <Alert>
            {errorMessage(latest.error || meta.error)}{' '}
            <button
              className="text-link"
              onClick={() => {
                latest.retry();
                meta.retry();
              }}
            >
              Обновить
            </button>
          </Alert>
        )}
        <div
          className="message-stream"
          ref={stream}
          onScroll={() => {
            const el = stream.current;
            if (el) pin.current = el.scrollHeight - el.scrollTop - el.clientHeight < 90;
          }}
          role="log"
          aria-label="Переписка"
        >
          {!oldestReached && latest.data && (
            <Button variant="ghost" busy={olderBusy} onClick={older}>
              Ранние сообщения
            </Button>
          )}
          {!messages.length && !latest.error && (
            <Empty title="Начните разговор" icon="chat">
              Уточните время, задачи или место встречи.
            </Empty>
          )}
          {messages.map((m) => (
            <article className={`message ${m.mine ? 'mine' : ''}`} key={m.id}>
              <p>{m.body}</p>
              <small>
                {date(m.createdAt, true)}
                {m.mine ? (m.read ? ' · Прочитано' : ' · Отправлено') : ''}
              </small>
            </article>
          ))}
        </div>
        {error && <Alert>{error}</Alert>}
        <form className="message-composer" onSubmit={send}>
          <Textarea
            label="Сообщение"
            rows={2}
            maxLength={4000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Напишите сообщение…"
            disabled={busy}
          />
          <Button type="submit" busy={busy} disabled={!body.trim()}>
            Отправить <Icon name="send" size={18} />
          </Button>
        </form>
      </section>
    </div>
  );
}

export function NotificationsPage() {
  const { user } = useAuth(),
    { refreshCounts } = useCommunity(),
    toast = useToast();
  const [page, setPage] = useState(1),
    [unread, setUnread] = useState(false),
    [busy, setBusy] = useState('');
  const result = useLiveResource(
    (signal) => community.notifications(page, unread, signal),
    [page, unread],
    20000,
  );
  async function action(key: string, fn: () => Promise<unknown>, target?: string | null) {
    setBusy(key);
    try {
      await fn();
      result.retry();
      refreshCounts();
      if (target) navigate(target);
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setBusy('');
    }
  }
  return (
    <>
      <Intro
        eyebrow="События сервиса"
        title="Уведомления"
        action={
          <Button
            variant="ghost"
            busy={busy === 'all'}
            disabled={!!busy || !result.data?.unreadCount}
            onClick={() => void action('all', community.readAllNotifications)}
          >
            Прочитать все
          </Button>
        }
      >
        Ответы по откликам, новые сообщения и результаты рассмотрения заявок.
      </Intro>
      <div className="tabs-row">
        <button
          className={`chip ${!unread ? 'selected' : ''}`}
          onClick={() => {
            setUnread(false);
            setPage(1);
          }}
        >
          Все
        </button>
        <button
          className={`chip ${unread ? 'selected' : ''}`}
          onClick={() => {
            setUnread(true);
            setPage(1);
          }}
        >
          Непрочитанные <Count value={result.data?.unreadCount || 0} />
        </button>
      </div>
      {result.loading ? (
        <Skeleton />
      ) : result.error && !result.data ? (
        <ErrorPanel error={result.error} retry={result.retry} />
      ) : (
        result.data && (
          <>
            {result.error && <Alert>{errorMessage(result.error)}</Alert>}
            {!result.data.meta.total ? (
              <div className="panel">
                <Empty title={unread ? 'Всё прочитано' : 'Пока нет уведомлений'} icon="bell">
                  Новые события появятся здесь автоматически.
                </Empty>
              </div>
            ) : (
              <div className="notification-list">
                {result.data.items.map((n) => {
                  const target = notificationTarget(n, user!.role);
                  return (
                    <article
                      className={`panel notification-card ${n.read ? '' : 'unread'}`}
                      key={n.id}
                    >
                      <div className="notification-icon">
                        <Icon name={n.type === 'MESSAGE' ? 'chat' : 'bell'} />
                      </div>
                      <div className="notification-copy">
                        <span className="eyebrow">{n.typeLabel}</span>
                        <h2>{n.title}</h2>
                        <p>{n.body}</p>
                        <small>{date(n.createdAt, true)}</small>
                        <div className="button-row">
                          {target && (
                            <Button
                              variant="ghost"
                              disabled={!!busy}
                              onClick={() =>
                                n.read
                                  ? navigate(target)
                                  : void action(
                                      n.id,
                                      () => community.readNotification(n.id),
                                      target,
                                    )
                              }
                            >
                              Открыть
                            </Button>
                          )}
                          {!n.read && (
                            <Button
                              variant="ghost"
                              disabled={!!busy}
                              onClick={() =>
                                void action(n.id, () => community.readNotification(n.id))
                              }
                            >
                              Прочитано
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            disabled={!!busy}
                            onClick={() =>
                              void action(n.id, () => community.deleteNotification(n.id))
                            }
                          >
                            Удалить
                          </Button>
                        </div>
                      </div>
                      {!n.read && <Badge tone="match">Новое</Badge>}
                    </article>
                  );
                })}
              </div>
            )}
            <Pager page={page} pages={result.data.meta.pages} onChange={setPage} />
          </>
        )
      )}
    </>
  );
}
