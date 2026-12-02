# TournamentHub
 
Курсовая работа по веб-программированию на JS, второй рейтинг 5 семестра.
Группа cs-304(c), Литвиненко Роман Гиланиевич. Преподаватель Самуратов А. Т.
 
Сайт для учёта спортивного турнира: команды, составы, расписание, результаты матчей и турнирная таблица. Есть три роли: организатор, судья и тренер (в коде капитан команды).
 
Что в проекте:
 
- api: сервер на NestJS и MongoDB
- web: сайт на Next.js
- report-service: отдельный сервис отчётов на Express
- docs: документация, схема коллекций, список аккаунтов
## Запуск
 
Нужен Node.js 20.19 или новее и MongoDB с replica set (у меня Atlas). В api и report-service копируем `.env.example` в `.env` и заполняем MONGODB_URI, JWT_SECRET и REPORT_SERVICE_KEY (в обоих проектах одинаковый).
 
```
cd api && npm install && npm run seed
cd ../web && npm install
cd ../report-service && npm install
```
 
Потом в трёх терминалах: `npm start` в report-service, `npm run start:dev` в api, `npm run dev` в web. Сайт на http://localhost:3001. На Windows собранную версию запускает `start-demo.cmd`, как поставить на другом компьютере написано в docs/run-on-another-computer.md.
 
Тесты: `npm test` и `npm run test:int` в api, `npm test` в report-service.
 
Логины и пароли демо-аккаунтов: docs/accounts.txt.
 
## ИИ
 
Пользовался Claude (Anthropic): помогал с кодом и документацией. Проверял тестами и руками на сайте, seed, тесты и сборку запускал сам.
