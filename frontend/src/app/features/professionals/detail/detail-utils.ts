import { AvailabilityStatus, PriceType } from '../../../core/models/professional.models';

export interface CalendarCell {
  iso: string;
  day: number;
  isPast: boolean;
  isToday: boolean;
  unavailableStatus: AvailabilityStatus | null;
}

export function hasPriceRange(type: PriceType): boolean {
  return type === 'PER_GUEST' || type === 'INDICATIVE' || type === 'STARTING_FROM';
}

export function buildCalendar(
  monthDate: Date,
  today: string,
  unavailableDates: { unavailableDate: string; status: AvailabilityStatus }[]
): CalendarCell[] {
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const daysCount = new Date(year, month + 1, 0).getDate();
  const unavailable = new Map(unavailableDates.map(item => [item.unavailableDate, item.status]));
  const cells: CalendarCell[] = [];

  for (let day = 1; day <= daysCount; day++) {
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cells.push({
      iso,
      day,
      isPast: iso < today,
      isToday: iso === today,
      unavailableStatus: unavailable.get(iso) ?? null
    });
  }
  return cells;
}
