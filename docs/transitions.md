# Таблица переходов

| Операция | Вход | Роль | Допустимое состояние | Изменяемые документы | Результат и отказы |
|---|---|---|---|---|---|
| POST /tournaments | name, maxTeams 4-8, description, location, sportId | организатор | нет | tournaments (draft) | 201; 400 поля; 403 не организатор; 400 неизвестный sportId |
| POST /tournaments/:id/teams | name, captainEmail | организатор-владелец | турнир draft, команд меньше maxTeams | tournaments (guardVersion), teams | 201; 409 состав закрыт, лимит, дубликат названия; 404 чужой турнир; 400 нет такого капитана |
| DELETE /tournaments/:id/teams/:teamId | нет | организатор-владелец | draft | teams, players | 204; 409 состав закрыт |
| POST /tournaments/:id/schedule | refereeIds, startDate | организатор-владелец | draft, минимум 4 команды | tournaments (status scheduled, version, guardVersion), matches | 201; 409 расписание уже есть, мало команд; 400 судьи не найдены |
| POST /matches/:id/result | homeScore, awayScore | назначенный судья | матч scheduled, турнир scheduled, обе команды в турнире | tournaments (guardVersion), matches (finished, version), matchhistories (entered) | 201; 409 результат уже внесён, турнир завершён; 404 чужой матч; 400 счёт |
| PATCH /matches/:id/result | homeScore, awayScore, reason, version | назначенный судья | матч finished, турнир scheduled, version совпадает | tournaments (guardVersion), matches (version +1), matchhistories (corrected) | 200; 409 устаревшая version, не сыгран, турнир завершён |
| POST /tournaments/:id/finish | нет | организатор-владелец | scheduled, все матчи finished | tournaments (finished, version, guardVersion) | 200; 409 не все матчи сыграны, уже завершён |
| POST /teams/:id/players | name, number | капитан этой команды | турнир не finished, игроков меньше 30 | teams (version как защита), players | 201; 409 номер занят, лимит, турнир завершён; 404 чужая команда |
| DELETE /teams/:id/players/:playerId | нет | капитан этой команды | турнир не finished | players | 204 |
| POST/PATCH/DELETE /sports | name, parentId, version | организатор | PATCH совпадает version; DELETE нет вложенных и турниров | sports | 201, 200, 204; 409 дубликат, устаревшая version, справочник используется |

## Порядок проверок

Формат (DTO, 400), затем вход (401), роль (403), владелец или назначенный судья (404 для чужого), затем состояние (409). Все связанные изменения выполняются в одной транзакции MongoDB.

## Согласованность конкурирующих команд

Команды, которые меняют один турнир, первым действием в транзакции увеличивают guardVersion документа турнира. Две конкурирующие транзакции конфликтуют на записи этого документа, одна из них повторяется и перечитывает условия. Поэтому допуск последней команды и расписание, результат и завершение турнира, исправление и завершение турнира не могут одновременно нарушить правило. Уникальные индексы дополняют эту проверку. Повторный запрос не начисляет результат второй раз: внесение требует статуса scheduled, исправление требует актуальной version.

## Статусы турнира

draft, затем scheduled (после расписания), затем finished (после завершения). Обратных переходов нет.
