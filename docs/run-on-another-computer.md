# Запуск на другом компьютере (Windows)

Сайт состоит из трёх программ: сервис отчётов (порт 4100), основной API (порт 4000) и сайт (порт 3001). База данных находится в облаке MongoDB Atlas, поэтому на компьютере нужен интернет, а саму базу переносить не надо. Демо-данные уже лежат в базе.

Все команды ниже выполняются в обычной командной строке (Win+R, ввести `cmd`, Enter), а не в PowerShell: в PowerShell на учебных компьютерах часто запрещён запуск `npm`.

## 0. Дома, заранее

1. Atlas: Network Access → IP Access List. Должна быть строка `0.0.0.0/0` (Allow Access From Anywhere). Иначе из университета база не подключится.
2. Выполнить `node -v` и запомнить версию (нужна 20.19 или новее).
3. Убедиться, что собранные версии работают: `npm run build` в `api` и в `web`, затем `start-demo.cmd` и вход на http://localhost:3001.

## Вариант А. Готовая папка на флешке (быстрее, установка не нужна)

Дома:

1. Скачать с https://nodejs.org/en/download портативную версию: Windows Binary (.zip), x64, той же версии, что показал `node -v`.
2. Распаковать архив так, чтобы файл `node.exe` лежал прямо в папке `node-portable` внутри проекта: `pgu-webJS-tournamenthub\node-portable\node.exe`.
3. Скопировать всю папку проекта на флешку, вместе с `node_modules`, `.env`, `dist`, `.next` и `node-portable`. Копирование может занять 5-15 минут. Папка содержит пароли, на публичные диски её не выкладывать.

В университете:

1. Вставить флешку, открыть папку проекта.
2. Дважды щёлкнуть `start-demo.cmd`. Откроются три чёрных окна: report-service, api, web. Не закрывать.
3. Подождать около 20 секунд, пока в окне api появится `Nest application successfully started`, а в окне web `Ready`.
4. Открыть Chrome и перейти на http://localhost:3001.

## Вариант Б. Установка с GitHub (если флешку использовать нельзя)

Нужно приходить заранее: установка и сборка занимают 10-20 минут.

### Быстрый способ: один скрипт

1. Скачать код: на GitHub выбрать ветку `full-build`, Code → Download ZIP, распаковать в папку, например на рабочий стол.
2. Если `node -v` показывает, что Node.js нет или версия ниже 20.19, положить портативный Node.js в папку `node-portable` внутри проекта (см. вариант А, пункт 1). Скрипт найдёт его сам.
3. Дважды щёлкнуть `setup-from-github.cmd`. Скрипт спросит пароль от базы Atlas (пользователь admin), создаст оба файла `.env`, установит пакеты, соберёт api и web и запустит сайт. Занимает 10-20 минут.
4. Открыть http://localhost:3001.

Если на каком-то шаге ошибка, скрипт остановится и покажет её. Ниже те же действия вручную.

### Те же действия вручную

1. Открыть `cmd` и проверить `node -v`. Если Node.js нет или версия ниже 20.19, скачать портативную версию (см. вариант А, пункт 1), распаковать, например, на рабочий стол в папку `node-portable` и в каждом новом окне `cmd` выполнять:
```
set PATH=C:\путь\к\node-portable;%PATH%
```
2. Получить код. Если установлен git:
```
git clone -b full-build https://github.com/pOmaWD/pgu-webJS-tournamenthub.git
```
Если git нет: открыть репозиторий на GitHub, выбрать ветку `full-build`, Code → Download ZIP, распаковать.
3. Установить пакеты в трёх папках:
```
cd pgu-webJS-tournamenthub\api
npm install
cd ..\web
npm install
cd ..\report-service
npm install
cd ..
```
4. Создать файлы с настройками (они не хранятся в репозитории).

Файл `api\.env`:
```
PORT=4000
MONGODB_URI=mongodb+srv://admin:ПАРОЛЬ@datashare.byir1cg.mongodb.net/tournamenthub?retryWrites=true&w=majority
MONGODB_URI_TEST=mongodb+srv://admin:ПАРОЛЬ@datashare.byir1cg.mongodb.net/tournamenthub_test?retryWrites=true&w=majority
JWT_SECRET=любая_длинная_строка_1
WEB_ORIGIN=http://localhost:3001
REPORT_SERVICE_URL=http://localhost:4100
REPORT_SERVICE_KEY=любая_длинная_строка_2
```
Файл `report-service\.env`:
```
PORT=4100
REPORT_SERVICE_KEY=любая_длинная_строка_2
```
Значение `REPORT_SERVICE_KEY` в двух файлах должно совпадать. Создавать файлы так: `copy api\.env.example api\.env`, затем `notepad api\.env`.

5. Собрать обе части:
```
cd api
npm run build
cd ..\web
npm run build
cd ..
```
6. Запустить `start-demo.cmd` двойным щелчком и открыть http://localhost:3001.

## Проверка перед показом

1. Войти как `organizer@test.kz`, пароль `Password12345`. Должен открыться каталог турниров.
2. Открыть «Первенство школ Павлодара по баскетболу»: видны таблица и матчи.
3. Второй профиль браузера: Chrome, окно инкогнито (Ctrl+Shift+N) или второй профиль. Войти как `referee1@test.kz`.

## Учётные записи

Пароль у всех Password12345.

| Роль | Логин |
|---|---|
| организатор | organizer@test.kz |
| судья | referee1@test.kz, referee2@test.kz |
| капитан | captain1@test.kz ... captain8@test.kz |
| посторонний | outsider@test.kz |

Все логины и команды тренеров записаны в docs/accounts.txt (пароль у всех Password12345).

## Если что-то не работает

| Симптом | Что делать |
|---|---|
| `npm` не найден | Node.js не в PATH: выполнить `set PATH=...\node-portable;%PATH%` или запускать через `start-demo.cmd` с папкой node-portable рядом |
| Ошибка «выполнение сценариев отключено» | Запускать из `cmd`, не из PowerShell |
| `EADDRINUSE` или порт занят | Закрыть все чёрные окна и запустить `start-demo.cmd` заново |
| В окне api `MongoServerSelectionError` или `ENOTFOUND` | Нет интернета или сеть блокирует Atlas. Проверить Atlas → Network Access (`0.0.0.0/0`), раздать интернет с телефона |
| Вход не работает, сайт пишет об ошибке сети | Окно api ещё запускается: подождать 20 секунд и обновить страницу |
| Нужны чистые демо-данные | `cd api`, затем `npm run seed:reset` (удаляет турниры, команды, матчи и историю, пользователей не трогает) |
