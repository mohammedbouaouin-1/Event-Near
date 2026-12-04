import { buildCalendar, hasPriceRange } from './detail-utils';

describe('Calendrier et tarifs du prestataire', () => {
  it('gère février et les jours indisponibles', () => {
    const days = buildCalendar(new Date(2028, 1, 1), '2028-02-10', [
      { unavailableDate: '2028-02-12', status: 'BOOKED' }
    ]);
    expect(days.length).toBe(29);
    expect(days[8].isPast).toBe(true);
    expect(days[9].isToday).toBe(true);
    expect(days[11].unavailableStatus).toBe('BOOKED');
  });

  it('distingue les prix fixes et les fourchettes', () => {
    expect(hasPriceRange('FIXED')).toBe(false);
    expect(hasPriceRange('ON_QUOTE')).toBe(false);
    expect(hasPriceRange('PER_GUEST')).toBe(true);
    expect(hasPriceRange('INDICATIVE')).toBe(true);
  });
});
