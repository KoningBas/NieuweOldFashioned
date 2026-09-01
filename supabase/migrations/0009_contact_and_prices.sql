-- Three facts that the site and the database disagreed on.
--
-- 1. The cocktail price. The package card on /locatie/ shows
--    service_packages.price (8.00) while computeQuote() charges
--    service_settings.cocktail_price (8.50). The guest saw one number and the
--    stored estimated_total used the other. 8,50 is the real price.
--
-- 2. The phone number. business_phone was empty, so quotes and invoices
--    printed without one.
--
-- 3. The guest minimum for a workshop on location. The wizard enforces 15
--    (Step2Counts.tsx) but the package row said 4, and computeQuote() validates
--    against the package row.

begin;

update service_packages
   set price = 8.50
 where package_name = 'Bartending op Locatie';

update service_packages
   set min_quantity = 15
 where package_name = 'Workshop op Locatie';

update service_settings
   set business_phone = '0548 51 98 04';

commit;
