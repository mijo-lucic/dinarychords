import { useLocale } from '../../localization/locale-provider';

const labels = {
  perform: ['Perform', 'Nastup', 'Наступ'],
  timing: ['Performance timing', 'Trajanje i ritam', 'Трајање и ритам'],
  manual: ['Manual', 'Ručno', 'Ручно'],
  timed: ['Timed', 'Trajanje', 'Трајање'],
  musical: ['Musical', 'Ritam', 'Ритам'],
  duration: ['Duration (m:ss)', 'Trajanje (m:ss)', 'Трајање (m:ss)'],
  timer: ['Time rehearsal', 'Mjeri trajanje', 'Мјери трајање'],
  file: ['Local recording', 'Lokalni snimak', 'Локални снимак'],
  apply: ['Apply', 'Primijeni', 'Примијени'],
  mediaError: ['Cannot read duration.', 'Trajanje nije dostupno.', 'Трајање није доступно.'],
  meter: ['Meter', 'Takt', 'Такт'],
  tap: ['Tap tempo', 'Kucaj tempo', 'Куцај темпо'],
  bars: ['Bars', 'Taktovi', 'Тактови'],
  hold: ['Hold before (bars)', 'Pauza prije (taktovi)', 'Пауза прије (тактови)'],
  estimate: ['Estimate bars', 'Procijeni taktove', 'Процијени тактове'],
  estimated: ['Estimated by line', 'Procjena po redu', 'Процјена по реду'],
  duplicate: ['Repeat section', 'Ponovi dio', 'Понови дио'],
  implicit: ['Adding bars wraps these lines in verse markers.', 'Unos taktova dodaje oznake strofe.', 'Унос тактова додаје ознаке строфе.'],
  invalid: ['Check timing on line', 'Provjeri ritam u redu', 'Провјери ритам у реду'],
  needTime: ['Enter the song length.', 'Upiši trajanje pjesme.', 'Упиши трајање пјесме.'],
  needMap: ['Set BPM, meter and bars for each section.', 'Upiši BPM, takt i broj taktova za svaki dio.', 'Упиши BPM, такт и број тактова за сваки дио.'],
  intro: ['Intro (s)', 'Uvod (s)', 'Увод (s)'],
  outro: ['Ending (s)', 'Kraj (s)', 'Крај (s)'],
  count: ['Count-in', 'Odbrojavanje', 'Одбројавање'],
  bar: ['One bar', 'Jedan takt', 'Један такт'],
  off: ['Off', 'Bez', 'Без'],
  start: ['Start', 'Pokreni', 'Покрени'],
  pause: ['Pause', 'Pauza', 'Пауза'],
  resume: ['Resume', 'Nastavi', 'Настави'],
  stop: ['Stop', 'Zaustavi', 'Заустави'],
  finished: ['Finished', 'Kraj', 'Крај'],
  exit: ['Exit', 'Izađi', 'Изађи'],
  previous: ['Previous section', 'Prethodni dio', 'Претходни дио'],
  next: ['Next section', 'Sljedeći dio', 'Сљедећи дио'],
  faster: ['Faster', 'Brže', 'Брже'],
  slower: ['Slower', 'Sporije', 'Спорије'],
  reset: ['Reset speed', 'Vrati brzinu', 'Врати брзину'],
  awake: ['Keep screen on', 'Zadrži ekran uključen', 'Задржи екран укључен'],
  noLock: ['Screen may sleep', 'Ekran se može ugasiti', 'Екран се може угасити'],
  keys: ['Space pauses or resumes. Page Up / Down changes section.', 'Razmak za pauzu ili nastavak. Page Up / Down mijenja dio.', 'Размак за паузу или наставак. Page Up / Down мијења дио.'],
  parts: ['Section timing', 'Raspored dijelova', 'Распоред дијелова'],
  settings: ['Settings', 'Postavke', 'Поставке'],
  invalidTime: ['Check duration and holds.', 'Provjeri trajanje i pauze.', 'Провјери трајање и паузе.'],
  range: ['Allowed range', 'Dozvoljeni raspon', 'Дозвољени распон'],
  remove: ['Cancel', 'Odustani', 'Одустани'],
};

export function usePerformanceCopy() {
  const { locale, messages } = useLocale();
  const column = locale === 'en' ? 0 : locale.endsWith('-Cyrl') ? 2 : 1;
  return {
    t: (key: keyof typeof labels) => labels[key][column],
    sectionName: (kind: 'verse' | 'chorus', index: number) => messages[kind] + ' ' + (index + 1),
  };
}
