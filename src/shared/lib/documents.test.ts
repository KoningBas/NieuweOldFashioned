import { describe, expect, it } from 'vitest';
import { prefillQuoteLines } from './documents';

const settings = { travel_fee_near: 50, travel_fee_far: 75, travel_near_km_limit: 10, vat_rate: 21 };
const request = { guest_count: 8, cocktail_count: 0, distance_km: 0, arrangement: 'Bites' as const };

const description = (package_name: string) =>
  prefillQuoteLines(request, { package_name, price: 32, price_unit: 'per_person' }, settings)[0].description;

describe('prefillQuoteLines', () => {
  it('puts the arrangement behind the package', () => {
    expect(description('Workshop in de Bar')).toBe('Workshop in de Bar (Bites)');
  });

  it('does not repeat an arrangement the package is named after', () => {
    expect(description('Workshop in de Bar (Bites)')).toBe('Workshop in de Bar (Bites)');
  });
});
