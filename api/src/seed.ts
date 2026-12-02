import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { Model, Types } from 'mongoose';
import { AppModule } from './app.module';
import { Sport, SportDocument } from './sports/sport.schema';
import { MatchesService } from './tournaments/matches.service';
import { PlayersService } from './tournaments/players.service';
import {
  MatchHistory,
  MatchHistoryDocument,
} from './tournaments/schemas/match-history.schema';
import { Match, MatchDocument } from './tournaments/schemas/match.schema';
import { Player, PlayerDocument } from './tournaments/schemas/player.schema';
import { Team, TeamDocument } from './tournaments/schemas/team.schema';
import {
  Tournament,
  TournamentDocument,
  TournamentStatus,
} from './tournaments/schemas/tournament.schema';
import { TournamentsService } from './tournaments/tournaments.service';
import { Role, User, UserDocument } from './users/user.schema';
import { UsersService } from './users/users.service';

const DEMO_PASSWORD = 'Password12345';
const DAY_MS = 24 * 60 * 60 * 1000;

const DEMO_USERS = [
  { displayName: 'Литвиненко Роман', email: 'organizer@test.kz', role: Role.ORGANIZER },
  { displayName: 'Судья 1', email: 'referee1@test.kz', role: Role.REFEREE },
  { displayName: 'Судья 2', email: 'referee2@test.kz', role: Role.REFEREE },
  { displayName: 'Тренер 1', email: 'captain1@test.kz', role: Role.CAPTAIN },
  { displayName: 'Тренер 2', email: 'captain2@test.kz', role: Role.CAPTAIN },
  { displayName: 'Тренер 3', email: 'captain3@test.kz', role: Role.CAPTAIN },
  { displayName: 'Тренер 4', email: 'captain4@test.kz', role: Role.CAPTAIN },
  { displayName: 'Тренер 5', email: 'captain5@test.kz', role: Role.CAPTAIN },
  { displayName: 'Тренер 6', email: 'captain6@test.kz', role: Role.CAPTAIN },
  { displayName: 'Тренер 7', email: 'captain7@test.kz', role: Role.CAPTAIN },
  { displayName: 'Тренер 8', email: 'captain8@test.kz', role: Role.CAPTAIN },
  { displayName: 'Тренер 9', email: 'outsider@test.kz', role: Role.CAPTAIN },
];

const FIRST_NAMES_MALE = [
  'Александр',
  'Дмитрий',
  'Максим',
  'Артём',
  'Иван',
  'Никита',
  'Данияр',
  'Алихан',
  'Ерлан',
  'Дамир',
  'Тимур',
  'Арман',
];
const FIRST_NAMES_FEMALE = [
  'Анастасия',
  'Мария',
  'Алина',
  'Дарья',
  'Айгерим',
  'Аружан',
  'Динара',
  'Мадина',
];
const SURNAMES = [
  'Иванов',
  'Смирнов',
  'Кузнецов',
  'Попов',
  'Васильев',
  'Петров',
  'Соколов',
  'Новиков',
  'Ахметов',
  'Омаров',
  'Касымов',
  'Жумабаев',
  'Искаков',
  'Сериков',
  'Смагулов',
  'Муратов',
];

function playerName(index: number) {
  const total = FIRST_NAMES_MALE.length + FIRST_NAMES_FEMALE.length;
  const position = index % total;
  const female = position >= FIRST_NAMES_MALE.length;
  const first = female
    ? FIRST_NAMES_FEMALE[position - FIRST_NAMES_MALE.length]
    : FIRST_NAMES_MALE[position];
  const surname = SURNAMES[(index * 3 + Math.floor(index / total) + 5) % SURNAMES.length];
  return `${first} ${female ? `${surname}а` : surname}`;
}

type ScoreFn = (i: number) => [number, number];

const SCORES: Record<string, ScoreFn> = {
  basketball: (i) => {
    const home = 58 + ((i * 7) % 23);
    const away = 54 + ((i * 11) % 21);
    return [home, home === away ? away + 1 : away];
  },
  volleyball: (i) =>
    [
      [3, 0],
      [3, 1],
      [2, 3],
      [3, 2],
      [1, 3],
      [3, 1],
      [0, 3],
      [3, 0],
      [3, 2],
    ][i % 9] as [number, number],
  chess: (i) =>
    [
      [3, 1],
      [2, 2],
      [1, 3],
      [4, 0],
      [2, 2],
      [3, 1],
    ][i % 6] as [number, number],
  esports: (i) => [13, (i * 5 + 3) % 12],
};

interface TournamentPlan {
  name: string;
  description: string;
  location: string;
  sport: string;
  scores: keyof typeof SCORES;
  roster: number;
  maxTeams: number;
  captains: number[];
  teamNames: string[];
  scheduleOffsetDays: number | null;
  results: number;
  corrections: number;
  finish: boolean;
}

const PLANS: TournamentPlan[] = [
  {
    name: 'Первенство школ Павлодара по баскетболу',
    description: 'Завершённый турнир: все матчи сыграны, один счёт исправлен.',
    location: 'Павлодар',
    sport: 'Баскетбол',
    scores: 'basketball',
    roster: 5,
    maxTeams: 4,
    captains: [1, 2, 3, 4],
    teamNames: ['СОШ №21', 'СОШ №17', 'СОШ №31', 'ДЮСШ №1'],
    scheduleOffsetDays: -20,
    results: 6,
    corrections: 1,
    finish: true,
  },
  {
    name: 'Студенческий турнир по волейболу',
    description: 'Идущий турнир: часть матчей сыграна, есть исправления.',
    location: 'Павлодар',
    sport: 'Волейбол',
    scores: 'volleyball',
    roster: 6,
    maxTeams: 6,
    captains: [1, 2, 3, 4, 5, 6],
    teamNames: [
      'ПГУ им. Торайгырова',
      'КИТ колледж',
      'Павлодарский педагогический университет',
      'Павлодарский высший медицинский колледж',
      'Павлодарский химико-механический колледж',
      'Педагогический высший колледж имени Б. Ахметова',
    ],
    scheduleOffsetDays: -3,
    results: 9,
    corrections: 2,
    finish: false,
  },
  {
    name: 'Командный турнир по шахматам среди школ',
    description: 'Расписание создано, матчи впереди.',
    location: 'Павлодар',
    sport: 'Шахматы',
    scores: 'chess',
    roster: 4,
    maxTeams: 4,
    captains: [5, 6, 7, 8],
    teamNames: ['СОШ №24', 'СОШ №30', 'СОШ №45', 'СОШ №36'],
    scheduleOffsetDays: 2,
    results: 0,
    corrections: 0,
    finish: false,
  },
  {
    name: 'Турнир колледжей области по Counter-Strike 5 на 5',
    description: 'Идёт набор команд.',
    location: 'Павлодарская область',
    sport: 'Counter-Strike 5 на 5',
    scores: 'esports',
    roster: 5,
    maxTeams: 6,
    captains: [1, 2, 3],
    teamNames: [
      'Экибастузский политехнический колледж',
      'Аксуский высший многопрофильный колледж имени Ж. Мусы',
      'Аксуский колледж чёрной металлургии',
    ],
    scheduleOffsetDays: null,
    results: 0,
    corrections: 0,
    finish: false,
  },
];

async function run() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error'],
  });
  const users = app.get(UsersService);
  const tournaments = app.get(TournamentsService, { strict: false });
  const matchesService = app.get(MatchesService, { strict: false });
  const players = app.get(PlayersService, { strict: false });
  const tournamentModel = app.get<Model<TournamentDocument>>(
    getModelToken(Tournament.name),
    { strict: false },
  );
  const teamModel = app.get<Model<TeamDocument>>(getModelToken(Team.name), {
    strict: false,
  });
  const matchModel = app.get<Model<MatchDocument>>(getModelToken(Match.name), {
    strict: false,
  });
  const sportModel = app.get<Model<SportDocument>>(getModelToken(Sport.name), {
    strict: false,
  });
  const userModel = app.get<Model<UserDocument>>(getModelToken(User.name), {
    strict: false,
  });
  const playerModel = app.get<Model<PlayerDocument>>(getModelToken(Player.name), {
    strict: false,
  });
  const historyModel = app.get<Model<MatchHistoryDocument>>(
    getModelToken(MatchHistory.name),
    { strict: false },
  );
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  for (const u of DEMO_USERS) {
    const existing = await users.findByEmail(u.email);
    if (existing) {
      await userModel.updateOne({ _id: existing._id }, { $set: { displayName: u.displayName } });
      console.log('exists :', u.email);
      continue;
    }
    await users.create({ ...u, passwordHash });
    console.log('created:', u.email, `(${u.role})`);
  }

  if (process.argv.includes('--reset')) {
    await historyModel.deleteMany({});
    await matchModel.deleteMany({});
    await playerModel.deleteMany({});
    await teamModel.deleteMany({});
    await tournamentModel.deleteMany({});
    await sportModel.deleteMany({});
    console.log('reset  : sports, tournaments, teams, players, matches, history');
  }

  const sportIds = new Map<string, Types.ObjectId>();
  async function ensureSport(name: string, parentId: Types.ObjectId | null) {
    const found = await sportModel.findOne({ name, parentId });
    const sport = found ?? (await sportModel.create({ name, parentId }));
    sportIds.set(name, sport._id);
    return sport._id;
  }
  await ensureSport('Баскетбол', null);
  const volleyball = await ensureSport('Волейбол', null);
  await ensureSport('Пляжный волейбол', volleyball);
  await ensureSport('Шахматы', null);
  const esports = await ensureSport('Киберспорт', null);
  await ensureSport('Counter-Strike 5 на 5', esports);
  await ensureSport('Counter-Strike 2 на 2', esports);

  const organizer = await users.findByEmail('organizer@test.kz');
  if (!organizer) throw new Error('organizer missing');
  const referees = [
    await users.findByEmail('referee1@test.kz'),
    await users.findByEmail('referee2@test.kz'),
  ];
  const refereeIds = referees.map((r) => String(r?.id));

  const now = Date.now();
  let operations = 0;
  let playerIndex = 0;

  for (const plan of PLANS) {
    const expectedStatus =
      plan.scheduleOffsetDays === null
        ? TournamentStatus.DRAFT
        : plan.finish
          ? TournamentStatus.FINISHED
          : TournamentStatus.SCHEDULED;
    const previous = await tournamentModel.findOne({ name: plan.name });
    if (previous) {
      const teamCount = await teamModel.countDocuments({
        tournamentId: previous._id,
      });
      if (
        previous.status === expectedStatus &&
        teamCount === plan.teamNames.length
      ) {
        console.log('exists :', plan.name);
        continue;
      }
      await historyModel.deleteMany({ tournamentId: previous._id });
      await matchModel.deleteMany({ tournamentId: previous._id });
      await playerModel.deleteMany({ tournamentId: previous._id });
      await teamModel.deleteMany({ tournamentId: previous._id });
      await tournamentModel.deleteOne({ _id: previous._id });
      console.log('removed incomplete:', plan.name);
    }
    const tournament = await tournaments.create(organizer.id, {
      name: plan.name,
      description: plan.description,
      maxTeams: plan.maxTeams,
      location: plan.location,
      sportId: String(sportIds.get(plan.sport)),
    });
    operations += 1;
    const tournamentId = tournament.id as string;

    for (let i = 0; i < plan.teamNames.length; i++) {
      const email = `captain${plan.captains[i]}@test.kz`;
      const team = await tournaments.addTeam(tournamentId, organizer.id, {
        name: plan.teamNames[i],
        captainEmail: email,
      });
      operations += 1;
      const captain = await users.findByEmail(email);
      for (let n = 1; n <= plan.roster; n++) {
        await players.addPlayer(String(team?._id), String(captain?.id), {
          name: playerName(playerIndex),
          number: n,
        });
        playerIndex += 1;
        operations += 1;
      }
    }

    if (plan.scheduleOffsetDays === null) {
      console.log('created:', plan.name, '(draft)');
      continue;
    }

    await tournaments.schedule(tournamentId, organizer.id, {
      refereeIds,
      startDate: new Date(now + plan.scheduleOffsetDays * DAY_MS).toISOString(),
    });
    operations += 1;

    const matches = await matchModel
      .find({ tournamentId })
      .sort({ round: 1, _id: 1 })
      .lean();
    if (matches.length < plan.results) {
      throw new Error(
        `${plan.name}: matches found ${matches.length}, expected at least ${plan.results}; ` +
          `teams in tournament ${await teamModel.countDocuments({ tournamentId })}, ` +
          `matches in total ${await matchModel.countDocuments()}, ` +
          `matches with this tournamentId ${await matchModel.countDocuments({ tournamentId: tournament._id })}`,
      );
    }
    for (let i = 0; i < plan.results; i++) {
      const m = matches[i];
      const [homeScore, awayScore] = SCORES[plan.scores](i);
      await matchesService.enterResult(m._id.toString(), String(m.refereeId), {
        homeScore,
        awayScore,
      });
      operations += 1;
    }
    for (let i = 0; i < plan.corrections; i++) {
      const m = await matchModel.findById(matches[i]._id).lean();
      if (!m) continue;
      await matchesService.correctResult(m._id.toString(), String(m.refereeId), {
        homeScore: (m.homeScore ?? 0) + 1,
        awayScore: m.awayScore ?? 0,
        reason: 'Уточнение протокола после просмотра записи',
        version: m.version,
      });
      operations += 1;
    }
    if (plan.finish) {
      await tournaments.finish(tournamentId, organizer.id);
      operations += 1;
    }
    console.log('created:', plan.name);
  }

  console.log('operations:', operations);
  console.log('teams:', await teamModel.countDocuments());
  console.log('matches:', await matchModel.countDocuments());
  await app.close();
}
void run();
