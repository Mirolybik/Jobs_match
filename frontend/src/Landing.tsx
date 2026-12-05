import type { PointerEvent } from 'react';
import { Button, Icon } from './ui';
import { RevealGroup } from './MotionDesign';
import { WeekTimeline } from './MatchVisuals';
import { PeopleMatch } from './LandingEffects';
import { ProductDemo } from './ProductDemo';
import type { Slot } from './types';
const example: Slot[] = [
  { dayOfWeek: 2, start: '18:00', end: '22:00' },
  { dayOfWeek: 4, start: '18:00', end: '22:00' },
  { dayOfWeek: 6, start: '10:00', end: '18:00' },
];
export const productLinks = [
  ['/#how-it-works', 'Как работает'],
  ['/#for-candidates', 'Соискателям'],
  ['/#for-employers', 'Работодателям'],
  ['/#product-demo', 'Интерфейс'],
  ['/#advantages', 'Преимущества'],
  ['/#faq', 'Вопросы'],
];
export function Landing({ onAuth }: { onAuth: (mode: 'register' | 'employer-register') => void }) {
  const spotlight = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const card = (e.target as Element).closest<HTMLElement>(
      '.product-step,.advantage-card,.example-panel',
    );
    if (card) {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--glow-x', `${e.clientX - r.left}px`);
      card.style.setProperty('--glow-y', `${e.clientY - r.top}px`);
    }
  };
  return (
    <div className="landing-page" onPointerMove={spotlight}>
      <section className="catalog-hero landing-hero">
        <div className="hero-copy">
          <span className="hero-tag">
            <span className="tiny-link" />
            JOBSMATCH / ВРЕМЯ СОЕДИНЯЕТ
          </span>
          <h1>
            Работа, которая <span className="lime-highlight">совпадает</span> с вашей жизнью
          </h1>
          <p>
            Учёба, дела, выходные — у вас уже есть планы. Найдите работу с часами, которые в них
            впишутся
          </p>
          <div className="landing-actions">
            <Button onClick={() => onAuth('register')}>Найти свою работу ↗</Button>
            <a className="button button-ghost" href="#for-employers">
              Я работодатель
            </a>
          </div>
          <div className="hero-proof">
            <Icon name="check" size={17} />
            График, ставка и срок ответа — до отклика
          </div>
        </div>
        <div className="hero-visual">
          <PeopleMatch />
        </div>
      </section>
      <div className="product-ribbon">
        <span>01 / Ваше свободное время</span>
        <span>02 / Подходящая вакансия</span>
        <span>03 / Понятный ответ ↗</span>
      </div>
      <section className="product-section" id="how-it-works">
        <span className="eyebrow">ПРОСТОЙ ПУТЬ К СОВПАДЕНИЮ</span>
        <h2>
          Сначала ваше время.
          <br />
          Потом — работа
        </h2>
        <RevealGroup className="product-steps">
          {[
            [
              '01',
              'Задайте свои часы',
              'Отметьте свободные интервалы на неделю и желаемую ставку. График сохраняется в профиле',
            ],
            [
              '02',
              'Увидьте совпадения',
              'Сравним обязательные часы вакансии с вашим временем и покажем причины расхождений',
            ],
            [
              '03',
              'Откликнитесь на своих условиях',
              'Ставка, график и адрес сохранятся при отклике. Ответ работодателя появится в кабинете',
            ],
          ].map(([n, title, text]) => (
            <article className="panel product-step" key={n}>
              <div className="step-top">
                <span>{n}</span>
                <span className="feature-icon">
                  <Icon
                    name={n === '01' ? 'calendar' : n === '02' ? 'search' : 'shield'}
                    size={25}
                  />
                </span>
              </div>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </RevealGroup>
      </section>
      <ProductDemo onAuth={onAuth} />
      <section className="product-section audience-section" id="for-candidates">
        <div>
          <span className="eyebrow">СОИСКАТЕЛЯМ</span>
          <h2>
            Не меняйте планы.
            <br />
            Найдите свой match
          </h2>
          <p>
            Свободны во вторник и четверг после учёбы? Укажите это один раз — и сравнивайте вакансии
            по реальным часам
          </p>
          <ul className="product-checks">
            <li>
              <Icon name="calendar" />
              Несколько свободных интервалов в день
            </li>
            <li>
              <Icon name="check" />
              Причина совпадения рядом с вакансией
            </li>
            <li>
              <Icon name="clock" />
              Оценка заработка за неделю
            </li>
            <li>
              <Icon name="shield" />
              Условия отклика и история ответа в кабинете
            </li>
          </ul>
          <Button onClick={() => onAuth('register')}>Создать свой график ↗</Button>
        </div>
        <div className="panel example-panel">
          <div className="section-label">
            <Icon name="calendar" />
            <h3>Вот так выглядит совпадение</h3>
          </div>
          <p className="muted">Пример: работа во вторник и четверг с 18:00 до 22:00</p>
          <WeekTimeline availability={example} schedule={example.slice(0, 2)} />
          <span className="badge badge-match">Все часы подходят · 8 ч в неделю</span>
          <p className="example-rate">
            400 ₽/ч <span>≈ 3 200 ₽ за неделю</span>
          </p>
        </div>
      </section>
      <section className="product-section employer-section" id="for-employers">
        <span className="eyebrow">РАБОТОДАТЕЛЯМ</span>
        <div className="employer-product-grid">
          <div>
            <h2>
              Вашей смене
              <br />
              найдётся человек
            </h2>
            <p>
              Опишите вакансию через конкретные часы. Соискатель проверит свой график до отклика, а
              вы увидите его анкету и сможете принять решение
            </p>
            <Button onClick={() => onAuth('employer-register')}>Зарегистрировать компанию ↗</Button>
          </div>
          <div className="employer-product-flow">
            {[
              ['01', 'Опубликуйте вакансию', 'Часы, ставка, адрес и плановый срок ответа'],
              ['02', 'Рассмотрите отклики', 'Контакты, анкета и совпадение графиков'],
              ['03', 'Дайте понятный ответ', 'Приглашение или отказ с историей решения'],
            ].map(([n, title, text]) => (
              <div key={n}>
                <span className="employer-flow-icon">
                  <Icon name={n === '01' ? 'file' : n === '02' ? 'user' : 'check'} size={24} />
                </span>
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="product-section" id="advantages">
        <span className="eyebrow">ПОЧЕМУ JOBSMATCH</span>
        <h2>
          Меньше догадок.
          <br />
          Больше конкретики
        </h2>
        <RevealGroup className="advantages-grid">
          {[
            [
              'calendar',
              'Регулярный недельный график',
              'Подбор учитывает ваши свободные интервалы на неделе',
            ],
            [
              'check',
              'Объяснимое совпадение',
              'Видно, какие часы подходят и где не хватает времени',
            ],
            [
              'shield',
              'Сохранённые условия',
              'Изменения вакансии не переписывают ставку, адрес и часы уже отправленного отклика',
            ],
            [
              'clock',
              'Видимый срок ответа',
              'Вы знаете, когда компания планирует ответить, и видите, если срок истёк',
            ],
          ].map(([icon, title, text]) => (
            <article className="panel advantage-card" key={title}>
              <span className="feature-icon">
                <Icon name={icon} size={28} />
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </RevealGroup>
      </section>
      <section className="product-section faq-section" id="faq">
        <div>
          <span className="eyebrow">ЕСТЬ ВОПРОСЫ?</span>
          <span className="faq-icon">
            <Icon name="info" size={32} />
          </span>
          <h2>
            Разберёмся
            <br />
            до первого отклика
          </h2>
          <p>
            Как сравниваются часы, что сохраняется при отклике и когда ждать решение компании — всё
            самое важное перед началом
          </p>
          <Button variant="ghost" onClick={() => onAuth('register')}>
            Перейти к своему графику ↗
          </Button>
        </div>
        <div>
          {[
            [
              'Что считается совпадением?',
              'Все обязательные рабочие часы вакансии должны целиком входить в ваше свободное время. Частичное пересечение покажем как расхождение',
            ],
            [
              'А если ставка ниже моего минимума?',
              'Покажем предупреждение. Совпадение графика проверяется отдельно; для отбора по оплате используйте фильтр ставки',
            ],
            [
              'Что будет, если вакансию изменят?',
              'В вашем отклике останутся часы, ставка, адрес и срок ответа на момент отправки',
            ],
            [
              'Что, если работодатель не ответил вовремя?',
              'В кабинете появится отметка об истёкшем сроке. Это не означает автоматический отказ',
            ],
            [
              'Можно указать ночную смену?',
              'Да. Разделите её на два интервала: до 24:00 в первый день и с 00:00 во второй',
            ],
            [
              'Что доступно после регистрации?',
              'Соискателю — график, каталог и отклики. Работодателю — профиль компании, публикация вакансий и рассмотрение откликов',
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <span>+</span>
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>

    </div>
  );
}
