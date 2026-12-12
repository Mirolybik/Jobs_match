import { useAuth } from './auth';
import { api } from './api';
import { community, weekRange } from './community-api';
import { useCommunity, useLiveResource } from './CommunityContext';
import { Link } from './router';
import { money } from './utils';
import type { Application, Page, Vacancy } from './types';
import { Alert, Icon, Intro } from './ui';

const cards = {
  CANDIDATE: [
    [
      '/earnings',
      'Заработок',
      'wallet',
      'План дохода по приглашениям, завершённые смены и ваши записи.',
    ],
    ['/favorites', 'Избранное', 'heart', 'Предложения, к которым хотите вернуться.'],
    ['/messages', 'Сообщения', 'chat', 'Обсудите выход на смену и задайте вопросы работодателю.'],
    [
      '/reviews',
      'Отзывы',
      'star',
      'Оценки вашей работы. Свой отзыв о компании оставьте в завершённом отклике.',
    ],
    [
      '/applications',
      'Мои отклики',
      'shield',
      'Приглашения, сохранённые условия и завершённые подработки.',
    ],
    ['/disputes', 'Споры', 'file', 'Обсуждения спорных условий и решения администратора.'],
    [
      '/notifications',
      'Уведомления',
      'bell',
      'Новые сообщения, ответы компаний и события по работе.',
    ],
    ['/vacancies', 'Найти работу', 'search', 'Выберите предложение под своё свободное время.'],
  ],
  EMPLOYER: [
    [
      '/employer/applications',
      'Отклики',
      'user',
      'Пригласите соискателя, подтвердите выполнение работы или оставьте отзыв.',
    ],
    ['/messages', 'Сообщения', 'chat', 'Переписка с соискателями по вашим вакансиям.'],
    [
      '/verification',
      'Верификация',
      'shield',
      'Реквизиты компании, статус заявки и результат проверки.',
    ],
    ['/reviews', 'Отзывы о компании', 'star', 'Что соискатели говорят о работе у вас.'],
    ['/disputes', 'Споры', 'file', 'Ответьте участнику и посмотрите решение администратора.'],
    [
      '/notifications',
      'Уведомления',
      'bell',
      'Новые отклики, сообщения и результаты рассмотрения заявок.',
    ],
    ['/employer', 'Мои вакансии', 'briefcase', 'Рабочие смены, ставки, публикации и черновики.'],
    ['/company', 'Профиль компании', 'pin', 'Контакты, адрес и описание работодателя.'],
  ],
  ADMIN: [
    [
      '/admin/verifications',
      'Верификация компаний',
      'shield',
      'Проверьте реквизиты и подтвердите или отклоните заявку.',
    ],
    [
      '/admin/disputes',
      'Разрешение споров',
      'chat',
      'Обсуждение со сторонами, внутренние заметки и итоговое решение.',
    ],
    ['/notifications', 'Уведомления', 'bell', 'Новые заявки на проверку и спорные ситуации.'],
    ['/admin/complaints', 'Обращения', 'file', 'Жалобы на вакансии и нарушение условий.'],
    ['/admin/companies', 'Компании', 'pin', 'Статусы, верификация и ограничения публикаций.'],
    ['/admin/users', 'Пользователи', 'user', 'Учётные записи, роли и доступ к сервису.'],
    [
      '/admin/audit',
      'Журнал действий',
      'clock',
      'История значимых действий участников и модераторов.',
    ],
    ['/admin/vacancies', 'Вакансии', 'briefcase', 'Просмотр и модерация объявлений.'],
  ],
};

export function OverviewPage() {
  const { user } = useAuth();
  const { counts } = useCommunity();
  const role = user!.role;
  const summary = useLiveResource(
    async (signal) => {
      if (role === 'CANDIDATE') {
        const period = weekRange();
        const [favorites, earnings, applications] = await Promise.all([
          community.favorites(1, signal),
          community.earnings(period.from, period.to, signal),
          api<Page<Application>>('/applications/me?limit=1', { signal }),
        ]);
        return [
          ['Избранные вакансии', String(favorites.meta.total)],
          ['Доход за неделю по плану', money(earnings.summary.totalAmount)],
          ['Мои отклики', String(applications.meta.total)],
        ];
      }
      if (role === 'EMPLOYER') {
        const [vacancies, applications, verification] = await Promise.all([
          api<Page<Vacancy>>('/vacancies/mine?limit=1', { signal }),
          community.inbox('', 1, signal),
          community.verification(signal),
        ]);
        return [
          ['Мои вакансии', String(vacancies.meta.total)],
          ['Полученные отклики', String(applications.meta.total)],
          ['Верификация', verification.statusLabel],
        ];
      }
      return null;
    },
    [user?.id],
  );
  const metrics =
    role === 'ADMIN'
      ? [
          ['Ожидают верификации', String(counts.verifications)],
          ['Открытые споры', String(counts.disputes)],
          ['Непрочитанные уведомления', String(counts.notifications)],
        ]
      : summary.data;
  return (
    <>
      <Intro
        eyebrow={
          role === 'CANDIDATE'
            ? 'Ваше время — ваши возможности'
            : role === 'EMPLOYER'
              ? 'Люди для ваших смен'
              : 'Порядок в сервисе'
        }
        title={
          role === 'CANDIDATE'
            ? 'Всё для вашей подработки'
            : role === 'EMPLOYER'
              ? 'Кабинет работодателя'
              : 'Кабинет администратора'
        }
      >
        Все разделы вашей роли на одном экране. Выберите, с чего начать.
      </Intro>
      {metrics && (
        <div className="overview-metrics">
          {metrics.map(([label, value]) => (
            <div className="panel" key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      )}
      {summary.error ? (
        <Alert tone="info">
          Сводку не удалось загрузить.{' '}
          <button className="text-link" onClick={summary.retry}>
            Обновить
          </button>
        </Alert>
      ) : null}
      <div className="overview-grid">
        {cards[role].map(([to, title, icon, text]) => (
          <Link className="panel overview-card" to={to} key={to}>
            <span className="overview-icon">
              <Icon name={icon} size={25} />
            </span>
            <h2>{title}</h2>
            <p>{text}</p>
            <span className="overview-open">
              Открыть <span aria-hidden="true">↗</span>
            </span>
          </Link>
        ))}
      </div>
    </>
  );
}
