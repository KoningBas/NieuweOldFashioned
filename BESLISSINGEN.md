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

## Ontbrekende hulpmiddelen
- `cdn.tailwindcss.com`, `esm.sh`, `*.supabase.co`, `placehold.co` en `w3.org` zijn in deze omgeving geblokkeerd. Testen gebeurt tegen een lokale database, gebouwd uit de eigen migraties. WCAG-teksten komen uit de officiële GitHub-bron.
