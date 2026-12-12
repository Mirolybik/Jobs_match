import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { AuthenticatedUser } from '../../common/types/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import {
  CreateDisputeDto,
  CreateDisputeMessageDto,
  DisputeQueryDto,
} from './dto/dispute.dto';
import { DisputeService } from './dispute.service';

@ApiTags('Споры')
@ApiBearerAuth()
@Roles(Role.CANDIDATE, Role.EMPLOYER)
@Controller('disputes')
export class DisputeController {
  constructor(private readonly disputes: DisputeService) {}

  @Post()
  @ApiOperation({
    summary: 'Открыть спор по принятому отклику',
    description: 'Доступно участникам отклика в статусе INVITED или COMPLETED.',
  })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateDisputeDto) {
    return this.disputes.create(user.id, user.role, dto);
  }

  @Get('me')
  @ApiOperation({ summary: 'Мои споры' })
  listMine(@CurrentUser() user: AuthenticatedUser, @Query() query: DisputeQueryDto) {
    return this.disputes.listMine(user.id, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Карточка спора' })
  get(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.disputes.get(user.id, user.role, id);
  }

  @Get(':id/messages')
  @ApiOperation({ summary: 'Сообщения по спору (внутренние заметки скрыты)' })
  messages(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.disputes.listMessages(user.id, user.role, id);
  }

  @Post(':id/messages')
  @ApiOperation({ summary: 'Написать в обсуждение спора' })
  addMessage(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateDisputeMessageDto,
  ) {
    return this.disputes.addMessage(user.id, user.role, id, dto);
  }
}
