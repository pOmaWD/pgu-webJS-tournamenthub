export type Role = 'organizer' | 'captain' | 'referee';

export const roleLabels: Record<Role, string> = {
  organizer: 'организатор',
  captain: 'капитан',
  referee: 'судья',
};

export interface User {
  id: string;
  displayName: string;
  email: string;
  role: Role;
}

export type TournamentStatus = 'draft' | 'scheduled' | 'finished';

export const statusLabels: Record<TournamentStatus, string> = {
  draft: 'набор команд',
  scheduled: 'расписание создано',
  finished: 'завершён',
};

export interface SportRef {
  _id: string;
  name: string;
}

export interface Sport {
  _id: string;
  name: string;
  parentId: string | null;
  version: number;
}

export interface Tournament {
  _id: string;
  name: string;
  description: string;
  status: TournamentStatus;
  settings: { maxTeams: number; location: string };
  organizerId: string;
  sportId: SportRef | null;
  version: number;
  createdAt: string;
}

export interface Page<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
}

export interface TeamRef {
  _id: string;
  name: string;
}

export interface Team {
  _id: string;
  name: string;
  captainId: { _id: string; displayName: string };
}

export interface TeamDetail extends Team {
  tournament: { _id: string; name: string; status: TournamentStatus };
}

export interface MyTeam {
  _id: string;
  name: string;
  tournamentId: { _id: string; name: string; status: TournamentStatus };
}

export interface Player {
  _id: string;
  name: string;
  number: number;
}

export interface Match {
  _id: string;
  round: number;
  status: 'scheduled' | 'finished';
  homeScore: number | null;
  awayScore: number | null;
  version: number;
  scheduledAt: string | null;
  homeTeamId: TeamRef;
  awayTeamId: TeamRef;
  refereeId: { _id: string; displayName: string } | null;
  tournamentId: string | { _id: string; name: string; status: TournamentStatus };
}

export interface HistoryEntry {
  _id: string;
  type: 'entered' | 'corrected';
  oldHomeScore: number | null;
  oldAwayScore: number | null;
  newHomeScore: number;
  newAwayScore: number;
  reason: string;
  changedBy: { _id: string; displayName: string };
  createdAt: string;
}

export interface StandingRow {
  place: number;
  teamId: string;
  teamName: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
}

export interface ReportRow {
  round: number;
  matches: number;
  goals: number;
  averageGoals: number;
}

export interface SummaryRow {
  group: string;
  count: number;
  total: number;
  average: number;
}

export interface Referee {
  _id: string;
  displayName: string;
}
