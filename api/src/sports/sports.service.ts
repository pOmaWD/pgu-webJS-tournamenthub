import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PaginationQueryDto } from '../common/pagination-query.dto';
import {
  Tournament,
  TournamentDocument,
} from '../tournaments/schemas/tournament.schema';
import { CreateSportDto, UpdateSportDto } from './dto';
import { Sport, SportDocument } from './sport.schema';

@Injectable()
export class SportsService {
  constructor(
    @InjectModel(Sport.name) private sportModel: Model<SportDocument>,
    @InjectModel(Tournament.name) private tournamentModel: Model<TournamentDocument>,
  ) {}

  async list(query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const [items, total] = await Promise.all([
      this.sportModel
        .find()
        .sort({ name: 1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      this.sportModel.countDocuments(),
    ]);
    return { items, page, limit, total };
  }

  async create(dto: CreateSportDto) {
    if (dto.parentId && !(await this.sportModel.exists({ _id: dto.parentId }))) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Проверьте поля формы',
        fields: { parentId: 'Родительский вид спорта не найден' },
      });
    }
    try {
      return await this.sportModel.create({
        name: dto.name,
        parentId: dto.parentId ?? null,
      });
    } catch (e: any) {
      if (e?.code === 11000) {
        throw new ConflictException('Такой вид спорта уже есть в этой группе');
      }
      throw e;
    }
  }

  async update(id: string, dto: UpdateSportDto) {
    try {
      const updated = await this.sportModel
        .findOneAndUpdate(
          { _id: id, version: dto.version },
          { $set: { name: dto.name }, $inc: { version: 1 } },
          { returnDocument: 'after' },
        )
        .lean();
      if (updated) return updated;
    } catch (e: any) {
      if (e?.code === 11000) {
        throw new ConflictException('Такой вид спорта уже есть в этой группе');
      }
      throw e;
    }
    if (!(await this.sportModel.exists({ _id: id }))) {
      throw new NotFoundException('Вид спорта не найден');
    }
    throw new ConflictException('Данные устарели, обновите страницу');
  }

  async remove(id: string) {
    if (!(await this.sportModel.exists({ _id: id }))) {
      throw new NotFoundException('Вид спорта не найден');
    }
    const [children, tournaments] = await Promise.all([
      this.sportModel.countDocuments({ parentId: id }),
      this.tournamentModel.countDocuments({ sportId: id }),
    ]);
    if (children > 0) {
      throw new ConflictException('Нельзя удалить вид спорта, у которого есть вложенные');
    }
    if (tournaments > 0) {
      throw new ConflictException('Нельзя удалить вид спорта, который используется в турнирах');
    }
    await this.sportModel.deleteOne({ _id: id });
  }
}
