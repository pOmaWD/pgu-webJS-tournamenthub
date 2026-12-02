import { IsMongoId } from 'class-validator';

export class ExportQueryDto {
  @IsMongoId()
  tournamentId: string;
}
