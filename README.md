# DinaricChords

Na `/pjesme` je javni katalog s tri izmišljene pjesme. Svaka pjesma ima adresu `/akordi/<izvođač>/<pjesma>` i kontrole za transponovanje za jedan poluton i povratak na originalni tonalitet. Početna stranica prikazuje „Kad se upale fenjeri”, a kanonska adresa vodi na njenu stranicu u katalogu.

## Lokalno pokretanje

Potrebni su Node.js 22.13 ili noviji i pnpm. Pokreni iz korijena repozitorija.

```sh
pnpm install
pnpm web
```

Otvori `/pjesme` na lokalnoj adresi koju Expo ispiše. Lokalni Expo koristi tri demo pjesme iz `packages/catalog-data/demo-songs.json`.

## Katalog i .NET API

ASP.NET Core 10 služi REST API kao jedna aplikacija. Modul Catalog posjeduje izvođače i pjesme, a Arrangements posjeduje aranžmane i ChordPro revizije. Moduli imaju zasebne domenske modele i ugovore za upite. Infrastruktura provodi te ugovore preko EF Corea i PostgreSQL shema `catalog` i `arrangements`.

Za lokalnu bazu i API potrebni su .NET 10 SDK i Docker Compose. Pokreni iz korijena repozitorija u PowerShellu. Koristi lozinku iz `infrastructure/.env` ako je već podešena. Postojeći Docker volumen zadržava lozinku s kojom je baza inicijalizirana.

```powershell
$env:POSTGRES_PASSWORD = Read-Host 'Lokalna PostgreSQL lozinka (slova i brojevi)' -MaskInput
docker compose -f infrastructure/docker-compose.yml up -d --wait
@{
    'ConnectionStrings:DinaricChordsDb' = "Host=127.0.0.1;Port=5432;Database=dinaricchords;Username=dinaricchords;Password=$env:POSTGRES_PASSWORD"
} | ConvertTo-Json -Compress | dotnet user-secrets set --project backend/src/DinaricChords.Api
dotnet run --project backend/src/DinaricChords.Api --no-launch-profile -- --environment Development --migrate --seed-demo
dotnet run --project backend/src/DinaricChords.Api --no-launch-profile -- --environment Development --urls http://127.0.0.1:5080
```

Opcionalni `appsettings.Development.json` može sadržavati lokalne postavke baze bez lozinke. .NET User Secrets čuva puni konekcijski string u korisničkom profilu i učitava ga u okruženju Development. Ako promijeniš `POSTGRES_PORT`, koristi isti port u konekcijskom stringu. Pri produkcijskoj objavi postavi `ConnectionStrings__DinaricChordsDb` kroz postavke tajni na hostu.

`--migrate` primjenjuje migracije i završava proces. Opcionalni `--seed-demo` upisuje tri izmišljene pjesme u okruženju Development i može se ponoviti. Za produkcijsku bazu koristi eksplicitnu migraciju bez demo podataka.

| Metoda i putanja | Odgovor |
| --- | --- |
| `GET /api/v1/songs?page=1&pageSize=25` | Stranica objavljenih pjesama s poljima `items` i `nextPage` |
| `GET /api/v1/songs/{id}` | Metapodaci objavljene pjesme |
| `GET /api/v1/songs/{id}/arrangements` | Aranžmani pjesme s objavljenom i odobrenom ChordPro revizijom |
| `GET /api/v1/arrangements/{id}` | Aranžman s javnom revizijom i izvornim tonalitetom |
| `GET /health` | Status dostupnosti PostgreSQL-a |
| `GET /openapi/v1.json` | OpenAPI dokument u Development okruženju |

U drugom terminalu postavi adresu API-ja prije statičkog web builda.

```powershell
$env:CATALOG_API_URL = 'http://127.0.0.1:5080'
pnpm build:web
```

Build koristi isti skup podataka za katalog, direktne URL-ove i sitemap. Za svaku pjesmu koristi prvi javni aranžman po redoslijedu prikaza. Pjesme bez javnog aranžmana preskače. Ako konfigurirani API vrati grešku, build se prekida. Bez varijable `CATALOG_API_URL` build koristi demo pjesme. Objavljivanje izmjena zahtijeva novi statički build i objavu tog exporta.

## Provjere i build

```sh
pnpm typecheck
pnpm test
dotnet build backend/DinaricChords.slnx
pnpm build:web
pnpm --filter @dinaric-chords/universal exec expo serve
```

Build piše HTML stranice i `sitemap.xml` u `apps/universal/dist`. Sitemap i kanonske adrese koriste planiranu domenu `https://dinaricchords.com`. Na statičkom hostingu mapiraj URL-ove bez ekstenzije na generisane `.html` datoteke i vrati HTTP 404 za nepoznate adrese.

## Provjera statičkog objavljivanja

U lokalnoj provjeri dodatna pjesma postala je dostupna u katalogu, kao direktni HTML i u sitemapu nakon ponovnog builda i pokretanja novog exporta. Prethodni export i dalje je vraćao 404. Ponovni build trajao je oko pet sekundi uz postojeći lokalni cache. Produkcijsko vrijeme objave uključuje i deployment te eventualnu invalidaciju CDN cachea.
