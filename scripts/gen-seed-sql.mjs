import { writeFileSync } from 'fs';

const BARTENDING_ID = '8c63c66c-b9fb-4837-93cc-4d5da314b3c8';
const WORKSHOP_ID = '4d614c39-3483-4283-a803-533ab9577244';

const CITIES = [
  ['Rijssen', '7461'], ['Almelo', '7607'], ['Enschede', '7511'], ['Hengelo', '7551'],
  ['Deventer', '7411'], ['Zwolle', '8011'], ['Nijverdal', '7442'], ['Wierden', '7642'],
  ['Holten', '7451'], ['Goor', '7471'], ['Apeldoorn', '7311'], ['Raalte', '8101'],
];
const EVENT_TYPES = ['Bruiloft', 'Bedrijfsfeest', 'Verjaardag', 'Jubileum', 'Housewarming', 'Personeelsfeest'];
const FIRST = ['Lars', 'Emma', 'Sanne', 'Tom', 'Julia', 'Bram', 'Fleur', 'Daan', 'Anna', 'Lucas', 'Sara', 'Niels', 'Iris', 'Sem', 'Eva'];
const LAST = ['de Vries', 'Jansen', 'Bakker', 'Visser', 'Smit', 'Meijer', 'Mulder', 'de Boer', 'Bos', 'Vos', 'Peters', 'Hendriks'];

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function pick(arr) {
  return arr[randInt(0, arr.length - 1)];
}
function randDate() {
  const start = new Date('2026-08-29');
  const end = new Date('2026-12-31');
  const t = start.getTime() + Math.random() * (end.getTime() - start.getTime());
  return new Date(t).toISOString().slice(0, 10);
}
function esc(s) {
  return s.replace(/'/g, "''");
}

const rows = [];
for (let i = 0; i < 50; i++) {
  const isBartending = Math.random() < 0.65;
  const packageId = isBartending ? BARTENDING_ID : WORKSHOP_ID;
  const [city, postcode] = pick(CITIES);
  const distanceKm = randInt(2, 60);
  const guestCount = randInt(20, 120);
  const cocktailCount = isBartending ? randInt(50, 200) : 0;

  const cocktailPrice = 8;
  const workshopPrice = 32;
  const travelNear = 50;
  const travelFar = 75;
  const nearLimit = 10;
  const subtotal = isBartending ? cocktailPrice * cocktailCount : workshopPrice * guestCount;
  const travelFee = distanceKm <= nearLimit ? travelNear : travelFar;
  const estimatedTotal = subtotal + travelFee;

  const fullName = esc(`${pick(FIRST)} ${pick(LAST)}`);
  const email = `test.aanvraag.${i + 1}@example.com`;
  const phone = `06${randInt(10000000, 99999999)}`;
  const eventType = pick(EVENT_TYPES);
  const eventDate = randDate();
  const eventTime = pick(['18:00', '19:00', '20:00']);

  rows.push(
    `('${fullName}', '${email}', '${phone}', '${eventType}', ${guestCount}, ${cocktailCount}, '${packageId}', '${eventDate}', '${eventTime}', '${esc(city)}', '${postcode}', ${distanceKm}, ${estimatedTotal}, 'new', 'wizard_locatie')`
  );
}

const sql = `-- 50 test "locatie" aanvragen for agenda testing.
-- Date range: 2026-08-29 t/m 2026-12-31. Status 'new' (shows as "Aanvraag" in agenda).
-- Run this in the Supabase SQL editor (bypasses RLS as the anon insert policy
-- on quote_requests appears to be missing on the live DB — see 0001_init.sql).
--
-- To remove these test rows later:
--   delete from quote_requests where email like 'test.aanvraag.%@example.com';

insert into quote_requests
  (full_name, email, phone, event_type, guest_count, cocktail_count, package_id,
   event_date, event_time, event_city, event_postcode, distance_km, estimated_total,
   status, source)
values
${rows.join(',\n')};
`;

writeFileSync('scripts/seed-test-requests.sql', sql);
console.log('Wrote scripts/seed-test-requests.sql with 50 rows.');
