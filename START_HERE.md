# JobsMatch — проверенная полная версия, 4 декабря 2026

Рабочая папка — JobsMatch_MVP_Checked: frontend, src, prisma и docker-compose.yml.
Jobs_match-main — копия только бэкенда; дополнительно запускать её для полного MVP не нужно.

Бэкенд src/ и prisma/ совпадает с GitHub:
https://github.com/Mirolybik/Jobs_match
Проверенный HEAD: 0d266256b5647f326839a0f3273326d5d9830adb.

## 1. Рекомендуемый запуск всего проекта через Docker

Нужны Node.js 24 и запущенный Docker Desktop (Engine running).
Откройте новую распакованную папку в VS Code. Сначала остановите старые Vite/API на портах 5173/3000 через Ctrl+C.
Не запускайте одновременно старую и новую папки проекта.

Все команды — для терминала в корне этой папки:

~~~cmd
node scripts/setup-env.mjs
docker compose up -d --build --wait --wait-timeout 180 db app web
docker compose ps
node scripts/doctor.mjs
~~~

Либо откройте START_DOCKER.cmd в Windows: он выполняет эти же действия и показывает ошибку при сбое.

Ожидается: db и app готовы, app имеет статус healthy, web запущен, doctor выводит четыре строки OK.
После этого откройте http://localhost:5173.

Для первого наполнения демонстрационной базы:
~~~cmd
docker compose exec app npm run db:seed
~~~

Сид обновляет демонстрационных пользователей, графики и вакансии. Запускайте для учебной базы, когда нужны исходные примеры.
Регистрация новых аккаунтов работает без сида. Тестовые аккаунты появляются после сида:

| Роль | Почта | Пароль |
|---|---|---|
| Соискатель | anna@jobsmatch.ru | Candidate123 |
| Работодатель | hr@ritm.ru | Employer123 |
| Администратор | admin@jobsmatch.ru | Admin12345 |

Сервер применяет миграции перед стартом, как в README сокомандника.
Дополнение к инструкции GitHub: web раздаёт фронтенд и проксирует /api/ на app:3000.
Он дожидается готового API, а API — готовой PostgreSQL.

HTTPS через Caddy включается отдельно:
~~~cmd
docker compose --profile https up -d caddy
~~~
Адрес https://localhost:8443 использует внутренний CA Caddy и требует его доверия в системе.

Повторный запуск:
~~~cmd
docker compose up -d --wait db app web
~~~
После изменения исходников:
~~~cmd
docker compose up -d --build --wait db app web
~~~
Остановка с сохранением базы:
~~~cmd
docker compose down
~~~
Не используйте down -v для обычного перезапуска: этот флаг удаляет том базы.
Сохранено имя Compose-проекта jobsmatch и том pgdata, поэтому существующие данные могут использоваться прежним стендом.

## 2. Разработка в VS Code: PostgreSQL в Docker, API и Vite на компьютере

Не смешивайте этот режим с работающими контейнерами app/web.
Если был запущен полный Docker, сначала:
~~~cmd
docker compose stop app web caddy
~~~
Первый запуск:
~~~cmd
npm ci
npm run frontend:install
npm run setup:env
docker compose up -d --wait db
npm run dev
~~~

Новый npm run dev:
1. Проверяет свободные порты.
2. Генерирует Prisma Client.
3. Применяет миграции.
4. Пересобирает API из текущих исходников.
5. Запускает API и ждёт /api/v1/health с database=up.
6. Только после этого запускает Vite.

Терминал оставьте открытым. Для демоданных в другом терминале корня:
~~~cmd
npm run db:seed
npm run doctor
~~~
Сайт http://localhost:5173; API http://localhost:3000/api/v1; Swagger http://localhost:3000/docs.
При изменении серверного кода перезапустите npm run dev. Фронтенд обновляется автоматически.
В этой версии совместный запуск всегда пересобирает сервер и не использует случайно старый dist.

## 3. Если нужно запускать ИМЕННО бэкенд из GitHub отдельно

Это альтернативный режим. Сначала остановите app/web полного MVP и общий npm run dev.
Не поднимайте вторую базу или второй API на тех же портах.

В отдельной папке сокомандника последовательность из его README:
1. npm ci
2. Создать .env из .env.example и заменить оба JWT-секрета разными случайными строками >=32 символов.
3. docker compose up -d --wait db
4. npm run prisma:generate
5. npm run prisma:deploy
6. npm run db:seed — если нужны демонстрационные аккаунты.
7. npm run start:dev

Проверка в другом терминале:
~~~cmd
curl.exe http://localhost:3000/api/v1/health
~~~
Ожидается JSON со status=ok и database=up.

Теперь в frontend именно полного MVP:
~~~cmd
npm ci
npm run dev
~~~
В frontend/.env.local (создаётся setup:env из корня) оставьте:
~~~dotenv
VITE_API_BASE_URL=/api/v1
API_PROXY_TARGET=http://127.0.0.1:3000
~~~
Путь запроса в браузере: localhost:5173/api/v1/auth/login.
Vite направляет его на API сокомандника: localhost:3000/api/v1/auth/login.
Данные формы и формат ответа совпадают. Бизнес-правила сервера сохранены.

## 4. Диагностика

Если промостраница открывается, но вход выдаёт ошибку сервера:
~~~cmd
node scripts/doctor.mjs
docker compose ps
docker compose logs --tail=80 app
~~~

Doctor проверяет API вместе с БД, интерфейс, прокси и ответ маршрута авторизации.
401 от /auth/me без токена — ожидаемый ответ, не ошибка запуска.

- API FAIL: сервер не запущен, нет подключения к БД, ошибка миграций/настроек или занят порт.
- API OK, прокси FAIL: проверьте API_PROXY_TARGET и способ запуска фронтенда.
- Везде OK, но login 401: неверные данные; для тестовых аккаунтов проверьте, запускали ли db:seed.
- Login/register 500 с JSON INTERNAL_SERVER_ERROR: нужна конкретная ошибка из журнала app.
  Этот статус нельзя уверенно объяснить одним лишь видом страницы.
- Ошибки 400: проверьте поля и пароль (>=8 символов, латинская буква и цифра).
- 409 при повторной регистрации: аккаунт уже существует.

### Порт 5432 занят

В .env поменяйте DB_PORT=5433 и DATABASE_URL на:
postgresql://jobsmatch:jobsmatch@localhost:5433/jobsmatch?schema=public

Внутри Docker app подключается к db:5432 — это внутренний адрес.
В отдельной папке GitHub с исходным Compose порт меняется в его docker-compose.yml.

### Сетевые обрывы npm (ECONNRESET)

Для сборки Docker можно указать в .env:
NPM_REGISTRY=https://registry.npmmirror.com

Затем повторить сборку. Это публичное стороннее зеркало cnpm; по умолчанию используется registry.npmjs.org.
Переписывание адресов из lock-файла выполняется только внутри сборки.
Версии и integrity-хеши пакетов сохраняются.

Для локальной установки:
~~~cmd
npm ci --registry=https://registry.npmmirror.com --no-audit --no-fund --maxsockets=3
npm --prefix frontend ci --registry=https://registry.npmmirror.com --no-audit --no-fund --maxsockets=3
~~~

Если Docker не находится в cmd, для вашей пользовательской установки:
~~~cmd
set "PATH=%LOCALAPPDATA%\Programs\DockerDesktop\resources\bin;%PATH%"
~~~

### Проверки разработчика

~~~cmd
npm test -- --runInBand
npm run frontend:test
npm run frontend:build
npm run test:e2e
~~~
Серверный E2E использует и очищает отдельную схему e2e; она должна быть тестовой.
После запуска учебного стенда:
~~~cmd
npm run test:integration
~~~
Эта проверка использует настоящий HTTP-клиент фронтенда через прокси.
Она создаёт уникальные тестовые аккаунты, вакансию и отклик. Выполнять на демонстрационной БД.
