import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { AuthenticatedUser } from '../../common/types/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { FavoriteService } from './favorite.service';

@ApiTags('Избранное')
@ApiBearerAuth()
@Roles(Role.CANDIDATE)
@Controller('favorites')
export class FavoriteController {
  constructor(private readonly favorites: FavoriteService) {}

  @Get()
  @ApiOperation({ summary: 'Избранные вакансии соискателя' })
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: PaginationQueryDto) {
    return this.favorites.list(user.id, query);
  }

  @Get('ids')
  @ApiOperation({ summary: 'ID всех избранных вакансий (для подсветки в каталоге)' })
  ids(@CurrentUser() user: AuthenticatedUser) {
    return this.favorites.findVacancyIds(user.id);
  }
}
