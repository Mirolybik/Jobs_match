import { ResponseTimeline } from './MatchVisuals';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { allPages, api, patch, post } from './api';
import { useAuth } from './auth';
import type { Application, Company, Slot, Vacancy } from './types';
import {
  cleanSlots,
  date,
  errorMessage,
  money,
  plural,
  scheduleError,
  vacancyLabel,
} from './utils';
import { navigate } from './router';
import {
  Alert,
  Badge,
  Button,
  Confirm,
  Empty,
  ErrorPanel,
  Field,
  Icon,
  Intro,
  ScheduleList,
  Select,
  Skeleton,
  Textarea,
  useResource,
  useToast,
} from './ui';
import { Link } from './router';
import { Verified } from './CommunityContext';
import { ScheduleEditor } from './ScheduleEditor';

export function EmployerVacancies({
  onEdit,
  onApplications,
  revision,
  onChanged,
}: {
  onEdit: (id?: string) => void;
  onApplications: (id: string) => void;
  revision: number;
  onChanged: () => void;
}) {
  const { user } = useAuth(),
    toast = useToast();
  const [filter, setFilter] = useState('ALL'),
    [closing, setClosing] = useState<Vacancy | null>(null),
    [busy, setBusy] = useState('');
  const result = useResource(
    (signal) => allPages<Vacancy>('/vacancies/mine', {}, signal),
    [user?.id, revision],
  );
  const list = (result.data || []).filter((v) => filter === 'ALL' || v.status === filter);
  async function publish(v: Vacancy) {
    setBusy(v.id);
    try {
      await post(`/vacancies/${v.id}/publish`);
      toast('Вакансия опубликована');
      onChanged();
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setBusy('');
    }
  }
  return (
    <>
      <Intro
        eyebrow="Кабинет работодателя"
        title="Мои вакансии"
        action={
          <Button onClick={() => onEdit()} disabled={user?.company?.status === 'SUSPENDED'}>
            <Icon name="plus" />
            Создать вакансию
          </Button>
        }
      >
        Публикуйте точный график. Соискатели смогут проверить совпадение до отклика.
      </Intro>
      {user?.company?.status === 'SUSPENDED' && (
        <Alert>
          Публикации вашей компании приостановлены модератором. Проверьте обращения или свяжитесь с
          администратором.
        </Alert>
      )}
      {result.data && (
        <div className="workspace-metrics" aria-label="Обзор вакансий">
          <div>
            <span>Все вакансии</span>
            <strong>{result.data.length}</strong>
          </div>
          <div>
            <span>Опубликованы</span>
            <strong>{result.data.filter((v) => v.status === 'PUBLISHED').length}</strong>
          </div>
          <div>
            <span>Черновики</span>
            <strong>{result.data.filter((v) => v.status === 'DRAFT').length}</strong>
          </div>
          <div>
            <span>Всего откликов</span>
            <strong>{result.data.reduce((sum, v) => sum + (v.applicationCount || 0), 0)}</strong>
          </div>
        </div>
      )}
      <div className="tabs-row">
        {[
          ['ALL', 'Все вакансии'],
          ['PUBLISHED', 'Опубликованные'],
          ['DRAFT', 'Черновики'],
          ['CLOSED', 'Закрытые'],
          ['REMOVED', 'Снятые'],
        ].map(([value, label]) => (
          <button
            className={`chip ${filter === value ? 'selected' : ''}`}
            key={value}
            onClick={() => setFilter(value)}
          >
            {label}
            <span>
              {result.data?.filter((v) => value === 'ALL' || v.status === value).length || 0}
            </span>
          </button>
        ))}
      </div>
      {result.loading ? (
        <Skeleton />
      ) : result.error ? (
        <ErrorPanel error={result.error} retry={result.retry} />
      ) : !list.length ? (
        <div className="panel">
          <Empty
            title="Пока нет вакансий"
            icon="briefcase"
            action={<Button onClick={() => onEdit()}>Создать вакансию</Button>}
          >
            Укажите рабочие часы, ставку и место работы. Сначала сохраним черновик.
          </Empty>
        </div>
      ) : (
        <div className="employer-grid">
          {list.map((v) => (
            <article className="panel employer-vacancy" key={v.id}>
              <div className="spread">
                <Badge tone={v.status === 'PUBLISHED' ? 'match' : 'neutral'}>
                  {vacancyLabel(v.status)}
                </Badge>
                <span className="muted">{date(v.createdAt)}</span>
              </div>
              <h3>{v.title}</h3>
              <div className="employer-pay">
                <strong>{money(v.hourlyRate)} / ч</strong>
                <span>{v.weeklyHours} ч в неделю</span>
              </div>
              <ScheduleList slots={v.schedule} />
              <p className="icon-text muted">
                <Icon name="pin" size={17} />
                {v.address}
              </p>
              <button className="application-count" onClick={() => onApplications(v.id)}>
                <Icon name="file" />
                {v.applicationCount || 0}{' '}
                {plural(v.applicationCount || 0, ['отклик', 'отклика', 'откликов'])}
                <span>Посмотреть</span>
              </button>
              <div className="button-row">
                {['DRAFT', 'PUBLISHED'].includes(v.status) && (
                  <Button variant="ghost" onClick={() => onEdit(v.id)}>
                    <Icon name="edit" size={17} />
                    Изменить
                  </Button>
                )}
                {v.status === 'DRAFT' && (
                  <Button busy={busy === v.id} onClick={() => publish(v)}>
                    Опубликовать
                  </Button>
                )}
                {['DRAFT', 'PUBLISHED'].includes(v.status) && (
                  <button className="text-link subtle" onClick={() => setClosing(v)}>
                    Закрыть
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      {closing && (
        <Confirm
          title="Закрыть вакансию?"
          onClose={() => setClosing(null)}
          onConfirm={async () => {
            await post(`/vacancies/${closing.id}/close`);
            toast('Вакансия закрыта');
            onChanged();
          }}
        >
          Новые отклики на «{closing.title}» больше не будут приходить. Существующие отклики
          сохранятся. Повторно опубликовать эту вакансию нельзя.
        </Confirm>
      )}
    </>
  );
}

export function VacancyForm({ id, onDone }: { id?: string; onDone: () => void }) {
  const { user } = useAuth();
  const result = useResource(
    (signal) => (id ? api<Vacancy>(`/vacancies/${id}`, { signal }) : Promise.resolve(null)),
    [id],
  );
  return result.loading ? (
    <Skeleton />
  ) : result.error ? (
    <ErrorPanel error={result.error} retry={result.retry} />
  ) : (
    <VacancyFormBody
      key={id || 'new'}
      vacancy={result.data}
      company={user?.company || null}
      onDone={onDone}
    />
  );
}
function VacancyFormBody({
  vacancy: v,
  company,
  onDone,
}: {
  vacancy: Vacancy | null;
  company: Company | null;
  onDone: () => void;
}) {
  const toast = useToast();
  const [id, setId] = useState(v?.id),
    [form, setForm] = useState({
      title: v?.title || '',
      description: v?.description || '',
      city: v?.city || company?.city || 'Москва',
      address: v?.address || company?.address || '',
      hourlyRate: v ? String(v.hourlyRate) : '',
      responseDeadlineHours: String(v?.responseDeadlineHours || 48),
    }),
    [slots, setSlots] = useState<Slot[]>(cleanSlots(v?.schedule || [])),
    [busy, setBusy] = useState(''),
    [error, setError] = useState('');
  const change =
    (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));
  async function save(e: FormEvent, publish = false) {
    e.preventDefault();
    const issue = scheduleError(slots, true);
    if (issue) {
      setError(issue);
      return;
    }
    setBusy(publish ? 'publish' : 'save');
    setError('');
    try {
      const body = {
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
        city: form.city.trim(),
        address: form.address.trim(),
        hourlyRate: Number(form.hourlyRate),
        responseDeadlineHours: Number(form.responseDeadlineHours),
        schedule: cleanSlots(slots),
      };
      const saved = id
        ? await patch<Vacancy>(`/vacancies/${id}`, body)
        : await post<Vacancy>('/vacancies', body);
      setId(saved.id);
      if (publish) await post(`/vacancies/${saved.id}/publish`);
      toast(
        publish
          ? 'Вакансия опубликована'
          : v?.status === 'PUBLISHED'
            ? 'Изменения сохранены'
            : 'Черновик сохранён',
      );
      onDone();
      navigate('/employer');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy('');
    }
  }
  const locked = v && ['CLOSED', 'REMOVED'].includes(v.status);
  return (
    <>
      <Intro
        eyebrow="Кабинет работодателя"
        title={v ? 'Редактирование вакансии' : 'Какие часы нужно закрыть?'}
      >
        Чем точнее условия, тем проще найти подходящего человека.
      </Intro>
      {locked ? (
        <Alert>
          Эта вакансия закрыта или снята. Создайте новую вакансию для дальнейшего поиска.
        </Alert>
      ) : (
        <form className="vacancy-editor" onSubmit={(e) => save(e, false)}>
          <div className="stack">
            <section className="panel form-stack">
              <h2>О работе</h2>
              <Field
                label="Название вакансии"
                value={form.title}
                onChange={change('title')}
                required
                minLength={2}
                maxLength={160}
                placeholder="Например, бариста по вечерам"
              />
              <Textarea
                label="Задачи и условия"
                value={form.description}
                onChange={change('description')}
                required
                minLength={10}
                maxLength={5000}
                rows={5}
                placeholder="Что нужно делать, какой опыт пригодится, что вы предлагаете"
              />
              <div className="form-grid">
                <Field
                  label="Город"
                  value={form.city}
                  onChange={change('city')}
                  required
                  minLength={2}
                  maxLength={120}
                />
                <Field
                  label="Адрес работы"
                  value={form.address}
                  onChange={change('address')}
                  required
                  minLength={3}
                  maxLength={250}
                />
              </div>
            </section>
            <section className="panel">
              <h2>Рабочие часы на неделю</h2>
              <p className="muted">
                Укажите все обязательные интервалы. Соискателю должны подходить каждый день и час.
              </p>
              <ScheduleEditor slots={slots} onChange={setSlots} emptyLabel="Нет рабочих часов" />
            </section>
          </div>
          <aside className="stack">
            <section className="panel form-stack">
              <h3>Ставка и ответ</h3>
              <Field
                label="Ставка, ₽ за час"
                type="number"
                required
                min={1}
                max={1000000}
                step="0.01"
                value={form.hourlyRate}
                onChange={change('hourlyRate')}
                placeholder="400"
              />
              <Field
                label="Ответить в течение, часов"
                type="number"
                required
                min={1}
                max={720}
                step={1}
                value={form.responseDeadlineHours}
                onChange={change('responseDeadlineHours')}
              />
              <p className="muted">
                Срок отсчитываем от каждого отклика. Соискатель увидит, если время ответа истечёт.
              </p>
            </section>
            <section className="panel snapshot-explanation">
              <Icon name="shield" size={28} />
              <h3>Условия сохранятся</h3>
              <p>Ставка, адрес и график останутся в каждом отклике на момент его отправки.</p>
            </section>
            {error && <Alert>{error}</Alert>}
            <div className="form-stack">
              <Button
                type="submit"
                variant={v?.status === 'PUBLISHED' ? 'primary' : 'ghost'}
                busy={busy === 'save'}
                disabled={!!busy && busy !== 'save'}
              >
                {v?.status === 'PUBLISHED' ? 'Сохранить изменения' : 'Сохранить черновик'}
              </Button>
              {v?.status !== 'PUBLISHED' && (
                <Button
                  type="button"
                  busy={busy === 'publish'}
                  disabled={!!busy && busy !== 'publish'}
                  onClick={(e) => {
                    const formElement = e.currentTarget.closest('form');
                    if (formElement?.reportValidity()) save(e, true);
                  }}
                >
                  Опубликовать
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                disabled={!!busy}
                onClick={() => navigate('/employer')}
              >
                Отмена
              </Button>
            </div>
          </aside>
        </form>
      )}
    </>
  );
}

export function EmployerApplications({
  vacancyId = '',
  onOpen,
  revision,
}: {
  vacancyId?: string;
  onOpen: (id: string) => void;
  revision: number;
}) {
  const { user } = useAuth();
  const [selected, setSelected] = useState(vacancyId),
    [filter, setFilter] = useState('ALL');
  const vacancies = useResource(
    (signal) => allPages<Vacancy>('/vacancies/mine', {}, signal),
    [user?.id, revision],
  );
  const applications = useResource(
    (signal) =>
      selected
        ? allPages<Application>(
            `/vacancies/${selected}/applications`,
            { status: filter === 'ALL' ? '' : filter },
            signal,
          )
        : allPages<Application>(
            '/applications/inbox',
            { status: filter === 'ALL' ? '' : filter },
            signal,
          ),
    [selected, filter, user?.id, revision],
  );
  const rows = (applications.data || []).filter((a) => filter === 'ALL' || a.status === filter);
  return (
    <>
      <Intro eyebrow="Кабинет работодателя" title="Люди, которым подходит ваш график">
        Посмотрите свободные часы, контакты и примите решение по отклику.
      </Intro>
      <div className="toolbar panel">
        <Select label="Вакансия" value={selected} onChange={(e) => setSelected(e.target.value)}>
          <option value="">Все мои вакансии</option>
          {vacancies.data?.map((v) => (
            <option key={v.id} value={v.id}>
              {v.title}
            </option>
          ))}
        </Select>
        <Select label="Статус" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="ALL">Все отклики</option>
          <option value="PENDING">Ожидают решения</option>
          <option value="INVITED">Приглашения</option>
          <option value="COMPLETED">Работа выполнена</option>
          <option value="REJECTED">Отказы</option>
          <option value="WITHDRAWN">Отозваны</option>
        </Select>
      </div>
      {applications.loading ? (
        <Skeleton />
      ) : applications.error ? (
        <ErrorPanel error={applications.error} retry={applications.retry} />
      ) : !rows.length ? (
        <div className="panel">
          <Empty title="Откликов пока нет" icon="user">
            Когда соискатель откликнется на вашу вакансию, здесь появятся его анкета и график.
          </Empty>
        </div>
      ) : (
        <div className="application-list">
          {rows.map((a) => (
            <article className="panel application-row" key={a.id}>
              <div className="application-main">
                <span className="company-name">{a.vacancy.title}</span>
                <button className="title-button" onClick={() => onOpen(a.id)}>
                  <h3>{a.candidate?.fullName || 'Соискатель'}</h3>
                </button>
                <span className="muted">
                  {a.candidate?.city} · {date(a.createdAt)}
                </span>
              </div>
              <div className="application-conditions">
                <strong>{money(a.snapshot.hourlyRate)} / ч</strong>
                {a.match && (
                  <Badge tone={a.match.matched ? 'match' : 'mismatch'}>
                    {a.match.matched ? 'График совпадает' : 'Есть расхождение'}
                  </Badge>
                )}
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
                {a.responseOverdue && <span className="overdue">Срок ответа истёк</span>}
              </div>
              <ResponseTimeline application={a} />
              <Button variant={a.canDecide ? 'primary' : 'ghost'} onClick={() => onOpen(a.id)}>
                {a.canDecide ? 'Рассмотреть' : 'Открыть'}
              </Button>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
export function CompanyPage() {
  const { user, reload } = useAuth(),
    toast = useToast();
  const c = user!.company;
  const [form, setForm] = useState({
      name: c?.name || '',
      city: c?.city || 'Москва',
      address: c?.address || '',
      description: c?.description || '',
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
      if (c)
        await patch('/companies/me', {
          ...form,
          description: form.description.trim() || null,
        });
      else
        await post('/companies', {
          ...form,
          ...(form.description ? {} : { description: undefined }),
        });
      await reload();
      toast('Профиль компании сохранён');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Intro eyebrow="Кабинет работодателя" title="Расскажите о своей компании">
        Эту информацию увидят соискатели в ваших вакансиях.
      </Intro>
      <div className="profile-layout">
        <form className="panel form-stack" onSubmit={save}>
          <h2>Профиль компании</h2>
          <Field
            label="Название"
            value={form.name}
            onChange={change('name')}
            required
            minLength={2}
            maxLength={160}
          />
          <div className="form-grid">
            <Field
              label="Город"
              value={form.city}
              onChange={change('city')}
              required
              minLength={2}
              maxLength={120}
            />
            <Field
              label="Адрес"
              value={form.address}
              onChange={change('address')}
              required
              minLength={3}
              maxLength={250}
            />
          </div>
          <Textarea
            label="О компании"
            value={form.description}
            onChange={change('description')}
            rows={5}
            maxLength={2000}
          />
          {error && <Alert>{error}</Alert>}
          <Button type="submit" busy={busy}>
            Сохранить компанию
          </Button>
        </form>
        <aside className="panel">
          <div className="section-label">
            <Icon name="briefcase" />
            <h3>Аккаунт работодателя</h3>
          </div>
          <p>{user!.email}</p>
          {c && <Verified company={c} />}
          <Link className="button button-ghost" to="/verification">
            Верификация компании
          </Link>
          <Link className="text-link" to="/reviews">
            Отзывы о компании ↗
          </Link>
          <Badge tone={c?.status === 'SUSPENDED' ? 'mismatch' : 'match'}>
            {c?.status === 'SUSPENDED' ? 'Публикации приостановлены' : 'Компания активна'}
          </Badge>
          <p className="muted">
            Ваши объявления и полученные отклики доступны только вашему аккаунту и модератору.
          </p>
        </aside>
      </div>
    </>
  );
}
