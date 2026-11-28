# DinaricChords

Web demo prikazuje tekst i akorde izmišljene pjesme „Kad se upale fenjeri”. Stranica je dostupna gostu. Kontrole mijenjaju tonalitet za jedan poluton i vraćaju originalni Am.

## Lokalno pokretanje

Potrebni su Node.js 22.13 ili noviji i pnpm. Pokreni iz korijena repozitorija.

```sh
pnpm install
pnpm web
```

Demo je na početnoj stranici lokalne adrese koju Expo ispiše. ChordPro zapis je dio aplikacije. Lokalno pokretanje zahtijeva samo frontend.

## Provjere i build

```sh
pnpm typecheck
pnpm test
pnpm build:web
```

Statički build se generiše u `apps/universal/dist`. Aplikacija koristi parser i transponovanje iz `packages/chords`, koji podržavaju ChordPro direktive i akorde potrebne za demo.
