import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DisputeStatus, DisputeSubject } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

export class CreateDisputeDto {
  @ApiProperty({ description: 'ID отклика, по которому открывается спор' })
  @IsUUID()
  applicationId!: string;

  @ApiProperty({ example: 'Невыплата заработной платы' })
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  reason!: string;

  @ApiProperty({ example: 'Отработал две смены, оплата не поступила.' })
  @IsString()
  @MinLength(10)
  @MaxLength(4000)
  description!: string;
}

export class DisputeQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: DisputeStatus })
  @IsOptional()
  @IsEnum(DisputeStatus)
  status?: DisputeStatus;
}

export class CreateDisputeMessageDto {
  @ApiProperty({ example: 'Прикладываю скриншот переписки.' })
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  body!: string;

  @ApiPropertyOptional({
    description: 'Внутренняя заметка администратора (не видна участникам)',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isInternal?: boolean;
}

export class ResolveDisputeDto {
  @ApiProperty({
    enum: [DisputeStatus.IN_REVIEW, DisputeStatus.RESOLVED, DisputeStatus.REJECTED],
  })
  @IsIn([DisputeStatus.IN_REVIEW, DisputeStatus.RESOLVED, DisputeStatus.REJECTED])
  status!: 'IN_REVIEW' | 'RESOLVED' | 'REJECTED';

  @ApiPropertyOptional({ example: 'Стороны договорились о выплате.' })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  resolutionComment?: string;

  @ApiPropertyOptional({
    enum: DisputeSubject,
    description: 'В чью пользу решён спор (обязательно для RESOLVED)',
  })
  @IsOptional()
  @IsEnum(DisputeSubject)
  resolvedInFavorOf?: DisputeSubject;
}
