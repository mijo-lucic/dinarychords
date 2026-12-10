import { useLocale } from '../../localization/locale-provider';

const en = {
  login: 'Sign in', account: 'Account', logout: 'Sign out', manage: 'Account settings',
  signedOut: 'You’re signed out.', checking: 'Checking your session…', unavailable: 'The service is unavailable. Try again.',
  signInAgain: 'Sign in again to continue.', administratorOnly: 'A System Administrator session with two-factor authentication is required.',
  submit: 'Submit a song', submitIntro: 'Send an original or authorized song and chord arrangement for catalog review.',
  signedInAs: 'Submitting as', guest: 'Guest', musician: 'Musician', administrator: 'System Administrator',
  guestMode: 'Submit as a guest. An account is optional.', title: 'Song title', chordPro: 'ChordPro arrangement',
  chordHelp: 'Put chords in square brackets before the lyrics, for example [Am].',
  rights: 'I own or have permission to publish the song, lyrics, and arrangement.',
  required: 'Complete all fields and confirm your publication rights.', queued: 'Your submission is pending review.',
  published: 'The song is published in the catalog.', rejected: 'The submission was rejected.', sendAnother: 'Submit another song',
  waitToSubmit: 'Too many submissions. Try again in a few minutes.', conflict: 'The submission conflicts with a song or review already recorded. Refresh and try again.',
  review: 'Review song submissions', empty: 'There are no pending submissions.',
  clearRights: 'I have verified the publication rights for this arrangement.', publish: 'Approve and publish', reject: 'Reject',
  loading: 'Loading…', working: 'Saving…', catalogUnavailable: 'The live catalog is unavailable.',
};

const regional: typeof en = {
  login: 'Prijavi se', account: 'Račun', logout: 'Odjavi se', manage: 'Postavke računa',
  signedOut: 'Odjava je završena.', checking: 'Provjera prijave…', unavailable: 'Usluga nije dostupna. Pokušaj ponovo.',
  signInAgain: 'Prijavi se ponovo za nastavak.', administratorOnly: 'Potrebna je prijava administratora sistema uz dvofaktorsku autentifikaciju.',
  submit: 'Pošalji pjesmu', submitIntro: 'Pošalji svoju pjesmu ili pjesmu za koju imaš dozvolu, zajedno s akordima, na pregled za katalog.',
  signedInAs: 'Šalješ kao', guest: 'Gost', musician: 'Muzičar', administrator: 'Administrator sistema',
  guestMode: 'Pošalji kao gost. Račun je opcionalan.', title: 'Naslov pjesme', chordPro: 'ChordPro aranžman',
  chordHelp: 'Stavi akorde u uglaste zagrade ispred teksta, na primjer [Am].',
  rights: 'Imam pravo objaviti pjesmu, tekst i aranžman.',
  required: 'Ispuni sva polja i potvrdi pravo na objavu.', queued: 'Tvoja prijava čeka pregled.',
  published: 'Pjesma je objavljena u katalogu.', rejected: 'Prijava je odbijena.', sendAnother: 'Pošalji još jednu pjesmu',
  waitToSubmit: 'Previše prijava. Pokušaj ponovo za nekoliko minuta.', conflict: 'Prijava se podudara s već zabilježenom pjesmom ili odlukom. Osvježi stranicu i pokušaj ponovo.',
  review: 'Pregled prijava pjesama', empty: 'Nema prijava koje čekaju pregled.',
  clearRights: 'Potvrđujem pravo na objavu ovog aranžmana.', publish: 'Odobri i objavi', reject: 'Odbij',
  loading: 'Učitavanje…', working: 'Spremanje…', catalogUnavailable: 'Katalog trenutno nije dostupan.',
};

const cyrillic: typeof en = {
  login: 'Пријави се', account: 'Рачун', logout: 'Одјави се', manage: 'Поставке рачуна',
  signedOut: 'Одјава је завршена.', checking: 'Провјера пријаве…', unavailable: 'Услуга није доступна. Покушај поново.',
  signInAgain: 'Пријави се поново за наставак.', administratorOnly: 'Потребна је пријава администратора система уз двофакторску аутентификацију.',
  submit: 'Пошаљи пјесму', submitIntro: 'Пошаљи своју пјесму или пјесму за коју имаш дозволу, заједно с акордима, на преглед за каталог.',
  signedInAs: 'Шаљеш као', guest: 'Гост', musician: 'Музичар', administrator: 'Администратор система',
  guestMode: 'Пошаљи као гост. Рачун је опционалан.', title: 'Наслов пјесме', chordPro: 'ChordPro аранжман',
  chordHelp: 'Стави акорде у угласте заграде испред текста, на примјер [Am].',
  rights: 'Имам право објавити пјесму, текст и аранжман.',
  required: 'Испуни сва поља и потврди право на објаву.', queued: 'Твоја пријава чека преглед.',
  published: 'Пјесма је објављена у каталогу.', rejected: 'Пријава је одбијена.', sendAnother: 'Пошаљи још једну пјесму',
  waitToSubmit: 'Превише пријава. Покушај поново за неколико минута.', conflict: 'Пријава се подудара с већ забиљеженом пјесмом или одлуком. Освјежи страницу и покушај поново.',
  review: 'Преглед пријава пјесама', empty: 'Нема пријава које чекају преглед.',
  clearRights: 'Потврђујем право на објаву овог аранжмана.', publish: 'Одобри и објави', reject: 'Одбиј',
  loading: 'Учитавање…', working: 'Спремање…', catalogUnavailable: 'Каталог тренутно није доступан.',
};

export function useAccountCopy() {
  const { locale } = useLocale();
  if (locale === 'en') return en;
  return locale.endsWith('-Cyrl') ? cyrillic : regional;
}
