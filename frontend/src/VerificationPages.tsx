import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from './auth';
import { community } from './community-api';
import { useCommunity, useLiveResource } from './CommunityContext';
import { Link } from './router';
import { date, errorMessage } from './utils';
import {
  Alert,
  Badge,
  Button,
  Empty,
  ErrorPanel,
  Field,
  Intro,
  Pager,
  Select,
  Skeleton,
  Textarea,
  useToast,
} from './ui';

export function VerificationPage() {
  const { reload } = useAuth(),
    toast = useToast();
  const result = useLiveResource((signal) => community.verification(signal), [], 20000);
  const [form, setForm] = useState({
    inn: '',
    ogrn: '',
    contactName: '',
    contactPhone: '',
    comment: '',
  });
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const change =
    (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await community.submitVerification({
        contactName: form.contactName.trim(),
        contactPhone: form.contactPhone.trim(),
        ...(form.inn.trim() ? { inn: form.inn.trim() } : {}),
        ...(form.ogrn.trim() ? { ogrn: form.ogrn.trim() } : {}),
        ...(form.comment.trim() ? { comment: form.comment.trim() } : {}),
      });
      result.retry();
      void reload().catch(() => {});
      toast('Заявка отправлена на проверку');
    } catch (e) {
      setError(errorMessage(e));
      result.retry();
    } finally {
      setBusy(false);
    }
  }
  const v = result.data;
  return (
    <>
      <Intro eyebrow="Доверие к компании" title="Верификация работодателя">
        Передайте реквизиты и контактные данные. Администратор проверит заявку, а результат придёт в
        уведомлениях.
      </Intro>
      {result.loading ? (
        <Skeleton />
      ) : result.error && !v ? (
        <ErrorPanel error={result.error} retry={result.retry} />
      ) : (
        v && (
          <div className="community-split">
            <section className="panel form-stack">
              <h2>Статус компании</h2>
              <Badge
                tone={
                  v.status === 'VERIFIED'
                    ? 'match'
                    : v.status === 'REJECTED'
                      ? 'mismatch'
                      : 'neutral'
                }
              >
                {v.statusLabel}
              </Badge>
              {v.verifiedAt && <p>Подтверждена {date(v.verifiedAt, true)}</p>}
              {v.lastRequest && (
                <>
                  <p className="muted">Последняя заявка: {date(v.lastRequest.submittedAt, true)}</p>
                  <dl className="community-facts">
                    <dt>Контакт</dt>
                    <dd>{v.lastRequest.contactName}</dd>
                    <dt>Телефон</dt>
                    <dd>{v.lastRequest.contactPhone}</dd>
                    <dt>ИНН</dt>
                    <dd>{v.lastRequest.inn || 'Не указан'}</dd>
                    <dt>ОГРН</dt>
                    <dd>{v.lastRequest.ogrn || 'Не указан'}</dd>
                  </dl>
                  {v.lastRequest.comment && (
                    <p className="preserve-lines">{v.lastRequest.comment}</p>
                  )}
                  {v.lastRequest.adminComment && (
                    <Alert tone={v.status === 'REJECTED' ? 'error' : 'info'}>
                      {v.lastRequest.adminComment}
                    </Alert>
                  )}
                </>
              )}
              {v.status === 'PENDING' && (
                <p>Проверка уже идёт. Повторно отправлять заявку не нужно.</p>
              )}
              {v.status === 'VERIFIED' && (
                <p>На карточках компании и вакансий появится отметка «Проверена».</p>
              )}
            </section>
            {v.canSubmit && (
              <form className="panel form-stack" onSubmit={submit}>
                <h2>{v.status === 'REJECTED' ? 'Повторная заявка' : 'Данные для проверки'}</h2>
                <Field
                  label="Контактное лицо"
                  required
                  minLength={2}
                  maxLength={120}
                  value={form.contactName}
                  onChange={change('contactName')}
                />
                <Field
                  label="Контактный телефон"
                  type="tel"
                  required
                  pattern={'\\+?[0-9\\s\\-\\(\\)]{7,20}'}
                  maxLength={20}
                  value={form.contactPhone}
                  onChange={change('contactPhone')}
                />
                <Field
                  label="ИНН (необязательно)"
                  inputMode="numeric"
                  pattern="([0-9]{10}|[0-9]{12})"
                  maxLength={12}
                  value={form.inn}
                  onChange={change('inn')}
                />
                <Field
                  label="ОГРН (необязательно)"
                  inputMode="numeric"
                  pattern="([0-9]{13}|[0-9]{15})"
                  maxLength={15}
                  value={form.ogrn}
                  onChange={change('ogrn')}
                />
                <Textarea
                  label="Комментарий"
                  maxLength={2000}
                  rows={3}
                  value={form.comment}
                  onChange={change('comment')}
                />
                {error && <Alert>{error}</Alert>}
                <Button type="submit" busy={busy}>
                  Отправить на проверку
                </Button>
              </form>
            )}
          </div>
        )
      )}
    </>
  );
}
export function AdminVerifications({ id }: { id?: string }) {
  return id ? <VerificationDecision key={id} id={id} /> : <VerificationQueue />;
}
function VerificationQueue() {
  const [status, setStatus] = useState('PENDING'),
    [page, setPage] = useState(1);
  const result = useLiveResource(
    (signal) => community.verifications(status, page, signal),
    [status, page],
    20000,
  );
  return (
    <>
      <Intro eyebrow="Администрирование" title="Проверка компаний">
        Проверьте реквизиты и контактное лицо перед подтверждением работодателя.
      </Intro>
      <div className="community-filter">
        <Select
          label="Статус заявки"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Все заявки</option>
          <option value="PENDING">На проверке</option>
          <option value="VERIFIED">Подтверждённые</option>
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
                <Empty title="В этой очереди пока нет заявок" icon="shield">
                  Новые заявки на проверку появятся здесь.
                </Empty>
              </div>
            ) : (
              <div className="community-cards">
                {result.data.items.map((v) => (
                  <article className="panel" key={v.id}>
                    <div className="spread">
                      <Badge>{v.statusLabel}</Badge>
                      <small className="muted">{date(v.submittedAt)}</small>
                    </div>
                    <h2>{v.company.name}</h2>
                    <p>
                      {v.company.city} · {v.contactName}
                    </p>
                    <p className="muted">ИНН: {v.inn || 'не указан'}</p>
                    <Link className="button button-dark" to={`/admin/verifications/${v.id}`}>
                      Проверить заявку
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
function VerificationDecision({ id }: { id: string }) {
  const result = useLiveResource((signal) => community.verificationDetails(id, signal), [id]);
  const { refreshCounts } = useCommunity(),
    toast = useToast();
  const [comment, setComment] = useState(''),
    [status, setStatus] = useState<'VERIFIED' | 'REJECTED'>('VERIFIED'),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    if (status === 'REJECTED' && !comment.trim()) {
      setError('Укажите причину отказа.');
      setBusy(false);
      return;
    }
    try {
      await community.decideVerification(id, status, comment);
      result.retry();
      refreshCounts();
      toast('Решение отправлено работодателю');
    } catch (e) {
      setError(errorMessage(e));
      result.retry();
    } finally {
      setBusy(false);
    }
  }
  const v = result.data;
  return (
    <>
      <Link className="text-link community-back" to="/admin/verifications">
        ← Заявки компаний
      </Link>
      {result.loading ? (
        <Skeleton />
      ) : result.error && !v ? (
        <ErrorPanel error={result.error} retry={result.retry} />
      ) : (
        v && (
          <>
            <Intro eyebrow="Проверка компании" title={v.company.name}>
              {v.company.city} · {v.company.address}
            </Intro>
            <div className="community-split">
              <section className="panel">
                <Badge>{v.statusLabel}</Badge>
                <dl className="community-facts">
                  <dt>Владелец</dt>
                  <dd>{v.company.owner.email}</dd>
                  <dt>Контактное лицо</dt>
                  <dd>{v.contactName}</dd>
                  <dt>Телефон</dt>
                  <dd>{v.contactPhone}</dd>
                  <dt>ИНН</dt>
                  <dd>{v.inn || 'Не указан'}</dd>
                  <dt>ОГРН</dt>
                  <dd>{v.ogrn || 'Не указан'}</dd>
                  <dt>Заявка подана</dt>
                  <dd>{date(v.submittedAt, true)}</dd>
                </dl>
                <p className="preserve-lines">{v.comment}</p>
                {v.adminComment && <Alert tone="info">{v.adminComment}</Alert>}
              </section>
              {v.status === 'PENDING' && (
                <form className="panel form-stack" onSubmit={save}>
                  <h2>Решение по заявке</h2>
                  <Select
                    label="Результат проверки"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as typeof status)}
                  >
                    <option value="VERIFIED">Подтвердить компанию</option>
                    <option value="REJECTED">Отклонить заявку</option>
                  </Select>
                  <Textarea
                    label="Комментарий работодателю"
                    required={status === 'REJECTED'}
                    maxLength={2000}
                    rows={4}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                  />
                  <p className="community-note">
                    Решение сохранится в журнале. Повторно изменить рассмотренную заявку нельзя.
                  </p>
                  {error && <Alert>{error}</Alert>}
                  <Button type="submit" busy={busy}>
                    Сохранить решение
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
