# JobsMatch

Сервис подбора подработки по **недельному графику доступности**. Соискатель отмечает
свободные часы, работодатель публикует вакансии с рабочими часами, а сервис показывает,
подходит ли вакансия: **все рабочие часы вакансии должны полностью входить в свободные
часы соискателя**.

Проект состоит из NestJS API (`backend/`), React-интерфейса (`frontend/`) и PostgreSQL.
В интерфейсе есть промостраница, каталог вакансий и кабинеты соискателя, работодателя
и администратора.

![JobsMatch](PREVIEWS/JobsMatch_Refined_Hero.jpg)

**Обновлённый интерфейс:** [быстрый запуск](START_HERE.md) · [новые разделы и проверки](COMMUNITY_UPDATE.md) · [контракт API](FRONTEND_INTEGRATION.md).

## Возможности

| Роль | Что доступно |
| --- | --- |
| Гость | Промостраница, описание сервиса, каталог вакансий, регистрация, вход |
| Соискатель | Профиль и график доступности, подбор вакансий, объяснение расхождений, отклики, сохранённые условия отклика, история статусов, избранное, планировщик заработка, чат с работодателем, уведомления, отзывы, споры, жалобы |
| Работодатель | Компания и верификация, черновики и публикация вакансий, рабочие часы и ставка, входящие отклики, приглашение, отказ и завершение работы, чат, отзывы о соискателях, споры |
| Администратор | Модерация вакансий и жалоб, верификация компаний, арбитраж споров, пользователи и компании, блокировки, журнал действий |

Ключевые правила:

- Для совпадения нужны **все** рабочие часы вакансии. Ставка ниже минимальной не отменяет
  совпадение графика, а показывается предупреждением.
- Время хранится в минутах от начала суток без часовых поясов: понедельник — день `1`,
  воскресенье — `7`. Ночной интервал нужно разделить на два дня.
- При отклике сервер сохраняет снимок условий вакансии: ставку, адрес, график и срок ответа.
  Последующие правки вакансии не меняют уже отправленный отклик.
- Повторный отклик на ту же вакансию запрещён, в том числе после отзыва.
- Закрытую или снятую вакансию нельзя опубликовать повторно.

![Демонстрация подбора](PREVIEWS/JobsMatch_Refined_Demo.jpg)

## Стек

| Слой | Технология |
| --- | --- |
| Runtime | Node.js 24+ |
| API | NestJS 12, TypeScript 6 |
| БД | PostgreSQL 17 |
| ORM | Prisma 6 |
| Авторизация | JWT access + refresh с ротацией, bcrypt |
| Документация API | Swagger / OpenAPI, `/docs` |
| Фронтенд | React 19, Vite, Motion |
| Тесты | Jest, `node:test`, Supertest |
| Контейнеры | Docker, Docker Compose, Caddy (опциональный HTTPS) |

## Структура проекта

```text
backend/                NestJS API
  src/                  исходный код
    common/             ошибки, guard'ы, DTO, middleware, утилиты
    config/             валидация переменных окружения
    database/           PrismaModule / PrismaService
    modules/            auth, candidates, companies, vacancies, matching,
                        applications, favorites, notifications, chat, reviews,
                        verifications, disputes, earnings, complaints, admin,
                        audit, health
  prisma/               схема, миграции и seed
  test/                 серверные и интеграционные E2E-тесты
  scripts/              запуск серверного E2E
frontend/               React + Vite
  src/                  страницы, компоненты, стили, API-клиент
  public/               логотипы, шрифты, изображения
  test/                 тесты контракта клиента
scripts/                общий запуск и диагностика проекта
docker-compose.yml      PostgreSQL, API, веб-сервер и Caddy
PREVIEWS/               скриншоты интерфейса
```

Домен матчинга (`backend/src/modules/matching/domain/`) не зависит от Nest и Prisma.
Репозитории — единственное место с запросами к базе, презентеры формируют контракт API.

## Требования

- Node.js 24 LTS и npm
- Docker с Docker Compose — для PostgreSQL или полного стенда
- Свободные порты `3000` (API) и `5173` (интерфейс)

## Быстрый старт

Установите зависимости и создайте настройки:

```bash
npm run install:all
npm run setup:env
```

`install:all` ставит зависимости отдельно для `backend/` и `frontend/`.
`setup:env` создаёт `backend/.env` со случайными JWT-секретами и `frontend/.env.local`.
Существующие файлы не перезаписываются.

Запустите PostgreSQL:

```bash
docker compose --env-file backend/.env up -d db
```

Запустите API и интерфейс одной командой:

```bash
npm run dev
```

Команда сама генерирует Prisma Client, применяет миграции, собирает API, ждёт
готовности `/api/v1/health` и только после этого запускает Vite.

В другом терминале загрузите демонстрационные данные (по желанию):

```bash
npm run db:seed
```

Откройте:

- интерфейс — <http://localhost:5173>
- API — <http://localhost:3000/api/v1>
- Swagger — <http://localhost:3000/docs>
- проверка здоровья — <http://localhost:3000/api/v1/health>

Если PostgreSQL уже установлен локально, Docker для базы не обязателен: создайте базу,
поправьте `DATABASE_URL` в `backend/.env` и выполните те же шаги.

### Запуск без общей команды

```bash
npm run prisma:generate
npm run prisma:deploy
npm run start:dev

# во втором терминале
npm run frontend:dev
```

Сервер перезапускается при изменении TypeScript. Фронтенд обновляется автоматически.
После изменения серверного кода при запуске через `npm run dev` общий процесс нужно
перезапустить.

Бэкенд можно запускать и напрямую из его папки:

```bash
cd backend
npm run start:dev
```

Для этого в `backend/.env` уже должны быть настройки после `npm run setup:env`.

## Полный запуск в Docker

```bash
npm run setup:env
docker compose --env-file backend/.env up -d --build --wait db app web
docker compose --env-file backend/.env exec app npm run db:seed
```

Интерфейс: <http://localhost:5173>. Контейнер `web` раздаёт собранный React и проксирует
`/api/` в API. Миграции применяются контейнером `app` при старте, база сохраняется в
Docker volume.

В Windows можно запустить `START_DOCKER.cmd`: он создаст настройки, соберёт стенд и
выполнит диагностику.

Остановка с сохранением данных:

```bash
docker compose --env-file backend/.env down
```

Не используйте `docker compose down -v` для обычного перезапуска — этот флаг удаляет
том с базой.

### HTTPS-стенд

```bash
docker compose --env-file backend/.env --profile https up -d caddy
```

Адрес: <https://localhost:8443>. Caddy использует внутренний CA, поэтому сертификат
самоподписанный. Корневой сертификат лежит в томе `caddy_data`:

```text
/data/caddy/pki/authorities/local/root.crt
```

## Демонстрационные аккаунты

Появляются после `npm run db:seed`.

| Роль | Почта | Пароль |
| --- | --- | --- |
| Соискатель (Анна) | `anna@jobsmatch.ru` | `Candidate123` |
| Работодатель («Ритм») | `hr@ritm.ru` | `Employer123` |
| Администратор | `admin@jobsmatch.ru` | `Admin12345` |

В каждом основном аккаунте собраны все функции своей роли. Олег, Мария и «Утро»
сохранены как дополнительные участники, входить под ними для показа не нужно.

Запуск для показа: `node scripts/start-demo.mjs` или `START_DEMO.cmd`. Скрипт
собирает проект, выполняет seed и проверяет вход трёх ролей командой `demo:check`.
Подробный маршрут демонстрации — в [START_HERE.md](START_HERE.md).

Быстрые кнопки входа включаются только в демонстрационной сборке:
`VITE_SHOW_DEMO_ACCOUNTS=true` в `frontend/.env.local` для Vite или одноимённый
build argument для Docker. В обычной сборке они выключены.

## Переменные окружения

| Переменная | Обязательна | По умолчанию | Назначение |
| --- | --- | --- | --- |
| `NODE_ENV` | нет | `development` | режим работы |
| `PORT` | нет | `3000` | порт API |
| `API_PREFIX` | нет | `api/v1` | префикс API |
| `DATABASE_URL` | да | — | строка подключения PostgreSQL |
| `JWT_ACCESS_SECRET` | да | — | секрет access-токена, ≥ 32 символов |
| `JWT_REFRESH_SECRET` | да | — | секрет refresh-токена, ≥ 32 символов |
| `JWT_ACCESS_TTL_SECONDS` | нет | `900` | время жизни access-токена |
| `JWT_REFRESH_TTL_SECONDS` | нет | `2592000` | время жизни refresh-токена |
| `BCRYPT_ROUNDS` | нет | `12` | стоимость хеширования пароля |
| `CORS_ORIGINS` | нет | `http://localhost:5173` | origin'ы через запятую |
| `TRUST_PROXY` | нет | `false` | доверять `X-Forwarded-For` |
| `REQUIRE_SCHEDULE_MATCH` | нет | `true` | требовать полное совпадение графика для отклика |
| `DB_PORT` | нет | `5432` | порт PostgreSQL на хосте |
| `NPM_REGISTRY` | нет | `registry.npmjs.org` | реестр npm для сборки Docker |

Конфигурация проверяется при старте через Joi: с некорректным `backend/.env` приложение
не поднимется. Рабочий файл — `backend/.env`, тестовый — `backend/.env.test`.
Для Docker Compose передавайте его явно через `--env-file backend/.env`, чтобы
учитывались `DB_PORT` и `NPM_REGISTRY`.

## API

Все маршруты ниже относительно `/api/v1`. Защищённые запросы используют
`Authorization: Bearer <accessToken>`. Полная схема и примеры — в Swagger `/docs`.
Подробная инструкция для фронтенда по новым функциям — в
[`FRONTEND_INTEGRATION.md`](FRONTEND_INTEGRATION.md).

### Авторизация и профили

| Метод | Путь | Доступ | Описание |
| --- | --- | --- | --- |
| POST | `/auth/register/candidate` | public | регистрация соискателя |
| POST | `/auth/register/employer` | public | регистрация работодателя и компании |
| POST | `/auth/login` | public | вход, возвращает пару токенов |
| POST | `/auth/refresh` | public | обновление пары с ротацией refresh-токена |
| POST | `/auth/logout` | public | отзыв refresh-токена |
| GET | `/auth/me` | any | текущий пользователь с профилем |
| GET | `/candidates/me` | candidate | профиль и график |
| PATCH | `/candidates/me` | candidate | профиль и минимальная ставка |
| PUT | `/candidates/me/availability` | candidate | заменить график доступности |
| GET | `/companies/me` | employer | моя компания |
| POST | `/companies` | employer | создать компанию |
| PATCH | `/companies/me` | employer | обновить компанию |

### Вакансии

| Метод | Путь | Доступ | Описание |
| --- | --- | --- | --- |
| GET | `/vacancies` | optional auth | каталог опубликованных вакансий |
| GET | `/vacancies/mine` | employer | мои вакансии, включая черновики |
| GET | `/vacancies/:id` | optional auth | карточка вакансии |
| GET | `/vacancies/:id/match` | candidate | детальный разбор совпадения |
| POST | `/vacancies` | employer | создать черновик |
| PATCH | `/vacancies/:id` | employer | изменить вакансию |
| POST | `/vacancies/:id/publish` | employer | опубликовать |
| POST | `/vacancies/:id/close` | employer | закрыть |

Фильтры каталога: `city`, `companyId`, `minHourlyRate`, `search`, `dayOfWeek`,
`from`, `to`, `onlyMatching`, `page`, `pageSize`. Если передан токен соискателя,
каждая вакансия получает блок `match`.

### Отклики, жалобы и администрирование

| Метод | Путь | Доступ | Описание |
| --- | --- | --- | --- |
| POST | `/vacancies/:id/applications` | candidate | откликнуться, сохраняет снимок условий |
| GET | `/vacancies/:id/applications` | employer | отклики на вакансию |
| GET | `/applications/me` | candidate | история откликов, фильтр `status` |
| GET | `/applications/inbox` | employer | все отклики по вакансиям компании, фильтр `status` |
| GET | `/applications/:id` | участник / admin | карточка отклика с историей |
| GET | `/applications/:id/history` | участник / admin | история статусов |
| POST | `/applications/:id/withdraw` | candidate | отозвать |
| POST | `/applications/:id/invite` | employer | пригласить |
| POST | `/applications/:id/reject` | employer | отказать |
| POST | `/applications/:id/complete` | employer | отметить работу завершённой, открывает отзывы |
| POST | `/complaints` | any | жалоба на вакансию или отклик |
| GET | `/complaints/me` | any | мои жалобы |
| GET | `/admin/vacancies` | admin | все вакансии |
| POST | `/admin/vacancies/:id/remove` | admin | снять вакансию с публикации |
| GET | `/admin/complaints` | admin | список жалоб |
| GET | `/admin/complaints/:id` | admin | карточка жалобы |
| PATCH | `/admin/complaints/:id` | admin | решить жалобу |
| GET | `/admin/users` | admin | пользователи |
| PATCH | `/admin/users/:id/status` | admin | `ACTIVE` / `BLOCKED` |
| GET | `/admin/companies` | admin | компании |
| PATCH | `/admin/companies/:id/status` | admin | `ACTIVE` / `SUSPENDED` |
| GET | `/admin/audit-logs` | admin | журнал действий |
| GET | `/health` | public | статус API и БД |

Статусы отклика: `PENDING → INVITED → COMPLETED`, также `REJECTED` и `WITHDRAWN`.
Решение принимается только для `PENDING`, отозвать можно `PENDING` и `INVITED`,
завершить — только `INVITED`. Каждый переход пишется в историю отклика и в общий
журнал действий.

### Избранное, чат и уведомления

| Метод | Путь | Доступ | Описание |
| --- | --- | --- | --- |
| GET | `/favorites` | candidate | избранные вакансии с датой добавления |
| GET | `/favorites/ids` | candidate | только ID избранных вакансий |
| POST | `/vacancies/:id/favorite` | candidate | добавить в избранное |
| DELETE | `/vacancies/:id/favorite` | candidate | убрать из избранного |
| POST | `/applications/:id/conversation` | участник | открыть или создать диалог по отклику |
| GET | `/conversations` | candidate / employer | список диалогов с непрочитанными |
| GET | `/conversations/unread-count` | any | общее число непрочитанных |
| GET | `/conversations/:id` | участник | карточка диалога |
| GET | `/conversations/:id/messages` | участник | история сообщений |
| POST | `/conversations/:id/messages` | участник | отправить сообщение |
| POST | `/conversations/:id/read` | участник | отметить диалог прочитанным |
| GET | `/notifications` | any | уведомления и счётчик, фильтр `unreadOnly` |
| GET | `/notifications/unread-count` | any | число непрочитанных |
| POST | `/notifications/:id/read` | any | отметить одно прочитанным |
| POST | `/notifications/read-all` | any | отметить все прочитанными |
| DELETE | `/notifications/:id` | any | удалить уведомление |

Чат работает по REST без WebSocket: клиент опрашивает список диалогов и сообщения.
Типы уведомлений: `VACANCY_MATCH`, `APPLICATION_STATUS`, `MESSAGE`, `REVIEW`,
`VERIFICATION`, `DISPUTE`.

### Отзывы, верификация, споры и заработок

| Метод | Путь | Доступ | Описание |
| --- | --- | --- | --- |
| POST | `/applications/:id/reviews` | участник | отзыв после `COMPLETED`, по одному от каждой стороны |
| GET | `/applications/:id/reviews` | участник | отзывы по отклику |
| GET | `/companies/:id/reviews` | public | публичные отзывы и средняя оценка компании |
| GET | `/companies/me/reviews` | employer | отзывы обо мне |
| GET | `/candidates/me/reviews` | candidate | отзывы обо мне |
| GET | `/candidates/:id/reviews` | employer | отзывы о соискателе |
| GET | `/companies/:id` | public | публичная карточка компании со счётчиком вакансий |
| GET | `/companies/me/verification` | employer | статус верификации и последняя заявка |
| POST | `/companies/me/verification` | employer | подать заявку на верификацию |
| GET | `/admin/verifications` | admin | заявки на верификацию, фильтр `status` |
| GET | `/admin/verifications/:id` | admin | карточка заявки |
| PATCH | `/admin/verifications/:id` | admin | подтвердить или отклонить |
| POST | `/disputes` | участник | открыть спор по отклику `INVITED` / `COMPLETED` |
| GET | `/disputes/me` | участник | мои споры, фильтр `status` |
| GET | `/disputes/:id` | участник / admin | карточка спора |
| GET | `/disputes/:id/messages` | участник | обсуждение без внутренних заметок |
| POST | `/disputes/:id/messages` | участник | сообщение в спор |
| GET | `/admin/disputes` | admin | все споры, фильтр `status` |
| GET | `/admin/disputes/:id` | admin | карточка спора |
| GET | `/admin/disputes/:id/messages` | admin | все сообщения, включая внутренние |
| POST | `/admin/disputes/:id/messages` | admin | сообщение или внутренняя заметка |
| PATCH | `/admin/disputes/:id` | admin | взять в работу, решить или отклонить |
| GET | `/candidates/me/earnings` | candidate | план заработка за период `from`–`to` |
| POST | `/candidates/me/earnings` | candidate | добавить ручную запись о смене |
| PATCH | `/candidates/me/earnings/:id` | candidate | изменить ручную запись |
| DELETE | `/candidates/me/earnings/:id` | candidate | удалить ручную запись |

### Формат ошибок

```json
{
  "statusCode": 422,
  "code": "SCHEDULE_MISMATCH",
  "message": "График вакансии не совпадает с вашим графиком",
  "details": {
    "match": {
      "status": "MISMATCHED",
      "reasons": ["Среда: не хватает 12:00–17:00."]
    }
  },
  "path": "/api/v1/vacancies/...",
  "timestamp": "2026-11-19T16:43:00.000Z"
}
```

Ошибки Prisma `P2002` и `P2025` преобразуются в `409` и `404`. Неизвестные поля
в теле запроса отклоняются.

## Тесты и проверки

```bash
npm test             # доменные unit-тесты API
npm run test:cov     # покрытие
npm run test:e2e     # E2E на отдельной схеме e2e
npm run frontend:test
npm run frontend:build
npm run lint
npm run build
```

E2E требует запущенный PostgreSQL и использует `DATABASE_URL` из `backend/.env.test`.
Тест очищает **только тестовую схему `e2e`**, поэтому её нельзя направлять на рабочие
данные. Миграции применяются автоматически.

После запуска стенда можно проверить связку «интерфейс → API → PostgreSQL»:

```bash
npm run doctor
npm run test:integration
```

`doctor` проверяет API, базу, интерфейс, прокси и маршрут авторизации. 401 от
`/auth/me` без токена — ожидаемый ответ.

## Диагностика

Если интерфейс открывается, но вход не работает:

```bash
npm run doctor
docker compose --env-file backend/.env ps
docker compose --env-file backend/.env logs --tail=80 app
```

- **API FAIL** — API не запущен, нет подключения к базе, не применены миграции
  или занят порт.
- **API OK, прокси FAIL** — проверьте `API_PROXY_TARGET` и способ запуска фронтенда.
- **Вход 401** — неверные данные; для демо-аккаунтов проверьте, выполнялся ли `db:seed`.
- **Вход 500** — нужна конкретная ошибка из журнала `app`, а не только статус страницы.

Если порт `5432` занят, укажите другой `DB_PORT` в `backend/.env` и синхронизируйте
`DATABASE_URL`:

```dotenv
DB_PORT=5433
DATABASE_URL=postgresql://jobsmatch:jobsmatch@localhost:5433/jobsmatch?schema=public
```

При сетевых ошибках npm (`ECONNRESET`) можно собрать Docker с зеркалом:

```dotenv
NPM_REGISTRY=https://registry.npmmirror.com
```

## Полезные команды

```bash
npm run prisma:generate   # Prisma Client
npm run prisma:migrate    # миграция в dev-режиме
npm run prisma:studio     # Prisma Studio
npm run db:seed           # демо-данные
npm run db:reset          # сброс БД + миграции + seed
npm run start:prod        # запуск собранного API из backend/dist/
npm run format            # Prettier
```

## Ограничения MVP

- Матчинг выполняется в памяти: каталог выбирает до 500 вакансий по SQL-фильтрам,
  затем проверяет график.
- Refresh-токены хранятся SHA-256 хешем и ротируются; logout отзывает токен.
- Нет подтверждения email, восстановления пароля и загрузки файлов.
- Чат и уведомления работают по REST с опросом, без WebSocket и push.
- Верификация компании анкетная: ИНН, ОГРН и контакты, без прикрепления документов.
- Администратор создаётся только через seed.
- Блокировка пользователя отзывает его refresh-токены и сразу запрещает access-токены.
- HTTPS-стенд использует внутренний CA Caddy; для продакшена достаточно указать
  реальный домен в `Caddyfile`.

## Материалы и лицензии

Логотипы, иллюстрации и шрифты лежат локально в `frontend/public/`. Сторонние
анимационные приёмы адаптированы, тексты их лицензий сохранены в
`frontend/third-party-licenses/`. Шрифт Rubik распространяется по SIL OFL,
лицензия находится рядом с файлами шрифта.
