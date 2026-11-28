import { IsInt, IsMongoId, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';

export class CreateSportDto {
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  name: string;

  @IsOptional()
  @IsMongoId()
  parentId?: string;
}

export class UpdateSportDto {
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  name: string;

  @IsInt()
  @Min(0)
  version: number;
}
