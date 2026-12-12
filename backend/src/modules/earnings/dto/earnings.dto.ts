import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { EarningsEntryStatus } from '@prisma/client';
import {
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^(([01]\d|2[0-3]):[0-5]\d|24:00)$/;

export class EarningsQueryDto {
  @ApiPropertyOptional({ example: '2026-12-08', description: 'Начало периода (YYYY-MM-DD)' })
  @IsOptional()
  @Matches(DATE_PATTERN, { message: 'Дата должна быть в формате YYYY-MM-DD' })
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-14', description: 'Конец периода включительно' })
  @IsOptional()
  @Matches(DATE_PATTERN, { message: 'Дата должна быть в формате YYYY-MM-DD' })
  to?: string;
}

export class CreateEarningsEntryDto {
  @ApiProperty({ example: '2026-12-12' })
  @Matches(DATE_PATTERN, { message: 'Дата должна быть в формате YYYY-MM-DD' })
  workDate!: string;

  @ApiPropertyOptional({ example: '18:00', description: 'Начало смены; вместе с end' })
  @IsOptional()
  @Matches(TIME_PATTERN, { message: 'Время должно быть в формате HH:mm' })
  start?: string;

  @ApiPropertyOptional({ example: '22:00', description: 'Конец смены; вместе с start' })
  @IsOptional()
  @Matches(TIME_PATTERN, { message: 'Время должно быть в формате HH:mm' })
  end?: string;

  @ApiPropertyOptional({ description: 'Длительность в минутах, если не заданы start/end' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1440)
  minutes?: number;

  @ApiPropertyOptional({ description: 'Ставка в рублях за час', example: 400 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1_000_000)
  hourlyRate?: number;

  @ApiPropertyOptional({ description: 'Сумма в рублях; если не указана — считается по ставке' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(10_000_000)
  amount?: number;

  @ApiPropertyOptional({ example: 'Подработка в кофейне' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  note?: string;

  @ApiPropertyOptional({ enum: EarningsEntryStatus, default: EarningsEntryStatus.PLANNED })
  @IsOptional()
  @IsEnum(EarningsEntryStatus)
  status?: EarningsEntryStatus;
}

export class UpdateEarningsEntryDto extends PartialType(CreateEarningsEntryDto) {}
