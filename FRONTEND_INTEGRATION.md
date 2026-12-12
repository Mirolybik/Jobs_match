# Инструкция для фронтенда: новые функции

Документ описывает контракт API для функций соискателя, работодателя и администратора,
которые появились в бэкенде. Все примеры — для локального запуска.

- Базовый адрес: `http://localhost:7345/api/v1`
- Swagger: `http://localhost:7345/docs`
- Авторизация: `Authorization: Bearer <accessToken>`
- Деньги в ответах — рубли (`number`, 2 знака), в запросах тоже рубли.
- Время — `HH:mm`; дата — `YYYY-MM-DD`; день недели ISO: `1` — понедельник, `7` — воскресенье.

## Общие правила

### Пагинация

Все списочные эндпоинты принимают `page` (по умолчанию `1`) и `limit` (`20`, максимум `100`)
и возвращают:

```json
{
  "items": [],
  "meta": { "total": 0, "page": 1, "limit": 20, "pages": 0 }
}
```

У уведомлений дополнительно есть `unreadCount` рядом с `meta`.

### Ошибки

```json
{
  "statusCode": 409,
  "code": "CONFLICT",
  "message": "По этому отклику уже есть активный спор",
  "details": null,
  "path": "/api/v1/disputes",
  "timestamp": "2026-12-12T11:00:00.000Z"
}
```

| HTTP | `code` | Когда показывать |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | неверные поля формы, покажите `message` |
| 401 | `UNAUTHORIZED` | токен истёк — обновите или разлогиньте |
| 403 | `FORBIDDEN` | нет прав на действие |
| 404 | `NOT_FOUND` | объект удалён или недоступен |
| 409 | `CONFLICT` | повторное действие: уже в избранном, отзыв оставлен, спор закрыт |
| 422 | `BUSINESS_RULE_VIOLATION` | действие запрещено состоянием (например, отзыв до завершения) |
| 422 | `SCHEDULE_MISMATCH` | график вакансии не совпадает с графиком соискателя |
| 422 | `REVIEW_NOT_ALLOWED` | отзыв доступен только после `COMPLETED` |
| 422 | `DISPUTE_NOT_ALLOWED` | спор по отклику в неподходящем статусе |

Неизвестные поля в теле запроса отклоняются с `400`.

### Статусы

| Сущность | Значения |
| --- | --- |
| Отклик | `PENDING`, `INVITED`, `COMPLETED`, `REJECTED`, `WITHDRAWN` |
| Верификация | `NOT_SUBMITTED`, `PENDING`, `VERIFIED`, `REJECTED` |
| Спор | `OPEN`, `IN_REVIEW`, `RESOLVED`, `REJECTED` |
| Решение по спору | `CANDIDATE`, `EMPLOYER`, `NONE` |
| Запись заработка | `PLANNED`, `RECEIVED` |
| Уведомление | `VACANCY_MATCH`, `APPLICATION_STATUS`, `MESSAGE`, `REVIEW`, `VERIFICATION`, `DISPUTE`, `SYSTEM` |

---

## Соискатель

### 1. Избранные вакансии

| Метод | Путь | Описание |
| --- | --- | --- |
| GET | `/favorites?page=&limit=` | список избранного |
| GET | `/favorites/ids` | только ID для подсветки сердечек в каталоге |
| POST | `/vacancies/:id/favorite` | добавить |
| DELETE | `/vacancies/:id/favorite` | убрать |

`GET /favorites` возвращает обычную карточку вакансии плюс `favoritedAt`:

```json
{
  "items": [
    {
      "id": "vacancy-id",
      "title": "Бариста",
      "hourlyRate": 400,
      "status": "PUBLISHED",
      "company": { "id": "company-id", "name": "Кофейня «Ритм»", "isVerified": true },
      "schedule": [{ "dayOfWeek": 2, "day": "Вторник", "start": "18:00", "end": "22:00" }],
      "favoritedAt": "2026-12-12T10:00:00.000Z"
    }
  ],
  "meta": { "total": 1, "page": 1, "limit": 20, "pages": 1 }
}
```

Toggle-ответы: `{ "vacancyId": "...", "favorited": true }`.

Рекомендации:

- Загружайте `GET /favorites/ids` один раз при входе в каталог и держите `Set` в состоянии.
- После `POST`/`DELETE` обновляйте `Set` оптимистично, при ошибке откатывайте.
- На странице избранного показывайте бейдж «Вакансия закрыта», если `status !== "PUBLISHED"`.
  Удалять такую вакансию из избранного не нужно.

### 2. Планировщик заработка

| Метод | Путь | Описание |
| --- | --- | --- |
| GET | `/candidates/me/earnings?from=YYYY-MM-DD&to=YYYY-MM-DD` | план за период |
| POST | `/candidates/me/earnings` | добавить ручную запись |
| PATCH | `/candidates/me/earnings/:id` | изменить ручную запись |
| DELETE | `/candidates/me/earnings/:id` | удалить ручную запись |

Без `from`/`to` возвращается текущая неделя (понедельник–воскресенье). Максимум 367 дней.

Ответ `GET`:

```json
{
  "period": { "from": "2026-12-07", "to": "2026-12-13", "days": 7 },
  "summary": {
    "plannedAmount": 3200,
    "receivedAmount": 1600,
    "totalAmount": 4800,
    "plannedMinutes": 480,
    "receivedMinutes": 240,
    "totalMinutes": 720,
    "plannedCount": 2,
    "receivedCount": 1
  },
  "byDay": [
    {
      "date": "2026-12-08",
      "dayOfWeek": 2,
      "day": "Вторник",
      "plannedAmount": 1600,
      "receivedAmount": 0,
      "totalAmount": 1600,
      "plannedMinutes": 240,
      "receivedMinutes": 0,
      "totalMinutes": 240,
      "items": []
    }
  ],
  "items": [
    {
      "id": "application:<id>:2026-12-08:1080",
      "source": "APPLICATION",
      "applicationId": "application-id",
      "date": "2026-12-08",
      "dayOfWeek": 2,
      "day": "Вторник",
      "start": "18:00",
      "end": "22:00",
      "minutes": 240,
      "hourlyRate": 400,
      "amount": 1600,
      "status": "PLANNED",
      "statusLabel": "Запланировано",
      "note": null,
      "vacancy": { "id": "vacancy-id", "title": "Бариста" },
      "company": { "id": "company-id", "name": "Кофейня «Ритм»" }
    }
  ]
}
```

Как формируется план:

- `source: "APPLICATION"` — прогноз по откликам в статусах `INVITED` и `COMPLETED`.
  Для каждого дня периода, совпадающего с графиком вакансии, создаётся запись.
  `INVITED` → `PLANNED`, `COMPLETED` → `RECEIVED`.
- `source: "MANUAL"` — ручная запись, у неё `id` — UUID, `vacancy` и `company` равны `null`.
- Источники не объединяются: если соискатель вручную добавил ту же смену, будут обе записи.
  На UI можно визуально помечать источник иконкой.

Создание ручной записи:

```json
{
  "workDate": "2026-12-12",
  "start": "18:00",
  "end": "22:00",
  "hourlyRate": 400,
  "note": "Подработка в кофейне",
  "status": "PLANNED"
}
```

Правила:

- Укажите либо `start` + `end`, либо `minutes` (1–1440), но не оба варианта.
- Укажите либо `hourlyRate`, либо `amount`. Если есть ставка и нет суммы, сумма считается
  автоматически: `amount = hourlyRate × minutes / 60`.
- `amount` можно передать без ставки — тогда это фиксированный заработок за смену.
- `note` — до 500 символов, необязательно.
- `PATCH` частичный, но если передать `minutes` без `start`/`end`, время смены обнулится.
  Чтобы только изменить сумму, передавайте `{ "amount": 2000 }`.
- Удалять и изменять можно только `MANUAL`-записи. На `APPLICATION`-записи `PATCH`/`DELETE`
  вернут `404`.

UI-подсказка: рисуйте неделю из `byDay`, внутри дня — `items`, а сверху — `summary`.
Идентификатор `application:...` стабилен и подходит как React `key`.

### 3. Чат с работодателем

| Метод | Путь | Описание |
| --- | --- | --- |
| POST | `/applications/:id/conversation` | открыть/создать диалог по отклику |
| GET | `/conversations?page=&limit=` | список диалогов |
| GET | `/conversations/unread-count` | число непрочитанных |
| GET | `/conversations/:id` | карточка диалога |
| GET | `/conversations/:id/messages?page=&limit=` | история |
| POST | `/conversations/:id/messages` | отправить `{ "body": "..." }` |
| POST | `/conversations/:id/read` | отметить прочитанным |

Открыть диалог можно по отклику в статусе `PENDING`, `INVITED` или `COMPLETED`.
Для остальных — `409`.

Список диалогов:

```json
{
  "items": [
    {
      "id": "conversation-id",
      "applicationId": "application-id",
      "applicationStatus": "INVITED",
      "vacancy": { "id": "vacancy-id", "title": "Бариста" },
      "counterpart": {
        "id": "company-id",
        "role": "EMPLOYER",
        "name": "Кофейня «Ритм»",
        "email": "hr@ritm.ru"
      },
      "lastMessage": {
        "id": "message-id",
        "conversationId": "conversation-id",
        "body": "Отлично, ждём вас.",
        "mine": false,
        "read": false,
        "readAt": null,
        "sender": { "id": "employer-user-id", "role": "EMPLOYER" },
        "createdAt": "2026-12-12T10:05:00.000Z"
      },
      "unreadCount": 1,
      "lastMessageAt": "2026-12-12T10:05:00.000Z",
      "createdAt": "2026-12-12T10:00:00.000Z"
    }
  ],
  "meta": { "total": 1, "page": 1, "limit": 20, "pages": 1 }
}
```

Сообщения:

```json
{
  "items": [
    {
      "id": "message-id",
      "conversationId": "conversation-id",
      "body": "Здравствуйте!",
      "mine": true,
      "read": true,
      "readAt": "2026-12-12T10:01:00.000Z",
      "sender": { "id": "user-id", "role": "CANDIDATE" },
      "createdAt": "2026-12-12T10:00:30.000Z"
    }
  ],
  "meta": { "total": 1, "page": 1, "limit": 20, "pages": 1 }
}
```

Важно про порядок сообщений: **страница 1 — самые новые сообщения**, но внутри страницы
порядок от старых к новым. Для «чата» удобно запрашивать `page=1`, отображать как есть,
а при прокрутке вверх подгружать `page=2` и вставлять в начало.

Стратегия без WebSocket:

- В открытом диалоге опрашивайте `GET /messages?page=1&limit=50` каждые 5 секунд.
- Список диалогов и `unread-count` — каждые 15–30 секунд.
- Останавливайте опрос при `document.hidden`, возобновляйте при возврате фокуса.
- После отправки добавляйте сообщение оптимистично, затем заменяйте ответом сервера.
- При открытии диалога вызывайте `POST /read`: ответ `{ "updated": 2 }`.

### 4. Уведомления

| Метод | Путь | Описание |
| --- | --- | --- |
| GET | `/notifications?unreadOnly=true&page=&limit=` | список + `unreadCount` |
| GET | `/notifications/unread-count` | только счётчик |
| POST | `/notifications/:id/read` | прочитать одно |
| POST | `/notifications/read-all` | прочитать все |
| DELETE | `/notifications/:id` | удалить |

```json
{
  "items": [
    {
      "id": "notification-id",
      "type": "MESSAGE",
      "typeLabel": "Новое сообщение",
      "title": "Новое сообщение",
      "body": "Отлично, ждём вас.",
      "data": { "conversationId": "conversation-id", "applicationId": "application-id" },
      "read": false,
      "readAt": null,
      "createdAt": "2026-12-12T10:05:00.000Z"
    }
  ],
  "meta": { "total": 1, "page": 1, "limit": 20, "pages": 1 },
  "unreadCount": 1
}
```

`POST /:id/read` возвращает обновлённое уведомление, `POST /read-all` —
`{ "updated": 3 }`, `DELETE` — `{ "deleted": true }`.

Куда вести по клику (используйте `data`):

| `type` | Поля `data` | Переход |
| --- | --- | --- |
| `VACANCY_MATCH` | `vacancyId` | карточка вакансии |
| `APPLICATION_STATUS` | `applicationId`, `vacancyId`, `status` | отклик соискателя / инбокс работодателя |
| `MESSAGE` | `conversationId`, `applicationId` | диалог |
| `REVIEW` | `reviewId`, `applicationId` | отзывы по отклику |
| `VERIFICATION` | `verificationId`, `companyId` | кабинет верификации |
| `DISPUTE` | `disputeId`, `applicationId` | карточка спора |

Колокольчик: `GET /notifications/unread-count` → `{ "unreadCount": 3 }`.

### 5. Отзывы

| Метод | Путь | Доступ |
| --- | --- | --- |
| POST | `/applications/:id/reviews` | участник отклика |
| GET | `/applications/:id/reviews` | участник / админ |
| GET | `/companies/:id/reviews` | публично |
| GET | `/companies/me/reviews` | работодатель |
| GET | `/candidates/me/reviews` | соискатель |
| GET | `/candidates/:id/reviews` | работодатель / админ |

Создание:

```json
{ "rating": 5, "comment": "Выплатили вовремя, всё честно." }
```

- `rating` — целое 1–5.
- `comment` — от 3 до 2000 символов, необязателен.
- Отзыв доступен только при `application.status === "COMPLETED"`.
- Каждая сторона может оставить ровно один отзыв; повтор — `409`.
- Соискатель оценивает компанию, работодатель — соискателя. Тип определяется автоматически.

Списки отзывов (`/companies/:id/reviews` и `/companies/me/reviews`) возвращают
`items`, `meta` и `summary`:

```json
{
  "items": [],
  "meta": { "total": 0, "page": 1, "limit": 20, "pages": 0 },
  "summary": {
    "averageRating": 4.8,
    "count": 12,
    "distribution": { "1": 0, "2": 0, "3": 1, "4": 1, "5": 10 }
  }
}
```

В карточке отклика есть флаг `canReview` — показывайте кнопку «Оставить отзыв»
только если `canReview === true`. В списке откликов по отклику можно запросить
`GET /applications/:id/reviews`, чтобы понять, оставлял ли пользователь отзыв.

---

## Работодатель

### 1. Входящие отклики и завершение работы

| Метод | Путь | Описание |
| --- | --- | --- |
| GET | `/applications/inbox?status=&page=&limit=` | все отклики по вакансиям компании |
| POST | `/applications/:id/invite` | пригласить (`PENDING → INVITED`) |
| POST | `/applications/:id/reject` | отказать (`PENDING → REJECTED`) |
| POST | `/applications/:id/complete` | завершить работу (`INVITED → COMPLETED`) |

`GET /applications/inbox` — единый список для кабинета работодателя, не нужно обходить
вакансии по одной. `status` — необязательный фильтр по `ApplicationStatus`.

Флаги в карточке отклика для работодателя:

- `canDecide` — доступны кнопки «Пригласить»/«Отказать» (статус `PENDING`);
- `canComplete` — доступна кнопка «Работа выполнена» (статус `INVITED`);
- `canReview` — можно оставить отзыв (статус `COMPLETED`).

`POST /complete` возвращает обновлённый отклик с `status: "COMPLETED"` и `completedAt`.
После этого соискатель получает уведомление и тоже может оставить отзыв.

Статусная цепочка: `PENDING → INVITED → COMPLETED`, боковые ветки `REJECTED` и `WITHDRAWN`.
Повторное приглашение/отказ/завершение вернёт `409`.

### 2. Верификация компании

| Метод | Путь | Описание |
| --- | --- | --- |
| GET | `/companies/me/verification` | текущий статус и последняя заявка |
| POST | `/companies/me/verification` | подать заявку |

```json
{
  "companyId": "company-id",
  "status": "PENDING",
  "statusLabel": "На проверке",
  "verifiedAt": null,
  "canSubmit": false,
  "lastRequest": {
    "id": "verification-id",
    "status": "PENDING",
    "statusLabel": "На проверке",
    "company": { "id": "company-id", "name": "Пекарня «Утро»", "city": "Москва" },
    "inn": "7701234567",
    "ogrn": "1157746123456",
    "contactName": "Пётр Иванов",
    "contactPhone": "+7 999 765-43-21",
    "comment": "Просим подтвердить компанию.",
    "adminComment": null,
    "reviewer": null,
    "submittedAt": "2026-12-12T10:00:00.000Z",
    "reviewedAt": null
  }
}
```

Заявка:

```json
{
  "inn": "7701234567",
  "ogrn": "1157746123456",
  "contactName": "Пётр Иванов",
  "contactPhone": "+7 999 765-43-21",
  "comment": "Просим подтвердить компанию."
}
```

- `contactName` и `contactPhone` обязательны.
- `inn` — 10 или 12 цифр, `ogrn` — 13 или 15 цифр, оба необязательны.
- `comment` — до 2000 символов.
- Подать можно, если `canSubmit === true`. При `PENDING` — `409`, при `VERIFIED` — `409`.
- После `REJECTED` можно подать повторно; `canSubmit` снова станет `true`.
- Причина отказа придёт в `lastRequest.adminComment` и в уведомлении `VERIFICATION`.

Статусы в интерфейсе: `NOT_SUBMITTED` — форма, `PENDING` — «На проверке»,
`VERIFIED` — зелёная галочка, `REJECTED` — причина и кнопка повторной подачи.

### 3. Чат и отзывы

Чат тот же: `GET /conversations`, `POST /applications/:id/conversation`,
`GET/POST /conversations/:id/messages`, `POST /conversations/:id/read`.
У работодателя `counterpart` — соискатель.

Отзывы: `GET /companies/me/reviews` — отзывы о компании,
`GET /candidates/:id/reviews` — отзывы о конкретном соискателе (откройте со страницы отклика).

---

## Администратор

### 1. Верификация компаний

| Метод | Путь | Описание |
| --- | --- | --- |
| GET | `/admin/verifications?status=&page=&limit=` | очередь заявок |
| GET | `/admin/verifications/:id` | карточка |
| PATCH | `/admin/verifications/:id` | решение |

Решение:

```json
{ "status": "VERIFIED", "adminComment": "Документы в порядке." }
```

- `status` — только `VERIFIED` или `REJECTED`.
- Для `REJECTED` комментарий обязателен (иначе `400`).
- Повторное решение по уже рассмотренной заявке — `409`.
- После решения компания получает `verificationStatus`, уведомление и запись в аудите.

Список компаний для фильтра: `GET /admin/companies?verificationStatus=PENDING`
(также поддерживаются `status` и `search`).

### 2. Споры

| Метод | Путь | Описание |
| --- | --- | --- |
| GET | `/admin/disputes?status=&page=&limit=` | все споры |
| GET | `/admin/disputes/:id` | карточка |
| GET | `/admin/disputes/:id/messages` | все сообщения, включая внутренние |
| POST | `/admin/disputes/:id/messages` | сообщение / внутренняя заметка |
| PATCH | `/admin/disputes/:id` | взять в работу, решить или отклонить |

Взять в работу: `{ "status": "IN_REVIEW" }`.

Решение:

```json
{
  "status": "RESOLVED",
  "resolutionComment": "Спор решён в пользу соискателя.",
  "resolvedInFavorOf": "CANDIDATE"
}
```

Отклонение: `{ "status": "REJECTED", "resolutionComment": "Недостаточно оснований." }`.

- Для `RESOLVED` обязательны `resolutionComment` и `resolvedInFavorOf`
  (`CANDIDATE`, `EMPLOYER` или `NONE`).
- Закрытый спор (`RESOLVED`/`REJECTED`) нельзя изменить или комментировать — `409`.
- Внутренняя заметка: `POST /messages` с `{ "body": "...", "isInternal": true }`.
  Она видна только администратору и не попадает в уведомления участникам.
- Обычное сообщение администратора уходит обеим сторонам и создаёт уведомление `DISPUTE`.

Карточка спора:

```json
{
  "id": "dispute-id",
  "applicationId": "application-id",
  "initiatorRole": "CANDIDATE",
  "reason": "Условия оплаты",
  "description": "В вакансии одна ставка, на смене предложили другую.",
  "status": "OPEN",
  "statusLabel": "Открыт",
  "resolutionComment": null,
  "resolvedInFavorOf": null,
  "initiator": { "id": "user-id", "email": "oleg@jobsmatch.ru", "role": "CANDIDATE" },
  "resolver": null,
  "application": {
    "id": "application-id",
    "status": "INVITED",
    "vacancy": {
      "id": "vacancy-id",
      "title": "Курьер",
      "company": { "id": "company-id", "name": "Кофейня «Ритм»" }
    },
    "candidate": { "id": "candidate-id", "fullName": "Олег Петров" }
  },
  "messageCount": 2,
  "createdAt": "2026-12-12T10:00:00.000Z",
  "updatedAt": "2026-12-12T10:05:00.000Z",
  "resolvedAt": null
}
```

### 3. Публичная карточка компании

`GET /companies/:id` — без авторизации. Возвращает поля компании плюс
`publishedVacancyCount`:

```json
{
  "id": "company-id",
  "name": "Кофейня «Ритм»",
  "city": "Москва",
  "address": "ул. Тверская, 12",
  "description": "Кофейня в центре города",
  "status": "ACTIVE",
  "verificationStatus": "VERIFIED",
  "isVerified": true,
  "verifiedAt": "2026-12-12T10:00:00.000Z",
  "publishedVacancyCount": 3
}
```

Используйте `isVerified` для галочки рядом с названием компании во всех карточках
вакансий и откликов — эти поля уже приходят в `company` каждого ответа.

---

## Соискатель: споры

| Метод | Путь | Описание |
| --- | --- | --- |
| POST | `/disputes` | открыть спор |
| GET | `/disputes/me?status=&page=&limit=` | мои споры |
| GET | `/disputes/:id` | карточка |
| GET | `/disputes/:id/messages` | обсуждение без внутренних заметок |
| POST | `/disputes/:id/messages` | сообщение `{ "body": "..." }` |

Создание:

```json
{
  "applicationId": "application-id",
  "reason": "Невыплата заработной платы",
  "description": "Отработал две смены, оплата не поступила."
}
```

- Открыть спор может участник отклика в статусе `INVITED` или `COMPLETED`.
- `reason` — 3–200 строки, `description` — 10–4000 символов.
- Один активный спор на отклик; повтор — `409`.
- Вторая сторона и все администраторы получают уведомление `DISPUTE`.

---

## Навигация и мобильная адаптация

Бэкенд отдаёт всё, что нужно для бейджей и адаптивного меню:

| Элемент | Источник |
| --- | --- |
| Непрочитанные сообщения | `GET /conversations/unread-count` |
| Непрочитанные уведомления | `GET /notifications/unread-count` |
| Новые отклики работодателя | `GET /applications/inbox?status=PENDING` → `meta.total` |
| Заявки на верификацию | `GET /admin/verifications?status=PENDING` → `meta.total` |
| Открытые споры | `GET /admin/disputes?status=OPEN` → `meta.total` |
| Подходящие вакансии | `GET /notifications?unreadOnly=true` с типом `VACANCY_MATCH` |

Рекомендации по интерфейсу:

- Нижняя мобильная навигация: «Вакансии», «Избранное», «Отклики/Чат», «Заработок», «Профиль»
  для соискателя; «Вакансии», «Отклики», «Чат», «Компания», «Профиль» для работодателя.
  Бейджи берите из эндпоинтов выше.
- Для мобильных карточек используйте `limit=10–20`, не грузите всю историю чата сразу.
- Диалог на мобильном — отдельный экран; список диалогов скрывайте через маршрут,
  а не через CSS.
- Не опрашивайте API в фоне: останавливайте polling при `document.hidden`.
- Числовые суммы форматируйте как рубли (`Intl.NumberFormat('ru-RU')`), время —
  как есть (`HH:mm`).
- Для пустых состояний используйте `meta.total === 0`, а не длину массива.

## Чек-лист интеграции

1. Добавить API-клиенту методы для новых путей и обработку `code` из ошибок.
2. Подключить счётчики в шапку и мобильное меню.
3. Соискатель: избранное, планировщик, чат, уведомления, отзывы, споры.
4. Работодатель: инбокс с фильтром статуса, завершение работы, верификация, чат, отзывы.
5. Администратор: очередь верификаций, арбитраж споров, фильтр компаний.
6. Проверить сценарий: отклик → приглашение → завершение → два отзыва → спор → решение.
7. Проверить мобильную вёрстку и остановку polling при уходе со страницы.
