import { useState } from 'react';
import type { FormEvent } from 'react';
import { api, patch, post, query } from './api';
import { useAuth } from './auth';
import { Verified } from './CommunityContext';
import type { AdminCompany, AdminUser, AuditEntry, Complaint, Page, Vacancy } from './types';
import { date, errorMessage, money, roleName, vacancyLabel } from './utils';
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
  Pager,
  Select,
  Skeleton,
  Textarea,
  useResource,
  useToast,
} from './ui';

export function AdminVacancies({
  onOpen,
  onChanged,
  revision,
}: {
  onOpen: (id: string) => void;
  onChanged: () => void;
  revision: number;
}) {
  const [status, setStatus] = useState(''),
    [page, setPage] = useState(1),
    [remove, setRemove] = useState<Vacancy | null>(null);
  const toast = useToast();
  const result = useResource(
    (signal) =>
      api<Page<Vacancy>>('/admin/vacancies' + query({ status, page, limit: 15 }), { signal }),
    [status, page, revision],
  );
  return (
    <>
      <Intro eyebrow="Модерация" title="Вакансии сервиса">
        Все публикации, включая черновики и снятые объявления.
      </Intro>
      <div className="toolbar">
        <Select
          label="Статус вакансии"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Все статусы</option>
          {['PUBLISHED', 'DRAFT', 'CLOSED', 'REMOVED'].map((s) => (
            <option key={s} value={s}>
              {vacancyLabel(s)}
            </option>
          ))}
        </Select>
      </div>
      {result.loading ? (
        <Skeleton />
      ) : result.error ? (
        <ErrorPanel error={result.error} retry={result.retry} />
      ) : !result.data?.items.length ? (
        <div className="panel">
          <Empty title="Вакансий не найдено" />
        </div>
      ) : (
        <>
          <div className="table-wrap panel">
            <table>
              <thead>
                <tr>
                  <th>Вакансия и компания</th>
                  <th>Ставка</th>
                  <th>Статус</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {result.data.items.map((v) => (
                  <tr key={v.id}>
                    <td>
                      <button className="text-link" onClick={() => onOpen(v.id)}>
                        {v.title}
                      </button>
                      <small>
                        {v.company.name} · {v.city}
                      </small>
                    </td>
                    <td>{money(v.hourlyRate)} / ч</td>
                    <td>
                      <Badge tone={v.status === 'PUBLISHED' ? 'match' : 'neutral'}>
                        {vacancyLabel(v.status)}
                      </Badge>
                    </td>
                    <td>
                      {v.status !== 'REMOVED' && (
                        <Button variant="ghost" onClick={() => setRemove(v)}>
                          Снять публикацию
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={page} pages={result.data.meta.pages} onChange={setPage} />
        </>
      )}
      {remove && (
        <Confirm
          title="Снять вакансию?"
          danger
          onClose={() => setRemove(null)}
          onConfirm={async () => {
            await post(`/admin/vacancies/${remove.id}/remove`);
            toast('Вакансия снята с публикации');
            onChanged();
          }}
        >
          Объявление «{remove.title}» исчезнет из каталога. Отклики и сохранённые условия останутся
          доступны участникам.
        </Confirm>
      )}
    </>
  );
}
export function AdminComplaints({
  onOpenVacancy,
  onOpenApplication,
  onChanged,
  revision,
}: {
  onOpenVacancy: (id: string) => void;
  onOpenApplication: (id: string) => void;
  onChanged: () => void;
  revision: number;
}) {
  const [status, setStatus] = useState('OPEN'),
    [page, setPage] = useState(1),
    [selected, setSelected] = useState<Complaint | null>(null);
  const result = useResource(
    (signal) =>
      api<Page<Complaint>>('/admin/complaints' + query({ status, page, limit: 12 }), { signal }),
    [status, page, revision],
  );
  return (
    <>
      <Intro eyebrow="Модерация" title="Обращения пользователей">
        Проверьте описание проблемы и сохранённые условия перед решением.
      </Intro>
      <div className="tabs-row">
        {[
          ['OPEN', 'Новые'],
          ['RESOLVED', 'Рассмотрены'],
          ['REJECTED', 'Отклонены'],
          ['', 'Все обращения'],
        ].map(([value, label]) => (
          <button
            key={value}
            className={`chip ${status === value ? 'selected' : ''}`}
            onClick={() => {
              setStatus(value);
              setPage(1);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {result.loading ? (
        <Skeleton />
      ) : result.error ? (
        <ErrorPanel error={result.error} retry={result.retry} />
      ) : !result.data?.items.length ? (
        <div className="panel">
          <Empty title="Обращений в этом разделе нет" icon="shield">
            Новые сообщения пользователей появятся здесь.
          </Empty>
        </div>
      ) : (
        <>
          <div className="stack">
            {result.data.items.map((c) => (
              <article className="panel complaint-card" key={c.id}>
                <div className="spread">
                  <Badge
                    tone={
                      c.status === 'OPEN'
                        ? 'neutral'
                        : c.status === 'RESOLVED'
                          ? 'match'
                          : 'mismatch'
                    }
                  >
                    {c.statusLabel}
                  </Badge>
                  <span className="muted">{date(c.createdAt, true)}</span>
                </div>
                <h3>{c.reason}</h3>
                <p className="muted">
                  {c.author.email} · {c.vacancy?.title || 'Обращение по отклику'}
                </p>
                {c.comment && <p className="preserve-lines">{c.comment}</p>}
                <div className="button-row">
                  {c.vacancy && (
                    <Button variant="ghost" onClick={() => onOpenVacancy(c.vacancy!.id)}>
                      Посмотреть вакансию
                    </Button>
                  )}
                  {c.application && (
                    <Button variant="ghost" onClick={() => onOpenApplication(c.application!.id)}>
                      Посмотреть отклик
                    </Button>
                  )}
                  <Button
                    variant={c.status === 'OPEN' ? 'primary' : 'ghost'}
                    onClick={() => setSelected(c)}
                  >
                    {c.status === 'OPEN' ? 'Принять решение' : 'Посмотреть решение'}
                  </Button>
                </div>
              </article>
            ))}
          </div>
          <Pager page={page} pages={result.data.meta.pages} onChange={setPage} />
        </>
      )}
      {selected && (
        <ResolveComplaint
          complaint={selected}
          onClose={() => setSelected(null)}
          onChanged={onChanged}
        />
      )}
    </>
  );
}
function ResolveComplaint({
  complaint: c,
  onClose,
  onChanged,
}: {
  complaint: Complaint;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [resolution, setResolution] = useState(''),
    [remove, setRemove] = useState(false),
    [busy, setBusy] = useState(''),
    [error, setError] = useState('');
  const toast = useToast();
  async function decide(status: 'RESOLVED' | 'REJECTED') {
    setBusy(status);
    setError('');
    try {
      await patch(`/admin/complaints/${c.id}`, {
        status,
        ...(resolution.trim() ? { resolutionComment: resolution.trim() } : {}),
        ...(status === 'RESOLVED' ? { removeVacancy: remove } : {}),
      });
      toast('Решение по обращению сохранено');
      onChanged();
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy('');
    }
  }
  return (
    <Modal
      title={c.status === 'OPEN' ? 'Решение по обращению' : 'Рассмотренное обращение'}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <div className="modal-body form-stack">
        <h3>{c.reason}</h3>
        {c.comment && <p>{c.comment}</p>}
        {c.status !== 'OPEN' ? (
          <>
            <Badge tone="neutral">{c.statusLabel}</Badge>
            <p>{c.resolutionComment || 'Модератор не оставил комментарий.'}</p>
          </>
        ) : (
          <>
            <Textarea
              label="Комментарий пользователю"
              value={resolution}
              onChange={(e) => setResolution(e.target.value)}
              rows={4}
              maxLength={2000}
              placeholder="Что удалось проверить и какое решение принято"
            />
            <label className="check-label">
              <input
                type="checkbox"
                checked={remove}
                onChange={(e) => setRemove(e.target.checked)}
              />
              Снять связанную вакансию с публикации
            </label>
            {error && <Alert>{error}</Alert>}
            <div className="button-row">
              <Button
                busy={busy === 'RESOLVED'}
                disabled={!!busy && busy !== 'RESOLVED'}
                onClick={() => decide('RESOLVED')}
              >
                Подтвердить нарушение
              </Button>
              <Button
                variant="ghost"
                busy={busy === 'REJECTED'}
                disabled={!!busy && busy !== 'REJECTED'}
                onClick={() => decide('REJECTED')}
              >
                Отклонить обращение
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
export function AdminUsers({ onChanged, revision }: { onChanged: () => void; revision: number }) {
  const { user } = useAuth(),
    toast = useToast();
  const [search, setSearch] = useState(''),
    [draft, setDraft] = useState(''),
    [role, setRole] = useState(''),
    [status, setStatus] = useState(''),
    [page, setPage] = useState(1),
    [selected, setSelected] = useState<AdminUser | null>(null);
  const result = useResource(
    (signal) =>
      api<Page<AdminUser>>('/admin/users' + query({ search, role, status, page, limit: 15 }), {
        signal,
      }),
    [search, role, status, page, revision],
  );
  return (
    <>
      <Intro eyebrow="Администрирование" title="Пользователи">
        Аккаунты соискателей и работодателей, их роли и статус доступа.
      </Intro>
      <form
        className="toolbar panel"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          setSearch(draft.trim());
          setPage(1);
        }}
      >
        <Field
          label="Имя или email"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={120}
        />
        <Select
          label="Роль"
          value={role}
          onChange={(e) => {
            setRole(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Все роли</option>
          {['CANDIDATE', 'EMPLOYER', 'ADMIN'].map((r) => (
            <option key={r} value={r}>
              {roleName(r)}
            </option>
          ))}
        </Select>
        <Select
          label="Доступ"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Все аккаунты</option>
          <option value="ACTIVE">Активные</option>
          <option value="BLOCKED">Заблокированные</option>
        </Select>
        <Button type="submit" variant="dark">
          Найти
        </Button>
      </form>
      {result.loading ? (
        <Skeleton />
      ) : result.error ? (
        <ErrorPanel error={result.error} retry={result.retry} />
      ) : !result.data?.items.length ? (
        <div className="panel">
          <Empty title="Пользователей не найдено" icon="user" />
        </div>
      ) : (
        <>
          <div className="table-wrap panel">
            <table>
              <thead>
                <tr>
                  <th>Пользователь</th>
                  <th>Роль</th>
                  <th>Статус</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {result.data.items.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <strong>
                        {u.candidateProfile?.fullName || u.company?.name || 'Администратор'}
                      </strong>
                      <small>{u.email}</small>
                    </td>
                    <td>{roleName(u.role)}</td>
                    <td>
                      <Badge tone={u.status === 'ACTIVE' ? 'match' : 'mismatch'}>
                        {u.status === 'ACTIVE' ? 'Активен' : 'Заблокирован'}
                      </Badge>
                    </td>
                    <td>
                      {u.id !== user?.id ? (
                        <Button variant="ghost" onClick={() => setSelected(u)}>
                          {u.status === 'ACTIVE' ? 'Заблокировать' : 'Восстановить доступ'}
                        </Button>
                      ) : (
                        <span className="muted">Ваш аккаунт</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={page} pages={result.data.meta.pages} onChange={setPage} />
        </>
      )}
      {selected && (
        <Confirm
          title={
            selected.status === 'ACTIVE' ? 'Заблокировать пользователя?' : 'Восстановить доступ?'
          }
          danger={selected.status === 'ACTIVE'}
          onClose={() => setSelected(null)}
          onConfirm={async () => {
            await patch(`/admin/users/${selected.id}/status`, {
              status: selected.status === 'ACTIVE' ? 'BLOCKED' : 'ACTIVE',
            });
            toast('Статус пользователя обновлён');
            onChanged();
          }}
        >
          {selected.status === 'ACTIVE'
            ? `Пользователь ${selected.email} потеряет доступ к аккаунту. Его активные сеансы будут отозваны.`
            : `Пользователь ${selected.email} снова сможет войти в аккаунт.`}
        </Confirm>
      )}
    </>
  );
}
export function AdminCompanies({
  onChanged,
  revision,
}: {
  onChanged: () => void;
  revision: number;
}) {
  const toast = useToast();
  const [search, setSearch] = useState(''),
    [draft, setDraft] = useState(''),
    [status, setStatus] = useState(''),
    [verificationStatus, setVerificationStatus] = useState(''),
    [page, setPage] = useState(1),
    [selected, setSelected] = useState<AdminCompany | null>(null);
  const result = useResource(
    (signal) =>
      api<Page<AdminCompany>>(
        '/admin/companies' + query({ search, status, verificationStatus, page, limit: 15 }),
        {
          signal,
        },
      ),
    [search, status, verificationStatus, page, revision],
  );
  return (
    <>
      <Intro eyebrow="Администрирование" title="Компании сервиса">
        Профили работодателей и доступ к публикации вакансий.
      </Intro>
      <form
        className="toolbar panel"
        onSubmit={(e) => {
          e.preventDefault();
          setSearch(draft.trim());
          setPage(1);
        }}
      >
        <Field
          label="Название компании"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={120}
        />
        <Select
          label="Статус"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Все компании</option>
          <option value="ACTIVE">Активные</option>
          <option value="SUSPENDED">Приостановлены</option>
        </Select>
        <Select
          label="Верификация"
          value={verificationStatus}
          onChange={(e) => {
            setVerificationStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Все компании</option>
          <option value="NOT_SUBMITTED">Не подана</option>
          <option value="PENDING">На проверке</option>
          <option value="VERIFIED">Подтверждена</option>
          <option value="REJECTED">Отклонена</option>
        </Select>
        <Button type="submit" variant="dark">
          Найти
        </Button>
      </form>
      {result.loading ? (
        <Skeleton />
      ) : result.error ? (
        <ErrorPanel error={result.error} retry={result.retry} />
      ) : !result.data?.items.length ? (
        <div className="panel">
          <Empty title="Компаний не найдено" icon="briefcase" />
        </div>
      ) : (
        <>
          <div className="table-wrap panel">
            <table>
              <thead>
                <tr>
                  <th>Компания</th>
                  <th>Вакансии</th>
                  <th>Статус</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {result.data.items.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.name}</strong>
                      <Verified company={c} />
                      <small>
                        {c.city} · {c.owner.email}
                      </small>
                    </td>
                    <td>{c.vacancyCount}</td>
                    <td>
                      <Badge tone={c.status === 'ACTIVE' ? 'match' : 'mismatch'}>
                        {c.status === 'ACTIVE' ? 'Активна' : 'Приостановлена'}
                      </Badge>
                    </td>
                    <td>
                      <Button variant="ghost" onClick={() => setSelected(c)}>
                        {c.status === 'ACTIVE' ? 'Приостановить' : 'Возобновить'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={page} pages={result.data.meta.pages} onChange={setPage} />
        </>
      )}
      {selected && (
        <Confirm
          title={
            selected.status === 'ACTIVE' ? 'Приостановить компанию?' : 'Возобновить публикации?'
          }
          danger={selected.status === 'ACTIVE'}
          onClose={() => setSelected(null)}
          onConfirm={async () => {
            await patch(`/admin/companies/${selected.id}/status`, {
              status: selected.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
            });
            toast('Статус компании обновлён');
            onChanged();
          }}
        >
          {selected.status === 'ACTIVE'
            ? `Вакансии компании «${selected.name}» исчезнут из каталога. Создание и публикация новых объявлений будут приостановлены.`
            : `Публикации компании «${selected.name}» снова станут доступны.`}
        </Confirm>
      )}
    </>
  );
}
export function AuditPage({ revision }: { revision: number }) {
  const [page, setPage] = useState(1),
    [role, setRole] = useState(''),
    [selected, setSelected] = useState<AuditEntry | null>(null);
  const result = useResource(
    (signal) =>
      api<Page<AuditEntry>>('/admin/audit-logs' + query({ actorRole: role, page, limit: 20 }), {
        signal,
      }),
    [role, page, revision],
  );
  return (
    <>
      <Intro eyebrow="Администрирование" title="Журнал действий">
        Регистрация, изменения вакансий, решения по откликам и действия модераторов.
      </Intro>
      <div className="toolbar">
        <Select
          label="Кто выполнил действие"
          value={role}
          onChange={(e) => {
            setRole(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Все роли</option>
          {['CANDIDATE', 'EMPLOYER', 'ADMIN'].map((r) => (
            <option key={r} value={r}>
              {roleName(r)}
            </option>
          ))}
        </Select>
      </div>
      {result.loading ? (
        <Skeleton />
      ) : result.error ? (
        <ErrorPanel error={result.error} retry={result.retry} />
      ) : !result.data?.items.length ? (
        <div className="panel">
          <Empty title="Действий пока нет" icon="file" />
        </div>
      ) : (
        <>
          <div className="table-wrap panel">
            <table>
              <thead>
                <tr>
                  <th>Когда</th>
                  <th>Действие</th>
                  <th>Участник</th>
                  <th>Объект</th>
                </tr>
              </thead>
              <tbody>
                {result.data.items.map((a) => (
                  <tr key={a.id}>
                    <td className="nowrap">{date(a.createdAt, true)}</td>
                    <td>
                      <button className="text-link audit-action" onClick={() => setSelected(a)}>
                        {a.action}
                      </button>
                    </td>
                    <td>
                      {a.actor?.email || 'Система'}
                      {a.actorRole && <small>{roleName(a.actorRole)}</small>}
                    </td>
                    <td>{a.entityType}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={page} pages={result.data.meta.pages} onChange={setPage} />
        </>
      )}
      {selected && (
        <Modal title="Запись журнала" onClose={() => setSelected(null)}>
          <div className="modal-body form-stack">
            <h3>{selected.action}</h3>
            <p>{date(selected.createdAt, true)}</p>
            <p>{selected.actor?.email || 'Система'}</p>
            <p className="muted">
              {selected.entityType}
              {selected.entityId ? ` · ${selected.entityId}` : ''}
            </p>
            {selected.metadata != null && (
              <pre className="audit-metadata">{JSON.stringify(selected.metadata, null, 2)}</pre>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
