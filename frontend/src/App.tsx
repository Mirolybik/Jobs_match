import { useEffect, useState } from 'react';
import { AuthProvider, homeForRole, useAuth } from './auth';
import { allPages } from './api';
import type { Application, Role, User } from './types';
import { initials, roleName } from './utils';
import { Link, navigate, usePath } from './router';
import { Alert, Button, Empty, Icon, Skeleton, ToastProvider, useResource, useToast } from './ui';
import { AuthDialog } from './AuthDialog';
import { CustomCursor, ThemeToggle } from './Appearance';
import { Landing, productLinks } from './Landing';
import { Catalog } from './Catalog';
import { Workspace } from './Workspace';
import { OverviewPage } from './OverviewPage';
import { CommunityProvider } from './CommunityContext';
import { FavoritesPage } from './FavoritesPage';
import { EarningsPage } from './EarningsPage';
import { MessagesPage, NotificationsPage } from './CommunicationPages';
import { ReviewsPage } from './ReviewPages';
import { VerificationPage, AdminVerifications } from './VerificationPages';
import { DisputesPage } from './DisputePages';
import { VacancyDetails, ApplicationDetails } from './Details';
import {
  ApplicationsPage,
  ComplaintDialog,
  ComplaintsPage,
  ProfilePage,
  SchedulePage,
} from './CandidatePages';
import { CompanyPage, EmployerApplications, EmployerVacancies, VacancyForm } from './EmployerPages';
import {
  AdminCompanies,
  AdminComplaints,
  AdminUsers,
  AdminVacancies,
  AuditPage,
} from './AdminPages';

const candidateLinks = [
  ['/vacancies', 'Вакансии'],
  ['/schedule', 'Мой график'],
  ['/applications', 'Мои отклики'],
];
const employerLinks = [
  ['/employer', 'Мои вакансии'],
  ['/employer/applications', 'Отклики'],
  ['/company', 'Компания'],
];
const adminLinks = [
  ['/admin/complaints', 'Обращения'],
  ['/admin/vacancies', 'Вакансии'],
  ['/admin/users', 'Пользователи'],
  ['/admin/companies', 'Компании'],
  ['/admin/audit', 'Журнал'],
];

function Header({
  onAuth,
}: {
  onAuth: (mode?: 'login' | 'register' | 'employer-register') => void;
}) {
  const { user, signOut } = useAuth(),
    path = usePath(),
    toast = useToast();
  const [menu, setMenu] = useState(false),
    [account, setAccount] = useState(false);
  useEffect(() => {
    setMenu(false);
    setAccount(false);
  }, [path, user?.id]);
  const links =
    user?.role === 'ADMIN'
      ? adminLinks
      : user?.role === 'EMPLOYER'
        ? employerLinks
        : user
          ? candidateLinks
          : productLinks;
  const name = user?.candidateProfile?.fullName || user?.company?.name || 'Администратор';
  async function leave() {
    try {
      await signOut();
    } catch {
      toast('Вы вышли из аккаунта. Сервер временно недоступен.');
    } finally {
      navigate('/');
      setAccount(false);
    }
  }
  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" to="/" aria-label="JobsMatch — главная">
          <img className="brand-logo--light" src="/assets/logo.svg" alt="JobsMatch" />
          <img className="brand-logo--dark" src="/assets/logo-dark.svg" alt="JobsMatch" />
        </Link>
        <div className="header-divider" />
        <span className="brand-promise">Работа под ваш график</span>
        <nav className="desktop-nav" aria-label="Основное меню">
          {links.map(([to, label]) => (
            <Link key={to} to={to} className={path === to ? 'active' : ''}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          <ThemeToggle />
          {user ? (
            <div className="account-menu">
              <button
                className="account-trigger"
                onClick={() => setAccount((v) => !v)}
                aria-expanded={account}
              >
                <span className="avatar">{initials(name)}</span>
                <span className="account-name">
                  {name.split(' ')[0]}
                  <small>{roleName(user.role)}</small>
                </span>
                <Icon name="chevron" size={16} />
              </button>
              {account && (
                <>
                  <button
                    className="menu-dismiss"
                    onClick={() => setAccount(false)}
                    aria-label="Закрыть меню аккаунта"
                  />
                  <div className="account-dropdown">
                    <span>{user.email}</span>
                    {user.role === 'CANDIDATE' && <Link to="/profile">Мой профиль</Link>}
                    {user.role !== 'ADMIN' && <Link to="/complaints">Мои обращения</Link>}
                    <button onClick={leave}>
                      <Icon name="logout" size={17} />
                      Выйти
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <>
              <button
                className="text-link employer-link"
                onClick={() => onAuth('employer-register')}
              >
                Работодателям
              </button>
              <Button variant="dark" onClick={() => onAuth('login')}>
                Войти
              </Button>
            </>
          )}
          <button
            className="icon-button mobile-menu-button"
            aria-label="Открыть меню"
            aria-expanded={menu}
            onClick={() => setMenu((v) => !v)}
          >
            <Icon name={menu ? 'x' : 'menu'} size={25} />
          </button>
        </div>
      </div>
      {menu && (
        <nav className="mobile-nav" aria-label="Мобильное меню">
          {links.map(([to, label]) => (
            <Link
              key={to}
              to={to}
              onClick={() => setMenu(false)}
              className={path === to ? 'active' : ''}
            >
              {label}
            </Link>
          ))}
          {user?.role === 'CANDIDATE' && <Link to="/profile">Профиль</Link>}
          {user && user.role !== 'ADMIN' && <Link to="/complaints">Мои обращения</Link>}
          {user && <button onClick={leave}>Выйти</button>}
        </nav>
      )}
    </header>
  );
}
function Footer() {
  return (
    <footer className="site-footer">
      <div>
        <strong>JobsMatch</strong>
        <span>Работа под ваш график</span>
      </div>
      <p>Точные часы. Понятные условия.</p>
      <span>© {new Date().getFullYear()}</span>
    </footer>
  );
}
function Protected({
  role,
  onAuth,
  children,
}: {
  role: Role | Role[];
  onAuth: () => void;
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  if (!user)
    return (
      <div className="protected-page panel">
        <Empty
          title="Здесь начинается ваш кабинет"
          icon="user"
          action={<Button onClick={onAuth}>Войти в аккаунт</Button>}
        >
          Войдите, чтобы сохранить график и работать со своими откликами.
        </Empty>
      </div>
    );
  if (!(Array.isArray(role) ? role : [role]).includes(user.role))
    return (
      <div className="protected-page panel">
        <Empty
          title="Этот раздел для другой роли"
          icon="shield"
          action={
            <Link to={homeForRole(user.role)} className="button button-primary">
              Открыть мой кабинет
            </Link>
          }
        >
          Вы вошли как {roleName(user.role).toLowerCase()}.
        </Empty>
      </div>
    );
  return children;
}
function AppContent() {
  const { user, booting } = useAuth(),
    path = usePath();
  const [auth, setAuth] = useState<'login' | 'register' | 'employer-register' | null>(null),
    [revision, setRevision] = useState(0);
  const [vacancyId, setVacancyId] = useState<string | null>(null),
    [applicationId, setApplicationId] = useState<string | null>(null),
    [complaint, setComplaint] = useState<{
      vacancyId?: string;
      applicationId?: string;
    } | null>(null),
    [selectedVacancy, setSelectedVacancy] = useState('');
  const changed = () => setRevision((r) => r + 1);
  useEffect(() => {
    setVacancyId(null);
    setApplicationId(null);
    setComplaint(null);
    document.title =
      (path === '/'
        ? 'Работа под ваш график'
        : path === '/vacancies'
          ? 'Вакансии под ваш график'
          : path === '/schedule'
            ? 'Мой график'
            : path.includes('applications')
              ? 'Отклики'
              : path.startsWith('/admin')
                ? 'Администрирование'
                : path === '/profile'
                  ? 'Мой профиль'
                  : 'Личный кабинет') + ' · JobsMatch';
  }, [path]);
  const ownApplications = useResource(
    (signal) =>
      user?.role === 'CANDIDATE'
        ? allPages<Application>('/applications/me', {}, signal)
        : Promise.resolve([]),
    [user?.id, revision],
  );
  const appliedIds = new Set(ownApplications.data?.map((a) => a.vacancy.id));
  const onAuthSuccess = (u: User) => {
    changed();
    setVacancyId(null);
    navigate(homeForRole(u.role));
  };
  const protectedView = (role: Role | Role[], children: React.ReactNode) => (
    <Protected role={role} onAuth={() => setAuth('login')}>
      {children}
    </Protected>
  );
  let page: React.ReactNode;
  if (path === '/')
    page = <Landing onAuth={(mode) => (user ? navigate(homeForRole(user.role)) : setAuth(mode))} />;
  else if (path === '/overview')
    page = protectedView(['CANDIDATE', 'EMPLOYER', 'ADMIN'], <OverviewPage key={user?.id} />);
  else if (path === '/favorites')
    page = protectedView('CANDIDATE', <FavoritesPage onOpen={setVacancyId} />);
  else if (path === '/earnings') page = protectedView('CANDIDATE', <EarningsPage />);
  else if (path === '/reviews')
    page = protectedView(['CANDIDATE', 'EMPLOYER'], <ReviewsPage key={user?.id} />);
  else if (path === '/verification') page = protectedView('EMPLOYER', <VerificationPage />);
  else if (path === '/messages' || path.startsWith('/messages/'))
    page = protectedView(['CANDIDATE', 'EMPLOYER'], <MessagesPage id={path.split('/')[2]} />);
  else if (path === '/notifications')
    page = protectedView(['CANDIDATE', 'EMPLOYER', 'ADMIN'], <NotificationsPage />);
  else if (path === '/disputes' || path.startsWith('/disputes/'))
    page = protectedView(['CANDIDATE', 'EMPLOYER'], <DisputesPage id={path.split('/')[2]} />);
  else if (path === '/admin/disputes' || path.startsWith('/admin/disputes/'))
    page = protectedView('ADMIN', <DisputesPage id={path.split('/')[3]} />);
  else if (path === '/admin/verifications' || path.startsWith('/admin/verifications/'))
    page = protectedView('ADMIN', <AdminVerifications id={path.split('/')[3]} />);
  else if (path.startsWith('/activity/applications/'))
    page = protectedView(
      ['CANDIDATE', 'EMPLOYER', 'ADMIN'],
      <ApplicationDetails
        key={path}
        id={path.split('/')[3]}
        onClose={() =>
          navigate(
            user?.role === 'EMPLOYER'
              ? '/employer/applications'
              : user?.role === 'ADMIN'
                ? '/admin/disputes'
                : '/applications',
          )
        }
        onChanged={changed}
        onComplaint={(id) => setComplaint({ applicationId: id })}
      />,
    );
  else if (path.startsWith('/vacancies/'))
    page = protectedView(
      ['CANDIDATE', 'ADMIN'],
      <VacancyDetails
        key={path}
        id={path.split('/')[2]}
        applied={appliedIds.has(path.split('/')[2])}
        onClose={() => navigate('/vacancies')}
        onAuth={() => setAuth('login')}
        onChanged={changed}
        onComplaint={(id) => setComplaint({ vacancyId: id })}
      />,
    );
  else if (path === '/vacancies')
    page = protectedView(
      'CANDIDATE',
      <Catalog onOpen={setVacancyId} onAuth={() => setAuth('register')} revision={revision} />,
    );
  else if (path === '/schedule')
    page = protectedView('CANDIDATE', <SchedulePage key={user?.id} onChanged={changed} />);
  else if (path === '/profile') page = protectedView('CANDIDATE', <ProfilePage key={user?.id} />);
  else if (path === '/applications')
    page = protectedView(
      'CANDIDATE',
      <ApplicationsPage onOpen={setApplicationId} revision={revision} />,
    );
  else if (path === '/complaints')
    page = protectedView(['CANDIDATE', 'EMPLOYER'], <ComplaintsPage revision={revision} />);
  else if (path === '/company') page = protectedView('EMPLOYER', <CompanyPage key={user?.id} />);
  else if (path === '/employer')
    page = protectedView(
      'EMPLOYER',
      <EmployerVacancies
        onEdit={(id) => navigate(id ? `/employer/vacancy/${id}` : '/employer/new')}
        onApplications={(id) => {
          setSelectedVacancy(id);
          navigate('/employer/applications');
        }}
        revision={revision}
        onChanged={changed}
      />,
    );
  else if (path === '/employer/new')
    page = protectedView('EMPLOYER', <VacancyForm onDone={changed} />);
  else if (path.startsWith('/employer/vacancy/'))
    page = protectedView('EMPLOYER', <VacancyForm id={path.split('/').at(-1)} onDone={changed} />);
  else if (path === '/employer/applications')
    page = protectedView(
      'EMPLOYER',
      <EmployerApplications
        key={selectedVacancy + user?.id}
        vacancyId={selectedVacancy}
        onOpen={setApplicationId}
        revision={revision}
      />,
    );
  else if (path === '/admin/complaints')
    page = protectedView(
      'ADMIN',
      <AdminComplaints
        onOpenVacancy={setVacancyId}
        onOpenApplication={setApplicationId}
        onChanged={changed}
        revision={revision}
      />,
    );
  else if (path === '/admin/vacancies')
    page = protectedView(
      'ADMIN',
      <AdminVacancies onOpen={setVacancyId} onChanged={changed} revision={revision} />,
    );
  else if (path === '/admin/users')
    page = protectedView('ADMIN', <AdminUsers onChanged={changed} revision={revision} />);
  else if (path === '/admin/companies')
    page = protectedView('ADMIN', <AdminCompanies onChanged={changed} revision={revision} />);
  else if (path === '/admin/audit')
    page = protectedView('ADMIN', <AuditPage revision={revision} />);
  else
    page = (
      <div className="protected-page panel">
        <Empty
          title="Такой страницы нет"
          action={
            <Link className="button button-primary" to={homeForRole(user?.role)}>
              На главную
            </Link>
          }
        >
          Проверьте адрес или вернитесь к своему кабинету.
        </Empty>
      </div>
    );
  return (
    <>
      <a className="skip-link" href="#main-content">
        Перейти к содержимому
      </a>
      <CustomCursor />
      {user && path !== '/' ? (
        <Workspace>{page}</Workspace>
      ) : (
        <>
          <Header onAuth={(mode) => setAuth(mode || 'login')} />
          <main
            className={`container ${path === '/' ? 'catalog-page' : 'workspace-page'}`}
            id="main-content"
          >
            {booting ? (
              <div className="boot-loading">
                <Skeleton />
              </div>
            ) : (
              page
            )}
          </main>
          <Footer />
        </>
      )}
      {vacancyId && !auth && !complaint && (
        <VacancyDetails
          key={vacancyId}
          id={vacancyId}
          applied={appliedIds.has(vacancyId)}
          onClose={() => setVacancyId(null)}
          onAuth={() => setAuth('login')}
          onChanged={changed}
          onComplaint={(id) => setComplaint({ vacancyId: id })}
        />
      )}{' '}
      {applicationId && !complaint && (
        <ApplicationDetails
          key={applicationId}
          id={applicationId}
          onClose={() => setApplicationId(null)}
          onChanged={changed}
          onComplaint={(id) => setComplaint({ applicationId: id })}
        />
      )}{' '}
      {complaint && (
        <ComplaintDialog
          target={complaint}
          onClose={() => setComplaint(null)}
          onChanged={changed}
        />
      )}{' '}
      {auth && (
        <AuthDialog initial={auth} onClose={() => setAuth(null)} onSuccess={onAuthSuccess} />
      )}
    </>
  );
}
export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <CommunityProvider>
          <AppContent />
        </CommunityProvider>
      </ToastProvider>
    </AuthProvider>
  );
}
