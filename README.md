# DinaricChords

Na `/pjesme` je javni katalog s tri izmišljene pjesme. Svaka pjesma ima adresu `/akordi/<izvođač>/<pjesma>` i kontrole za transponovanje za jedan poluton i povratak na originalni tonalitet. Početna stranica prikazuje „Kad se upale fenjeri”, a kanonska adresa vodi na njenu stranicu u katalogu.

## Lokalno pokretanje

Potrebni su Node.js 22.13 ili noviji i pnpm. Pokreni iz korijena repozitorija.

```sh
pnpm install
pnpm web
```

Otvori `/pjesme` na lokalnoj adresi koju Expo ispiše. Lokalni Expo koristi tri demo pjesme iz `packages/catalog-data/demo-songs.json`. Za pretragu pokreni lokalni Docker stack, koji na istoj adresi servira Expo i API.

Za slanje pjesme iz lokalnog Expo editora pokreni i `DinaricChords.Api`. Expo prosljeđuje lokalne API zahtjeve na `http://127.0.0.1:61709`, port profila `DinaricChords.Api` u Visual Studiju.

### Registracija i prijava iz Expo servera

Podesi i pokreni PostgreSQL prema odjeljku [Katalog i .NET API](#katalog-i-net-api). Odaberi profil `DinaricChords.Api` u Visual Studiju i pokreni ga. Profil primjenjuje migracije, priprema lokalne uloge i klijente za prijavu i uključuje registraciju.

Profil `DinaricChords.Api` sluša na lokalnom HTTP portu 61709 koji koristi Expo. Za direktni pristup API-ju preko HTTPS-a koristi profil `DinaricChords.Api (HTTPS)` uz važeći .NET razvojni certifikat.

Pokreni `pnpm web` i otvori `http://localhost:8081`. Expo prosljeđuje registraciju, prijavu i postavke računa lokalnom API-ju. Nakon registracije otvori najnoviju poruku `.eml` iz `infrastructure/.local/account-mail` i slijedi poveznicu za potvrdu. Za e-mail potvrdu dovoljan je lokalni direktorij.

Isti profil možeš pokrenuti i iz terminala.

```powershell
dotnet run --project backend/src/DinaricChords.Api --launch-profile DinaricChords.Api
```

Za drugi web port pokreni Expo s npr. `pnpm web --port 8082`, postavi `Identity__WebOrigin=http://localhost:8082` u profilu API-ja i otvori tu adresu u pregledniku. Za drugi port API-ja postavi `DINARICCHORDS_DEV_API_ORIGIN` prije pokretanja Expo servera. Za web i API na odvojenim domenama postavi `EXPO_PUBLIC_IDENTITY_ORIGIN` na adresu API-ja. Za kanonske URL-ove i sitemap u web izvozu postavi `EXPO_PUBLIC_WEB_ORIGIN`.

## Lokalni Docker stack

Pokreni Docker Desktop, pa iz korijena repozitorija pokreni sljedeće komande u PowerShellu 7.4 ili novijem.

```powershell
pnpm install --frozen-lockfile
pwsh -File infrastructure/scripts/local-up.ps1
```

| Adresa | Namjena |
| --- | --- |
| `https://localhost:8443/pjesme` | Web katalog koji se gradi iz lokalnog API-ja |
| `https://localhost:8443/pretraga?q=fenjeri` | Web pretraga koja koristi lokalni API |
| `https://localhost:8443/api/v1/search?q=fenjeri` | Pretraga kataloga |
| `https://localhost:8443/session/login` | Prijava kroz lokalni OpenIddict tok |
| `https://localhost:8443/Identity/Account/Register` | Kreiranje lokalnog korisničkog računa |
| `https://localhost:8443/racun` i `/odjava` | Prikaz uloga, pristup postavkama računa i odjava |
| `https://localhost:8443/dodaj-pjesmu` | Slanje pjesme kao gost ili muzičar |
| `https://localhost:8443/pregled-prijava` | Pregled i objava prijava za administratora s MFA |
| `http://localhost:8025` | Mailpit inbox za potvrdu računa i obnovu lozinke |

Registracijom se dobija uloga Musician nakon potvrde e-mail adrese. Ulogu System Administrator dodjeljuje operater nakon što korisnik postavi autentifikator. Gost može poslati pjesmu bez računa. Pjesma postaje javna nakon što administrator provjeri pravo na objavu i odobri aranžman. [Postupak dodjele uloge i objave](docs/architecture/staging-release.md)

Web i API dijele isto HTTPS porijeklo. Skripta generiše razvojni certifikat u `infrastructure/.local/certificates/localhost.crt` i koristi ga za provjeru tokom izgradnje. Za pristup iz preglednika koristi taj certifikat kao lokalni certifikat od povjerenja. Lokalni Compose projekat zadržava bazu, ključeve sesije i inbox u zasebnim Docker volumenima. Samo NGINX i Mailpit inbox imaju portove na hostu, oba na `127.0.0.1`. Ponovno pokretanje skripte primjenjuje migracije i obnavlja statički export.

```powershell
docker compose --env-file infrastructure/.local/compose.env --file infrastructure/docker-compose.local.yml down
```

## Katalog i .NET API

ASP.NET Core 10 služi REST API kao jedna aplikacija. Modul Catalog posjeduje izvođače i pjesme, a Arrangements posjeduje aranžmane i ChordPro revizije. Moduli imaju zasebne domenske modele i ugovore za upite. Infrastruktura provodi te ugovore preko EF Corea i PostgreSQL shema `catalog` i `arrangements`.

Za lokalni API potrebni su .NET SDK iz `global.json` i PostgreSQL. Ako koristiš PostgreSQL iz Docker Composea, pokreni sljedeće komande iz korijena repozitorija u PowerShellu. Koristi lozinku iz `infrastructure/.env` ako je već podešena. Postojeći Docker volumen zadržava lozinku s kojom je baza inicijalizirana.

```powershell
$env:POSTGRES_PASSWORD = Read-Host 'Lokalna PostgreSQL lozinka (slova i brojevi)' -MaskInput
docker compose -f infrastructure/docker-compose.yml up -d --wait
@{
    'ConnectionStrings:DinaricChordsDb' = "Host=127.0.0.1;Port=5432;Database=dinaricchords;Username=dinaricchords;Password=$env:POSTGRES_PASSWORD"
} | ConvertTo-Json -Compress | dotnet user-secrets set --project backend/src/DinaricChords.Api
dotnet run --project backend/src/DinaricChords.Api --no-launch-profile -- --environment Development --migrate --seed-demo
dotnet run --project backend/src/DinaricChords.Api --no-launch-profile -- --environment Development --urls http://127.0.0.1:61709
```

Opcionalni `appsettings.Development.json` može sadržavati lokalne postavke baze bez lozinke. .NET User Secrets čuva puni konekcijski string u korisničkom profilu i učitava ga u okruženju Development. Ako promijeniš `POSTGRES_PORT`, koristi isti port u konekcijskom stringu. Pri produkcijskoj objavi postavi `ConnectionStrings__DinaricChordsDb` kroz postavke tajni na hostu.

`--migrate` primjenjuje migracije i završava proces. Opcionalni `--seed-demo` upisuje tri izmišljene pjesme u okruženju Development i može se ponoviti. Za produkcijsku bazu koristi eksplicitnu migraciju bez demo podataka.

Za EF Core alate koristi `DinaricChords.Infrastructure` kao projekt s migracijama i `DinaricChords.Api` kao startup projekt. API već referencira `Microsoft.EntityFrameworkCore.Design` i učitava konfiguraciju baze. Za lokalnu bazu s gore podešenim konekcijskim stringom pokreni iz korijena repozitorija.

```powershell
dotnet tool restore
dotnet ef database update --project backend/src/DinaricChords.Infrastructure --startup-project backend/src/DinaricChords.Api --context DinaricChordsDbContext -- --environment Development
```

Ako koristiš Package Manager Console u Visual Studiju, isti odabir projekata izgleda ovako.

```powershell
Update-Database -Project DinaricChords.Infrastructure -StartupProject DinaricChords.Api -Context DinaricChordsDbContext -Args '--environment Development'
```

| Metoda i putanja | Odgovor |
| --- | --- |
| `GET /api/v1/songs?page=1&pageSize=25` | Stranica objavljenih pjesama s poljima `items` i `nextPage` |
| `GET /api/v1/songs/{id}` | Metapodaci objavljene pjesme |
| `GET /api/v1/songs/{id}/arrangements` | Aranžmani pjesme s objavljenom i odobrenom ChordPro revizijom |
| `GET /api/v1/songs/by-slug/{artistSlug}/{songSlug}/chords` | Prvi trenutno javni aranžman za stranicu akorda |
| `GET /api/v1/artists?page=1&pageSize=25&name=tekst` | Stranica izvođača s brojem objavljenih pjesama i opcionalnim filterom po imenu |
| `GET /api/v1/artists/{id}` | Metapodaci javnog izvođača |
| `GET /api/v1/artists/by-slug/{slug}` | Metapodaci javnog izvođača prema oznaci iz URL-a |
| `GET /api/v1/artists/{id}/songs?page=1&pageSize=25` | Stranica objavljenih pjesama izvođača, s izvornim tonalitetom kada postoji javni aranžman |
| `GET /api/v1/search?q=tekst&page=1&pageSize=25` | Pretraga javnih izvođača i pjesama, uključujući pjesme bez javnog aranžmana |
| `GET /api/v1/users/me` | Profil prijavljenog korisnika |
| `PUT /api/v1/users/me/preferences` | Postavke imena za prikaz, teme i notacije prijavljenog korisnika |
| `GET /api/v1/arrangements/{id}` | Aranžman s javnom revizijom i izvornim tonalitetom |
| `GET /health` | Status dostupnosti PostgreSQL-a |
| `GET /health/live` | Status rada API procesa |
| `GET /health/ready` | Status spremnosti API-ja uz provjeru PostgreSQL-a |
| `GET /openapi/v1.json` | OpenAPI dokument u Development okruženju |

U drugom terminalu postavi adresu API-ja prije statičkog web builda.

```powershell
$env:CATALOG_API_URL = 'http://127.0.0.1:61709'
pnpm build:web
```

Build uključuje metapodatke objavljenih pjesama u profile izvođača i generiše zajednički HTML za stranice akorda. U lokalnom Docker okruženju i na stagingu NGINX provjerava javnu dostupnost `/akordi/{izvođač}/{pjesma}` putem backenda. Preglednik pri otvaranju stranice dohvaća prvi trenutno javni aranžman. Objave, izmjene i povlačenja akorda dostupni su na istoj adresi bez novog web izvoza. Ako konfigurirani API vrati grešku tokom izvoza, build se prekida. Bez `CATALOG_API_URL` build generiše statičke demo stranice.

Katalog `/izvodjaci` i profili u pregledniku osvježavaju podatke preko API-ja na istoj adresi. Novi izvođači mogu se otvoriti iz kataloga odmah nakon objave. Direktni statički URL `/izvodjaci/{slug}` i sitemap ažuriraju se nakon novog web izvoza i objave.

## Provjere i build

```sh
pnpm typecheck
pnpm test
dotnet tool restore
dotnet build backend/DinaricChords.slnx
dotnet test backend/DinaricChords.slnx --no-build
pnpm build:web
pnpm --filter @dinaric-chords/universal exec expo serve
```

Build piše HTML stranice i `sitemap.xml` u `apps/universal/dist`. U izvozu s API-jem `sitemap.xml` povezuje statički `sitemap-katalog.xml` i aktuelni `sitemap-akordi.xml` koji servira backend. Za direktni prikaz akorda i dinamički sitemap koristi priloženu NGINX konfiguraciju. Na statičkom hostingu demo izvoza mapiraj URL-ove bez ekstenzije na generisane `.html` datoteke.

Backend integracijski testovi zahtijevaju pokrenut Docker. Testcontainers pokreće zasebnu PostgreSQL instancu za provjeru migracija, demo podataka, javnih API ugovora i health endpointa.

Nakon izmjene javnog API ugovora pokreni `pnpm --filter @dinaric-chords/api-client generate` i `pnpm --filter @dinaric-chords/api-client typecheck`. Generiranje piše OpenAPI dokument i TypeScript klijent u `packages/api-client`.

Za konfiguraciju privremene objave, pretrage i prijave pogledaj [staging runbook](docs/architecture/staging-release.md). Lokalni javni API može raditi s isključenim modulom Identity.

## Provjera statičkog objavljivanja

Javna stranica akorda i `sitemap-akordi.xml` čitaju trenutno stanje baze. Statički profili novih izvođača i njihov dio sitemapa i dalje se dodaju pri web izvozu.
