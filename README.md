# TournamentHub

Учёт спортивного турнира: круговые турниры на 4-8 команд, составы, расписание, результаты судей с историей исправлений, турнирная таблица, отчёт по турам, обновления в реальном времени.

Курсовая работа по дисциплине «Веб-программирование на JS», ТЗ №15. Автор: Литвиненко Роман Гиланиевич, группа cs-304(c).

## Структура

| Каталог | Содержимое |
|---|---|
| api | основной сервер: NestJS (адаптер Express), TypeScript, Mongoose, Socket.IO, GraphQL |
| web | клиент Next.js (App Router), TypeScript |
| report-service | отдельный сервис отчётов на Express |
| scripts/prisma-read | изолированный пример чтения коллекции sports через Prisma и сравнение с Mongoose |
| docs | OpenAPI, схема коллекций, таблица переходов, события, кеш, GraphQL, эксперименты, чек-лист |
| app.js, server.js, config | исходный учебный пример на чистом Express (см. ниже) |
| requests.http | исполняемые HTTP-примеры (расширение REST Client для VS Code) |

## Версии

Node.js 20.19 или новее (проверялось на 22). NestJS 12.6, Mongoose 9.13, Socket.IO 4.8, graphql 16.15, graphql-http 1.23, TypeScript 6.0 (api) и 5.9 (web), Next.js 16.4.6, React 19.3.0, Express 5.3 (report-service), Prisma 6.19.3 (отдельный пример), MongoDB 6 или новее с replica set. Точные версии зафиксированы в package-lock.json каждого пакета.

## Переменные окружения

Файлы `.env.example` лежат в api, web и report-service. Скопируйте каждый в `.env` (в web в `.env.local`) и подставьте значения. Секреты не коммитятся (.env в .gitignore), в клиентскую сборку попадают только адреса.

| Переменная | Где | Назначение |
|---|---|---|
| MONGODB_URI | api | рабочая база, должна быть replica set |
| MONGODB_URI_TEST | api | отдельная тестовая база, имя содержит `test` |
| JWT_SECRET | api | длинная случайная строка для подписи JWT |
| WEB_ORIGIN | api | адрес клиента для CORS и Socket.IO, по умолчанию http://localhost:3001 |
| PORT | api, report-service | порты, по умолчанию 4000 и 4100 |
| REPORT_SERVICE_URL | api | адрес сервиса отчётов |
| REPORT_SERVICE_KEY | api, report-service | внутренний ключ, в обоих процессах одинаковый |
| NEXT_PUBLIC_API_URL | web | публичный адрес REST API (с /api/v1) |
| NEXT_PUBLIC_SOCKET_URL | web | адрес Socket.IO |
| NEXT_PUBLIC_GRAPHQL_URL | web | адрес /graphql |

Случайную строку для секретов можно получить командой `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

## MongoDB и транзакции

Транзакции работают только на replica set. Подходит Atlas или одноузловой локальный набор:

```
mongod --dbpath ./data --replSet rs0 --bind_ip 127.0.0.1
mongosh --eval "rs.initiate()"
```

Строка подключения: `mongodb://127.0.0.1:27017/tournamenthub?replicaSet=rs0`. Тестовая база это другое имя базы на том же наборе, например `tournamenthub_test`. Обычный standalone не подходит.

## Установка и запуск

```
cd api && npm install
cd ../web && npm install
cd ../report-service && npm install
```

Разработка, три терминала:

```
cd report-service && npm start
cd api && npm run seed && npm run start:dev
cd web && npm run dev
```

Production-сборка и запуск именно собранной версии:

```
cd api && npm run build && npm run start:prod
cd web && npm run build && npm run start
cd report-service && npm start
```

Запуск с пустой базой: выполнить `npm run seed` в api (повторный запуск ничего не дублирует), остальное создаётся через сайт.

Запуск на другом компьютере (например, в университете): docs/run-on-another-computer.md. На Windows собранные версии трёх процессов запускает двойной клик по `start-demo.cmd` в корне проекта.

## Проверки

| Что | Команда (каталог) |
|---|---|
| типы api | `npm run typecheck` (api) |
| линтер api | `npm run lint` (api) |
| unit-тесты | `npm test` (api), 24 проверки без базы |
| интеграционные тесты | `npm run test:int` (api), нужна MONGODB_URI_TEST |
| тесты сервиса отчётов | `npm test` (report-service), 6 проверок |
| типы и линтер web | `npx tsc --noEmit` и `npm run lint` (web) |
| сборка web | `npm run build` (web) |

Unit-тесты (jest): расчёт таблицы (очки, разность, общее место, исправление без двойного начисления, ручной расчёт), построение кругового расписания, экранирование CSV и нейтрализация формул, ограниченный кеш с TTL, клиент сервиса отчётов с подменой fetch.
Интеграционные тесты (node:test, настоящая тестовая MongoDB, настоящее HTTP-приложение): главный процесс с исправлением и историей, доступ (401, 403, 404), валидация без побочных записей, конфликты 409, конкурирующие команды, потоковый CSV, кеш, две GraphQL Query с отказами, сбой сервиса отчётов, два окна Socket.IO.
Что используют заглушки: клиент отчётов в unit-тесте подменяет fetch (не доказывает совместимость с реальным сервисом); в интеграционном тесте отказа сервиса отчётов вместо report-service работает небольшой тестовый HTTP-сервер (реальный сервис проверяется своими тестами). Тесты не доказывают поведение под нагрузкой и в нескольких процессах API: кеш хранится в памяти одного процесса.

Воспроизводимые эксперименты (конкурирующие команды, кеш, explain, Socket, CSV, остановленный сервис) описаны в docs/experiments.md.

## Демо-пользователи

Пароль у всех Password12345.

| Email | Роль |
|---|---|
| organizer@test.kz | организатор |
| referee1@test.kz, referee2@test.kz | судьи |
| captain1@test.kz ... captain8@test.kz | капитаны |
| outsider@test.kz | посторонний пользователь без команд |

Seed создаёт пользователей, дерево видов спорта, четыре турнира в разных состояниях (завершённый, идущий с исправлениями, с расписанием без результатов, черновик), команды, игроков, матчи, результаты и историю, всего больше 30 связанных операций. Даты расписания считаются от момента запуска seed.

## Правила, не заданные в ТЗ

- Регистрация всегда создаёт капитана; организаторы и судьи создаются seed.
- Счёт целый от 0 до 99. Количество игроков в составе до 30, номер от 1 до 99 и уникален в команде.
- Расписание: тур n начинается через n-1 суток после startDate (по умолчанию завтра). Судьи назначаются матчам по кругу.
- Черновик турнира виден только организатору-владельцу и капитанам его команд.
- После завершения турнира результаты и составы изменить нельзя.
- Время хранится в UTC, в интерфейсе выводится в Asia/Almaty.

## Аутентификация

JWT со сроком 60 минут хранится только в памяти страницы, после обновления нужен повторный вход. Выход очищает токен на клиенте и закрывает Socket, сервер токены не отзывает. Роль, членство и владелец объекта проверяются на сервере при каждом запросе.

## Соответствие учебному Express-примеру

Исходный пример (app.js, server.js, config/database.js) оставлен в корне. Маршрут `GET /` с middleware-логгером в app.js соответствует контроллеру и глобальному фильтру/пайпам NestJS: `AppController` (`GET /api/v1/health`), `AllExceptionsFilter` и `ValidationPipe` в api/src/app.setup.ts. Реальные Express-маршруты используются в report-service.

## Prisma

```
cd scripts/prisma-read
npm install
npx prisma generate
npm run read
```

Скрипт читает коллекцию `sports` через Prisma (модель Sport, `@@map("sports")`, `_id` сопоставлен с `id` типа String с `@db.ObjectId`, `parentId` с `@db.ObjectId`) и тем же запросом через Mongoose, сравнивает результаты и ничего не пишет. Основной путь записи остался в Mongoose, потому что на нём построены транзакции, версии и сервисы. Prisma удобна типизированными запросами по схеме, Mongoose даёт валидацию, хуки и сессии транзакций, которые приложению нужны.

## Таблица ответственности

Работа выполнена одним студентом, поэтому ответственный за все пункты один.

| Функция или страница | Ответственный | Основные файлы | Тесты |
|---|---|---|---|
| Регистрация, вход, роли | Литвиненко Р. | api/src/auth, web/src/app/login, register | test/api.int.ts (доступ) |
| Турниры, команды, расписание | Литвиненко Р. | api/src/tournaments, web/src/components/tournament | round-robin.spec.ts, api.int.ts |
| Результаты, исправления, история | Литвиненко Р. | matches.service.ts, web/src/app/referee | standings.spec.ts, api.int.ts |
| Таблица, отчёты, кеш, CSV | Литвиненко Р. | standings.ts, report.ts, common/cache.service.ts, reports.service.ts | ttl-cache.spec.ts, csv.spec.ts |
| Socket.IO | Литвиненко Р. | api/src/events, TournamentView.tsx | api.int.ts (два окна) |
| GraphQL, сервис отчётов, Prisma | Литвиненко Р. | api/src/graphql, report-service, scripts/prisma-read | api.int.ts, report-service/test |

## Использованные средства ИИ

Для подготовки использовался ассистент Claude (Anthropic): подсказки по архитектуре, черновики кода и документации. Результат проверялся проверкой типов, линтером, автоматическими тестами (команды выше), ручным прохождением чек-листа docs/checklist.md и чтением кода. Раздел нужно дополнить фактами: что именно было проверено и исправлено лично.

## Документация

OpenAPI: docs/openapi.yaml. Схема коллекций, индексы, формулы отчётов и контрольный пример: docs/collections.md. Таблица переходов: docs/transitions.md. События, кеш, контракт сервиса: docs/events-cache-service.md. GraphQL: docs/graphql.md. Эксперименты: docs/experiments.md. Чек-лист приёмки: docs/checklist.md. HTTP-примеры: requests.http.
