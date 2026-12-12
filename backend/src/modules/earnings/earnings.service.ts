import { Injectable } from '@nestjs/common';
import { EarningsEntry, EarningsEntryStatus, Role } from '@prisma/client';
import {
  NotFoundError,
  ValidationError,
} from '../../common/errors/domain.error';
import {
  addDays,
  daysBetween,
  eachDate,
  isoDayOfWeek,
  parseDateOnly,
  startOfIsoWeek,
} from '../../common/utils/date';
import { calculatePayKopecks, rublesToKopecks } from '../../common/utils/money';
import { AuditService } from '../audit/audit.service';
import { CandidateService } from '../candidates/candidate.service';
import { TimeOfDay } from '../matching/domain/time-of-day';
import {
  CreateEarningsEntryDto,
  EarningsQueryDto,
  UpdateEarningsEntryDto,
} from './dto/earnings.dto';
import { EarningsRepository, EarningsEntryWriteInput } from './earnings.repository';
import {
  EarningsItemResponse,
  EarningsOverviewResponse,
  EarningsPresenter,
} from './earnings.presenter';

const MAX_PERIOD_DAYS = 367;

@Injectable()
export class EarningsService {
  constructor(
    private readonly earnings: EarningsRepository,
    private readonly candidates: CandidateService,
    private readonly audit: AuditService,
  ) {}

  async overview(
    userId: string,
    query: EarningsQueryDto,
  ): Promise<EarningsOverviewResponse> {
    const candidate = await this.candidates.requireProfile(userId);
    const { from, to } = this.resolvePeriod(query);

    const [entries, applications] = await Promise.all([
      this.earnings.findManual(candidate.id, from, to),
      this.earnings.findForecastApplications(candidate.id),
    ]);

    const items: EarningsItemResponse[] = entries.map(EarningsPresenter.manualEntry);
    const dates = eachDate(from, to);

    for (const application of applications) {
      for (const interval of application.vacancy.schedule) {
        const minutes = interval.endMinute - interval.startMinute;
        const amountKopecks = calculatePayKopecks(application.snapshotRateKopecks, minutes);

        for (const date of dates) {
          if (isoDayOfWeek(date) !== interval.dayOfWeek) {
            continue;
          }
          items.push(
            EarningsPresenter.forecastItem({
              application,
              date,
              startMinute: interval.startMinute,
              endMinute: interval.endMinute,
              amountKopecks,
              status:
                application.status === 'COMPLETED'
                  ? EarningsEntryStatus.RECEIVED
                  : EarningsEntryStatus.PLANNED,
            }),
          );
        }
      }
    }

    items.sort(
      (left, right) =>
        left.date.localeCompare(right.date) ||
        (left.start ?? '').localeCompare(right.start ?? ''),
    );

    return EarningsPresenter.overview(from, to, items);
  }

  async createEntry(
    userId: string,
    dto: CreateEarningsEntryDto,
  ): Promise<EarningsItemResponse> {
    const candidate = await this.candidates.requireProfile(userId);
    const entry = await this.earnings.create(candidate.id, this.buildInput(dto));

    await this.audit.record({
      action: 'EARNINGS_ENTRY_CREATED',
      entityType: 'EarningsEntry',
      entityId: entry.id,
      actorId: userId,
      actorRole: Role.CANDIDATE,
      metadata: { amountKopecks: entry.amountKopecks, minutes: entry.minutes },
    });

    return EarningsPresenter.manualEntry(entry);
  }

  async updateEntry(
    userId: string,
    id: string,
    dto: UpdateEarningsEntryDto,
  ): Promise<EarningsItemResponse> {
    const candidate = await this.candidates.requireProfile(userId);
    const existing = await this.requireOwned(candidate.id, id);
    const updated = await this.earnings.update(id, this.buildInput(dto, existing));

    await this.audit.record({
      action: 'EARNINGS_ENTRY_UPDATED',
      entityType: 'EarningsEntry',
      entityId: id,
      actorId: userId,
      actorRole: Role.CANDIDATE,
      metadata: { fields: Object.keys(dto) },
    });

    return EarningsPresenter.manualEntry(updated);
  }

  async deleteEntry(userId: string, id: string): Promise<{ deleted: boolean }> {
    const candidate = await this.candidates.requireProfile(userId);
    await this.requireOwned(candidate.id, id);
    await this.earnings.remove(id);

    await this.audit.record({
      action: 'EARNINGS_ENTRY_DELETED',
      entityType: 'EarningsEntry',
      entityId: id,
      actorId: userId,
      actorRole: Role.CANDIDATE,
    });

    return { deleted: true };
  }

  private resolvePeriod(query: EarningsQueryDto): { from: Date; to: Date } {
    const now = new Date();
    const today = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const from = query.from ? parseDateOnly(query.from) : startOfIsoWeek(today);
    const to = query.to ? parseDateOnly(query.to) : addDays(from, 6);

    const span = daysBetween(from, to);
    if (span < 0) {
      throw new ValidationError('Начало периода позже окончания');
    }
    if (span >= MAX_PERIOD_DAYS) {
      throw new ValidationError(`Период не должен превышать ${MAX_PERIOD_DAYS} дней`);
    }

    return { from, to };
  }

  private buildInput(
    dto: CreateEarningsEntryDto | UpdateEarningsEntryDto,
    existing?: EarningsEntry,
  ): EarningsEntryWriteInput {
    const workDate = dto.workDate
      ? parseDateOnly(dto.workDate)
      : existing?.workDate;

    if (!workDate) {
      throw new ValidationError('Укажите дату смены');
    }

    let startMinute = existing?.startMinute ?? null;
    let endMinute = existing?.endMinute ?? null;

    if (dto.start !== undefined) {
      startMinute = TimeOfDay.parse(dto.start).minutes;
    }
    if (dto.end !== undefined) {
      endMinute = TimeOfDay.parse(dto.end).minutes;
    }

    let minutes: number;
    if (dto.minutes !== undefined) {
      if (dto.start !== undefined || dto.end !== undefined) {
        throw new ValidationError('Укажите либо start/end, либо minutes — не одновременно');
      }
      minutes = dto.minutes;
      startMinute = null;
      endMinute = null;
    } else if (startMinute !== null && endMinute !== null) {
      if (startMinute >= endMinute) {
        throw new ValidationError('Начало смены должно быть раньше окончания');
      }
      minutes = endMinute - startMinute;
    } else if (startMinute !== null || endMinute !== null) {
      throw new ValidationError('Укажите и начало, и конец смены');
    } else if (existing) {
      minutes = existing.minutes;
    } else {
      throw new ValidationError('Укажите время смены или её длительность в минутах');
    }

    const hourlyRateKopecks =
      dto.hourlyRate !== undefined
        ? rublesToKopecks(dto.hourlyRate)
        : (existing?.hourlyRateKopecks ?? null);

    let amountKopecks: number;
    if (dto.amount !== undefined) {
      amountKopecks = rublesToKopecks(dto.amount);
    } else if (hourlyRateKopecks !== null) {
      amountKopecks = calculatePayKopecks(hourlyRateKopecks, minutes);
    } else if (existing) {
      amountKopecks = existing.amountKopecks;
    } else {
      throw new ValidationError('Укажите ставку за час или сумму заработка');
    }

    return {
      workDate,
      startMinute,
      endMinute,
      minutes,
      hourlyRateKopecks,
      amountKopecks,
      note:
        dto.note === undefined
          ? (existing?.note ?? null)
          : dto.note.trim() || null,
      status:
        dto.status ?? existing?.status ?? EarningsEntryStatus.PLANNED,
      applicationId: existing?.applicationId ?? null,
    };
  }

  private async requireOwned(candidateId: string, id: string): Promise<EarningsEntry> {
    const entry = await this.earnings.findById(id);
    if (!entry || entry.candidateId !== candidateId) {
      throw new NotFoundError('Запись о заработке не найдена');
    }
    return entry;
  }
}
