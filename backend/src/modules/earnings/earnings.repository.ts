import { Injectable } from '@nestjs/common';
import { ApplicationStatus, EarningsEntry, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

export interface EarningsEntryWriteInput {
  workDate: Date;
  startMinute: number | null;
  endMinute: number | null;
  minutes: number;
  hourlyRateKopecks: number | null;
  amountKopecks: number;
  note: string | null;
  status: 'PLANNED' | 'RECEIVED';
  applicationId?: string | null;
}

export const FORECAST_APPLICATION_INCLUDE = {
  vacancy: {
    include: {
      schedule: true,
      company: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.ApplicationInclude;

export type EarningsApplicationEntity = Prisma.ApplicationGetPayload<{
  include: typeof FORECAST_APPLICATION_INCLUDE;
}>;

@Injectable()
export class EarningsRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(candidateId: string, input: EarningsEntryWriteInput): Promise<EarningsEntry> {
    return this.prisma.earningsEntry.create({
      data: { candidateId, ...input },
    });
  }

  findById(id: string): Promise<EarningsEntry | null> {
    return this.prisma.earningsEntry.findUnique({ where: { id } });
  }

  update(id: string, input: EarningsEntryWriteInput): Promise<EarningsEntry> {
    return this.prisma.earningsEntry.update({
      where: { id },
      data: input,
    });
  }

  remove(id: string): Promise<EarningsEntry> {
    return this.prisma.earningsEntry.delete({ where: { id } });
  }

  findManual(candidateId: string, from: Date, to: Date): Promise<EarningsEntry[]> {
    return this.prisma.earningsEntry.findMany({
      where: { candidateId, workDate: { gte: from, lte: to } },
      orderBy: [{ workDate: 'asc' }, { startMinute: 'asc' }],
    });
  }

  findForecastApplications(candidateId: string): Promise<EarningsApplicationEntity[]> {
    return this.prisma.application.findMany({
      where: {
        candidateId,
        status: { in: [ApplicationStatus.INVITED, ApplicationStatus.COMPLETED] },
      },
      include: FORECAST_APPLICATION_INCLUDE,
      orderBy: { createdAt: 'asc' },
    });
  }
}
