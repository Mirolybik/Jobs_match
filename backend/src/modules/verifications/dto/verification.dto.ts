import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { VerificationStatus } from '@prisma/client';
import {
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

const PHONE_PATTERN = /^\+?[0-9\s\-()]{7,20}$/;
const INN_PATTERN = /^\d{10}(\d{2})?$/;
const OGRN_PATTERN = /^\d{13}(\d{2})?$/;

export class SubmitVerificationDto {
  @ApiPropertyOptional({ description: 'ИНН организации', example: '7701234567' })
  @IsOptional()
  @Matches(INN_PATTERN, { message: 'ИНН должен содержать 10 или 12 цифр' })
  inn?: string;

  @ApiPropertyOptional({ description: 'ОГРН / ОГРНИП', example: '1157746123456' })
  @IsOptional()
  @Matches(OGRN_PATTERN, { message: 'ОГРН должен содержать 13 или 15 цифр' })
  ogrn?: string;

  @ApiProperty({ example: 'Иванов Иван' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  contactName!: string;

  @ApiProperty({ example: '+7 999 123-45-67' })
  @IsString()
  @Matches(PHONE_PATTERN, { message: 'Некорректный телефон' })
  contactPhone!: string;

  @ApiPropertyOptional({ example: 'Просим проверить компанию для публикации вакансий.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comment?: string;
}

export class VerificationQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: VerificationStatus })
  @IsOptional()
  @IsEnum(VerificationStatus)
  status?: VerificationStatus;
}

export class ReviewVerificationDto {
  @ApiProperty({ enum: [VerificationStatus.VERIFIED, VerificationStatus.REJECTED] })
  @IsIn([VerificationStatus.VERIFIED, VerificationStatus.REJECTED])
  status!: 'VERIFIED' | 'REJECTED';

  @ApiPropertyOptional({ example: 'Документы в порядке.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  adminComment?: string;
}
