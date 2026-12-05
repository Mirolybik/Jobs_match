import { useState } from 'react';
import type { FormEvent } from 'react';
import { api, setSession } from './api';
import type { Session, User } from './types';
import { errorMessage } from './utils';
import { Alert, Button, Field, Modal } from './ui';

export function AuthDialog({
  initial = 'login',
  onClose,
  onSuccess,
}: {
  initial?: 'login' | 'register' | 'employer-register';
  onClose: () => void;
  onSuccess: (user: User) => void;
}) {
  const [mode, setMode] = useState<'login' | 'register'>(
      initial === 'employer-register' ? 'register' : initial,
    ),
    [role, setRole] = useState<'CANDIDATE' | 'EMPLOYER'>(
      initial === 'employer-register' ? 'EMPLOYER' : 'CANDIDATE',
    );
  const [values, setValues] = useState({
    email: '',
    password: '',
    name: '',
    city: 'Москва',
    address: '',
  });
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const change = (key: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));
  async function submit(e?: FormEvent, credentials?: { email: string; password: string }) {
    e?.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = credentials
        ? { email: credentials.email, password: credentials.password }
        : mode === 'login'
          ? { email: values.email.trim(), password: values.password }
          : role === 'CANDIDATE'
            ? {
                email: values.email.trim(),
                password: values.password,
                fullName: values.name.trim(),
                city: values.city.trim(),
              }
            : {
                email: values.email.trim(),
                password: values.password,
                companyName: values.name.trim(),
                city: values.city.trim(),
                address: values.address.trim(),
              };
      const path =
        credentials || mode === 'login'
          ? '/auth/login'
          : `/auth/register/${role === 'CANDIDATE' ? 'candidate' : 'employer'}`;
      const session = await api<Session>(path, {
        method: 'POST',
        body: JSON.stringify(body),
        public: true,
      });
      setSession(session);
      onSuccess(session.user);
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const showDemo = import.meta.env.VITE_SHOW_DEMO_ACCOUNTS === 'true';
  return (
    <Modal
      title={mode === 'login' ? 'С возвращением' : 'Давайте знакомиться'}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <div className="modal-body auth-body">
        <p className="muted">
          {mode === 'login'
            ? 'Ваш график и отклики уже ждут вас.'
            : 'Работа начинается с подходящего времени.'}
        </p>
        <div className="segmented">
          <button
            className={mode === 'login' ? 'active' : ''}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            Войти
          </button>
          <button
            className={mode === 'register' ? 'active' : ''}
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            Регистрация
          </button>
        </div>
        {mode === 'register' && (
          <div className="role-choice">
            <button
              className={role === 'CANDIDATE' ? 'selected' : ''}
              onClick={() => setRole('CANDIDATE')}
            >
              Ищу работу
            </button>
            <button
              className={role === 'EMPLOYER' ? 'selected' : ''}
              onClick={() => setRole('EMPLOYER')}
            >
              Ищу сотрудника
            </button>
          </div>
        )}
        <form onSubmit={submit} className="form-stack">
          {mode === 'register' && (
            <>
              <Field
                label={role === 'CANDIDATE' ? 'Имя и фамилия' : 'Название компании'}
                value={values.name}
                onChange={change('name')}
                autoComplete="name"
                required
                minLength={2}
                maxLength={role === 'CANDIDATE' ? 120 : 160}
              />
              <Field
                label="Город"
                value={values.city}
                onChange={change('city')}
                required
                minLength={2}
                maxLength={120}
              />
              {role === 'EMPLOYER' && (
                <Field
                  label="Адрес компании"
                  value={values.address}
                  onChange={change('address')}
                  required
                  minLength={3}
                  maxLength={250}
                />
              )}
            </>
          )}
          <Field
            label="Электронная почта"
            type="email"
            autoComplete="email"
            value={values.email}
            onChange={change('email')}
            required
            maxLength={254}
            placeholder="you@example.com"
          />
          <Field
            label="Пароль"
            type="password"
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            value={values.password}
            onChange={change('password')}
            required
            minLength={mode === 'register' ? 8 : 1}
            maxLength={72}
            pattern={mode === 'register' ? '(?=.*[A-Za-z])(?=.*[0-9]).+' : undefined}
            hint={
              mode === 'register'
                ? 'От 8 символов, хотя бы одна латинская буква и цифра'
                : undefined
            }
          />
          {error && <Alert>{error}</Alert>}
          <Button type="submit" busy={busy} className="full-width">
            {mode === 'login' ? 'Войти в аккаунт' : 'Создать аккаунт'}
          </Button>
        </form>
        {showDemo && (
          <details className="demo-logins">
            <summary>Тестовые аккаунты для демонстрации</summary>
            <div className="demo-buttons">
              {[
                { label: 'Соискатель', email: 'anna@jobsmatch.ru', password: 'Candidate123' },
                { label: 'Работодатель', email: 'hr@ritm.ru', password: 'Employer123' },
                { label: 'Администратор', email: 'admin@jobsmatch.ru', password: 'Admin12345' },
              ].map((account) => (
                <Button
                  key={account.email}
                  variant="ghost"
                  disabled={busy}
                  onClick={() => submit(undefined, account)}
                >
                  {account.label}
                </Button>
              ))}
            </div>
          </details>
        )}
      </div>
    </Modal>
  );
}
