import { Injectable } from '@nestjs/common';
import { Page, PaginationQueryDto, toPage } from '../../common/dto/pagination.dto';
import { CandidateService } from '../candidates/candidate.service';
import { VacancyPresenter, VacancyResponse } from '../vacancies/vacancy.presenter';
import { VacancyService } from '../vacancies/vacancy.service';
import { FavoriteRepository } from './favorite.repository';

export type FavoriteVacancyResponse = VacancyResponse & { favoritedAt: Date };

export interface FavoriteToggleResponse {
  vacancyId: string;
  favorited: boolean;
}

@Injectable()
export class FavoriteService {
  constructor(
    private readonly favorites: FavoriteRepository,
    private readonly candidates: CandidateService,
    private readonly vacancies: VacancyService,
  ) {}

  async list(
    userId: string,
    query: PaginationQueryDto,
  ): Promise<Page<FavoriteVacancyResponse>> {
    const candidate = await this.candidates.requireProfile(userId);
    const { items, total } = await this.favorites.findMany(
      candidate.id,
      query.skip,
      query.limit,
    );

    return toPage(
      items.map((favorite) => ({
        ...VacancyPresenter.toResponse(favorite.vacancy),
        favoritedAt: favorite.createdAt,
      })),
      total,
      query,
    );
  }

  async findVacancyIds(userId: string): Promise<{ vacancyIds: string[] }> {
    const candidate = await this.candidates.requireProfile(userId);
    return { vacancyIds: await this.favorites.findVacancyIds(candidate.id) };
  }

  async add(userId: string, vacancyId: string): Promise<FavoriteToggleResponse> {
    const candidate = await this.candidates.requireProfile(userId);
    await this.vacancies.requirePublished(vacancyId);
    await this.favorites.add(candidate.id, vacancyId);
    return { vacancyId, favorited: true };
  }

  async remove(userId: string, vacancyId: string): Promise<FavoriteToggleResponse> {
    const candidate = await this.candidates.requireProfile(userId);
    await this.favorites.remove(candidate.id, vacancyId);
    return { vacancyId, favorited: false };
  }
}
