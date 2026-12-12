import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { AuthenticatedUser } from '../../common/types/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CreateDisputeMessageDto, DisputeQueryDto, ResolveDisputeDto } from './dto/dispute.dto';
import { DisputeService } from './dispute.service';

@ApiTags('Администратор: споры')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('admin/disputes')
export class AdminDisputeController {
  constructor(private readonly disputes: DisputeService) {}

  @Get()
  @ApiOperation({ summary: 'Споры между соискателями и работодателями' })
  list(@Query() query: DisputeQueryDto) {
    return this.disputes.listAdmin(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Карточка спора с внутренними заметками' })
  get(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.disputes.getAdmin(id);
  }

  @Get(':id/messages')
  @ApiOperation({ summary: 'Все сообщения спора, включая внутренние заметки' })
  messages(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.disputes.listMessages(user.id, user.role, id);
  }

  @Post(':id/messages')
  @ApiOperation({ summary: 'Сообщение администратора (можно внутреннюю заметку)' })
  addMessage(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateDisputeMessageDto,
  ) {
    return this.disputes.addMessage(user.id, user.role, id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Взять спор в работу, решить или отклонить' })
  resolve(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ResolveDisputeDto,
  ) {
    return this.disputes.resolve(user.id, id, dto);
  }
}
