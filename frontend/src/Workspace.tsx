import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from './auth';
import { ThemeToggle } from './Appearance';
import { Link, navigate, usePath } from './router';
import { initials, roleName } from './utils';
import { Icon, Modal, useToast } from './ui';

const links = {
  CANDIDATE: [
    ['/schedule', 'Мой график', 'calendar'],
    ['/vacancies', 'Вакансии', 'search'],
    ['/applications', 'Мои отклики', 'shield'],
    ['/profile', 'Мой профиль', 'user'],
    ['/complaints', 'Мои обращения', 'file'],
  ],
  EMPLOYER: [
    ['/employer', 'Мои вакансии', 'briefcase'],
    ['/employer/applications', 'Отклики', 'user'],
    ['/company', 'Компания', 'pin'],
    ['/complaints', 'Мои обращения', 'shield'],
  ],
  ADMIN: [
    ['/admin/complaints', 'Обращения', 'shield'],
    ['/admin/vacancies', 'Вакансии', 'briefcase'],
    ['/admin/users', 'Пользователи', 'user'],
    ['/admin/companies', 'Компании', 'pin'],
    ['/admin/audit', 'Журнал действий', 'file'],
  ],
};

function WorkspaceBrand() {
  return <Link className="brand workspace-brand" to="/" aria-label="JobsMatch — главная">
    <img className="brand-logo--light" src="/assets/logo.svg" alt="JobsMatch" />
    <img className="brand-logo--dark" src="/assets/logo-dark.svg" alt="JobsMatch" />
  </Link>;
}

export function Workspace({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth();
  const path = usePath();
  const toast = useToast();
  const [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [path]);
  if (!user) return null;
  const name = user.candidateProfile?.fullName || user.company?.name || 'Администратор';
  const items = links[user.role];
  const active = (to: string) => path === to ||
    (to === '/employer' && (path === '/employer/new' || path.startsWith('/employer/vacancy/')));
  const label = items.find(([to]) => active(to))?.[1] || 'Личный кабинет';
  async function leave() {
    try { await signOut(); }
    catch { toast('Вы вышли из аккаунта. Сервер временно недоступен.'); }
    finally { navigate('/'); }
  }
  const navigation = <>
    <div className="workspace-person">
      <span className="avatar">{initials(name)}</span>
      <div><strong>{name}</strong><small>{roleName(user.role)}</small></div>
    </div>
    <nav className="workspace-nav" aria-label="Разделы кабинета">
      {items.map(([to, title, icon]) => <Link key={to} to={to}
        className={active(to) ? 'active' : ''} aria-current={active(to) ? 'page' : undefined}
        onClick={() => setMenu(false)}>
        <Icon name={icon} size={21} /><span>{title}</span>
      </Link>)}
    </nav>
    <div className="workspace-sidebar-bottom">
      <span className="workspace-email">{user.email}</span>
      <button onClick={leave}><Icon name="logout" size={19} />Выйти из аккаунта</button>
      <small>Работа под ваш график</small>
    </div>
  </>;
  return <div className={`workspace-shell workspace-${user.role.toLowerCase()}`}>
    <aside className="workspace-sidebar"><WorkspaceBrand />{navigation}</aside>
    <div className="workspace-body">
      <header className="workspace-topbar">
        <div className="workspace-mobile-brand"><WorkspaceBrand /></div>
        <div className="workspace-breadcrumb"><span>{roleName(user.role)}</span><span aria-hidden="true">/</span><strong>{label}</strong></div>
        <div className="workspace-topbar-actions">
          <ThemeToggle />
          <button className="icon-button workspace-menu-toggle" aria-label="Открыть меню кабинета"
            aria-expanded={menu} onClick={() => setMenu(true)}><Icon name="menu" size={23} /></button>
        </div>
      </header>
      <main className="workspace-content" id="main-content" key={path}>{children}</main>
    </div>
    {menu && <Modal title="Меню кабинета" onClose={() => setMenu(false)}><div className="workspace-mobile-menu">{navigation}</div></Modal>}
  </div>;
}
