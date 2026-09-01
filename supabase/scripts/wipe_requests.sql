-- Wipe every quote request and everything hanging off it.
-- One-off cleanup, not a migration: run it by hand in the Supabase SQL editor.
--
-- Deletes, in order:
--   invoice_lines, invoices  (invoices.request_id is ON DELETE RESTRICT, so
--                             they must go first or the last delete fails)
--   quote_requests           (cascades to quotes -> quote_lines,
--                             quote_activity, packing_lists ->
--                             packing_list_items, request_cocktails)
--
-- Untouched: cocktail_menu, service_packages, service_settings, packing
-- templates, blocked dates, admin accounts.
--
-- This cannot be undone. Take a database backup first.

begin;

delete from invoice_lines
 where invoice_id in (select id from invoices);

delete from invoices;

delete from quote_requests;

-- Optional: restart the offerte numbering at OF-<jaar>-001 again.
-- Leave this out to keep counting up from the last used number.
-- delete from document_counters;

commit;

-- Check afterwards: every count below should be 0.
-- select
--   (select count(*) from quote_requests)    as aanvragen,
--   (select count(*) from quotes)            as offertes,
--   (select count(*) from quote_activity)    as tijdlijn,
--   (select count(*) from packing_lists)     as paklijsten,
--   (select count(*) from request_cocktails) as cocktailkeuzes,
--   (select count(*) from invoices)          as facturen;
