-- 50 test "locatie" aanvragen for agenda testing.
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
('Anna Visser', 'test.aanvraag.1@example.com', '0616063946', 'Housewarming', 34, 84, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-09-23', '20:00', 'Rijssen', '7461', 4, 722, 'new', 'wizard_locatie'),
('Sara Bakker', 'test.aanvraag.2@example.com', '0625448061', 'Verjaardag', 51, 123, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-12-12', '20:00', 'Apeldoorn', '7311', 27, 1059, 'new', 'wizard_locatie'),
('Niels de Boer', 'test.aanvraag.3@example.com', '0651559982', 'Bedrijfsfeest', 107, 159, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-09-24', '19:00', 'Zwolle', '8011', 30, 1347, 'new', 'wizard_locatie'),
('Eva Bakker', 'test.aanvraag.4@example.com', '0667149338', 'Personeelsfeest', 96, 111, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-10-30', '18:00', 'Wierden', '7642', 56, 963, 'new', 'wizard_locatie'),
('Anna Jansen', 'test.aanvraag.5@example.com', '0631641410', 'Personeelsfeest', 92, 106, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-11-09', '19:00', 'Goor', '7471', 21, 923, 'new', 'wizard_locatie'),
('Niels Visser', 'test.aanvraag.6@example.com', '0632085477', 'Bruiloft', 20, 58, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-11-10', '20:00', 'Apeldoorn', '7311', 15, 539, 'new', 'wizard_locatie'),
('Iris Vos', 'test.aanvraag.7@example.com', '0626774387', 'Verjaardag', 77, 0, '4d614c39-3483-4283-a803-533ab9577244', '2026-11-29', '19:00', 'Goor', '7471', 33, 2539, 'new', 'wizard_locatie'),
('Julia de Boer', 'test.aanvraag.8@example.com', '0620896763', 'Bedrijfsfeest', 58, 0, '4d614c39-3483-4283-a803-533ab9577244', '2026-12-29', '19:00', 'Raalte', '8101', 50, 1931, 'new', 'wizard_locatie'),
('Sara Smit', 'test.aanvraag.9@example.com', '0631383577', 'Personeelsfeest', 61, 0, '4d614c39-3483-4283-a803-533ab9577244', '2026-10-14', '18:00', 'Rijssen', '7461', 2, 2002, 'new', 'wizard_locatie'),
('Tom Mulder', 'test.aanvraag.10@example.com', '0656467641', 'Bruiloft', 29, 158, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-11-28', '18:00', 'Nijverdal', '7442', 34, 1339, 'new', 'wizard_locatie'),
('Sem de Boer', 'test.aanvraag.11@example.com', '0690728650', 'Jubileum', 113, 160, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-10-16', '20:00', 'Apeldoorn', '7311', 47, 1355, 'new', 'wizard_locatie'),
('Anna de Vries', 'test.aanvraag.12@example.com', '0697148183', 'Jubileum', 29, 0, '4d614c39-3483-4283-a803-533ab9577244', '2026-10-02', '19:00', 'Raalte', '8101', 50, 1003, 'new', 'wizard_locatie'),
('Eva Visser', 'test.aanvraag.13@example.com', '0620018690', 'Bruiloft', 38, 95, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-12-09', '20:00', 'Goor', '7471', 38, 835, 'new', 'wizard_locatie'),
('Sanne Hendriks', 'test.aanvraag.14@example.com', '0668947298', 'Verjaardag', 24, 114, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-10-13', '19:00', 'Holten', '7451', 58, 987, 'new', 'wizard_locatie'),
('Sem Smit', 'test.aanvraag.15@example.com', '0636691378', 'Bruiloft', 62, 192, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-11-29', '19:00', 'Almelo', '7607', 27, 1611, 'new', 'wizard_locatie'),
('Sara Mulder', 'test.aanvraag.16@example.com', '0652921463', 'Housewarming', 103, 107, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-10-31', '19:00', 'Raalte', '8101', 13, 931, 'new', 'wizard_locatie'),
('Anna Smit', 'test.aanvraag.17@example.com', '0697406433', 'Personeelsfeest', 100, 102, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-10-16', '18:00', 'Raalte', '8101', 33, 891, 'new', 'wizard_locatie'),
('Julia Smit', 'test.aanvraag.18@example.com', '0627151354', 'Housewarming', 61, 0, '4d614c39-3483-4283-a803-533ab9577244', '2026-09-30', '18:00', 'Raalte', '8101', 20, 2027, 'new', 'wizard_locatie'),
('Lucas Vos', 'test.aanvraag.19@example.com', '0659665626', 'Personeelsfeest', 102, 0, '4d614c39-3483-4283-a803-533ab9577244', '2026-10-23', '19:00', 'Hengelo', '7551', 8, 3314, 'new', 'wizard_locatie'),
('Niels Meijer', 'test.aanvraag.20@example.com', '0658613474', 'Bedrijfsfeest', 32, 0, '4d614c39-3483-4283-a803-533ab9577244', '2026-12-12', '19:00', 'Almelo', '7607', 60, 1099, 'new', 'wizard_locatie'),
('Emma de Vries', 'test.aanvraag.21@example.com', '0619633658', 'Housewarming', 72, 159, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-09-04', '18:00', 'Rijssen', '7461', 38, 1347, 'new', 'wizard_locatie'),
('Lucas Bakker', 'test.aanvraag.22@example.com', '0651143561', 'Bruiloft', 30, 0, '4d614c39-3483-4283-a803-533ab9577244', '2026-12-10', '19:00', 'Almelo', '7607', 25, 1035, 'new', 'wizard_locatie'),
('Emma de Boer', 'test.aanvraag.23@example.com', '0639480394', 'Personeelsfeest', 116, 178, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-09-10', '18:00', 'Almelo', '7607', 42, 1499, 'new', 'wizard_locatie'),
('Emma Mulder', 'test.aanvraag.24@example.com', '0663779900', 'Personeelsfeest', 85, 116, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-11-09', '18:00', 'Rijssen', '7461', 23, 1003, 'new', 'wizard_locatie'),
('Fleur Hendriks', 'test.aanvraag.25@example.com', '0631859678', 'Verjaardag', 33, 0, '4d614c39-3483-4283-a803-533ab9577244', '2026-10-25', '18:00', 'Holten', '7451', 9, 1106, 'new', 'wizard_locatie'),
('Anna Peters', 'test.aanvraag.26@example.com', '0631099559', 'Jubileum', 95, 152, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-09-26', '19:00', 'Nijverdal', '7442', 7, 1266, 'new', 'wizard_locatie'),
('Iris de Vries', 'test.aanvraag.27@example.com', '0656229334', 'Personeelsfeest', 110, 61, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-12-03', '19:00', 'Raalte', '8101', 5, 538, 'new', 'wizard_locatie'),
('Julia Visser', 'test.aanvraag.28@example.com', '0634939407', 'Bruiloft', 84, 75, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-10-08', '18:00', 'Enschede', '7511', 18, 675, 'new', 'wizard_locatie'),
('Sara Mulder', 'test.aanvraag.29@example.com', '0695324242', 'Bedrijfsfeest', 100, 0, '4d614c39-3483-4283-a803-533ab9577244', '2026-11-10', '18:00', 'Wierden', '7642', 2, 3250, 'new', 'wizard_locatie'),
('Iris Vos', 'test.aanvraag.30@example.com', '0676527727', 'Housewarming', 45, 106, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-09-29', '18:00', 'Holten', '7451', 16, 923, 'new', 'wizard_locatie'),
('Julia Peters', 'test.aanvraag.31@example.com', '0610589041', 'Bruiloft', 97, 166, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-08-30', '18:00', 'Enschede', '7511', 49, 1403, 'new', 'wizard_locatie'),
('Anna Smit', 'test.aanvraag.32@example.com', '0669107157', 'Personeelsfeest', 105, 0, '4d614c39-3483-4283-a803-533ab9577244', '2026-11-16', '19:00', 'Rijssen', '7461', 30, 3435, 'new', 'wizard_locatie'),
('Tom Meijer', 'test.aanvraag.33@example.com', '0630875069', 'Verjaardag', 40, 152, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-11-19', '20:00', 'Zwolle', '8011', 43, 1291, 'new', 'wizard_locatie'),
('Sanne de Boer', 'test.aanvraag.34@example.com', '0646851790', 'Bedrijfsfeest', 69, 0, '4d614c39-3483-4283-a803-533ab9577244', '2026-11-09', '19:00', 'Apeldoorn', '7311', 23, 2283, 'new', 'wizard_locatie'),
('Anna Hendriks', 'test.aanvraag.35@example.com', '0634950585', 'Bruiloft', 67, 0, '4d614c39-3483-4283-a803-533ab9577244', '2026-12-02', '19:00', 'Nijverdal', '7442', 53, 2219, 'new', 'wizard_locatie'),
('Lars de Boer', 'test.aanvraag.36@example.com', '0670388640', 'Verjaardag', 37, 0, '4d614c39-3483-4283-a803-533ab9577244', '2026-12-27', '20:00', 'Almelo', '7607', 32, 1259, 'new', 'wizard_locatie'),
('Sanne Bos', 'test.aanvraag.37@example.com', '0623842448', 'Bedrijfsfeest', 113, 57, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-10-12', '19:00', 'Enschede', '7511', 8, 506, 'new', 'wizard_locatie'),
('Sanne Smit', 'test.aanvraag.38@example.com', '0660017906', 'Verjaardag', 36, 0, '4d614c39-3483-4283-a803-533ab9577244', '2026-10-02', '19:00', 'Hengelo', '7551', 25, 1227, 'new', 'wizard_locatie'),
('Anna Mulder', 'test.aanvraag.39@example.com', '0623358712', 'Personeelsfeest', 77, 60, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-11-03', '19:00', 'Goor', '7471', 16, 555, 'new', 'wizard_locatie'),
('Fleur Vos', 'test.aanvraag.40@example.com', '0641731776', 'Bedrijfsfeest', 72, 189, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-08-31', '20:00', 'Goor', '7471', 44, 1587, 'new', 'wizard_locatie'),
('Lucas Peters', 'test.aanvraag.41@example.com', '0690032960', 'Housewarming', 91, 93, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-09-30', '20:00', 'Wierden', '7642', 11, 819, 'new', 'wizard_locatie'),
('Julia Bos', 'test.aanvraag.42@example.com', '0677351054', 'Verjaardag', 62, 0, '4d614c39-3483-4283-a803-533ab9577244', '2026-12-10', '18:00', 'Raalte', '8101', 18, 2059, 'new', 'wizard_locatie'),
('Bram de Vries', 'test.aanvraag.43@example.com', '0627535257', 'Jubileum', 24, 0, '4d614c39-3483-4283-a803-533ab9577244', '2026-09-14', '18:00', 'Goor', '7471', 53, 843, 'new', 'wizard_locatie'),
('Daan de Boer', 'test.aanvraag.44@example.com', '0682624661', 'Housewarming', 34, 50, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-09-25', '19:00', 'Zwolle', '8011', 42, 475, 'new', 'wizard_locatie'),
('Lucas Bakker', 'test.aanvraag.45@example.com', '0693886799', 'Personeelsfeest', 36, 190, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-10-26', '18:00', 'Nijverdal', '7442', 28, 1595, 'new', 'wizard_locatie'),
('Sara Mulder', 'test.aanvraag.46@example.com', '0685440764', 'Housewarming', 100, 0, '4d614c39-3483-4283-a803-533ab9577244', '2026-11-28', '18:00', 'Deventer', '7411', 39, 3275, 'new', 'wizard_locatie'),
('Anna Vos', 'test.aanvraag.47@example.com', '0623039263', 'Bedrijfsfeest', 111, 134, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-12-05', '19:00', 'Raalte', '8101', 31, 1147, 'new', 'wizard_locatie'),
('Niels Meijer', 'test.aanvraag.48@example.com', '0655588737', 'Verjaardag', 111, 0, '4d614c39-3483-4283-a803-533ab9577244', '2026-09-23', '19:00', 'Zwolle', '8011', 5, 3602, 'new', 'wizard_locatie'),
('Bram Hendriks', 'test.aanvraag.49@example.com', '0669151946', 'Verjaardag', 85, 97, '8c63c66c-b9fb-4837-93cc-4d5da314b3c8', '2026-11-05', '19:00', 'Apeldoorn', '7311', 58, 851, 'new', 'wizard_locatie'),
('Eva Bakker', 'test.aanvraag.50@example.com', '0645758928', 'Bruiloft', 85, 0, '4d614c39-3483-4283-a803-533ab9577244', '2026-09-05', '18:00', 'Nijverdal', '7442', 50, 2795, 'new', 'wizard_locatie');
