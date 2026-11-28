import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsISO8601,
  IsMongoId,
  IsOptional,
  Matches,
} from 'class-validator';

export class ScheduleDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @IsMongoId({ each: true })
  refereeIds: string[];

  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(/(Z|[+-]\d{2}:\d{2})$/, {
    message: 'startDate must include a time zone',
  })
  startDate?: string;
}
