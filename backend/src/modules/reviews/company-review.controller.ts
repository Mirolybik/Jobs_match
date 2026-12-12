import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { AuthenticatedUser } from '../../common/types/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { ReviewService } from './review.service';

@ApiTags('Отзывы')
@Controller('companies')
export class CompanyReviewController {
  constructor(private readonly reviews: ReviewService) {}

  @Get('me/reviews')
  @ApiBearerAuth()
  @Roles(Role.EMPLOYER)
  @ApiOperation({ summary: 'Отзывы о моей компании' })
  listMine(@CurrentUser() user: AuthenticatedUser, @Query() query: PaginationQueryDto) {
    return this.reviews.listForMyCompany(user.id, query);
  }

  @Public()
  @Get(':id/reviews')
  @ApiOperation({ summary: 'Публичные отзывы о компании со средней оценкой' })
  list(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.reviews.listForCompany(id, query);
  }
}
