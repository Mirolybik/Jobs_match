import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { AuthenticatedUser } from '../../common/types/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import {
  CreateEarningsEntryDto,
  EarningsQueryDto,
  UpdateEarningsEntryDto,
} from './dto/earnings.dto';
import { EarningsService } from './earnings.service';

@ApiTags('Планировщик заработка')
@ApiBearerAuth()
@Roles(Role.CANDIDATE)
@Controller('candidates/me/earnings')
export class EarningsController {
  constructor(private readonly earnings: EarningsService) {}

  @Get()
  @ApiOperation({
    summary: 'План заработка за период',
    description:
      'Объединяет прогноз по принятым откликам (INVITED/COMPLETED) и ручные записи. ' +
      'Без параметров возвращает текущую неделю (пн–вс).',
  })
  overview(@CurrentUser() user: AuthenticatedUser, @Query() query: EarningsQueryDto) {
    return this.earnings.overview(user.id, query);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Добавить ручную запись о смене или доходе' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateEarningsEntryDto) {
    return this.earnings.createEntry(user.id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Изменить ручную запись' })
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateEarningsEntryDto,
  ) {
    return this.earnings.updateEntry(user.id, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Удалить ручную запись' })
  remove(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.earnings.deleteEntry(user.id, id);
  }
}
