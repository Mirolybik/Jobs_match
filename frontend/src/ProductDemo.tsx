import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Icon } from './ui';

const days = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const candidateSteps = ['Ваш график', 'Подбор', 'Вакансия', 'Отклик', 'Условия сохранены'];
const employerSteps = ['Вакансия', 'Публикация', 'Соискатели', 'Решение', 'Приглашение'];
export function ProductDemo({
  onAuth,
}: {
  onAuth: (mode: 'register' | 'employer-register') => void;
}) {
  const [role, setRole] = useState<'candidate' | 'employer'>('candidate'),
    [step, setStep] = useState(0),
    [playing, setPlaying] = useState(true),
    [visible, setVisible] = useState(false),
    [selected, setSelected] = useState([1, 3]);
  const ref = useRef<HTMLElement>(null),
    reduced = useReducedMotion();
  const employer = role === 'employer',
    labels = employer ? employerSteps : candidateSteps;
  const workDays = employer ? selected : [1, 3],
    availableDays = employer ? [1, 3] : selected;
  const matched = workDays.length > 0 && workDays.every((day) => availableDays.includes(day));
  const workLabel = workDays.map((i) => days[i]).join(', ') || 'Дни не указаны';
  const availableLabel = availableDays.map((i) => days[i]).join(', ') || 'Не указано';
  const weeklyHours = workDays.length * 4,
    weeklyPay = (weeklyHours * 400).toLocaleString('ru-RU');
  const [cursor, setCursor] = useState({ left: 0, top: 0 });
  useLayoutEffect(() => {
    const stage = ref.current?.querySelector<HTMLElement>('.demo-stage');
    if (!stage) return;
    const update = () => {
      const button = stage.querySelector<HTMLElement>('.demo-primary, .demo-back');
      if (!button) return;
      const box = stage.getBoundingClientRect(),
        target = button.getBoundingClientRect();
      setCursor({
        left: target.left - box.left + target.width * 0.6,
        top: target.top - box.top + target.height * 0.55,
      });
    };
    const frame = requestAnimationFrame(update),
      observer = new ResizeObserver(update);
    observer.observe(stage);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [step, role, selected]);
  useEffect(() => {
    const observer = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), {
      threshold: 0.25,
    });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!playing || reduced || !visible) return;
    const timer = setTimeout(() => {
      setStep((s) => (s + 1) % 5);
      setSelected([1, 3]);
    }, 3200);
    return () => clearTimeout(timer);
  }, [playing, reduced, visible, step, role]);
  const choose = (n: number) => {
    setPlaying(false);
    setStep(n);
  };
  const next = () => choose(Math.min(step + 1, 4));
  const setAudience = (r: typeof role) => {
    setRole(r);
    setStep(0);
    setSelected([1, 3]);
  };
  return (
    <section className="product-section live-product-demo" id="product-demo" ref={ref}>
      <div className="demo-section-heading">
        <div>
          <span className="eyebrow">ПОСМОТРИТЕ JOBSMATCH В ДЕЙСТВИИ</span>
          <h2>
            От «когда могу»
            <br />
            до <span className="ink-underline">«нам подходит»</span>
          </h2>
        </div>
        <p>
          Пройдите короткий сценарий сами или посмотрите, как это работает. Два кабинета — один
          понятный процесс
        </p>
      </div>
      <div className="demo-controls">
        <div className="demo-role-tabs" role="group" aria-label="Роль в демонстрации">
          <button aria-pressed={!employer} onClick={() => setAudience('candidate')}>
            <Icon name="user" size={18} />
            Ищу работу
          </button>
          <button aria-pressed={employer} onClick={() => setAudience('employer')}>
            <Icon name="briefcase" size={18} />
            Нанимаю
          </button>
        </div>
        <button
          className="demo-play"
          aria-pressed={playing && !reduced}
          onClick={() => setPlaying((p) => !p)}
          disabled={!!reduced}
        >
          {reduced
            ? 'Автопоказ отключён'
            : playing
              ? 'Ⅱ Приостановить'
              : '▷ Смотреть автоматически'}
        </button>
      </div>
      <div className="demo-browser">
        <div className="demo-browser-top">
          <span className="browser-dots">
            <i />
            <i />
            <i />
          </span>
          <span>JobsMatch / {employer ? 'Кабинет работодателя' : 'Кабинет соискателя'}</span>
          <span className="demo-label">Интерактивный пример</span>
        </div>
        <div className="demo-app-layout">
          <aside className="demo-app-sidebar">
            <img src="/assets/logo.svg" alt="JobsMatch" />
            <div className="demo-account">
              <span>{employer ? 'Р' : 'А'}</span>
              <div>
                <strong>{employer ? 'Кофейня «Ритм»' : 'Анна'}</strong>
                <small>{employer ? 'Компания' : 'Соискатель'}</small>
              </div>
            </div>
            {[
              [employer ? 'file' : 'calendar', employer ? 'Мои вакансии' : 'Мой график'],
              [employer ? 'user' : 'search', employer ? 'Отклики' : 'Вакансии'],
              ['shield', 'Мои отклики'],
            ]
              .slice(0, employer ? 2 : 3)
              .map(([icon, label], i) => (
                <button
                  className={
                    (employer ? (step <= 1 ? 0 : 1) : step === 0 ? 0 : step <= 2 ? 1 : 2) === i
                      ? 'active'
                      : ''
                  }
                  key={label}
                  onClick={() => choose(i === 0 ? 0 : i === 1 ? (employer ? 2 : 1) : 4)}
                >
                  <Icon name={icon} size={18} />
                  {label}
                </button>
              ))}
            <span className="demo-sidebar-foot">Работа под ваш график</span>
          </aside>
          <div className="demo-stage">
            <div className="demo-stage-heading">
              <span className="eyebrow">
                {employer ? 'КАБИНЕТ РАБОТОДАТЕЛЯ' : 'ВАШ ЛИЧНЫЙ КАБИНЕТ'}
              </span>
              <span className="demo-stage-counter">0{step + 1} / 05</span>
            </div>
            <motion.div
              key={`${role}-${step}`}
              initial={reduced ? false : { opacity: 0, y: 9 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="demo-screen"
            >
              {step === 0 ? (
                <>
                  <h3>{employer ? 'Кого ищет ваша смена?' : 'Когда вам удобно работать?'}</h3>
                  <p>
                    {employer
                      ? 'Бариста · 400 ₽/ч · Москва'
                      : 'Выберите свободные дни. Один раз — для всех вакансий'}
                  </p>
                  <div className="demo-week">
                    {days.map((day, i) => (
                      <button
                        key={day}
                        aria-pressed={selected.includes(i)}
                        onClick={() => {
                          setPlaying(false);
                          setSelected((s) =>
                            s.includes(i) ? s.filter((n) => n !== i) : [...s, i],
                          );
                        }}
                      >
                        {day}
                        <span>{selected.includes(i) ? '✓' : '+'}</span>
                      </button>
                    ))}
                  </div>
                  <div className="demo-hours">
                    <Icon name="clock" />
                    <div>
                      <strong>18:00 — 22:00</strong>
                      <span>
                        {employer ? 'Рабочие часы' : 'Свободное время'} ·{' '}
                        {selected.map((i) => days[i]).join(', ') || 'выберите дни'}
                      </span>
                    </div>
                    <span className="demo-mini-badge">Каждую неделю</span>
                  </div>
                  <div className="demo-bottom-row">
                    <span>
                      <Icon name="shield" size={16} />
                      {employer ? 'Условия видны до отклика' : 'График сохраняется в профиле'}
                    </span>
                    <button className="demo-primary" onClick={next}>
                      {employer ? 'Сохранить вакансию' : 'Сохранить график'} ↗
                    </button>
                  </div>
                </>
              ) : step === 1 ? (
                <>
                  <h3>{employer ? 'Вакансия готова к публикации' : 'Работа под ваше время'}</h3>
                  <p>
                    {employer
                      ? 'Проверьте часы и оплату — соискатели увидят эти условия'
                      : 'Причина подбора видна сразу. Без уточнений в переписке'}
                  </p>
                  <div className="demo-vacancy">
                    <div className="demo-company">
                      <span className="demo-company-mark">Р</span>
                      <div>
                        <strong>Кофейня «Ритм»</strong>
                        <small>Москва · ул. Тверская, 12</small>
                      </div>
                      <span className={`demo-mini-badge ${matched ? '' : 'warning'}`}>
                        <Icon name={matched ? 'check' : 'info'} size={14} />
                        {employer ? 'Черновик' : matched ? 'График подходит' : 'Есть расхождение'}
                      </span>
                    </div>
                    <h4>Бариста</h4>
                    <div className="demo-rate">
                      400 ₽<span>/ час</span>
                    </div>
                    <div className="demo-job-facts">
                      <span>
                        <Icon name="calendar" size={16} />
                        {workLabel} · 18:00–22:00
                      </span>
                      <span>{weeklyHours} ч / неделю</span>
                      <strong>≈ {weeklyPay} ₽ / нед.</strong>
                    </div>
                    <div className="demo-reason">
                      <Icon name={matched ? 'check' : 'info'} size={17} />
                      {employer
                        ? 'Плановый срок ответа — 48 часов'
                        : matched
                          ? 'Все часы вакансии входят в ваш график'
                          : 'Для совпадения нужны оба дня: вторник и четверг'}
                    </div>
                    <button className="demo-primary" onClick={next}>
                      {employer ? 'Опубликовать вакансию' : 'Подробнее о вакансии'} ↗
                    </button>
                  </div>
                </>
              ) : step === 2 ? (
                <>
                  <h3>
                    {employer ? 'Анна откликнулась на вакансию' : 'Посмотрите, как совпали часы'}
                  </h3>
                  <p>
                    {employer
                      ? 'Свободные часы соискателя совпадают с вашей сменой'
                      : 'Все обязательные часы должны входить в ваше время'}
                  </p>
                  <div className="demo-comparison">
                    <div>
                      <span>{employer ? 'Часы Анны' : 'Ваше время'}</span>
                      <strong>{availableLabel} · 18:00–22:00</strong>
                      <i className="demo-timebar available" />
                    </div>
                    <div>
                      <span>Рабочие часы</span>
                      <strong>{workLabel} · 18:00–22:00</strong>
                      <i className="demo-timebar required" />
                    </div>
                  </div>
                  <div className="demo-inline-note">
                    <Icon name={matched ? 'check' : 'info'} />
                    <span>
                      {matched ? 'Совпадение по всем часам' : 'Графики расходятся'}
                      <small>
                        {employer
                          ? 'Анкета и контакты доступны в отклике'
                          : `400 ₽/ч · около ${weeklyPay} ₽ за неделю`}
                      </small>
                    </span>
                  </div>
                  <div className="demo-bottom-row">
                    <span>Плановый ответ · 48 ч</span>
                    <button
                      className="demo-primary"
                      onClick={matched || employer ? next : () => choose(0)}
                    >
                      {employer
                        ? 'Рассмотреть отклик'
                        : matched
                          ? 'Откликнуться'
                          : 'Изменить график'}{' '}
                      ↗
                    </button>
                  </div>
                </>
              ) : step === 3 ? (
                <>
                  <h3>{employer ? 'Осталось принять решение' : 'Всё верно? Отправляем отклик'}</h3>
                  <p>
                    {employer
                      ? 'Приглашение появится в кабинете соискателя'
                      : 'Эти условия останутся в вашем отклике после отправки'}
                  </p>
                  <div className="demo-condition-grid">
                    {[
                      ['Ставка', '400 ₽/ч'],
                      ['График', `${workLabel} · 18–22`],
                      ['Место', 'Тверская, 12'],
                      ['Срок ответа', '48 часов'],
                    ].map(([title, value]) => (
                      <div key={title}>
                        <span>{title}</span>
                        <strong>{value}</strong>
                      </div>
                    ))}
                  </div>
                  <div className="demo-inline-note">
                    <Icon name="shield" />
                    <span>
                      {employer ? 'Анна · график совпадает' : 'Сохраним условия на момент отправки'}
                      <small>Ставка, часы, адрес и плановый срок ответа</small>
                    </span>
                  </div>
                  <div className="demo-bottom-row">
                    <button className="demo-back" onClick={() => choose(2)}>
                      Назад
                    </button>
                    <button className="demo-primary" onClick={next}>
                      {employer ? 'Пригласить Анну' : 'Подтвердить и отправить'} ↗
                    </button>
                  </div>
                </>
              ) : (
                <div className="demo-success">
                  <span className="demo-success-icon">
                    <Icon name="check" size={32} />
                  </span>
                  <h3>{employer ? 'Приглашение отправлено' : 'Ваш отклик отправлен'}</h3>
                  <p>
                    {employer
                      ? 'Соискатель увидит решение и его историю в кабинете'
                      : 'Условия сохранены. Ответ компании появится в вашем кабинете'}
                  </p>
                  <div className="demo-success-receipt">
                    <Icon name="shield" />
                    <div>
                      <strong>Бариста · 400 ₽/ч</strong>
                      <small>{workLabel} · 18:00–22:00 · Тверская, 12</small>
                    </div>
                    <span>{employer ? 'Приглашение' : 'Ожидает ответа'}</span>
                  </div>
                  <button className="demo-back" onClick={() => choose(0)}>
                    ↻ Посмотреть ещё раз
                  </button>
                </div>
              )}
            </motion.div>
            {playing && !reduced && visible && (
              <motion.div
                className="demo-auto-cursor"
                aria-hidden="true"
                animate={cursor}
                transition={{ duration: 0.8, ease: 'easeInOut' }}
              >
                <svg width="27" height="32" viewBox="0 0 27 32">
                  <path d="m3 2 20 16-10 1-4 10Z" fill="#172315" stroke="white" strokeWidth="2" />
                </svg>
                <span>Показываем сценарий</span>
                <i key={`${role}-${step}`} />
              </motion.div>
            )}
          </div>
        </div>
        <div className="demo-progress" aria-label="Шаги демонстрации">
          {labels.map((label, i) => (
            <button
              key={label}
              aria-current={step === i ? 'step' : undefined}
              onClick={() => choose(i)}
            >
              <span>0{i + 1}</span>
              {label}
              <i className={step === i && playing && !reduced && visible ? 'is-progressing' : ''} />
            </button>
          ))}
        </div>
      </div>
      <div className="demo-after">
        <span>
          <Icon name="info" size={16} />
          Пример интерфейса. Данные в демонстрации учебные
        </span>
        <button
          className="text-link"
          onClick={() => onAuth(employer ? 'employer-register' : 'register')}
        >
          Попробовать в своём кабинете ↗
        </button>
      </div>
    </section>
  );
}
