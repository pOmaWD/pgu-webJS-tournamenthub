import { buildSchema } from 'graphql';

export const MAX_PAGE_SIZE = 50;

export const typeDefs = `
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
`;

export const schema = buildSchema(typeDefs);
