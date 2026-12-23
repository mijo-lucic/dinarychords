import { useLocale } from '../../localization/locale-provider';

const en = {
  editor: 'Chord editor', arrangement: 'Arrangement', details: 'Song details', preview: 'Live preview',
  genresHint: 'Optional. Separate genres with commas, for example Folk, Rock.',
  genresInvalid: 'Enter up to 10 genres of 50 characters each, using printable characters.',
  previewEmpty: 'Add lyrics or chords to see the arrangement here.',
  source: 'ChordPro source', sourceHint: 'Place the cursor before a lyric and insert a chord, or type a chord in brackets.',
  tools: 'Arrangement tools', customChord: 'Custom chord', insert: 'Insert chord',
  invalidChord: 'Enter a chord such as Am, F#sus4 or D/F#.',
  sourceLimit: 'This insertion would exceed the 32,000-character limit.',
  mySubmissions: 'My submissions', myEmpty: 'You have no submissions linked to your account.',
  historyEmpty: 'There are no submissions with this status.',
  pending: 'Pending', published: 'Published', rejected: 'Rejected', filters: 'Submission status',
  showArrangement: 'Show arrangement', hideArrangement: 'Hide arrangement', showSource: 'Show source', hideSource: 'Hide source',
  submittedAt: 'Submitted', reviewedAt: 'Reviewed', openSong: 'Open published song',
  drafts: 'Drafts', submitted: 'Submitted', saveDraft: 'Save private draft', resumeDraft: 'Continue editing',
  draftAutosave: 'Changes are saved automatically to a private draft.',
  draftSaved: 'All changes saved.', draftDirty: 'Changes waiting to be saved.', draftSaving: 'Saving changes…',
  draftSaveFailed: 'The latest changes could not be confirmed as saved.', draftEmpty: 'You have no private drafts.',
  localApiUnavailable: 'The local .NET API is unavailable. Start the API and try again.',
  untitledDraft: 'Untitled draft', draftUnavailable: 'This draft is unavailable. It may have been submitted already.',
  draftConflict: 'This draft changed in another session or was sent for review. Your text is still here.',
  draftRestricted: 'A Musician account is required to edit or submit this draft.', submitDraft: 'Send for review',
};

const latin: typeof en = {
  editor: 'Editor akorda', arrangement: 'Aranžman', details: 'Podaci o pjesmi', preview: 'Pregled uživo',
  genresHint: 'Neobavezno. Odvoji žanrove zarezima, npr. Folk, Rock.',
  genresInvalid: 'Upiši do 10 žanrova s najviše 50 vidljivih znakova po žanru.',
  previewEmpty: 'Dodaj tekst ili akorde da ovdje vidiš aranžman.',
  source: 'ChordPro zapis', sourceHint: 'Postavi kursor ispred teksta i umetni akord ili upiši akord u uglastim zagradama.',
  tools: 'Alati za aranžman', customChord: 'Vlastiti akord', insert: 'Umetni akord',
  invalidChord: 'Upiši akord poput Am, F#sus4 ili D/F#.',
  sourceLimit: 'Ovim umetanjem zapis bi prešao ograničenje od 32.000 znakova.',
  mySubmissions: 'Moje prijave', myEmpty: 'Nema prijava povezanih s tvojim računom.',
  historyEmpty: 'Nema prijava s ovim statusom.',
  pending: 'Na čekanju', published: 'Objavljeno', rejected: 'Odbijeno', filters: 'Status prijave',
  showArrangement: 'Prikaži aranžman', hideArrangement: 'Sakrij aranžman', showSource: 'Prikaži zapis', hideSource: 'Sakrij zapis',
  submittedAt: 'Poslano', reviewedAt: 'Pregledano', openSong: 'Otvori objavljenu pjesmu',
  drafts: 'Nacrti', submitted: 'Poslane prijave', saveDraft: 'Spremi privatni nacrt', resumeDraft: 'Nastavi uređivanje',
  draftAutosave: 'Izmjene se automatski spremaju u privatni nacrt.',
  draftSaved: 'Sve izmjene su spremljene.', draftDirty: 'Izmjene čekaju spremanje.', draftSaving: 'Spremanje izmjena…',
  draftSaveFailed: 'Spremanje zadnjih izmjena nije potvrđeno.', draftEmpty: 'Nemaš privatnih nacrta.',
  localApiUnavailable: 'Lokalni .NET API nije dostupan. Pokreni API i pokušaj ponovo.',
  untitledDraft: 'Nacrt bez naslova', draftUnavailable: 'Ovaj nacrt nije dostupan. Možda je već poslan na pregled.',
  draftConflict: 'Nacrt je izmijenjen u drugoj sesiji ili poslan na pregled. Tvoj tekst je još u editoru.',
  draftRestricted: 'Za uređivanje ili slanje ovog nacrta potreban je račun s ulogom muzičara.', submitDraft: 'Pošalji na pregled',
};

const cyrillic: typeof en = {
  editor: 'Едитор акорда', arrangement: 'Аранжман', details: 'Подаци о пјесми', preview: 'Преглед уживо',
  genresHint: 'Необавезно. Одвоји жанрове зарезима, нпр. Фолк, Рок.',
  genresInvalid: 'Упиши до 10 жанрова са највише 50 видљивих знакова по жанру.',
  previewEmpty: 'Додај текст или акорде да овдје видиш аранжман.',
  source: 'ChordPro запис', sourceHint: 'Постави курсор испред текста и уметни акорд или упиши акорд у угластим заградама.',
  tools: 'Алати за аранжман', customChord: 'Властити акорд', insert: 'Уметни акорд',
  invalidChord: 'Упиши акорд попут Am, F#sus4 или D/F#.',
  sourceLimit: 'Овим уметањем запис би прешао ограничење од 32.000 знакова.',
  mySubmissions: 'Моје пријаве', myEmpty: 'Нема пријава повезаних с твојим рачуном.',
  historyEmpty: 'Нема пријава с овим статусом.',
  pending: 'На чекању', published: 'Објављено', rejected: 'Одбијено', filters: 'Статус пријаве',
  showArrangement: 'Прикажи аранжман', hideArrangement: 'Сакриј аранжман', showSource: 'Прикажи запис', hideSource: 'Сакриј запис',
  submittedAt: 'Послано', reviewedAt: 'Прегледано', openSong: 'Отвори објављену пјесму',
  drafts: 'Нацрти', submitted: 'Послане пријаве', saveDraft: 'Спреми приватни нацрт', resumeDraft: 'Настави уређивање',
  draftAutosave: 'Измјене се аутоматски спремају у приватни нацрт.',
  draftSaved: 'Све измјене су спремљене.', draftDirty: 'Измјене чекају спремање.', draftSaving: 'Спремање измјена…',
  draftSaveFailed: 'Спремање задњих измјена није потврђено.', draftEmpty: 'Немаш приватних нацрта.',
  localApiUnavailable: 'Локални .NET API није доступан. Покрени API и покушај поново.',
  untitledDraft: 'Нацрт без наслова', draftUnavailable: 'Овај нацрт није доступан. Можда је већ послан на преглед.',
  draftConflict: 'Нацрт је измијењен у другој сесији или послан на преглед. Твој текст је још у едитору.',
  draftRestricted: 'За уређивање или слање овог нацрта потребан је рачун с улогом музичара.', submitDraft: 'Пошаљи на преглед',
};

export function useSubmissionCopy() {
  const { locale } = useLocale();
  if (locale === 'en') return en;
  return locale.endsWith('-Cyrl') ? cyrillic : latin;
}
