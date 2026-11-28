# DinaricChords

Na `/pjesme` je javni katalog s tri izmišljene pjesme. Svaka pjesma ima adresu `/akordi/<izvođač>/<pjesma>` i kontrole za transponovanje za jedan poluton i povratak na originalni tonalitet. Početna stranica prikazuje „Kad se upale fenjeri”, a kanonska adresa vodi na njenu stranicu u katalogu.

## Lokalno pokretanje

Potrebni su Node.js 22.13 ili noviji i pnpm. Pokreni iz korijena repozitorija.

```sh
pnpm install
pnpm web
```

Otvori `/pjesme` na lokalnoj adresi koju Expo ispiše. Katalog trenutno čita ChordPro zapise iz javnih testnih podataka u aplikaciji.

## Provjere i build

```sh
pnpm typecheck
pnpm test
pnpm build:web
pnpm --filter @dinaric-chords/universal exec expo serve
```

Build piše HTML stranice i `sitemap.xml` u `apps/universal/dist`. Sitemap i kanonske adrese koriste planiranu domenu `https://dinaricchords.com`. Na statičkom hostingu mapiraj URL-ove bez ekstenzije na generisane `.html` datoteke i vrati HTTP 404 za nepoznate adrese.

## Provjera statičkog objavljivanja

U lokalnoj provjeri dodatna pjesma postala je dostupna u katalogu, kao direktni HTML i u sitemapu nakon ponovnog builda i pokretanja novog exporta. Prethodni export i dalje je vraćao 404. Ponovni build trajao je oko pet sekundi uz postojeći lokalni cache. Produkcijsko vrijeme objave uključuje i deployment te eventualnu invalidaciju CDN cachea.
