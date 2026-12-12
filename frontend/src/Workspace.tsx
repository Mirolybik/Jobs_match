import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from './auth';
import { ThemeToggle } from './Appearance';
import { Link, navigate, usePath } from './router';
import { initials, roleName } from './utils';
import { Count, useCommunity } from './CommunityContext';
import { Icon, Modal, useToast } from './ui';

const links = {
  CANDIDATE: [
    ['/schedule', 'Мой график', 'calendar'],
    ['/vacancies', 'Вакансии', 'search'],
    ['/favorites', 'Избранное', 'heart'],
    ['/applications', 'Мои отклики', 'shield'],
    ['/earnings', 'Заработок', 'wallet'],
    ['/messages', 'Сообщения', 'chat'],
    ['/reviews', 'Отзывы', 'star'],
    ['/disputes', 'Споры', 'shield'],
    ['/profile', 'Мой профиль', 'user'],
    ['/complaints', 'Мои обращения', 'file'],
  ],
  EMPLOYER: [
    ['/employer', 'Мои вакансии', 'briefcase'],
    ['/employer/applications', 'Отклики', 'user'],
    ['/messages', 'Сообщения', 'chat'],
    ['/company', 'Компания', 'pin'],
    ['/verification', 'Верификация', 'shield'],
    ['/reviews', 'Отзывы', 'star'],
    ['/disputes', 'Споры', 'shield'],
    ['/complaints', 'Мои обращения', 'shield'],
  ],
  ADMIN: [
    ['/admin/verifications', 'Верификации', 'shield'],
    ['/admin/disputes', 'Споры', 'chat'],
    ['/admin/complaints', 'Обращения', 'shield'],
    ['/admin/vacancies', 'Вакансии', 'briefcase'],
    ['/admin/users', 'Пользователи', 'user'],
    ['/admin/companies', 'Компании', 'pin'],
    ['/admin/audit', 'Журнал действий', 'file'],
  ],
};

function WorkspaceBrand() {
  return (
    <Link className="brand workspace-brand" to="/" aria-label="JobsMatch — главная">
      <img className="brand-logo--light" src="/assets/logo.svg" alt="JobsMatch" />
      <img className="brand-logo--dark" src="/assets/logo-dark.svg" alt="JobsMatch" />
    </Link>
  );
}

export function Workspace({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth();
  const path = usePath();
  const toast = useToast();
  const { counts } = useCommunity();
  const [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [path]);
  if (!user) return null;
  const name = user.candidateProfile?.fullName || user.company?.name || 'Администратор';
  const items = [['/overview', 'Обзор кабинета', 'menu'], ...links[user.role]];
  const active = (to: string) =>
    path === to ||
    (to !== '/employer' && path.startsWith(to + '/')) ||
    (to === '/employer' && (path === '/employer/new' || path.startsWith('/employer/vacancy/')));
  const countFor = (to: string) =>
    to === '/messages'
      ? counts.messages
      : to === '/employer/applications'
        ? counts.applications
        : to === '/admin/verifications'
          ? counts.verifications
          : to === '/admin/disputes'
            ? counts.disputes
            : 0;
  const bottomPaths =
    user.role === 'CANDIDATE'
      ? ['/vacancies', '/favorites', '/applications', '/messages', '/earnings']
      : user.role === 'EMPLOYER'
        ? ['/employer', '/employer/applications', '/messages', '/company', '/verification']
        : [
            '/admin/verifications',
            '/admin/disputes',
            '/admin/companies',
            '/admin/users',
            '/admin/audit',
          ];
  const bottomItems = bottomPaths.map((to) => items.find((i) => i[0] === to)!).filter(Boolean);
  const label =
    path === '/notifications'
      ? 'Уведомления'
      : items.find(([to]) => active(to))?.[1] || 'Личный кабинет';
  async function leave() {
    try {
      await signOut();
    } catch {
      toast('Вы вышли из аккаунта. Сервер временно недоступен.');
    } finally {
      navigate('/');
    }
  }
  const navigation = (
    <>
      <div className="workspace-person">
        <span className="avatar">{initials(name)}</span>
        <div>
          <strong>{name}</strong>
          <small>{roleName(user.role)}</small>
        </div>
      </div>
      <nav className="workspace-nav" aria-label="Разделы кабинета">
        {items.map(([to, title, icon]) => (
          <Link
            key={to}
            to={to}
            className={active(to) ? 'active' : ''}
            aria-current={active(to) ? 'page' : undefined}
            onClick={() => setMenu(false)}
          >
            <Icon name={icon} size={21} />
            <span>{title}</span>
            <Count value={countFor(to)} />
          </Link>
        ))}
      </nav>
      <div className="workspace-sidebar-bottom">
        <span className="workspace-email">{user.email}</span>
        <button onClick={leave}>
          <Icon name="logout" size={19} />
          Выйти из аккаунта
        </button>
        <small>Работа под ваш график</small>
      </div>
    </>
  );
  return (
    <div className={`workspace-shell workspace-${user.role.toLowerCase()}`}>
      <aside className="workspace-sidebar">
        <WorkspaceBrand />
        {navigation}
      </aside>
      <div className="workspace-body">
        <header className="workspace-topbar">
          <div className="workspace-mobile-brand">
            <WorkspaceBrand />
          </div>
          <div className="workspace-breadcrumb">
            <span>{roleName(user.role)}</span>
            <span aria-hidden="true">/</span>
            <strong>{label}</strong>
          </div>
          <div className="workspace-topbar-actions">
            <Link
              className="icon-button notification-bell"
              to="/notifications"
              aria-label={`Уведомления, непрочитанных: ${counts.notifications}`}
            >
              <Icon name="bell" size={22} />
              <Count value={counts.notifications} />
            </Link>
            <ThemeToggle />
            <button
              className="icon-button workspace-menu-toggle"
              aria-label="Открыть меню кабинета"
              aria-expanded={menu}
              onClick={() => setMenu(true)}
            >
              <Icon name="menu" size={23} />
            </button>
          </div>
        </header>
        <main className="workspace-content" id="main-content" key={path}>
          {children}
        </main>
      </div>
      <nav className="workspace-bottom-nav" aria-label="Быстрые разделы кабинета">
        {bottomItems.map(([to, title, icon]) => (
          <Link
            key={to}
            to={to}
            className={active(to) ? 'active' : ''}
            aria-current={active(to) ? 'page' : undefined}
          >
            <span>
              <Icon name={icon} size={20} />
              <Count value={countFor(to)} />
            </span>
            <small>
              {to === '/employer/applications'
                ? 'Отклики'
                : to === '/applications'
                  ? 'Отклики'
                  : to === '/admin/verifications'
                    ? 'Проверки'
                    : title}
            </small>
          </Link>
        ))}
      </nav>
      {menu && (
        <Modal title="Меню кабинета" onClose={() => setMenu(false)}>
          <div className="workspace-mobile-menu">{navigation}</div>
        </Modal>
      )}
    </div>
  );
}
