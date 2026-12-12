import {
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { AuthenticatedUser } from '../../common/types/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { FavoriteService } from './favorite.service';

/** Добавление и удаление избранного вложено в маршрут вакансии. */
@ApiTags('Избранное')
@ApiBearerAuth()
@Roles(Role.CANDIDATE)
@Controller('vacancies')
export class VacancyFavoriteController {
  constructor(private readonly favorites: FavoriteService) {}

  @Post(':id/favorite')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Добавить вакансию в избранное (идемпотентно)' })
  add(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.favorites.add(user.id, id);
  }

  @Delete(':id/favorite')
  @ApiOperation({ summary: 'Удалить вакансию из избранного (идемпотентно)' })
  remove(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.favorites.remove(user.id, id);
  }
}
