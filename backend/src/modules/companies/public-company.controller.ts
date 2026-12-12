import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { CompanyService } from './company.service';

@ApiTags('Компании')
@Controller('companies')
export class PublicCompanyController {
  constructor(private readonly companies: CompanyService) {}

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Публичная карточка компании' })
  get(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.companies.getPublicById(id);
  }
}
