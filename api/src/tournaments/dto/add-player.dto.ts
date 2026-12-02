import { IsInt, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class AddPlayerDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @IsInt()
  @Min(1)
  @Max(99)
  number: number;
}
