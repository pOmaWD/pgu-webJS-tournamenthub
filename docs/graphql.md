# GraphQL

Адрес: `POST /graphql` (без префикса /api/v1). Нужен заголовок `Authorization: Bearer ...`, без него ответ 401 в общем формате ошибок. Обе Query вызывают те же методы TournamentsService, что и REST, поэтому действуют те же правила видимости: чужой черновик даёт ошибку NOT_FOUND.

Ограничения: длина запроса до 2000 символов (400), вложенность выборки до 4 уровней (ошибка QUERY_TOO_DEEP), limit от 1 до 50 (ошибка BAD_REQUEST). Один запрос списка берёт всю страницу и подпись вида спорта одним запросом к базе, а не по одному запросу на строку.

## Схема

```graphql
type Tournament {
  id: ID!
  name: String!
  description: String!
  status: String!
  location: String!
  maxTeams: Int!
  sport: String
  createdAt: String!
}

type TournamentPage {
  items: [Tournament!]!
  page: Int!
  limit: Int!
  total: Int!
}

type StandingRow {
  place: Int!
  teamId: ID!
  teamName: String!
  played: Int!
  wins: Int!
  draws: Int!
  losses: Int!
  goalsFor: Int!
  goalsAgainst: Int!
  goalDiff: Int!
  points: Int!
}

type Query {
  tournaments(page: Int = 1, limit: Int = 10): TournamentPage!
  tournamentStandings(id: ID!): [StandingRow!]!
}
```

## Пример 1: список

```graphql
{
  tournaments(page: 1, limit: 5) {
    total
    items { id name status sport }
  }
}
```

## Пример 2: таблица

```graphql
{
  tournamentStandings(id: "64f0c0000000000000000001") {
    place teamName points goalsFor goalsAgainst goalDiff
  }
}
```

## Чем отличается от REST

В REST форма ответа фиксирована: `/tournaments/:id/standings` всегда отдаёт все поля строки таблицы. В GraphQL клиент перечисляет нужные поля, и сервер отдаёт только их. Права при этом проверяются одинаково, так как резолверы вызывают те же сервисы. Мутаций в GraphQL нет, запись выполняет только REST.

Клиентская страница: `/graphql` в Next.js использует обе Query.
