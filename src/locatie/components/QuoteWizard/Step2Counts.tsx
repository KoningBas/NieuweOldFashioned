import type { ServicePackage } from '../../../shared/types/db';
import { FormField } from '../../../shared/components/FormField';
import { minimumCocktails, minimumGuests, WORKSHOP_MIN_COCKTAILS, type Planning, type StepProps } from './wizard';

interface Props extends StepProps {
  pkg: ServicePackage;
  planning: Planning | null;
}

// Two shapes of the same step. Bartending needs a total number of cocktails; the
// workshop runs from 15 guests and asks how many cocktails each guest makes.
export function Step2Counts({ state, errors, onChange, pkg, planning }: Props) {
  const perPerson = pkg.price_unit === 'per_person';

  return (
    <div className="flex flex-col gap-4 md:gap-8">
      <FormField label={`Aantal gasten${perPerson ? ` (minimaal ${minimumGuests(pkg)})` : ''}`} error={errors.guestCount}>
        {(control) => (
          <input
            {...control}
            type="number"
            inputMode="numeric"
            min={minimumGuests(pkg)}
            value={state.guestCount}
            placeholder="Bijv. 100"
            onChange={(e) => onChange({ guestCount: e.target.value })}
          />
        )}
      </FormField>

      {perPerson ? (
        <FormField
          key="per-guest"
          label={`Aantal cocktails per persoon (minimaal ${WORKSHOP_MIN_COCKTAILS})`}
          error={errors.cocktailsPerGuest}
          hint="Elke gast maakt er zelf minimaal twee. Wil je dat gasten er meer maken, verhoog dit dan."
        >
          {(control) => (
            <input
              {...control}
              type="number"
              inputMode="numeric"
              min={WORKSHOP_MIN_COCKTAILS}
              value={state.cocktailsPerGuest}
              placeholder="Bijv. 2"
              onChange={(e) => onChange({ cocktailsPerGuest: e.target.value })}
            />
          )}
        </FormField>
      ) : (
        <FormField
          key="total"
          label={`Aantal cocktails (minimaal ${minimumCocktails(pkg, planning)})`}
          error={errors.cocktailCount}
          hint="Reken op één cocktail per gast. Niet iedereen drinkt evenveel: kinderen en niet-drinkers slaan er een over, anderen nemen er twee of drie. Over het hele gezelschap kom je zo gemiddeld op ongeveer één per persoon uit."
        >
          {(control) => (
            <input
              {...control}
              type="number"
              inputMode="numeric"
              min={minimumCocktails(pkg, planning)}
              value={state.cocktailCount}
              placeholder="Bijv. 100"
              onChange={(e) => onChange({ cocktailCount: e.target.value })}
            />
          )}
        </FormField>
      )}
    </div>
  );
}
