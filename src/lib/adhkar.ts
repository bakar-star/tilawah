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

export type Cat = "daily" | "sleep" | "prayer" | "mosque" | "wudu" | "food" | "travel" | "life" | "family" | "illness" | "grief" | "hardship" | "protect" | "decide" | "forgive" | "praise" | "weather" | "ramhajj";
export const CATS: { id: Cat; label: string }[] = [
  { id: "daily", label: "Morning & evening" },
  { id: "sleep", label: "Sleep & waking" },
  { id: "prayer", label: "After salah" },
  { id: "mosque", label: "Adhan & mosque" },
  { id: "wudu", label: "Wudu & toilet" },
  { id: "food", label: "Food & drink" },
  { id: "travel", label: "Home & travel" },
  { id: "life", label: "Daily life" },
  { id: "family", label: "Family & children" },
  { id: "illness", label: "Illness & healing" },
  { id: "grief", label: "Grief & loss" },
  { id: "hardship", label: "Hardship & worry" },
  { id: "protect", label: "Protection & calm" },
  { id: "decide", label: "Decisions & provision" },
  { id: "forgive", label: "Forgiveness & guidance" },
  { id: "praise", label: "Praise & salawat" },
  { id: "weather", label: "Rain & wind" },
  { id: "ramhajj", label: "Ramadan & Hajj" },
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
  // Illness and healing
  u("illness", "pain1", "بِسْمِ اللَّهِ", "Bismillah.", "Place your hand on the place of pain and say it three times, then the dua that follows seven times.", "Muslim", 3),
  u("illness", "pain2", "أَعُوذُ بِاللَّهِ وَقُدْرَتِهِ مِنْ شَرِّ مَا أَجِدُ وَأُحَاذِرُ", "A'udhu billahi wa qudratihi min sharri ma ajidu wa uhadhir.", "I seek refuge in Allah and in His power from the evil of what I feel and fear.", "Muslim", 7),
  u("illness", "visit", "لَا بَأْسَ، طَهُورٌ إِنْ شَاءَ اللَّهُ", "La ba's, tahurun in sha Allah.", "No harm; may it be a purification, if Allah wills. Said when visiting the sick.", "Bukhari"),
  u("illness", "visit7", "أَسْأَلُ اللَّهَ الْعَظِيمَ رَبَّ الْعَرْشِ الْعَظِيمِ أَنْ يَشْفِيَكَ", "As'alullahal-'azima rabbal-'arshil-'azimi an yashfiyak.", "I ask Allah the Almighty, Lord of the Mighty Throne, to cure you. Said seven times when visiting the sick.", "Abu Dawud, Tirmidhi", 7),
  u("illness", "shifa", "اللَّهُمَّ رَبَّ النَّاسِ، أَذْهِبِ الْبَأْسَ، اشْفِ أَنْتَ الشَّافِي، لَا شِفَاءَ إِلَّا شِفَاؤُكَ، شِفَاءً لَا يُغَادِرُ سَقَمًا", "Allahumma rabban-nas, adhhibil-ba's, ishfi antash-shafi, la shifa'a illa shifa'uk, shifa'an la yughadiru saqama.", "O Allah, Lord of mankind, remove the harm and heal. You are the Healer; there is no healing but Your healing, a healing that leaves no illness.", "Bukhari, Muslim"),

  // Grief and loss
  u("grief", "musiba", "إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ، اللَّهُمَّ أْجُرْنِي فِي مُصِيبَتِي وَأَخْلِفْ لِي خَيْرًا مِنْهَا", "Inna lillahi wa inna ilayhi raji'un. Allahumma'-jurni fi musibati wakhluf li khayran minha.", "To Allah we belong and to Him we return. O Allah, reward me in my affliction and replace it with something better.", "Muslim"),
  u("grief", "condole", "إِنَّ لِلَّهِ مَا أَخَذَ وَلَهُ مَا أَعْطَى، وَكُلُّ شَيْءٍ عِنْدَهُ بِأَجَلٍ مُسَمًّى", "Inna lillahi ma akhadha wa lahu ma a'ta, wa kullu shay'in 'indahu bi-ajalin musamma.", "To Allah belongs what He took and what He gave, and everything has an appointed term with Him. Said to comfort the bereaved.", "Bukhari, Muslim"),
  u("grief", "janaza", "اللَّهُمَّ اغْفِرْ لَهُ وَارْحَمْهُ وَعَافِهِ وَاعْفُ عَنْهُ", "Allahummaghfir lahu warhamhu wa 'afihi wa'fu 'anhu.", "O Allah, forgive him, have mercy on him, grant him well-being and pardon him. Said in the funeral prayer; say 'laha' for a woman.", "Muslim"),
  u("grief", "grave", "اللَّهُمَّ اغْفِرْ لَهُ، اللَّهُمَّ ثَبِّتْهُ", "Allahummaghfir lahu, Allahumma thabbit-hu.", "O Allah, forgive him. O Allah, keep him firm. Said after burial.", "Abu Dawud"),

  // Adhan and mosque
  u("mosque", "adhan", "اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ التَّامَّةِ وَالصَّلَاةِ الْقَائِمَةِ، آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ، وَابْعَثْهُ مَقَامًا مَحْمُودًا الَّذِي وَعَدْتَهُ", "Allahumma rabba hadhihid-da'watit-tammah, was-salatil-qa'imah, ati Muhammadanil-wasilata wal-fadilah, wab'athhu maqamam mahmudanil-ladhi wa'adtah.", "O Allah, Lord of this perfect call and established prayer, grant Muhammad the intercession and the favour, and raise him to the praised station You promised him. Said after the adhan.", "Bukhari"),
  u("mosque", "enter-mosque", "اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ", "Allahummaftah li abwaba rahmatik.", "O Allah, open for me the doors of Your mercy. Said on entering the mosque.", "Muslim"),
  u("mosque", "leave-mosque", "اللَّهُمَّ إِنِّي أَسْأَلُكَ مِنْ فَضْلِكَ", "Allahumma inni as'aluka min fadlik.", "O Allah, I ask You of Your bounty. Said on leaving the mosque.", "Muslim"),

  // Wudu and toilet
  u("wudu", "toilet-in", "بِسْمِ اللَّهِ، اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْخُبُثِ وَالْخَبَائِثِ", "Bismillah. Allahumma inni a'udhu bika minal-khubuthi wal-khaba'ith.", "In the name of Allah. O Allah, I seek refuge in You from male and female evil beings. Said before entering the toilet.", "Bukhari, Muslim"),
  u("wudu", "toilet-out", "غُفْرَانَكَ", "Ghufranak.", "I ask for Your forgiveness. Said on leaving the toilet.", "Abu Dawud, Tirmidhi"),
  u("wudu", "wudu-after", "أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ", "Ashhadu an la ilaha illallahu wahdahu la sharika lah, wa ashhadu anna Muhammadan 'abduhu wa rasuluh.", "I bear witness that there is no god but Allah alone, without partner, and that Muhammad is His servant and messenger. Said after wudu.", "Muslim"),
  u("wudu", "wudu-tawwabin", "اللَّهُمَّ اجْعَلْنِي مِنَ التَّوَّابِينَ، وَاجْعَلْنِي مِنَ الْمُتَطَهِّرِينَ", "Allahummaj'alni minat-tawwabina waj'alni minal-mutatahhirin.", "O Allah, make me among those who repent and among those who purify themselves. Said after wudu.", "Tirmidhi"),

  // Daily life
  u("life", "newclothes", "اللَّهُمَّ لَكَ الْحَمْدُ أَنْتَ كَسَوْتَنِيهِ، أَسْأَلُكَ مِنْ خَيْرِهِ وَخَيْرِ مَا صُنِعَ لَهُ، وَأَعُوذُ بِكَ مِنْ شَرِّهِ وَشَرِّ مَا صُنِعَ لَهُ", "Allahumma lakal-hamdu anta kasawtanihi, as'aluka min khayrihi wa khayri ma suni'a lah, wa a'udhu bika min sharrihi wa sharri ma suni'a lah.", "O Allah, all praise is Yours; You clothed me with it. I ask You for its good and the good it was made for, and I seek refuge in You from its evil and the evil it was made for.", "Abu Dawud, Tirmidhi"),
  u("life", "mirror", "اللَّهُمَّ أَنْتَ حَسَّنْتَ خَلْقِي فَحَسِّنْ خُلُقِي", "Allahumma anta hassanta khalqi fahassin khuluqi.", "O Allah, You made my form good, so make my character good. Said when looking in the mirror.", "Ahmad"),
  u("life", "sneeze", "الْحَمْدُ لِلَّهِ", "Alhamdulillah.", "Said by the one who sneezes. Those who hear it reply: Yarhamukallah (may Allah have mercy on you).", "Bukhari"),
  u("life", "sneeze-reply", "يَهْدِيكُمُ اللَّهُ وَيُصْلِحُ بَالَكُمْ", "Yahdikumullahu wa yuslihu balakum.", "May Allah guide you and set your affairs right. The reply to the one who said Yarhamukallah.", "Bukhari"),
  u("life", "thanks", "جَزَاكَ اللَّهُ خَيْرًا", "Jazakallahu khayran.", "May Allah reward you with good. Said to someone who has done you a favour.", "Tirmidhi"),
  u("life", "majlis", "سُبْحَانَكَ اللَّهُمَّ وَبِحَمْدِكَ، أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا أَنْتَ، أَسْتَغْفِرُكَ وَأَتُوبُ إِلَيْكَ", "Subhanakal-lahumma wa bihamdik, ashhadu an la ilaha illa ant, astaghfiruka wa atubu ilayk.", "Glory and praise to You, O Allah. I bear witness that there is no god but You; I seek Your forgiveness and turn to You. Said at the end of a gathering.", "Abu Dawud, Tirmidhi"),
  u("life", "moon", "اللَّهُمَّ أَهِلَّهُ عَلَيْنَا بِالْأَمْنِ وَالْإِيمَانِ، وَالسَّلَامَةِ وَالْإِسْلَامِ، رَبِّي وَرَبُّكَ اللَّهُ", "Allahumma ahillahu 'alayna bil-amni wal-iman, was-salamati wal-islam, rabbi wa rabbukallah.", "O Allah, bring this moon over us with security and faith, safety and Islam. My Lord and your Lord is Allah. Said on seeing the new moon.", "Tirmidhi"),

  // Family and children
  u("family", "qurrata", "رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا", "Rabbana hab lana min azwajina wa dhurriyyatina qurrata a'yunin waj'alna lil-muttaqina imama.", "Our Lord, grant us from our spouses and offspring comfort to our eyes, and make us leaders for the righteous.", "Quran 25:74"),
  u("family", "dhurriyya", "رَبِّ اجْعَلْنِي مُقِيمَ الصَّلَاةِ وَمِنْ ذُرِّيَّتِي، رَبَّنَا وَتَقَبَّلْ دُعَاءِ", "Rabbij'alni muqimas-salati wa min dhurriyyati, rabbana wa taqabbal du'a.", "My Lord, make me an establisher of prayer, and from my descendants too. Our Lord, accept my supplication.", "Quran 14:40"),
  u("family", "parents", "رَبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا", "Rabbir-hamhuma kama rabbayani saghira.", "My Lord, have mercy on them as they raised me when I was small.", "Quran 17:24"),
  u("family", "newlywed", "بَارَكَ اللَّهُ لَكَ، وَبَارَكَ عَلَيْكَ، وَجَمَعَ بَيْنَكُمَا فِي خَيْرٍ", "Barakallahu laka wa baraka 'alayka wa jama'a baynakuma fi khayr.", "May Allah bless you, shower blessings upon you, and unite you in goodness. Said to a newly married couple.", "Abu Dawud, Tirmidhi"),
  u("family", "protect-kids", "أُعِيذُكُمَا بِكَلِمَاتِ اللَّهِ التَّامَّةِ مِنْ كُلِّ شَيْطَانٍ وَهَامَّةٍ، وَمِنْ كُلِّ عَيْنٍ لَامَّةٍ", "U'idhukuma bikalimatillahit-tammati min kulli shaytanin wa hammah, wa min kulli 'aynin lammah.", "I seek protection for you both in the perfect words of Allah from every devil and harmful creature, and from every evil eye. Said over children.", "Bukhari"),

  // Protection and calm
  u("protect", "tammat", "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ", "A'udhu bikalimatillahit-tammati min sharri ma khalaq.", "I seek refuge in the perfect words of Allah from the evil of what He created. Said on stopping at a place.", "Muslim", 3),
  u("protect", "anger", "أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ", "A'udhu billahi minash-shaytanir-rajim.", "I seek refuge in Allah from the accursed devil. Said when angry.", "Bukhari, Muslim"),
  u("protect", "fear-people", "اللَّهُمَّ إِنَّا نَجْعَلُكَ فِي نُحُورِهِمْ، وَنَعُوذُ بِكَ مِنْ شُرُورِهِمْ", "Allahumma inna naj'aluka fi nuhurihim, wa na'udhu bika min shururihim.", "O Allah, we place You before them and seek refuge in You from their evil. Said when afraid of a people.", "Abu Dawud"),

  // Decisions and provision
  u("decide", "istikhara", "اللَّهُمَّ إِنِّي أَسْتَخِيرُكَ بِعِلْمِكَ، وَأَسْتَقْدِرُكَ بِقُدْرَتِكَ، وَأَسْأَلُكَ مِنْ فَضْلِكَ الْعَظِيمِ، فَإِنَّكَ تَقْدِرُ وَلَا أَقْدِرُ، وَتَعْلَمُ وَلَا أَعْلَمُ، وَأَنْتَ عَلَّامُ الْغُيُوبِ. اللَّهُمَّ إِنْ كُنْتَ تَعْلَمُ أَنَّ هَذَا الْأَمْرَ خَيْرٌ لِي فِي دِينِي وَمَعَاشِي وَعَاقِبَةِ أَمْرِي، فَاقْدُرْهُ لِي وَيَسِّرْهُ لِي ثُمَّ بَارِكْ لِي فِيهِ، وَإِنْ كُنْتَ تَعْلَمُ أَنَّ هَذَا الْأَمْرَ شَرٌّ لِي فِي دِينِي وَمَعَاشِي وَعَاقِبَةِ أَمْرِي، فَاصْرِفْهُ عَنِّي وَاصْرِفْنِي عَنْهُ، وَاقْدُرْ لِيَ الْخَيْرَ حَيْثُ كَانَ ثُمَّ أَرْضِنِي بِهِ", "Allahumma inni astakhiruka bi'ilmik, wa astaqdiruka biqudratik, wa as'aluka min fadlikal-'azim, fa innaka taqdiru wa la aqdir, wa ta'lamu wa la a'lam, wa anta 'allamul-ghuyub. Allahumma in kunta ta'lamu anna hadhal-amra khayrun li fi dini wa ma'ashi wa 'aqibati amri, faqdurhu li wa yassirhu li thumma barik li fih. Wa in kunta ta'lamu anna hadhal-amra sharrun li fi dini wa ma'ashi wa 'aqibati amri, fasrifhu 'anni wasrifni 'anhu, waqdur liyal-khayra haythu kana thumma ardini bih.", "The istikhara dua, said after two non-obligatory rak'ahs, naming the matter at 'this matter'. O Allah, I seek Your guidance by Your knowledge and Your power by Your might, and I ask for Your great bounty, for You are able and I am not, You know and I do not, and You are the Knower of the unseen. If You know this matter is good for my religion, my livelihood and the outcome of my affairs, then decree it for me, make it easy for me and bless it for me. And if You know it is bad for my religion, my livelihood and the outcome of my affairs, then turn it away from me and turn me away from it, and decree for me the good wherever it is, then make me content with it.", "Bukhari"),
  u("decide", "debt", "اللَّهُمَّ اكْفِنِي بِحَلَالِكَ عَنْ حَرَامِكَ، وَأَغْنِنِي بِفَضْلِكَ عَمَّنْ سِوَاكَ", "Allahummak-fini bihalalika 'an haramik, wa aghnini bifadlika 'amman siwak.", "O Allah, suffice me with what You have made lawful over what You have made unlawful, and enrich me by Your bounty so that I need no one but You.", "Tirmidhi"),
  u("decide", "ease", "اللَّهُمَّ لَا سَهْلَ إِلَّا مَا جَعَلْتَهُ سَهْلًا، وَأَنْتَ تَجْعَلُ الْحَزْنَ إِذَا شِئْتَ سَهْلًا", "Allahumma la sahla illa ma ja'altahu sahla, wa anta taj'alul-hazna idha shi'ta sahla.", "O Allah, nothing is easy except what You make easy, and You make the difficult easy if You will.", "Ibn Hibban"),
  u("decide", "knowledge", "رَبِّ زِدْنِي عِلْمًا", "Rabbi zidni 'ilma.", "My Lord, increase me in knowledge.", "Quran 20:114"),
  u("decide", "after-fajr", "اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا", "Allahumma inni as'aluka 'ilman nafi'a, wa rizqan tayyiba, wa 'amalan mutaqabbala.", "O Allah, I ask You for beneficial knowledge, good provision and accepted deeds. Said after the Fajr salam.", "Ibn Majah"),

  // Praise and salawat
  u("praise", "salawat", "اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ، كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ. اللَّهُمَّ بَارِكْ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ، كَمَا بَارَكْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ", "Allahumma salli 'ala Muhammadin wa 'ala ali Muhammad, kama sallayta 'ala Ibrahima wa 'ala ali Ibrahim, innaka Hamidun Majid. Allahumma barik 'ala Muhammadin wa 'ala ali Muhammad, kama barakta 'ala Ibrahima wa 'ala ali Ibrahim, innaka Hamidun Majid.", "O Allah, send prayers upon Muhammad and the family of Muhammad as You sent prayers upon Ibrahim and the family of Ibrahim; You are Praiseworthy and Glorious. O Allah, bless Muhammad and the family of Muhammad as You blessed Ibrahim and the family of Ibrahim; You are Praiseworthy and Glorious.", "Bukhari"),
  u("praise", "tahlil", "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ", "La ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamdu wa huwa 'ala kulli shay'in qadir.", "There is no god but Allah alone, without partner. His is the dominion and His is the praise, and He has power over all things.", "Bukhari, Muslim", 10),
  u("praise", "hawqala", "لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ", "La hawla wa la quwwata illa billah.", "There is no power and no strength except with Allah. A treasure from the treasures of Paradise.", "Bukhari, Muslim"),
  u("praise", "subhan-azim", "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ", "Subhanallahi wa bihamdihi, subhanallahil-'azim.", "Glory and praise to Allah; glory to Allah the Almighty. Two phrases light on the tongue, heavy on the scale, beloved to the Most Merciful.", "Bukhari, Muslim"),

  // Rain and wind
  u("weather", "rain", "اللَّهُمَّ صَيِّبًا نَافِعًا", "Allahumma sayyiban nafi'a.", "O Allah, make it a beneficial rain. Said when it rains.", "Bukhari"),
  u("weather", "rain-after", "مُطِرْنَا بِفَضْلِ اللَّهِ وَرَحْمَتِهِ", "Mutirna bifadlillahi wa rahmatih.", "We have been given rain by the grace and mercy of Allah. Said after it rains.", "Bukhari, Muslim"),
  u("weather", "wind", "اللَّهُمَّ إِنِّي أَسْأَلُكَ خَيْرَهَا، وَأَسْأَلُكَ خَيْرَ مَا فِيهَا، وَخَيْرَ مَا أُرْسِلَتْ بِهِ، وَأَعُوذُ بِكَ مِنْ شَرِّهَا، وَشَرِّ مَا فِيهَا، وَشَرِّ مَا أُرْسِلَتْ بِهِ", "Allahumma inni as'aluka khayraha, wa as'aluka khayra ma fiha, wa khayra ma ursilat bih, wa a'udhu bika min sharriha, wa sharri ma fiha, wa sharri ma ursilat bih.", "O Allah, I ask You for its good, the good in it and the good it was sent with, and I seek refuge in You from its evil, the evil in it and the evil it was sent with. Said when the wind blows hard.", "Muslim"),

  // Ramadan and Hajj
  u("ramhajj", "iftar", "ذَهَبَ الظَّمَأُ، وَابْتَلَّتِ الْعُرُوقُ، وَثَبَتَ الْأَجْرُ إِنْ شَاءَ اللَّهُ", "Dhahaba-dh-dhama'u wabtallatil-'uruqu wa thabatal-ajru in sha Allah.", "The thirst has gone, the veins are moist, and the reward is confirmed, if Allah wills. Said when breaking the fast.", "Abu Dawud"),
  u("ramhajj", "qadr", "اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي", "Allahumma innaka 'afuwwun tuhibbul-'afwa fa'fu 'anni.", "O Allah, You are Pardoning and love to pardon, so pardon me. Said on the nights of Laylat al-Qadr.", "Tirmidhi"),
  u("ramhajj", "talbiyah", "لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ، لَبَّيْكَ لَا شَرِيكَ لَكَ لَبَّيْكَ، إِنَّ الْحَمْدَ وَالنِّعْمَةَ لَكَ وَالْمُلْكَ، لَا شَرِيكَ لَكَ", "Labbayk Allahumma labbayk, labbayka la sharika laka labbayk, innal-hamda wan-ni'mata laka wal-mulk, la sharika lak.", "Here I am, O Allah, here I am. Here I am, You have no partner, here I am. Praise, favour and sovereignty are Yours; You have no partner. The talbiyah of Hajj and Umrah.", "Bukhari, Muslim"),
  u("ramhajj", "arafah", "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ", "La ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamdu wa huwa 'ala kulli shay'in qadir.", "The best supplication is the supplication on the Day of Arafah, and the best of what the Prophet and the prophets before him said is this.", "Tirmidhi"),
];
