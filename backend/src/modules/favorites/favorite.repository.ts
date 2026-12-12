import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

export const FAVORITE_VACANCY_INCLUDE = {
  vacancy: { include: { schedule: true, company: true } },
} satisfies Prisma.FavoriteVacancyInclude;

export type FavoriteVacancyEntity = Prisma.FavoriteVacancyGetPayload<{
  include: typeof FAVORITE_VACANCY_INCLUDE;
}>;

@Injectable()
export class FavoriteRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(
    candidateId: string,
    skip: number,
    take: number,
  ): Promise<{ items: FavoriteVacancyEntity[]; total: number }> {
    const where: Prisma.FavoriteVacancyWhereInput = { candidateId };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.favoriteVacancy.findMany({
        where,
        include: FAVORITE_VACANCY_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.favoriteVacancy.count({ where }),
    ]);

    return { items, total };
  }

  findVacancyIds(candidateId: string): Promise<string[]> {
    return this.prisma.favoriteVacancy
      .findMany({
        where: { candidateId },
        select: { vacancyId: true },
        orderBy: { createdAt: 'desc' },
      })
      .then((rows) => rows.map((row) => row.vacancyId));
  }

  add(candidateId: string, vacancyId: string): Promise<FavoriteVacancyEntity> {
    return this.prisma.favoriteVacancy.upsert({
      where: { candidateId_vacancyId: { candidateId, vacancyId } },
      update: {},
      create: { candidateId, vacancyId },
      include: FAVORITE_VACANCY_INCLUDE,
    });
  }

  async remove(candidateId: string, vacancyId: string): Promise<void> {
    await this.prisma.favoriteVacancy.deleteMany({ where: { candidateId, vacancyId } });
  }
}
