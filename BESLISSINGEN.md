# Beslissingen

Keuzes die ik zelf heb gemaakt omdat de opdracht ze openliet. Per keuze: wat, waarom, en hoe je hem terugdraait.

1. **"De app" is `/admin/`.** Dat is het enige deel met inlog en dagelijkse taken.
2. **Gebouwde Tailwind in plaats van de CDN.** De CDN geeft een consolewaarschuwing, is niet bedoeld voor productie en laat de site zonder opmaak achter als hij wegvalt. De klassen blijven dezelfde (versie 3.4).
3. **Homepage naar React.** `CLAUDE.md` schreef dit al voor. Alleen zo delen alle pagina's dezelfde header, footer en knoppen. De pagina's worden bij de build als HTML weggeschreven, zodat zoekmachines en bezoekers zonder JavaScript de tekst zien.
4. **Rechthoekige knop is de norm.** De meeste knoppen waren dat al; de headerknop en formulierknoppen volgen.
5. **`muted` iets lichter (`#A89985`).** De oude tint haalde op panelen 4,41:1. De app gebruikte deze tint al.
6. **App blijft standaard donker.** De eigenaar gebruikt hem 's avonds in de bar en bij de bus, en de bestaande keuze blijft staan. Apple raadt een eigen weergaveknop af, maar de functie bestond al en moest blijven; "automatisch" is toegevoegd.
7. **Geen lijst-naast-detail op desktop.** De tabel met bedragen en termijnen is op een groot scherm nuttiger dan een smalle lijst.
8. **Offline alleen de schil.** Klantgegevens worden nooit op het apparaat bewaard. Zonder verbinding opent de app en zegt hij dat er geen verbinding is.
9. **Lettertype van de app zelf gehost.** Nodig om offline te openen. De website blijft Google Fonts gebruiken, zoals in de privacyverklaring staat.
10. **Controle per taak door de hoofdagent, plus een onafhankelijke eindcontrole.** De skill vraagt per taak een aparte beoordelaar; jouw opdracht zegt dat ik elke taak zelf controleer.
11. **Website en app door twee subagents tegelijk**, omdat ze verschillende bestanden raken. Gedeelde bestanden horen bij één van de twee.
12. **Plan nagekeken door een aparte agent.** Twintig punten gevonden, allemaal verwerkt.
13. **Website en app elk in een eigen werkkopie (git worktree)**, zodat half werk van de een de controles van de ander niet breekt. Ik voeg samen na goedkeuring.
14. **Een verstuurde offerte zet de aanvraag altijd op "Offerte verstuurd"**, ook vanuit "Nieuw" of een afgewezen of geannuleerde aanvraag. Het statusmenu houdt zijn eigen stappen; een klus die al verder is, blijft staan. De regel staat in `quoteAdvances` in `workflow.ts` en geldt ook voor "Klant akkoord".
15. **Zonder gevraagd aantal cocktails geen oordeel en geen "Verdeel gelijk".** Er staat dan hoeveel je koos en "Geen aantal aangevraagd".
16. **Offerteregel noemt het arrangement tussen haakjes**, net als "Reiskosten (5 km)". Staat het al in de pakketnaam, dan komt het er niet nog eens achter. Bestaande offertes veranderen niet.
17. **Lijnen op de geprinte offerte gebruiken nu `field` op 45%.** De oude tint `line-strong` had geen plek in de tokenset. Het verschil is hooguit 15 van 255 in één kleurkanaal, alleen in die lijnen.
18. **`paper` blijft**, als eigen kleur van de app voor het witte offertevel. `white` heeft in de app geen eigen betekenis meer; gebruik `ink`.
19. **De tijdelijke uitzonderingslijsten zijn weg.** `npm run lint` keurt vanaf nu elk bestand.
20. **De app wacht hooguit 20 seconden op gegevens.** Daarna volgt de gewone foutmelding met "Opnieuw proberen". De site houdt haar eigen grens van 15 seconden. Inloggen heeft geen grens, en de vraag of iemand beheerder is ook niet: zonder antwoord zou de app je scherm weghalen. De grens staat in `shared/lib/supabase.ts`.
21. **Na een mislukte opslag kijkt de app of het toch gelukt is.** Een antwoord kan wegvallen terwijl de wijziging wel is opgeslagen. Een nieuwe offerte, regel of paklijst krijgt zijn kenmerk daarom vooraf in de app, zodat opnieuw proberen nooit een tweede maakt. Een offerte die al bestaat, wordt getoond in plaats van nog eens gemaakt.
22. **Wat niet is opgeslagen, blijft in het geheugen van de app, niet op het apparaat** (zie 8). Een melding noemt het en blijft staan tot het is opgeslagen of weggegooid. Ga je terug naar het scherm, dan staat je tekst er weer. Sluit je de app toch, dan is hij weg; de browser vraagt eerst of je dat wilt. Hetzelfde geldt voor een contactmoment dat je nog niet hebt vastgelegd.
23. **Alleen gewijzigde velden worden opgeslagen.** Twee vensters op dezelfde regel wissen elkaars werk niet meer. Wijzigen ze hetzelfde veld, dan wint de laatste.
24. **Het totaal van een offerte komt uit de opgeslagen regels, niet uit het scherm.** Klopt het totaal van een concept niet, dan herstelt de app het bij openen, zonder melding. Verstuurde offertes blijven zoals ze zijn. Wijkt het scherm bij "Markeren als verstuurd" af van wat is opgeslagen, dan laadt de app opnieuw en vraagt hij je de regels na te kijken.
25. **"Eerst dit" toont de volledige naam.** Dat past op een telefoon en voorkomt fouten met tussenvoegsels.
26. **"Je bent bij" staat er alleen als elke aanvraag antwoord heeft.** Anders staat er "Niets dat haast heeft", met het aantal aanvragen dat nog wacht.
27. **Een e-mailadres dat niet kan kloppen, wordt niet opgeslagen in Instellingen.** Leeg mag. Telefoon, KVK en IBAN controleert de app niet.
28. **Een verstuurde offerte verandert nooit meer.** Alles wat regels of een totaal opslaat, loopt via `admin/lib/draftQuote.ts`. Dat kijkt vlak voor het opslaan of de offerte nog een concept is. Zo niet, dan vervalt de wijziging, zegt de app dat en toont hij wat is opgeslagen. Ook "Markeren als verstuurd", "Klant akkoord" en "Klant wijst af" gaan alleen door vanuit de status die je op het scherm ziet.
29. **Tijdens het versturen staan de regels op slot.** De velden blijven in beeld en houden hun focus, maar je kunt er niet in typen. Druk je dan op "Ongedaan maken", dan wacht de app af: is de offerte verstuurd, dan komt de regel niet terug en lees je waarom; mislukt het versturen, dan komt hij wel terug.
30. **Kruisen twee apparaten elkaar toch, dan draait de app de late wijziging terug.** Dat lukt als de offerte tussen het kijken en het opslaan van die wijziging wordt verstuurd. Andersom niet: slaat een ander venster nog iets op terwijl de offerte wordt verstuurd, dan komt die wijziging erin. Een afwijkend bedrag geeft dan een melding bij het opnieuw openen, een andere omschrijving niet. Alleen een regel in de database sluit dat gat helemaal (zie de open punten in `PLAN.md`).
31. **Een afwijkend bedrag op een verstuurde offerte krijgt een melding, geen reparatie.** De app vergelijkt de regels met het bedrag in de tijdlijn. Hij weet niet welke versie de klant kreeg, dus dat kijk jij na.
32. **Na een stap in de offerte gaat de toetsenbordfocus naar de kop "Offerte …"**, en niet naar de volgende knop. Anders zet een tweede Enter de offerte meteen op akkoord.

## Ontbrekende hulpmiddelen
- `cdn.tailwindcss.com`, `esm.sh`, `*.supabase.co`, `placehold.co` en `w3.org` zijn in deze omgeving geblokkeerd. Testen gebeurt tegen een lokale database, gebouwd uit de eigen migraties. WCAG-teksten komen uit de officiële GitHub-bron.
- De skill `frontend-design` is bij geen enkele taak geladen, door niemand.
