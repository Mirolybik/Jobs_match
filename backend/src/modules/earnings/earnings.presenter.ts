import { EarningsEntry, EarningsEntryStatus } from '@prisma/client';
import { kopecksToRubles } from '../../common/utils/money';
import { eachDate, formatDateOnly, isoDayOfWeek } from '../../common/utils/date';
import { dayLabel } from '../matching/domain/day-of-week';
import { TimeOfDay } from '../matching/domain/time-of-day';
import { EarningsApplicationEntity } from './earnings.repository';

export type EarningsItemSource = 'APPLICATION' | 'MANUAL';

export const EARNINGS_STATUS_LABELS: Readonly<Record<EarningsEntryStatus, string>> = {
  [EarningsEntryStatus.PLANNED]: 'Запланировано',
  [EarningsEntryStatus.RECEIVED]: 'Получено',
};

export interface EarningsItemResponse {
  id: string;
  source: EarningsItemSource;
  applicationId: string | null;
  date: string;
  dayOfWeek: number;
  day: string;
  start: string | null;
  end: string | null;
  minutes: number;
  hourlyRate: number | null;
  amount: number;
  status: EarningsEntryStatus;
  statusLabel: string;
  note: string | null;
  vacancy: { id: string; title: string } | null;
  company: { id: string; name: string } | null;
}

export interface EarningsDayResponse {
  date: string;
  dayOfWeek: number;
  day: string;
  plannedAmount: number;
  receivedAmount: number;
  totalAmount: number;
  plannedMinutes: number;
  receivedMinutes: number;
  totalMinutes: number;
  items: EarningsItemResponse[];
}

export interface EarningsSummaryResponse {
  plannedAmount: number;
  receivedAmount: number;
  totalAmount: number;
  plannedMinutes: number;
  receivedMinutes: number;
  totalMinutes: number;
  plannedCount: number;
  receivedCount: number;
}

export interface EarningsOverviewResponse {
  period: { from: string; to: string; days: number };
  summary: EarningsSummaryResponse;
  byDay: EarningsDayResponse[];
  items: EarningsItemResponse[];
}

export class EarningsPresenter {
  static manualEntry(entry: EarningsEntry): EarningsItemResponse {
    return {
      id: entry.id,
      source: 'MANUAL',
      applicationId: entry.applicationId,
      date: formatDateOnly(entry.workDate),
      dayOfWeek: isoDayOfWeek(entry.workDate),
      day: dayLabel(isoDayOfWeek(entry.workDate)),
      start: entry.startMinute === null ? null : TimeOfDay.fromMinutes(entry.startMinute).format(),
      end: entry.endMinute === null ? null : TimeOfDay.fromMinutes(entry.endMinute).format(),
      minutes: entry.minutes,
      hourlyRate:
        entry.hourlyRateKopecks === null ? null : kopecksToRubles(entry.hourlyRateKopecks),
      amount: kopecksToRubles(entry.amountKopecks),
      status: entry.status,
      statusLabel: EARNINGS_STATUS_LABELS[entry.status],
      note: entry.note,
      vacancy: null,
      company: null,
    };
  }

  static forecastItem(input: {
    application: EarningsApplicationEntity;
    date: Date;
    startMinute: number;
    endMinute: number;
    amountKopecks: number;
    status: EarningsEntryStatus;
  }): EarningsItemResponse {
    const { application, date, startMinute, endMinute } = input;

    return {
      id: `application:${application.id}:${formatDateOnly(date)}:${startMinute}`,
      source: 'APPLICATION',
      applicationId: application.id,
      date: formatDateOnly(date),
      dayOfWeek: isoDayOfWeek(date),
      day: dayLabel(isoDayOfWeek(date)),
      start: TimeOfDay.fromMinutes(startMinute).format(),
      end: TimeOfDay.fromMinutes(endMinute).format(),
      minutes: endMinute - startMinute,
      hourlyRate: kopecksToRubles(application.snapshotRateKopecks),
      amount: kopecksToRubles(input.amountKopecks),
      status: input.status,
      statusLabel: EARNINGS_STATUS_LABELS[input.status],
      note: null,
      vacancy: {
        id: application.vacancy.id,
        title: application.vacancy.title,
      },
      company: application.vacancy.company,
    };
  }

  static overview(
    from: Date,
    to: Date,
    items: EarningsItemResponse[],
  ): EarningsOverviewResponse {
    const byDate = new Map<string, EarningsItemResponse[]>();
    for (const item of items) {
      const bucket = byDate.get(item.date) ?? [];
      bucket.push(item);
      byDate.set(item.date, bucket);
    }

    const byDay = eachDate(from, to).map((date) => {
      const dateString = formatDateOnly(date);
      const dayItems = [...(byDate.get(dateString) ?? [])].sort(
        (left, right) => (left.start ?? '').localeCompare(right.start ?? ''),
      );

      return {
        date: dateString,
        dayOfWeek: isoDayOfWeek(date),
        day: dayLabel(isoDayOfWeek(date)),
        ...EarningsPresenter.sums(dayItems),
        items: dayItems,
      };
    });

    return {
      period: { from: formatDateOnly(from), to: formatDateOnly(to), days: byDay.length },
      summary: {
        ...EarningsPresenter.sums(items),
        plannedCount: items.filter((item) => item.status === EarningsEntryStatus.PLANNED).length,
        receivedCount: items.filter((item) => item.status === EarningsEntryStatus.RECEIVED).length,
      },
      byDay,
      items,
    };
  }

  private static sums(items: EarningsItemResponse[]): {
    plannedAmount: number;
    receivedAmount: number;
    totalAmount: number;
    plannedMinutes: number;
    receivedMinutes: number;
    totalMinutes: number;
  } {
    let plannedAmount = 0;
    let receivedAmount = 0;
    let plannedMinutes = 0;
    let receivedMinutes = 0;

    for (const item of items) {
      if (item.status === EarningsEntryStatus.RECEIVED) {
        receivedAmount += item.amount;
        receivedMinutes += item.minutes;
      } else {
        plannedAmount += item.amount;
        plannedMinutes += item.minutes;
      }
    }

    return {
      plannedAmount: roundMoney(plannedAmount),
      receivedAmount: roundMoney(receivedAmount),
      totalAmount: roundMoney(plannedAmount + receivedAmount),
      plannedMinutes,
      receivedMinutes,
      totalMinutes: plannedMinutes + receivedMinutes,
    };
  }
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}
