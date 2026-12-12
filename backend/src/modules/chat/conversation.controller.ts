import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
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
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { ChatService } from './chat.service';
import { SendMessageDto } from './dto/chat.dto';

@ApiTags('Чат')
@ApiBearerAuth()
@Roles(Role.CANDIDATE, Role.EMPLOYER)
@Controller('conversations')
export class ConversationController {
  constructor(private readonly chat: ChatService) {}

  @Get()
  @ApiOperation({ summary: 'Мои диалоги с последним сообщением и числом непрочитанных' })
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: PaginationQueryDto) {
    return this.chat.list(user.id, user.role, query);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Общее число непрочитанных сообщений' })
  unreadCount(@CurrentUser() user: AuthenticatedUser) {
    return this.chat.unreadCount(user.id, user.role);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Карточка диалога' })
  get(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.chat.get(user.id, user.role, id);
  }

  @Get(':id/messages')
  @ApiOperation({
    summary: 'История сообщений',
    description: 'Страница 1 — самые новые сообщения; внутри страницы порядок от старых к новым.',
  })
  messages(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PaginationQueryDto,
  ) {
    return this.chat.messages(user.id, user.role, id, query);
  }

  @Post(':id/messages')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Отправить сообщение' })
  send(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SendMessageDto,
  ) {
    return this.chat.send(user.id, user.role, id, dto.body);
  }

  @Post(':id/read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Отметить сообщения диалога прочитанными' })
  markRead(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.chat.markRead(user.id, user.role, id);
  }
}
