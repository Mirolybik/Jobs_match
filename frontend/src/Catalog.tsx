import { useState } from 'react';
import type { FormEvent } from 'react';
import { api, allPages, query } from './api';
import { useAuth } from './auth';
import type { Application, Page, Vacancy } from './types';
import { initials, money, plural, SHORT_DAYS } from './utils';
import { Link } from './router';
import { matchSummary } from './MatchVisuals';
import { FavoriteButton, Verified, useCommunity } from './CommunityContext';
import { RevealGroup } from './MotionDesign';
import {
  Badge,
  Button,
  Empty,
  ErrorPanel,
  Icon,
  Pager,
  ScheduleList,
  Select,
  Skeleton,
  useResource,
} from './ui';

export function CompanyMark({ name, large = false }: { name: string; large?: boolean }) {
  let hash = 0;
  for (const letter of name) hash = (hash + letter.charCodeAt(0)) % 5;
  return (
    <div
      className={`company-mark company-color-${hash} ${large ? 'large' : ''}`}
      aria-hidden="true"
    >
      {initials(name.replace('Кофейня', '').replace('«', '').replace('»', ''))}
    </div>
  );
}
export function MatchBadge({ vacancy }: { vacancy: Vacancy }) {
  if (!vacancy.match) return null;
  const status = vacancy.match.status;
  return (
    <Badge tone={status === 'MATCHED' ? 'match' : status === 'MISMATCHED' ? 'mismatch' : 'neutral'}>
      <Icon
        name={status === 'MATCHED' ? 'check' : status === 'MISMATCHED' ? 'clock' : 'calendar'}
        size={15}
      />
      {status === 'MATCHED'
        ? 'График подходит'
        : status === 'MISMATCHED'
          ? 'Есть расхождение'
          : 'Нужен ваш график'}
    </Badge>
  );
}
export function VacancyCard({
  vacancy: v,
  onOpen,
  applied = false,
}: {
  vacancy: Vacancy;
  onOpen: () => void;
  applied?: boolean;
}) {
  const { user } = useAuth();
  return (
    <article
      className="vacancy-card"
      onPointerMove={(event) => {
        if (event.pointerType !== 'mouse') return;
        const box = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty('--spot-x', `${event.clientX - box.left}px`);
        event.currentTarget.style.setProperty('--spot-y', `${event.clientY - box.top}px`);
      }}
    >
      <div className="card-top">
        <CompanyMark name={v.company.name} />
        <span className="company-name">
          {v.company.name}
          <Verified company={v.company} />
        </span>
        <span className="card-city">
          <Icon name="pin" size={15} />
          {v.city}
        </span>
      </div>
      {user?.role === 'CANDIDATE' && <FavoriteButton id={v.id} />}
      {v.status !== 'PUBLISHED' && <Badge tone="neutral">Вакансия закрыта или снята</Badge>}
      <button className="title-button" onClick={onOpen} disabled={v.status !== 'PUBLISHED'}>
        <h3>{v.title}</h3>
      </button>
      <div className="card-rate">
        {money(v.hourlyRate)}
        <span>/ час</span>
      </div>
      <div className="card-schedule">
        <Icon name="calendar" />
        <ScheduleList slots={v.schedule} />
      </div>
      <div className="card-week-pay">
        <span>{v.weeklyHours} ч в неделю</span>
        <strong>≈ {money(v.estimatedWeeklyPay)}</strong>
      </div>
      <div className="card-address">
        <Icon name="pin" size={16} />
        <span>{v.address}</span>
      </div>
      {v.match && (
        <div className={`card-match-explanation ${v.match.matched ? 'positive' : ''}`}>
          <Icon name={v.match.matched ? 'check' : 'info'} size={17} />
          <span>
            {matchSummary(v.match)}
            {v.match.warnings.map((w) => (
              <small key={w}>{w}</small>
            ))}
          </span>
        </div>
      )}
      <div className="card-bottom">
        <div>
          {applied ? (
            <Badge tone="neutral">
              <Icon name="check" size={15} />
              Отклик отправлен
            </Badge>
          ) : (
            <MatchBadge vacancy={v} />
          )}
        </div>
        <Button variant="dark" onClick={onOpen} disabled={v.status !== 'PUBLISHED'}>
          {v.status === 'PUBLISHED' ? 'Подробнее' : 'Недоступна'}
        </Button>
      </div>
    </article>
  );
}

export function Catalog({
  onOpen,
  onAuth,
  revision,
}: {
  onOpen: (id: string) => void;
  onAuth: () => void;
  revision: number;
}) {
  const { user } = useAuth();
  const { favoritesError, retryFavorites } = useCommunity();
  const profile = user?.candidateProfile;
  const [input, setInput] = useState(''),
    [search, setSearch] = useState(''),
    [city, setCity] = useState(''),
    [cityDraft, setCityDraft] = useState('');
  const [minRate, setMinRate] = useState(''),
    [day, setDay] = useState(''),
    [onlyMatching, setOnlyMatching] = useState(false),
    [page, setPage] = useState(1);
  const candidate = user?.role === 'CANDIDATE';
  const result = useResource(
    (signal) =>
      api<Page<Vacancy>>(
        '/vacancies' +
          query({
            search,
            city,
            minHourlyRate: minRate,
            dayOfWeek: day,
            onlyMatching: candidate && onlyMatching,
            page,
            limit: 8,
          }),
        { signal },
      ),
    [search, city, minRate, day, onlyMatching, page, user?.id, revision],
  );
  const applications = useResource(
    (signal) =>
      candidate ? allPages<Application>('/applications/me', {}, signal) : Promise.resolve([]),
    [user?.id, revision],
  );
  const applied = new Set(applications.data?.map((a) => a.vacancy.id));
  function filter(fn: () => void) {
    fn();
    setPage(1);
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    filter(() => {
      setSearch(input.trim());
      setCity(cityDraft.trim());
    });
    document
      .getElementById('catalog-results')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  const reset = () => {
    setInput('');
    setSearch('');
    setCity('');
    setCityDraft('');
    setMinRate('');
    setDay('');
    setOnlyMatching(false);
    setPage(1);
  };
  return (
    <>
      <section className="catalog-hero catalog-hero--workspace">
        <div className="hero-copy">
          <span className="eyebrow">Подбор под ваш график</span>
          <h1>Вакансии в ваше свободное время</h1>
          <p>
            Укажите, когда вы свободны. JobsMatch покажет вакансии, которые вписываются в ваш график
            — с часами и ставкой до отклика.
          </p>
          <form className="search-bar hero-search" onSubmit={submit} role="search">
            <div className="search-field">
              <Icon name="search" size={21} />
              <input
                aria-label="Должность или компания"
                placeholder="Должность или компания"
                value={input}
                maxLength={120}
                onChange={(e) => setInput(e.target.value)}
              />
            </div>
            <div className="city-field">
              <Icon name="pin" size={19} />
              <input
                aria-label="Город поиска"
                placeholder="Любой город"
                value={cityDraft}
                maxLength={120}
                onChange={(e) => setCityDraft(e.target.value)}
              />
            </div>
            <Button type="submit">
              Найти работу <span aria-hidden="true">↗</span>
            </Button>
          </form>
        </div>
      </section>
      {favoritesError ? (
        <div className="alert alert-error">
          <span>Избранное недоступно. </span>
          <button className="text-link" onClick={retryFavorites}>
            Повторить
          </button>
        </div>
      ) : null}
      <section className="catalog-section" id="catalog-results">
        <div className="catalog-heading">
          <div>
            <h2>Найденные вакансии</h2>
            <p>
              {result.data
                ? `${result.data.meta.total} ${plural(result.data.meta.total, ['вакансия', 'вакансии', 'вакансий'])} ${onlyMatching ? 'по вашему графику' : 'в каталоге'}`
                : 'Ищем подходящие предложения'}
            </p>
          </div>
          {(search || city || day || minRate || onlyMatching) && (
            <Button variant="ghost" onClick={reset}>
              Сбросить фильтры
            </Button>
          )}
        </div>
        <div className="catalog-layout">
          <aside className="catalog-sidebar">
            <div className="panel availability-summary">
              <div className="section-label">
                <Icon name="calendar" />
                <h3>Ваше время</h3>
              </div>
              {candidate ? (
                <>
                  <p className="muted">
                    {profile?.availability.length
                      ? 'Сверяем вакансии с этим графиком.'
                      : 'Добавьте свободные часы — покажем совпадения.'}
                  </p>
                  <ScheduleList slots={profile?.availability || []} />
                  <Link to="/schedule" className="button button-primary full-width">
                    {profile?.availability.length ? 'Изменить график' : 'Заполнить график'}
                  </Link>
                </>
              ) : (
                <>
                  <p>
                    Выберите свободные часы один раз. Мы сравним с ними рабочий график вакансий.
                  </p>
                  <div className="week-preview">
                    {SHORT_DAYS.map((d, i) => (
                      <span key={d} className={[1, 3, 5].includes(i) ? 'highlight' : ''}>
                        {d}
                      </span>
                    ))}
                  </div>
                  <Button className="full-width" onClick={onAuth}>
                    Создать свой график
                  </Button>
                </>
              )}
            </div>
            <div className="panel filter-panel">
              <div className="section-label">
                <Icon name="filter" />
                <h3>Условия</h3>
              </div>
              <label className="field">
                <span>Ставка от, ₽ в час</span>
                <input
                  type="number"
                  min="0"
                  max="1000000"
                  step="1"
                  value={minRate}
                  placeholder="Любая"
                  onChange={(e) => filter(() => setMinRate(e.target.value))}
                />
              </label>
              <Select
                label="День недели"
                value={day}
                onChange={(e) => filter(() => setDay(e.target.value))}
              >
                <option value="">Любой день</option>
                {SHORT_DAYS.map((d, i) => (
                  <option value={i + 1} key={d}>
                    {d}
                  </option>
                ))}
              </Select>
            </div>
            <div className="sidebar-note">
              <Icon name="shield" size={22} />
              <p>
                <strong>Условия останутся с вами</strong>Часы, адрес и ставка сохраняются в вашем
                отклике.
              </p>
            </div>
          </aside>
          <div className="catalog-content">
            <div className="results-toolbar">
              <div className="segmented results-tabs">
                <button
                  className={!onlyMatching ? 'active' : ''}
                  onClick={() => filter(() => setOnlyMatching(false))}
                >
                  Все вакансии
                </button>
                <button
                  className={onlyMatching ? 'active' : ''}
                  onClick={() => (candidate ? filter(() => setOnlyMatching(true)) : onAuth())}
                >
                  <Icon name="check" size={16} />
                  Под мой график
                </button>
              </div>
              <span className="sort-label">Сначала новые</span>
            </div>
            {result.loading ? (
              <Skeleton count={4} />
            ) : result.error ? (
              <ErrorPanel error={result.error} retry={result.retry} />
            ) : !result.data?.items.length ? (
              <div className="panel">
                <Empty
                  title="Пока ничего не нашлось"
                  action={
                    <Button variant="dark" onClick={reset}>
                      Показать все вакансии
                    </Button>
                  }
                >
                  Попробуйте снизить ставку или изменить условия поиска.
                  {onlyMatching ? ' Можно также расширить доступные часы в своём графике.' : ''}
                </Empty>
              </div>
            ) : (
              <>
                <RevealGroup className="vacancy-grid">
                  {result.data.items.map((v) => (
                    <VacancyCard
                      key={v.id}
                      vacancy={v}
                      onOpen={() => onOpen(v.id)}
                      applied={applied.has(v.id)}
                    />
                  ))}
                </RevealGroup>
                <Pager page={page} pages={result.data.meta.pages} onChange={setPage} />
              </>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
