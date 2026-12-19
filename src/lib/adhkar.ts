export type Session = "morning" | "evening";
export type Dhikr = {
  id: string;
  ar: string;
  /** Wording that differs in the evening. */
  arEvening?: string;
  /** Latin transliteration. */
  tr?: string;
  trEvening?: string;
  en: string;
  count: number;
  source: string;
  /** Optional recording URL. A play button appears only when this is set. */
  audio?: string;
};

/** Core morning and evening adhkar from Hisnul Muslim (Fortress of the Muslim). */
export const ADHKAR: Dhikr[] = [
  { id: "kursi", count: 1, source: "Quran 2:255",
    ar: "اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ",
    en: "Ayat al-Kursi. Whoever recites it in the morning is protected until evening, and whoever recites it in the evening is protected until morning." },
  { id: "ikhlas", count: 3, source: "Abu Dawud, Tirmidhi",
    ar: "قُلْ هُوَ اللَّهُ أَحَدٌ ۝ اللَّهُ الصَّمَدُ ۝ لَمْ يَلِدْ وَلَمْ يُولَدْ ۝ وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ",
    en: "Surah al-Ikhlas. Recite three times; it will suffice you against everything." },
  { id: "falaq", count: 3, source: "Abu Dawud, Tirmidhi",
    ar: "قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ ۝ مِن شَرِّ مَا خَلَقَ ۝ وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ ۝ وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ ۝ وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ",
    en: "Surah al-Falaq. Seeking refuge in the Lord of daybreak from every harm." },
  { id: "nas", count: 3, source: "Abu Dawud, Tirmidhi",
    ar: "قُلْ أَعُوذُ بِرَبِّ النَّاسِ ۝ مَلِكِ النَّاسِ ۝ إِلَٰهِ النَّاسِ ۝ مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ ۝ الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ ۝ مِنَ الْجِنَّةِ وَالنَّاسِ",
    en: "Surah an-Nas. Seeking refuge in the Lord of mankind from the whisperer." },
  { id: "mulk", count: 1, source: "Muslim",
    ar: "أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ",
    arEvening: "أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ",
    en: "We have reached the day (evening) and the dominion belongs to Allah. All praise is for Allah. None has the right to be worshipped but Allah alone, with no partner." },
  { id: "bika", count: 1, source: "Tirmidhi",
    ar: "اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ",
    arEvening: "اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ الْمَصِيرُ",
    en: "O Allah, by You we reach the morning (evening), by You we reach the evening (morning), by You we live and die, and to You is the return." },
  { id: "istighfar", count: 1, source: "Bukhari",
    ar: "اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَٰهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَىٰ عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ",
    en: "Sayyid al-Istighfar, the master of seeking forgiveness. Whoever says it with conviction and dies that day or night enters Paradise." },
  { id: "radiytu", count: 3, source: "Abu Dawud, Tirmidhi",
    ar: "رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا",
    en: "I am pleased with Allah as my Lord, Islam as my religion, and Muhammad (peace be upon him) as my Prophet." },
  { id: "yadurru", count: 3, source: "Abu Dawud, Tirmidhi",
    ar: "بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ",
    en: "In the name of Allah, with whose name nothing on earth or in heaven can cause harm, and He is the All-Hearing, All-Knowing." },
  { id: "hasbi", count: 7, source: "Abu Dawud",
    ar: "حَسْبِيَ اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ، عَلَيْهِ تَوَكَّلْتُ، وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ",
    en: "Allah is sufficient for me. None has the right to be worshipped but Him. In Him I place my trust, and He is Lord of the Mighty Throne." },
  { id: "tasbih", count: 100, source: "Muslim",
    ar: "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ",
    en: "Glory and praise be to Allah. Whoever says it 100 times in the morning and evening, none will come with better on the Day of Resurrection, except one who said the same or more." },
];

export const sessionNow = (): Session => (new Date().getHours() < 15 ? "morning" : "evening");

const TR: Record<string, string> = {
  kursi: "Allahu la ilaha illa huwal-hayyul-qayyum. La ta'khudhuhu sinatun wa la nawm. Lahu ma fis-samawati wa ma fil-ard. Man dhal-ladhi yashfa'u 'indahu illa bi-idhnih. Ya'lamu ma bayna aydihim wa ma khalfahum. Wa la yuhituna bishay'in min 'ilmihi illa bima sha'. Wasi'a kursiyyuhus-samawati wal-ard. Wa la ya'uduhu hifdhuhuma. Wa huwal-'aliyyul-'adhim.",
  ikhlas: "Qul huwa Allahu ahad. Allahus-samad. Lam yalid wa lam yulad. Wa lam yakun lahu kufuwan ahad.",
  falaq: "Qul a'udhu bi rabbil-falaq. Min sharri ma khalaq. Wa min sharri ghasiqin idha waqab. Wa min sharrin-naffathati fil-'uqad. Wa min sharri hasidin idha hasad.",
  nas: "Qul a'udhu bi rabbin-nas. Malikin-nas. Ilahin-nas. Min sharril-waswasil-khannas. Alladhi yuwaswisu fi sudurin-nas. Minal-jinnati wan-nas.",
  mulk: "Asbahna wa asbahal-mulku lillah, walhamdu lillah, la ilaha illallahu wahdahu la sharika lah.",
  "mulk:e": "Amsayna wa amsal-mulku lillah, walhamdu lillah, la ilaha illallahu wahdahu la sharika lah.",
  bika: "Allahumma bika asbahna, wa bika amsayna, wa bika nahya, wa bika namutu, wa ilaykan-nushur.",
  "bika:e": "Allahumma bika amsayna, wa bika asbahna, wa bika nahya, wa bika namutu, wa ilaykal-masir.",
  istighfar: "Allahumma anta rabbi la ilaha illa anta, khalaqtani wa ana 'abduka, wa ana 'ala 'ahdika wa wa'dika mastata'tu, a'udhu bika min sharri ma sana'tu, abu'u laka bini'matika 'alayya, wa abu'u bidhanbi faghfir li fa-innahu la yaghfirudh-dhunuba illa anta.",
  radiytu: "Raditu billahi rabba, wa bil-islami dina, wa bi Muhammadin sallallahu 'alayhi wa sallama nabiyya.",
  yadurru: "Bismillahilladhi la yadurru ma'asmihi shay'un fil-ardi wa la fis-sama'i wa huwas-sami'ul-'alim.",
  hasbi: "Hasbiyallahu la ilaha illa huwa, 'alayhi tawakkaltu, wa huwa rabbul-'arshil-'adhim.",
  tasbih: "Subhanallahi wa bihamdih.",
};
ADHKAR.forEach((d) => { d.tr = TR[d.id]; d.trEvening = TR[d.id + ":e"]; });

export type Cat = "daily" | "sleep" | "prayer" | "food" | "travel" | "hardship" | "forgive";
export const CATS: { id: Cat; label: string }[] = [
  { id: "daily", label: "Morning & evening" },
  { id: "sleep", label: "Sleep & waking" },
  { id: "prayer", label: "After salah" },
  { id: "food", label: "Food & drink" },
  { id: "travel", label: "Home & travel" },
  { id: "hardship", label: "Hardship & worry" },
  { id: "forgive", label: "Forgiveness & guidance" },
];

type Dua = Dhikr & { cat: Cat };
const u = (cat: Cat, id: string, ar: string, tr: string, en: string, source: string, count = 1): Dua => ({ cat, id, ar, tr, en, source, count });

/** Duas grouped by the situation they are made in. */
export const DUAS: Dua[] = [
  u("sleep", "wake", "الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ", "Alhamdu lillahilladhi ahyana ba'da ma amatana wa ilayhin-nushur.", "Praise be to Allah who gave us life after causing us to die, and to Him is the resurrection. Said on waking.", "Bukhari"),
  u("sleep", "sleep1", "بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا", "Bismika Allahumma amutu wa ahya.", "In Your name, O Allah, I die and I live. Said when lying down to sleep.", "Bukhari"),
  u("sleep", "sleep2", "اللَّهُمَّ قِنِي عَذَابَكَ يَوْمَ تَبْعَثُ عِبَادَكَ", "Allahumma qini 'adhabaka yawma tab'athu 'ibadak.", "O Allah, protect me from Your punishment on the day You resurrect Your servants.", "Abu Dawud, Tirmidhi", 3),
  u("prayer", "astaghfir", "أَسْتَغْفِرُ اللَّهَ", "Astaghfirullah.", "I seek Allah's forgiveness. Said three times right after the salam.", "Muslim", 3),
  u("prayer", "salam", "اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ", "Allahumma antas-salam wa minkas-salam, tabarakta ya dhal-jalali wal-ikram.", "O Allah, You are Peace and from You comes peace. Blessed are You, Possessor of majesty and honour.", "Muslim"),
  u("prayer", "sub33", "سُبْحَانَ اللَّهِ", "Subhanallah.", "Glory be to Allah.", "Muslim", 33),
  u("prayer", "hamd33", "الْحَمْدُ لِلَّهِ", "Alhamdulillah.", "All praise is for Allah.", "Muslim", 33),
  u("prayer", "akbar34", "اللَّهُ أَكْبَرُ", "Allahu akbar.", "Allah is the Greatest.", "Muslim", 34),
  u("food", "food1", "بِسْمِ اللَّهِ", "Bismillah.", "In the name of Allah. Said before eating or drinking.", "Abu Dawud, Tirmidhi"),
  u("food", "food2", "الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنِي هَذَا وَرَزَقَنِيهِ مِنْ غَيْرِ حَوْلٍ مِنِّي وَلَا قُوَّةٍ", "Alhamdu lillahilladhi at'amani hadha wa razaqanihi min ghayri hawlin minni wa la quwwah.", "Praise be to Allah who fed me this and provided it for me, with no power or might from myself. Said after eating.", "Abu Dawud, Tirmidhi"),
  u("travel", "out", "بِسْمِ اللَّهِ، تَوَكَّلْتُ عَلَى اللَّهِ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ", "Bismillah, tawakkaltu 'alallah, wa la hawla wa la quwwata illa billah.", "In the name of Allah, I trust in Allah, and there is no power or might except with Allah. Said when leaving home.", "Abu Dawud, Tirmidhi"),
  u("travel", "in", "بِسْمِ اللَّهِ وَلَجْنَا، وَبِسْمِ اللَّهِ خَرَجْنَا، وَعَلَى رَبِّنَا تَوَكَّلْنَا", "Bismillahi walajna, wa bismillahi kharajna, wa 'ala rabbina tawakkalna.", "In the name of Allah we enter, in the name of Allah we leave, and upon our Lord we rely. Said when entering home.", "Abu Dawud"),
  u("travel", "ride", "سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ، وَإِنَّا إِلَىٰ رَبِّنَا لَمُنقَلِبُونَ", "Subhanalladhi sakhkhara lana hadha wa ma kunna lahu muqrinin, wa inna ila rabbina lamunqalibun.", "Glory to Him who subjected this to us, for we could not have done it ourselves, and to our Lord we will return. Said when boarding a vehicle.", "Quran 43:13-14"),
  u("hardship", "yunus", "لَا إِلَٰهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنتُ مِنَ الظَّالِمِينَ", "La ilaha illa anta subhanaka inni kuntu minaz-zalimin.", "There is no god but You, glory be to You, I was among the wrongdoers. The dua of Prophet Yunus in distress.", "Quran 21:87, Tirmidhi"),
  u("hardship", "hamm", "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ، وَالْبُخْلِ وَالْجُبْنِ، وَضَلَعِ الدَّيْنِ وَغَلَبَةِ الرِّجَالِ", "Allahumma inni a'udhu bika minal-hammi wal-hazan, wal-'ajzi wal-kasal, wal-bukhli wal-jubn, wa dala'id-dayni wa ghalabatir-rijal.", "O Allah, I seek refuge in You from worry and grief, weakness and laziness, miserliness and cowardice, the burden of debt and being overpowered by men.", "Bukhari"),
  u("hardship", "wakil", "حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ", "Hasbunallahu wa ni'mal-wakil.", "Allah is sufficient for us, and He is the best disposer of affairs.", "Quran 3:173, Bukhari"),
  u("forgive", "hasana", "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ", "Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina 'adhaban-nar.", "Our Lord, give us good in this world and good in the next, and protect us from the punishment of the Fire.", "Quran 2:201"),
  u("forgive", "tawwab", "رَبِّ اغْفِرْ لِي وَتُبْ عَلَيَّ إِنَّكَ أَنتَ التَّوَّابُ الرَّحِيمُ", "Rabbighfir li wa tub 'alayya innaka antat-tawwabur-rahim.", "My Lord, forgive me and accept my repentance; You are the Accepter of repentance, the Merciful.", "Abu Dawud, Tirmidhi"),
  u("forgive", "huda", "اللَّهُمَّ إِنِّي أَسْأَلُكَ الْهُدَى وَالتُّقَى وَالْعَفَافَ وَالْغِنَى", "Allahumma inni as'alukal-huda wat-tuqa wal-'afafa wal-ghina.", "O Allah, I ask You for guidance, piety, chastity and self-sufficiency.", "Muslim"),
];
