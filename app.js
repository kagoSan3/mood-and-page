/* =====================================================================
   Mood & Page — app.js
   Livre & Musique selon l'Humeur

   1) DATA     moods + lexicon, 33 books, 41 tracks
   2) ENGINE   text analysis (FR / AR / EN), ranking, "try another"
   3) UI       views, shelf (localStorage), theme, i18n, PWA bits

   Everything is local: no network call is needed. To plug in an AI API
   later, see AI_CONFIG / aiAnalyze() in the ENGINE section.
   ===================================================================== */
'use strict';

/* ---------------------------------------------------------------------
   1) DATA
   --------------------------------------------------------------------- */

/* Mood keywords. Matching rules (after accent/diacritic normalisation):
   - plain word  -> matches any word STARTING with it (stems: "nostalg")
   - "word$"     -> exact word only
   - several words -> phrase search ("~" in front = no word-boundary check)
   - Arabic single words match anywhere inside a word (handles prefixes) */
const MOODS = {
  nostalgia: {
    label: { fr: 'Nostalgie douce', en: 'Soft nostalgia', ar: 'حنين هادئ' },
    reason: {
      fr: "Ton moment a le goût des souvenirs : ce livre sait les ranimer sans les brusquer.",
      en: 'Your moment tastes of memory, and this book knows how to revive it gently.',
      ar: 'لحظتك تفوح برائحة الذكريات، وهذا الكتاب يعرف كيف يوقظها بلطف.'
    },
    kw: ['nostalg', 'souvenir', 'enfance', 'autrefois', 'jadis', 'vieux temps', 'bon vieux', 'vieille photo',
      'album photo', "d'antan", 'grand-mère', 'mamie', 'papi', "le temps d'avant", 'ça me manque',
      'memor', 'remember', 'childhood', 'old days', 'back then', 'used to', 'miss those', 'good old',
      'grandma', 'grandmother', 'yesteryear', 'throwback', 'reminisc', 'good times',
      'حنين', 'ذكرى', 'ذكريات', 'الماضي', 'ماضي', 'طفول', 'أيام زمان', 'زمان', 'القديم',
      'اشتقت ل', 'الأيام الخوالي', 'أيام الصغر', 'جدتي']
  },
  overwhelmed: {
    label: { fr: 'Trop-plein', en: 'Overwhelmed', ar: 'ضغط وإرهاق' },
    reason: {
      fr: "Quand tout s'accumule, il faut un texte qui ralentit le pas : celui-ci t'offre de l'air.",
      en: 'When everything piles up, you need a text that slows your steps, and this one gives you room to breathe.',
      ar: 'حين يتراكم كل شيء تحتاج نصًا يبطئ خطاك، وهذا الكتاب يمنحك مساحة للتنفس.'
    },
    kw: ['submerg', 'deborde', 'trop de', 'stress', 'pression', 'epuis', 'fatigu', 'creve$', 'crevee$', 'burn',
      'anxi', 'angoiss', 'à bout', 'plus la tête', 'surcharg', 'sature', 'panique', 'en peux plus', 'tendu',
      'nerveu', 'charge mentale', 'accabl', 'trop à faire', "manque d'énergie", "plus d'énergie",
      'overwhelm', 'too much', 'pressure', 'exhaust', 'worr', 'panic', 'drain', 'no time', 'swamp',
      'tired$', 'tense', 'on edge', 'overthink', 'too many', "can't cope",
      'مرهق', 'ارهاق', 'إرهاق', 'ضغط', 'توتر', 'قلق', 'مثقل', 'تعب', 'اجهاد', 'ما عدت احتمل',
      'مش قادر', 'مخنوق', 'مضغوط', 'زحمة', 'مشغول', 'كتير علي', 'كثير علي']
  },
  night: {
    label: { fr: 'Pensées de nuit', en: 'Night thoughts', ar: 'أفكار الليل' },
    reason: {
      fr: "À cette heure où les pensées tournent, ce livre est une lampe douce plutôt qu'un projecteur.",
      en: 'At the hour when thoughts circle, this book is a soft lamp rather than a spotlight.',
      ar: 'في ساعة تدور فيها الأفكار، هذا الكتاب مصباح خافت لا كشّاف ساطع.'
    },
    kw: ['nuit', 'insomn', 'minuit', 'tard$', 'il est tard', 'tard le soir', 'tard dans la nuit', 'reveille',
      'sommeil', 'dormir', 'dors pas', 'veille', 'noctur', '~h du mat', 'lune', 'trouver le sommeil',
      'night', 'tonight$', 'midnight', 'awake', "can't sleep", 'cant sleep', 'sleepless', 'moon', '3am', '2am',
      '4am', '3 am', 'up late', 'staying up', 'stay up', 'cannot sleep', 'overthinking',
      'ليل$', 'ليلة$', 'ليالي$', 'الليل$', 'ارق$', 'أرق$', 'سهر', 'منتصف الليل', 'لا انام', 'لا أنام', 'لا استطيع النوم',
      'ما نقدر نرقد', 'مانرقد', 'قمر', 'سهران', 'ساعات الليل']
  },
  curious: {
    label: { fr: 'Calme & curieux', en: 'Calm & curious', ar: 'هدوء وفضول' },
    reason: {
      fr: 'Tu es calme et ouvert : ce livre prolonge cette curiosité tranquille.',
      en: 'You feel calm and open, and this book extends that quiet curiosity.',
      ar: 'أنت هادئ ومنفتح، وهذا الكتاب يمدّ فضولك الهادئ إلى أبعد.'
    },
    kw: ['calme', 'curieu', 'curiosit', 'serein', 'paisible', 'tranquil', 'apais', "envie d'apprendre", 'apprendre',
      'decouvr', 'réfléchir', 'reflexion', 'contempl', 'zen', 'detendu', 'relax', 'explor', 'poser des questions',
      'paix', 'silence', 'lenteur', 'sagesse',
      'calm', 'curious', 'curiosity', 'wonder$', 'wondering', 'peaceful', 'quiet', 'serene', 'learn', 'discover',
      'ponder', 'mindful', 'at peace',
      'هادئ', 'هدوء', 'فضول', 'سكينة', 'طمأنينة', 'تأمل', 'استكشاف', 'تعلم', 'راحة', 'رايق', 'مرتاح',
      'سلام داخلي', 'صفاء', 'حكمة', 'اكتشاف', 'اتعلم']
  },
  rain: {
    label: { fr: 'Ciel de pluie', en: 'Rainy mood', ar: 'جوّ ماطر' },
    reason: {
      fr: "Il pleut dans l'air, ou en toi : ce livre se lit mieux avec la pluie contre la vitre.",
      en: "There's rain in the air, or in you, and this book reads best with rain on the window.",
      ar: 'في الجو مطر، أو فيك، وهذا الكتاب يُقرأ أجمل والمطر على النافذة.'
    },
    kw: ['pluie', 'pluvi', 'pleut', 'pleuvoir', 'gris', 'brume', 'brouillard', 'orage', 'averse', 'gouttes',
      'maussade', 'nuage', 'ciel couvert', 'humide', 'parapluie', 'tempete', 'crachin', 'bruine', 'vent$', 'vents$',
      'rain', 'grey', 'gray', 'drizzle', 'storm', 'thunder', 'cloud', 'overcast', 'gloomy', 'fog', 'mist$',
      'misty', 'puddle', 'umbrella', 'windy',
      'مطر', 'ماطر', 'تمطر', 'غيم', 'غائم', 'رمادي', 'شتاء', 'شتا$', 'عاصفة', 'ضباب', 'برق', 'رعد', 'سحاب', 'غيوم']
  },
  sad: {
    label: { fr: 'Mélancolie', en: 'Melancholy', ar: 'شجن' },
    reason: {
      fr: "Ta tristesse n'a pas besoin d'être réparée : ce livre l'accompagne avec pudeur.",
      en: "Your sadness doesn't need fixing, and this book keeps it company with tact.",
      ar: 'حزنك لا يحتاج إلى إصلاح، وهذا الكتاب يرافقه بحياء.'
    },
    kw: ['trist', 'chagrin', 'melanc', 'deuil', 'pleur', 'larme', 'cafard', 'deprim', 'morose', 'coeur lourd',
      'coeur brise', 'de la peine', 'bless', 'perte', 'decu', 'decep', 'dechir', 'abattu', 'blues', 'mal au coeur',
      'sanglot', 'malheureu', 'spleen',
      'sad', 'grief', 'griev', 'cry$', 'crying', 'cried', 'tears', 'melanchol', 'heartbreak', 'heartbroken',
      'depress', 'feeling down', 'feel down', 'feeling blue', 'feel blue', 'sorrow', 'mourn', 'hurt$', 'hurting',
      'broken', 'disappoint', 'loss', 'miserable', 'unhappy', 'hopeless',
      'حزن', 'حزين', 'بكاء', 'ابكي', 'أبكي', 'دموع', 'كئيب', 'فقدت', 'فراق', 'وجع', 'أسى$', 'زعلان', 'مكسور',
      'منكسر', 'خيبة', 'مكتئب', 'اكتئاب', 'ضيق', 'حسرة', 'يبكي', 'دمعة', 'بكيت', 'حزني']
  },
  lonely: {
    label: { fr: 'Solitude', en: 'Solitude', ar: 'وحدة' },
    reason: {
      fr: "Être seul·e n'est pas toujours un manque : ce livre en fait une compagnie.",
      en: "Being alone isn't always a lack, and this book turns it into company.",
      ar: 'الوحدة ليست دائمًا نقصًا، وهذا الكتاب يحوّلها إلى رفقة.'
    },
    kw: ['seul$', 'seule$', 'seuls$', 'seules$', 'solitude', 'isol', 'personne ne', 'abandonn', 'delaisse',
      'incompris', 'reclus', 'ermite', 'invisible', 'sans ami', 'esseul', 'solitaire', 'tout seul', 'toute seule',
      "pas d'amis",
      'alone$', 'lonely', 'loneliness', 'lonesome', 'isolat', 'no one', 'nobody$', 'by myself', 'ignored',
      'left out', 'misunderstood', 'no friends', 'on my own',
      'وحيد', 'الوحدة', 'عزلة', 'لوحدي', 'وحدي', 'منعزل', 'مهمش', 'لا احد', 'لا أحد']
  },
  hope: {
    label: { fr: 'Besoin de lumière', en: 'Hope & light', ar: 'أمل ونور' },
    reason: {
      fr: "Tu cherches une lumière : ce livre en offre sans faire de grands discours.",
      en: "You're looking for light, and this book offers some without grand speeches.",
      ar: 'تبحث عن ضوء، وهذا الكتاب يمنحك شيئًا منه دون خطب كبيرة.'
    },
    kw: ['espoir', 'espere', 'lumiere', 'nouveau depart', 'renouveau', 'courage', 'recommenc', 'optimis',
      'confiance', 'reussir', 'croire', 'resilien', 'relev', 'remonter', 'aube', 'rebond', 'se reconstruire',
      'tourner la page', 'nouvelle page', 'nouveau chapitre', 'guerir', 'gueri', 'printemps', 'encourag',
      'hope$', 'hopes$', 'hopeful', 'hoping', 'light$', 'new beginning', 'fresh start', 'start over', 'brave',
      'believe', 'resilien', 'future', 'bounce back', 'rebuild', 'dawn', 'sunrise', 'turn the page', 'new chapter',
      'healing', 'heal$', 'healed', 'recover', 'inspired', 'second chance', 'better days',
      'أمل$', 'الأمل$', 'أملي', 'بأمل', 'تفاؤل', 'تفاءل', 'بداية جديدة', 'نور', 'شجاعة', 'ثقة', 'مستقبل',
      'ابدأ من جديد', 'من جديد', 'شفاء', 'تعافي', 'فجر', 'إشراق', 'صبر', 'فرصة جديدة', 'أيام أحسن']
  },
  joy: {
    label: { fr: 'Joie légère', en: 'Light joy', ar: 'فرح خفيف' },
    reason: {
      fr: 'Ton humeur est lumineuse : ce livre la prolonge avec légèreté.',
      en: 'Your mood is bright, and this book carries it forward lightly.',
      ar: 'مزاجك مشرق، وهذا الكتاب يواصله بخفة.'
    },
    kw: ['joie', 'joyeu', 'heureu', 'content$', 'contente$', 'soleil', 'leger', 'rire', 'sourire', 'fete',
      'bonheur', 'ravi', 'enthousias', "plein d'énergie", "pleine d'énergie", 'bonne humeur', 'excite', 'vacances',
      'danser', 'gratitude', 'reconnaissant', 'au top', 'en forme', 'radieu', 'rigol',
      'happy', 'joy', 'sunny', 'excited', 'cheerful', 'laugh', 'smile', 'party', 'celebrat', 'fun$', 'thrilled',
      'grateful', 'delighted', 'good mood', 'feel good', 'feeling good', 'summer', 'vacation', 'holiday', 'giggl',
      'playful', 'great day', 'awesome', 'lighthearted',
      'سعيد', 'سعادة', 'فرح', 'مبتهج', 'بهجة', 'شمس', 'مبسوط', 'ضحك', 'حماس', 'ممتن', 'رائع', 'فرحان', 'سرور',
      'انبساط', 'مزاج رايق', 'يوم جميل', 'يوم حلو', 'مستمتع', 'عيد', 'حفلة', 'مرح']
  },
  love: {
    label: { fr: 'Cœur sensible', en: 'Tender heart', ar: 'قلب عاشق' },
    reason: {
      fr: 'Le cœur est de la partie : ce livre en parle avec justesse et tendresse.',
      en: 'The heart is involved, and this book speaks of it with truth and tenderness.',
      ar: 'القلب حاضر، وهذا الكتاب يتحدث عنه بصدق وحنان.'
    },
    kw: ['amour', 'amoureu', 'aimer', 'aime$', 'aimes$', "j'aime", 'coeur', 'passion', 'tu me manques',
      'tu me manque', 'il me manque', 'elle me manque', 'crush', 'papillons', 'tendresse', 'baiser', 'romanti',
      'rupture', 'separ', 'couple', 'jalou', 'attach', 'ex$', 'flirt', 'rendez-vous', 'chéri',
      'love$', 'loved$', 'loves$', 'loving', 'lover', 'heart', 'romance', 'romantic', 'miss you', 'miss him',
      'miss her', 'kiss', 'in love', 'relationship', 'breakup', 'break up', 'dating', 'jealous', 'longing',
      'boyfriend', 'girlfriend', 'darling',
      'حب$', 'الحب$', 'احب$', 'أحب$', 'احبك$', 'حبي', 'حبيب', 'عشق', 'غرام', 'هيام', 'قلبي', 'اشتاق', 'أشتاق',
      'وحشتني', 'وحشتيني', 'وحشتك', 'اشتقتلك', 'اشتقت لك', 'بحبك', 'عاشق', 'علاقة', 'غيرة']
  },
  anger: {
    label: { fr: 'Colère sourde', en: 'Restless fire', ar: 'غضب مكتوم' },
    reason: {
      fr: "Il y a de la braise en toi : ce livre lui donne une voix plutôt qu'un étouffoir.",
      en: "There's an ember in you, and this book gives it a voice instead of smothering it.",
      ar: 'في داخلك جمر، وهذا الكتاب يمنحه صوتًا بدل أن يخنقه.'
    },
    kw: ['colere', 'enerv', 'rage', 'furieu', 'frustr', 'agac', 'ras le bol', 'marre', 'revolt', 'injust', 'irrit',
      'exaspere', 'agit', 'hors de moi', 'fache', 'en rogne', 'hargne', 'ressentiment', 'insupportable', 'explose',
      'angry', 'anger', 'furious', 'annoyed', 'irritat', 'mad$', 'pissed', 'resent', 'revolt', 'unfair',
      'injustice', 'restless', 'fed up', 'sick of', 'had enough', 'outraged', 'livid', 'bitter',
      'غضب', 'غاضب', 'غضبان', 'عصبي', 'نرفز', 'محبط', 'احباط', 'إحباط', 'ظلم$', 'مظلوم', 'ثورة', 'ضجر', 'قرف',
      'زهقان', 'استفز', 'مستفز', 'حقد', 'اكره$', 'أكره$']
  },
  lost: {
    label: { fr: 'Entre deux chemins', en: 'At a crossroads', ar: 'عند مفترق طرق' },
    reason: {
      fr: 'Tu es à un carrefour : ce livre pose des questions justes plutôt que de fausses réponses.',
      en: "You're at a crossroads, and this book asks good questions instead of offering false answers.",
      ar: 'أنت عند مفترق طرق، وهذا الكتاب يطرح أسئلة صادقة بدل إجابات زائفة.'
    },
    kw: ['perdu', 'pas sûr de', 'doute', 'vide$', 'vide intérieur', 'quel sens', 'à quoi bon', 'à quoi ça sert',
      'qui suis-je', 'carrefour', 'bifurc', 'indecis', 'confu', 'egare', 'desorient', 'existenti', 'choix difficile',
      'reconvers', 'changer de vie', 'avenir flou', 'avenir incertain', 'sens à ma vie', 'sans but',
      'sans direction', 'bloque', 'paume', 'ne sais plus', 'sais plus',
      'lost$', 'feel lost', 'doubt', 'empty', 'emptiness', 'meaning', 'purpose', "what's the point",
      'whats the point', 'who am i', 'crossroads', 'confus', 'uncertain', 'directionless', 'aimless', 'stuck',
      'figure out', 'existential', 'purposeless', 'no direction', "don't know what to do", 'unsure',
      'ضائع', 'ضايع', 'تائه', 'حيرة', 'فراغ', 'معنى', 'هدف', 'لا اعرف', 'لا أعرف', 'شك$', 'الشك$', 'تردد',
      'محتار', 'حاير', 'ضياع', 'ما عندي هدف', 'مش عارف', 'مو عارف', 'ما نعرفش', 'ما عدت أعرف', 'تشتت', 'مشتت']
  },
  dream: {
    label: { fr: "Envie d'ailleurs", en: 'Wandering mind', ar: 'شرود وحلم' },
    reason: {
      fr: 'Ton esprit veut s\'évader : ce livre ouvre une porte vers ailleurs.',
      en: 'Your mind wants to wander, and this book opens a door elsewhere.',
      ar: 'عقلك يريد أن يسافر، وهذا الكتاب يفتح بابًا إلى مكان آخر.'
    },
    kw: ['reve', 'imagin', 'magie', 'magiq', 'etoile', 'evasion', 'evader', 'ailleurs', 'fantais', 'onirique',
      'dans les nuages', 'voyage', 'aventure', 'univers$', 'cosmos', 'ciel etoile', 'conte$', 'contes$', 'mythe',
      'partir loin', 'envie de partir', 'feerique', 'poesie',
      'dream', 'imagin', 'magic', 'stars$', 'star$', 'escape', 'fantasy', 'adventure', 'wander', 'wanderlust',
      'universe', 'daydream', 'far away', 'fairy', 'starry', 'travel', 'whimsical',
      'حلم', 'أحلم', 'أحلام', 'احلام', 'خيال', 'سحر', 'نجوم', 'هروب', 'أهرب', 'سفر', 'مغامرة', 'الكون',
      'أسطورة', 'حكاية', 'خرافة', 'نجمة']
  },
  focus: {
    label: { fr: 'Élan & concentration', en: 'Focus & drive', ar: 'تركيز واندفاع' },
    reason: {
      fr: "Tu veux avancer : ce livre nourrit l'élan sans t'épuiser.",
      en: 'You want to move forward, and this book feeds your drive without draining you.',
      ar: 'تريد أن تتقدم، وهذا الكتاب يغذّي اندفاعك دون أن يستنزفك.'
    },
    kw: ['concentr', 'motiv', 'travail', 'product', 'ambiti', 'objectif', 'etud', 'revis', 'examen', 'projet',
      'discipline', 'determin', 'deep work', 'focus', 'avancer', 'defi$', 'defis$', 'performance', 'deadline',
      'bosser', 'boulot', 'devoir$', 'concours', 'partiel',
      'motivat', 'driven', 'work$', 'working', 'productiv', 'ambition', 'study', 'studying', 'exam', 'goal',
      'determin', 'project', 'grind', 'get things done', 'hustle', 'career', 'assignment', 'homework', 'finals$',
      'تركيز', 'اركز$', 'أركز$', 'نركز', 'حافز', 'تحفيز', 'عمل', 'دراسة', 'امتحان', 'طموح', 'انجاز', 'إنجاز',
      'مشروع', 'اجتهاد', 'مذاكرة', 'الشغل$', 'شغل$', 'شغلي', 'مراجعة', 'تحدي', 'هدفي', 'مثابرة', 'نجاح']
  },
  cozy: {
    label: { fr: 'Cocon douillet', en: 'Cozy nook', ar: 'ركن دافئ' },
    reason: {
      fr: 'Plaid, boisson chaude, lumière basse : ce livre est fait pour ce cocon.',
      en: 'Blanket, hot drink, low light: this book was made for that cocoon.',
      ar: 'بطانية ومشروب دافئ وضوء خافت: هذا الكتاب صُنع لهذا الركن الدافئ.'
    },
    kw: ['cosy', 'cocon', 'un thé', 'du thé', 'mon thé', 'tasse de thé', 'thé chaud', 'thé vert', 'thé à la',
      'chocolat chaud', 'couverture', 'plaid', 'automne', 'hiver', 'feu de', 'cheminee', 'coin du feu', 'dimanche',
      'canape', 'pull$', 'bougie', 'soupe', 'chaleureu', 'douillet', 'hygge', 'feuilles mortes', 'novembre',
      'decembre', 'café chaud', 'pyjama', 'lecture au lit', 'couette', 'chaussettes',
      'cozy', 'a cup of tea', 'cup of tea', 'my tea', 'hot tea', 'tea and', 'tea$', 'blanket', 'autumn', 'winter',
      'fireplace', 'hot chocolate', 'sweater', 'candle', 'soup', 'snug', 'sunday', 'couch', 'sofa', 'warm drink',
      'hot coffee', 'november', 'december', 'pajamas', 'pyjamas', 'under the covers', 'curl up', 'curled up',
      'دافئ', 'شاي$', 'بطانية', 'خريف', 'شتاء', 'موقد', 'النار$', 'نار$', 'قهوة', 'حساء', 'شمعة', 'أريكة', 'كنبة',
      'الأحد$', 'بيجاما', 'حضن', 'كوب', 'دفء']
  },
  homesick: {
    label: { fr: 'Mal du pays', en: 'Homesick', ar: 'حنين إلى الوطن' },
    reason: {
      fr: "Loin de ce qui t'a vu grandir : ce livre met des mots sur l'attachement.",
      en: 'Far from what raised you, this book puts words on that attachment.',
      ar: 'بعيدًا عمّا ربّاك، يضع هذا الكتاب كلمات على ذلك التعلق.'
    },
    kw: ['mal du pays', 'exil', 'expatri', 'loin de chez', 'loin de la maison', 'loin de ma famille',
      'loin de mon pays', 'chez moi', 'diaspora', 'immigr', 'retour au pays', "à l'étranger", 'loin des miens',
      'famille me manque', 'pays me manque', 'maison me manque', 'terre natale', 'racines', 'mon pays',
      'pays natal', 'ville natale',
      'homesick', 'homesickness', 'exile', 'expat', 'abroad', 'far from home', 'away from home', 'miss home',
      'back home', 'immigrant', 'my country', 'roots$', 'homeland', 'my hometown', 'far from my family',
      'far from family', 'living overseas',
      'غربة', 'وطن', 'مغترب', 'حنين للوطن', 'بلادي', 'بعيد عن', 'اهلي', 'أهلي', 'هجرة', 'منفى', 'مهجر', 'غريب',
      'بلدي', 'اشتقت للبلاد', 'الغربة', 'أرض الوطن', 'بيتي القديم', 'عن الوطن', 'عائلتي']
  }
};

const MOOD_IDS = Object.keys(MOODS);
const POSITIVE_MOODS = ['joy', 'hope', 'love', 'dream', 'curious', 'cozy'];
const NEGATIVE_MOODS = ['sad', 'lonely', 'anger', 'overwhelmed', 'lost'];

/* Quick-mood chips. `text` is dropped into the box and analysed at once. */
const TAGS = [
  { id: 'nostalgia', mood: 'nostalgia',
    label: { fr: 'Nostalgie douce', en: 'Quiet nostalgia', ar: 'حنين هادئ' },
    text: { fr: "J'ai une nostalgie douce, comme un vieux souvenir d'enfance qui revient.",
            en: 'I feel a quiet nostalgia, like an old childhood memory coming back.',
            ar: 'أشعر بحنين هادئ، وكأن ذكرى قديمة من الطفولة تعود إليّ.' } },
  { id: 'overwhelmed', mood: 'overwhelmed',
    label: { fr: 'Submergé·e', en: 'Overwhelmed', ar: 'مثقَل بالضغط' },
    text: { fr: "Je suis submergé, trop de choses en même temps, j'ai besoin de respirer.",
            en: "I'm overwhelmed, too much at once, and I need to breathe.",
            ar: 'أنا مثقل ومرهق، أشياء كثيرة في وقت واحد وأحتاج إلى التنفس.' } },
  { id: 'night', mood: 'night',
    label: { fr: 'Pensées de nuit', en: 'Late-night thoughts', ar: 'أفكار الليل' },
    text: { fr: 'Il est tard, je n\'arrive pas à dormir et mes pensées tournent en boucle.',
            en: "It's late, I can't sleep and my thoughts keep circling.",
            ar: 'الوقت متأخر ولا أستطيع النوم وأفكاري تدور في رأسي.' } },
  { id: 'curious', mood: 'curious',
    label: { fr: 'Calme & curieux', en: 'Calm & curious', ar: 'هادئ وفضولي' },
    text: { fr: 'Je me sens calme et curieux, avec envie de découvrir quelque chose de nouveau.',
            en: 'I feel calm and curious, ready to discover something new.',
            ar: 'أشعر بالهدوء والفضول، وأرغب في اكتشاف شيء جديد.' } },
  { id: 'rain', mood: 'rain',
    label: { fr: 'Après-midi pluvieux', en: 'Rainy afternoon', ar: 'عصر ماطر' },
    text: { fr: "Il pleut dehors, le ciel est gris et l'après-midi s'étire lentement.",
            en: "It's raining outside, the sky is grey and the afternoon stretches slowly.",
            ar: 'المطر يهطل في الخارج والسماء رمادية والعصر بطيء.' } },
  { id: 'lost', mood: 'lost',
    label: { fr: 'Un peu perdu·e', en: 'A bit lost', ar: 'تائه قليلًا' },
    text: { fr: 'Je me sens un peu perdu et je me demande quel sens donner à tout ça.',
            en: 'I feel a bit lost and wonder what meaning to give to all of this.',
            ar: 'أشعر بأنني تائه قليلًا وأتساءل عن معنى كل هذا.' } },
  { id: 'homesick', mood: 'homesick',
    label: { fr: 'Loin de chez moi', en: 'Far from home', ar: 'بعيد عن الوطن' },
    text: { fr: 'Je suis loin de chez moi et ma famille me manque.',
            en: 'I am far from home and I miss my family.',
            ar: 'أنا بعيد عن بلدي وعائلتي، وأشعر بالغربة.' } },
  { id: 'hope', mood: 'hope',
    label: { fr: 'Besoin de lumière', en: 'Need some light', ar: 'أحتاج بصيص نور' },
    text: { fr: "J'ai besoin d'espoir, d'un nouveau départ et d'un peu de lumière.",
            en: 'I need hope, a fresh start and a little light.',
            ar: 'أحتاج إلى أمل وبداية جديدة وقليل من النور.' } },
  { id: 'cozy', mood: 'cozy',
    label: { fr: "Cosy d'automne", en: 'Autumn cozy', ar: 'دفء الخريف' },
    text: { fr: "Dimanche d'automne : plaid, thé chaud et bougie allumée.",
            en: 'An autumn Sunday: blanket, hot tea and a lit candle.',
            ar: 'يوم أحد في الخريف: بطانية وشاي دافئ وشمعة مضاءة.' } }
];

/* ---------------------------------------------------------------------
   1b) SEARCH FACETS  (genre / country / era / language of the book)
   Used by the precise search: "roman tunisien", "poésie arabe", "رواية فلسطينية"…
   Matching is on whole words (after accent / Arabic normalisation); Latin
   plurals ("romans", "poèmes") are handled by the engine, so list singulars.
   --------------------------------------------------------------------- */
const FACETS = {
  genre: {
    novel:      { label: { fr: 'Roman', en: 'Novel', ar: 'رواية' },
                  kw: ['roman', 'novel', 'fiction', 'رواية', 'روايات', 'روايه'] },
    poetry:     { label: { fr: 'Poésie', en: 'Poetry', ar: 'شعر' },
                  kw: ['poesie', 'poeme', 'poete', 'poetique', 'poetry', 'poem', 'poet', 'recueil de poemes',
                       'شعر', 'قصيدة', 'قصائد', 'ديوان', 'دواوين', 'شاعر', 'شعراء', 'شعري', 'شعرية', 'شعريه'] },
    stories:    { label: { fr: 'Nouvelles', en: 'Short stories', ar: 'قصص' },
                  kw: ['recueil de nouvelles', 'nouvelles courtes', 'short story', 'short stories', 'nouvelle litteraire',
                       'قصص', 'قصة قصيرة', 'قصه قصيره', 'قصص قصيرة', 'مجموعة قصصية', 'مجموعه قصصيه'] },
    fable:      { label: { fr: 'Contes & fables', en: 'Tales & fables', ar: 'حكايات وخرافات' },
                  kw: ['conte', 'fable', 'tale', 'fairy tale', 'حكاية', 'حكايات', 'حكايه', 'خرافة', 'خرافات', 'خرافه'] },
    memoir:     { label: { fr: 'Mémoires', en: 'Memoir', ar: 'سيرة' },
                  kw: ['memoires', 'memoir', 'autobiographie', 'autobiography', 'biographie', 'biography',
                       'سيرة', 'سيره', 'سيرة ذاتية', 'سيره ذاتيه', 'مذكرات', 'ذكريات شخصية'] },
    essay:      { label: { fr: 'Essai', en: 'Essay', ar: 'مقالات' },
                  kw: ['essai', 'essay', 'مقال', 'مقالات', 'دراسة فكرية'] },
    philosophy: { label: { fr: 'Philosophie', en: 'Philosophy', ar: 'فلسفة' },
                  kw: ['philosophie', 'philosophique', 'philosophy', 'philosophical', 'فلسفة', 'فلسفه', 'فلسفي', 'فلسفية', 'فلسفيه'] },
    travel:     { label: { fr: 'Voyage', en: 'Travel', ar: 'رحلات' },
                  kw: ['recit de voyage', 'travelogue', 'travel writing', 'travel book', 'litterature de voyage',
                       'رحلة', 'رحلات', 'ادب الرحلات', 'أدب الرحلات'] },
    selfhelp:   { label: { fr: 'Réconfort & développement', en: 'Comfort & self-help', ar: 'تنمية وسلوى' },
                  kw: ['developpement personnel', 'self help', 'selfhelp', 'bien etre', 'تنمية بشرية', 'تطوير الذات', 'تنميه بشريه'] }
  },
  country: {
    tn: { label: { fr: 'Tunisie', en: 'Tunisia', ar: 'تونس' },
          kw: ['tunisie', 'tunisien', 'tunisienne', 'tunisia', 'tunisian', 'تونس', 'تونسي', 'تونسية', 'تونسيه'] },
    eg: { label: { fr: 'Égypte', en: 'Egypt', ar: 'مصر' },
          kw: ['egypte', 'egyptien', 'egyptienne', 'egypt', 'egyptian', 'مصر', 'مصري', 'مصرية', 'مصريه'] },
    ps: { label: { fr: 'Palestine', en: 'Palestine', ar: 'فلسطين' },
          kw: ['palestine', 'palestinien', 'palestinienne', 'palestinian', 'فلسطين', 'فلسطيني', 'فلسطينية', 'فلسطينيه'] },
    lb: { label: { fr: 'Liban', en: 'Lebanon', ar: 'لبنان' },
          kw: ['liban', 'libanais', 'libanaise', 'lebanon', 'lebanese', 'لبنان', 'لبناني', 'لبنانية', 'لبنانيه'] },
    dz: { label: { fr: 'Algérie', en: 'Algeria', ar: 'الجزائر' },
          kw: ['algerie', 'algerien', 'algerienne', 'algeria', 'algerian', 'جزائر', 'الجزائر', 'جزائري', 'جزائرية', 'جزائريه'] },
    sd: { label: { fr: 'Soudan', en: 'Sudan', ar: 'السودان' },
          kw: ['soudan', 'soudanais', 'soudanaise', 'sudan', 'sudanese', 'سودان', 'السودان', 'سوداني', 'سودانية', 'سودانيه'] },
    ma: { label: { fr: 'Maroc', en: 'Morocco', ar: 'المغرب' },
          kw: ['maroc', 'marocain', 'marocaine', 'morocco', 'moroccan', 'مغرب', 'المغرب', 'مغربي', 'مغربية', 'مغربيه'] },
    sy: { label: { fr: 'Syrie', en: 'Syria', ar: 'سوريا' },
          kw: ['syrie', 'syrien', 'syrienne', 'syria', 'syrian', 'سوريا', 'سورية', 'سوريه', 'سوري'] },
    iq: { label: { fr: 'Irak', en: 'Iraq', ar: 'العراق' },
          kw: ['irak', 'irakien', 'irakienne', 'iraq', 'iraqi', 'عراق', 'العراق', 'عراقي', 'عراقية', 'عراقيه'] },
    ly: { label: { fr: 'Libye', en: 'Libya', ar: 'ليبيا' },
          kw: ['libye', 'libyen', 'libyenne', 'libya', 'libyan', 'ليبيا', 'ليبي', 'ليبية', 'ليبيه'] },
    om: { label: { fr: 'Oman', en: 'Oman', ar: 'عُمان' },
          kw: ['oman', 'omanais', 'omanaise', 'omani', 'عمان', 'عماني', 'عمانية', 'عمانيه'] },
    kw: { label: { fr: 'Koweït', en: 'Kuwait', ar: 'الكويت' },
          kw: ['koweit', 'koweitien', 'koweitienne', 'kuwait', 'kuwaiti', 'كويت', 'الكويت', 'كويتي', 'كويتية', 'كويتيه'] },
    sa: { label: { fr: 'Arabie saoudite', en: 'Saudi Arabia', ar: 'السعودية' },
          kw: ['arabie saoudite', 'saoudien', 'saoudienne', 'saudi', 'saudi arabia', 'سعودية', 'السعودية', 'سعودي', 'سعوديه'] },
    andalus: { label: { fr: 'Al-Andalus', en: 'Al-Andalus', ar: 'الأندلس' },
          kw: ['andalus', 'andalous', 'andalouse', 'andalousie', 'al andalus', 'andalusia', 'andalusian', 'اندلس', 'الاندلس', 'اندلسي', 'اندلسية', 'اندلسيه'] },
    fr: { label: { fr: 'France', en: 'France', ar: 'فرنسا' },
          kw: ['france', 'francais', 'francaise', 'french', 'فرنسا', 'فرنسي', 'فرنسية', 'فرنسيه'] },
    uk: { label: { fr: 'Royaume-Uni', en: 'United Kingdom', ar: 'بريطانيا' },
          kw: ['britannique', 'british', 'angleterre', 'england', 'royaume uni', 'بريطانيا', 'بريطاني', 'بريطانية', 'انجلترا', 'انجليزي'] },
    us: { label: { fr: 'États-Unis', en: 'United States', ar: 'أمريكا' },
          kw: ['americain', 'americaine', 'american', 'etats unis', 'usa', 'امريكا', 'امريكي', 'امريكية', 'امريكيه'] },
    jp: { label: { fr: 'Japon', en: 'Japan', ar: 'اليابان' },
          kw: ['japon', 'japonais', 'japonaise', 'japan', 'japanese', 'يابان', 'اليابان', 'ياباني', 'يابانية', 'يابانيه'] },
    pt: { label: { fr: 'Portugal', en: 'Portugal', ar: 'البرتغال' },
          kw: ['portugal', 'portugais', 'portugaise', 'portuguese', 'برتغال', 'البرتغال', 'برتغالي', 'برتغالية'] },
    co: { label: { fr: 'Colombie', en: 'Colombia', ar: 'كولومبيا' },
          kw: ['colombie', 'colombien', 'colombienne', 'colombia', 'colombian', 'كولومبيا', 'كولومبي', 'كولومبية'] },
    br: { label: { fr: 'Brésil', en: 'Brazil', ar: 'البرازيل' },
          kw: ['bresil', 'bresilien', 'bresilienne', 'brazil', 'brazilian', 'برازيل', 'البرازيل', 'برازيلي', 'برازيلية'] },
    de: { label: { fr: 'Allemagne', en: 'Germany', ar: 'ألمانيا' },
          kw: ['allemagne', 'allemand', 'allemande', 'german', 'germany', 'المانيا', 'الماني', 'المانية', 'المانيه'] },
    ir: { label: { fr: 'Iran', en: 'Iran', ar: 'إيران' },
          kw: ['iran', 'iranien', 'iranienne', 'iranian', 'ايران', 'ايراني', 'ايرانية', 'ايرانيه'] }
  },
  era: {
    heritage: { label: { fr: 'Patrimoine', en: 'Heritage', ar: 'تراث' },
                kw: ['patrimoine', 'patrimonial', 'medieval', 'moyen age', 'heritage', 'تراث', 'تراثي', 'تراثية', 'تراثيه', 'التراث'] },
    classic:  { label: { fr: 'Classique', en: 'Classic', ar: 'كلاسيكي' },
                kw: ['classique', 'classic', 'كلاسيكي', 'كلاسيكية', 'كلاسيكيه', 'كلاسيك'] },
    modern:   { label: { fr: 'Contemporain', en: 'Contemporary', ar: 'معاصر' },
                kw: ['moderne', 'contemporain', 'contemporaine', 'modern', 'contemporary', 'معاصر', 'معاصرة', 'معاصره', 'حديثة', 'حديثه', 'حديثا'] }
  }
};

/* "arabic books" (language of the book itself) */
const ARABIC_KW = ['arabe', 'arabic', 'arab', 'عربي', 'عربية', 'عربيه', 'عربيا'];
const ARABIC_LABEL = { fr: 'En arabe', en: 'In Arabic', ar: 'بالعربية' };

/* an "classic" request also accepts heritage works; "heritage" only heritage works */
const ERA_ACCEPTS = { classic: ['classic', 'heritage'], heritage: ['heritage'], modern: ['modern'] };

/* Extra data for the books written BEFORE the Arabic catalogue:
   g genre(s), c country, e era, ar:1 if the book is originally in Arabic,
   ak author aliases / spellings, tk title aliases. */
const BOOK_META = {
  'swann':             { g: ['novel'], c: ['fr'], e: 'classic' },
  'petit-prince':      { g: ['fable', 'novel'], c: ['fr'], e: 'classic' },
  'etranger':          { g: ['novel'], c: ['fr', 'dz'], e: 'classic' },
  'prophete':          { g: ['poetry', 'philosophy'], c: ['lb', 'us'], e: 'classic', ak: ['gibran', 'jibran', 'gebran', 'kahlil'] },
  'dalloway':          { g: ['novel'], c: ['uk'], e: 'classic' },
  'walden':            { g: ['essay', 'memoir'], c: ['us'], e: 'classic' },
  'gatsby':            { g: ['novel'], c: ['us'], e: 'classic' },
  'hurlevent':         { g: ['novel'], c: ['uk'], e: 'classic', tk: ['wuthering heights'] },
  'spleen':            { g: ['poetry'], c: ['fr'], e: 'classic' },
  'norwegian':         { g: ['novel'], c: ['jp'], e: 'modern', tk: ['norwegian wood', 'la ballade de l impossible'] },
  'desassossego':      { g: ['philosophy', 'essay'], c: ['pt'], e: 'classic' },
  'vieil-homme':       { g: ['novel'], c: ['us'], e: 'classic' },
  'bonjour-tristesse': { g: ['novel'], c: ['fr'], e: 'classic' },
  'grand-meaulnes':    { g: ['novel'], c: ['fr'], e: 'classic', tk: ['lost domain'] },
  'herisson':          { g: ['novel'], c: ['fr'], e: 'modern' },
  'hobbit':            { g: ['novel', 'fable'], c: ['uk'], e: 'classic' },
  'impasse':           { g: ['novel'], c: ['eg'], e: 'classic', ar: 1, tk: ['palace walk', 'bayn al qasrayn'], ak: ['mahfouz', 'mahfuz', 'mahfoud', 'naguib'] },
  'saison-nord':       { g: ['novel'], c: ['sd'], e: 'modern', ar: 1, ak: ['salih', 'saleh', 'tayyib'] },
  'darwish':           { g: ['memoir', 'poetry'], c: ['ps'], e: 'modern', ar: 1, ak: ['darwish', 'darwich'] },
  'statue-sel':        { g: ['novel', 'memoir'], c: ['tn'], e: 'classic', tk: ['pillar of salt'] },
  'memoire-chair':     { g: ['novel'], c: ['dz'], e: 'modern', ar: 1, ak: ['mosteghanemi', 'mostaghanemi', 'mastaghanemi', 'ahlam'] },
  'collier-colombe':   { g: ['philosophy', 'essay'], c: ['andalus'], e: 'heritage', ar: 1, tk: ['ring of the dove', 'tawq al hamama'] },
  'mille-nuits':       { g: ['stories', 'fable'], c: [], e: 'heritage', ar: 1, tk: ['1001 nuits', 'mille et une nuits', 'alf layla wa layla', 'arabian nights', 'one thousand and one nights', 'ألف ليلة'] },
  'meditations':       { g: ['philosophy'], c: [], e: 'classic' },
  'siddhartha':        { g: ['novel', 'philosophy'], c: ['de'], e: 'classic' },
  'cent-ans':          { g: ['novel'], c: ['co'], e: 'modern' },
  'persepolis':        { g: ['memoir'], c: ['ir'], e: 'modern' },
  'ce-que-jour':       { g: ['novel'], c: ['dz'], e: 'modern' },
  'frankl':            { g: ['memoir', 'philosophy', 'selfhelp'], c: [], e: 'classic' },
  'vie-devant-soi':    { g: ['novel'], c: ['fr'], e: 'modern' },
  'petit-nicolas':     { g: ['stories'], c: ['fr'], e: 'classic' },
  'alchimiste':        { g: ['novel', 'fable'], c: ['br'], e: 'modern' },
  'little-women':      { g: ['novel'], c: ['us'], e: 'classic' }
};

/* Fixes to titles that were missing / not translated */
const BOOK_TITLE_FIX = {
  'statue-sel':     { ar: 'تمثال الملح' },
  'grand-meaulnes': { ar: 'لو غران مولن' }
};

/* Quick "search" chips: no mood, just a precise request (mood: null) */
TAGS.push(
  { id: 's-ar-novel', mood: null, kind: 'search',
    label: { fr: 'Roman arabe', en: 'Arabic novel', ar: 'رواية عربية' },
    text:  { fr: 'Un roman arabe', en: 'An Arabic novel', ar: 'رواية عربية' } },
  { id: 's-ar-poetry', mood: null, kind: 'search',
    label: { fr: 'Poésie arabe', en: 'Arabic poetry', ar: 'شعر عربي' },
    text:  { fr: 'De la poésie arabe', en: 'Arabic poetry', ar: 'شعر عربي' } },
  { id: 's-ar-classic', mood: null, kind: 'search',
    label: { fr: 'Classiques arabes', en: 'Arabic classics', ar: 'كلاسيكيات عربية' },
    text:  { fr: 'Un classique arabe', en: 'An Arabic classic', ar: 'كتاب عربي كلاسيكي' } },
  { id: 's-tn', mood: null, kind: 'search',
    label: { fr: 'Auteurs tunisiens', en: 'Tunisian authors', ar: 'كتّاب تونسيون' },
    text:  { fr: 'Un auteur tunisien', en: 'A Tunisian author', ar: 'كاتب تونسي' } },
  { id: 's-ps', mood: null, kind: 'search',
    label: { fr: 'Voix palestiniennes', en: 'Palestinian voices', ar: 'أصوات فلسطينية' },
    text:  { fr: 'Un roman palestinien', en: 'A Palestinian novel', ar: 'رواية فلسطينية' } },
  { id: 's-heritage', mood: null, kind: 'search',
    label: { fr: 'Patrimoine arabe', en: 'Arabic heritage', ar: 'تراث عربي' },
    text:  { fr: 'Un livre du patrimoine arabe', en: 'A book from the Arabic heritage', ar: 'كتاب من التراث العربي' } }
);

/* Books.  t = title, a = author, m = mood weights (0..1),
   p = one-sentence pitch,
   q = a real excerpt (ONLY for public-domain works, under 15 words, with its language)
   v = an original "atmosphere" line written for this app (used when q is absent). */
const BOOKS = [
  { id: 'swann',
    t: { fr: 'Du côté de chez Swann', en: "Swann's Way", ar: 'في طريق سوان' },
    a: { fr: 'Marcel Proust', ar: 'مارسيل بروست' },
    m: { nostalgia: 1, night: 0.8, cozy: 0.3 },
    p: { fr: "Une phrase longue comme une nuit blanche, où un goût ou une odeur rouvre toute l'enfance.",
         en: 'Sentences as long as a sleepless night, where one taste or scent reopens a whole childhood.',
         ar: 'جمل طويلة كليلة بلا نوم، يفتح فيها طعم أو رائحة طفولة كاملة.' },
    q: { text: 'Longtemps, je me suis couché de bonne heure.', lang: 'fr' } },

  { id: 'petit-prince',
    t: { fr: 'Le Petit Prince', en: 'The Little Prince', ar: 'الأمير الصغير' },
    a: { fr: 'Antoine de Saint-Exupéry', ar: 'أنطوان دو سانت-إكزوبيري' },
    m: { lonely: 0.8, dream: 0.8, lost: 0.7, hope: 0.6, love: 0.4 },
    p: { fr: "Un conte tendre qui rappelle que l'essentiel se voit autrement, surtout quand on se sent loin de tout.",
         en: 'A tender tale reminding you that what matters is seen differently, especially when you feel far from everything.',
         ar: 'حكاية رقيقة تذكّرك بأن الأهم يُرى بطريقة أخرى، خاصة حين تشعر بأنك بعيد عن كل شيء.' },
    v: { fr: 'Un renard, une rose, un désert qui n\'est jamais vide.',
         en: 'A fox, a rose, a desert that is never empty.',
         ar: 'ثعلب ووردة وصحراء لا تخلو أبدًا.' } },

  { id: 'etranger',
    t: { fr: "L'Étranger", en: 'The Stranger', ar: 'الغريب' },
    a: { fr: 'Albert Camus', ar: 'ألبير كامو' },
    m: { lost: 1, lonely: 0.7, anger: 0.3 },
    p: { fr: 'Un récit sec et solaire pour les jours où l\'on se regarde vivre de l\'extérieur.',
         en: 'A dry, sun-bleached story for the days when you watch yourself live from the outside.',
         ar: 'حكاية جافة تحرقها الشمس لتلك الأيام التي تراقب فيها حياتك من الخارج.' },
    v: { fr: 'La chaleur pèse, les mots se font rares.',
         en: 'The heat weighs down; words grow scarce.',
         ar: 'الحرّ يثقل، والكلمات تقلّ.' } },

  { id: 'prophete',
    t: { fr: 'Le Prophète', en: 'The Prophet', ar: 'النبي' },
    a: { fr: 'Khalil Gibran', ar: 'جبران خليل جبران' },
    m: { sad: 0.9, love: 0.8, hope: 0.7, curious: 0.7, lonely: 0.4 },
    p: { fr: 'De courts poèmes en prose sur l\'amour, la douleur et la joie, à lire une page à la fois.',
         en: 'Short prose poems on love, pain and joy, to be read one page at a time.',
         ar: 'قصائد نثرية قصيرة عن الحب والألم والفرح، تُقرأ صفحة صفحة.' },
    q: { text: 'Your joy is your sorrow unmasked.', lang: 'en' } },

  { id: 'dalloway',
    t: { fr: 'Mrs Dalloway', en: 'Mrs Dalloway', ar: 'السيدة دالواي' },
    a: { fr: 'Virginia Woolf', ar: 'فرجينيا وولف' },
    m: { nostalgia: 0.8, overwhelmed: 0.6, rain: 0.4, lost: 0.4 },
    p: { fr: 'Une journée londonienne où chaque rue ranime un souvenir et où l\'on respire entre deux pensées.',
         en: 'One London day where every street stirs a memory, and you breathe between thoughts.',
         ar: 'يوم واحد في لندن يوقظ فيه كل شارع ذكرى، وتتنفس بين فكرة وأخرى.' },
    q: { text: 'She felt very young; at the same time unspeakably aged.', lang: 'en' } },

  { id: 'walden',
    t: { fr: 'Walden ou la vie dans les bois', en: 'Walden', ar: 'والدن' },
    a: { fr: 'Henry David Thoreau', ar: 'هنري ديفيد ثورو' },
    m: { overwhelmed: 1, curious: 0.8, focus: 0.5, cozy: 0.5 },
    p: { fr: 'Deux ans près d\'un étang pour apprendre à vivre avec moins de bruit et plus d\'attention.',
         en: 'Two years by a pond, learning to live with less noise and more attention.',
         ar: 'عامان قرب بركة هادئة لتتعلم العيش بضجيج أقل وانتباه أكبر.' },
    q: { text: 'I went to the woods because I wished to live deliberately', lang: 'en' } },

  { id: 'gatsby',
    t: { fr: 'Gatsby le Magnifique', en: 'The Great Gatsby', ar: 'غاتسبي العظيم' },
    a: { fr: 'F. Scott Fitzgerald', ar: 'ف. سكوت فيتزجيرالد' },
    m: { nostalgia: 0.9, love: 0.7, lost: 0.4, joy: 0.3 },
    p: { fr: "Un été doré, des fêtes éblouissantes et le goût doux-amer d'un passé qu'on ne rattrape pas.",
         en: "A golden summer, dazzling parties and the bittersweet taste of a past you can't catch.",
         ar: 'صيف ذهبي وحفلات مبهرة وطعم مرّ حلو لماضٍ لا يُستعاد.' },
    q: { text: 'So we beat on, boats against the current, borne back ceaselessly into the past.', lang: 'en' } },

  { id: 'hurlevent',
    t: { fr: 'Les Hauts de Hurlevent', en: 'Wuthering Heights', ar: 'مرتفعات ويذرينغ' },
    a: { fr: 'Emily Brontë', ar: 'إميلي برونتي' },
    m: { rain: 0.9, anger: 0.9, love: 0.8 },
    p: { fr: 'Landes battues par le vent, amour sauvage et rancunes tenaces : pour laisser gronder l\'orage en soi.',
         en: 'Wind-beaten moors, wild love and stubborn grudges: let the storm inside you rumble.',
         ar: 'سهول تضربها الرياح وحب جامح وضغائن عنيدة: دع العاصفة في داخلك تهدر.' },
    q: { text: 'Whatever our souls are made of, his and mine are the same.', lang: 'en' } },

  { id: 'spleen',
    t: { fr: 'Le Spleen de Paris', en: 'Paris Spleen', ar: 'سأم باريس' },
    a: { fr: 'Charles Baudelaire', ar: 'شارل بودلير' },
    m: { sad: 0.9, night: 0.9, overwhelmed: 0.5, rain: 0.5, lonely: 0.5 },
    p: { fr: "Petits poèmes en prose pour flâner dans la mélancolie d'une ville la nuit.",
         en: "Little prose poems to wander through a city's melancholy at night.",
         ar: 'قصائد نثرية صغيرة للتجوّل في كآبة مدينة ليلًا.' },
    q: { text: 'Il faut être toujours ivre. Tout est là.', lang: 'fr' } },

  { id: 'norwegian',
    t: { fr: "La Ballade de l'impossible", en: 'Norwegian Wood', ar: 'الغابة النرويجية' },
    a: { fr: 'Haruki Murakami', ar: 'هاروكي موراكامي' },
    m: { nostalgia: 0.8, sad: 0.8, lonely: 0.7, rain: 0.7, love: 0.5 },
    p: { fr: 'Une mélancolie douce-amère, des souvenirs d\'étudiant et une pluie qui ne s\'arrête jamais vraiment.',
         en: 'A bittersweet melancholy, student memories and rain that never quite stops.',
         ar: 'كآبة حلوة مرّة وذكريات طالب جامعي ومطر لا يتوقف تمامًا.' },
    v: { fr: 'Un vieux disque, une promenade lente, la pluie qui s\'attarde.',
         en: 'An old record, a slow walk, rain that lingers.',
         ar: 'أسطوانة قديمة، نزهة بطيئة، مطر يتأخر في الرحيل.' } },

  { id: 'desassossego',
    t: { fr: "Le Livre de l'intranquillité", en: 'The Book of Disquiet', ar: 'كتاب اللاطمأنينة' },
    a: { fr: 'Fernando Pessoa', ar: 'فرناندو بيسوا' },
    m: { night: 1, lost: 0.8, lonely: 0.8, curious: 0.4 },
    p: { fr: "Fragments d'un employé lisboète insomniaque : un compagnon pour les pensées de trois heures du matin.",
         en: 'Fragments from a sleepless Lisbon clerk: company for three-in-the-morning thoughts.',
         ar: 'شذرات من موظف لشبوني أرِق: رفيق لأفكار الثالثة فجرًا.' },
    v: { fr: "Lisbonne dort ; l'esprit, lui, continue de marcher.",
         en: 'Lisbon sleeps; the mind keeps walking.',
         ar: 'لشبونة نائمة، والعقل يواصل المشي.' } },

  { id: 'vieil-homme',
    t: { fr: 'Le Vieil Homme et la Mer', en: 'The Old Man and the Sea', ar: 'العجوز والبحر' },
    a: { fr: 'Ernest Hemingway', ar: 'إرنست همنغواي' },
    m: { focus: 0.9, hope: 0.7, lonely: 0.6 },
    p: { fr: 'Un homme, une barque, une obstination tranquille : le courage des petits pas jusqu\'au bout.',
         en: 'One man, one skiff, a quiet stubbornness: courage in small steps to the very end.',
         ar: 'رجل وقارب وإصرار هادئ: شجاعة الخطوات الصغيرة حتى النهاية.' },
    v: { fr: 'Le sel, le soleil, la patience.',
         en: 'Salt, sun, patience.',
         ar: 'ملح وشمس وصبر.' } },

  { id: 'bonjour-tristesse',
    t: { fr: 'Bonjour tristesse', en: 'Bonjour Tristesse', ar: 'صباح الخير أيها الحزن' },
    a: { fr: 'Françoise Sagan', ar: 'فرانسواز ساغان' },
    m: { joy: 0.6, sad: 0.7, nostalgia: 0.7, love: 0.6 },
    p: { fr: "Un été de lumière sur la Riviera dont l'ombre arrive à pas feutrés : légèreté et regret mêlés.",
         en: 'A summer of light on the Riviera whose shadow creeps in softly: lightness and regret entwined.',
         ar: 'صيف من الضوء على الريفييرا يتسلل إليه الظل بخفة: خفّة وندم متداخلان.' },
    v: { fr: 'Du sel sur la peau, un soleil bas, un pressentiment.',
         en: 'Salt on the skin, a low sun, a premonition.',
         ar: 'ملح على الجلد، شمس منخفضة، شعور بشيء قادم.' } },

  { id: 'grand-meaulnes',
    t: { fr: 'Le Grand Meaulnes', en: 'The Lost Domain', ar: 'Le Grand Meaulnes' },
    a: { fr: 'Alain-Fournier', ar: 'آلان فورنييه' },
    m: { nostalgia: 0.9, dream: 0.8, love: 0.6, rain: 0.4 },
    p: { fr: "Une fête mystérieuse au fond d'un domaine, l'adolescence et ce paradis perdu qu'on cherche toute sa vie.",
         en: 'A mysterious party deep in an estate, adolescence and the lost paradise we chase for life.',
         ar: 'حفلة غامضة في أعماق ضيعة، المراهقة والفردوس المفقود الذي نطارده طوال العمر.' },
    v: { fr: 'De la brume sur les champs, des lampes allumées au loin.',
         en: 'Mist over the fields, lamps lit in the distance.',
         ar: 'ضباب فوق الحقول، ومصابيح مضاءة من بعيد.' } },

  { id: 'herisson',
    t: { fr: "L'Élégance du hérisson", en: 'The Elegance of the Hedgehog', ar: 'أناقة القنفذ' },
    a: { fr: 'Muriel Barbery', ar: 'موريل باربري' },
    m: { curious: 0.8, cozy: 0.9, lonely: 0.5, hope: 0.4 },
    p: { fr: 'Une concierge et une enfant surdouée : tendresse discrète, thé fumant et beauté dans les petits détails.',
         en: 'A concierge and a gifted child: quiet tenderness, steaming tea and beauty in small details.',
         ar: 'بوّابة وطفلة موهوبة: حنان خافت وشاي يتصاعد بخاره وجمال في التفاصيل الصغيرة.' },
    v: { fr: 'Une théière, un chat, des livres empilés.',
         en: 'A teapot, a cat, stacked books.',
         ar: 'إبريق شاي، قطة، كتب مكدّسة.' } },

  { id: 'hobbit',
    t: { fr: 'Bilbo le Hobbit', en: 'The Hobbit', ar: 'الهوبيت' },
    a: { fr: 'J.R.R. Tolkien', ar: 'ج. ر. ر. تولكين' },
    m: { cozy: 1, dream: 0.8, joy: 0.7, curious: 0.6 },
    p: { fr: 'Un trou douillet, un voyage imprévu et le bonheur simple de rentrer au coin du feu.',
         en: 'A snug hole, an unexpected journey and the simple joy of coming home to the fire.',
         ar: 'جحر دافئ ورحلة غير متوقعة وسعادة العودة البسيطة إلى جوار المدفأة.' },
    v: { fr: 'Une bouilloire qui chante, une porte ronde et verte.',
         en: 'A singing kettle, a round green door.',
         ar: 'غلاية تغنّي وباب أخضر مستدير.' } },

  { id: 'impasse',
    t: { fr: 'Impasse des Deux-Palais', en: 'Palace Walk', ar: 'بين القصرين' },
    a: { fr: 'Naguib Mahfouz', ar: 'نجيب محفوظ' },
    m: { nostalgia: 0.9, homesick: 0.7, cozy: 0.5, curious: 0.4 },
    p: { fr: "Le Caire d'autrefois, une famille, des ruelles et des voix : la nostalgie d'un monde qui s'efface.",
         en: 'Old Cairo, a family, alleys and voices: nostalgia for a fading world.',
         ar: 'قاهرة الأمس، أسرة وأزقّة وأصوات: حنين إلى عالم يتلاشى.' },
    v: { fr: "Un minaret au crépuscule, l'odeur du café.",
         en: 'A minaret at dusk, the scent of coffee.',
         ar: 'مئذنة عند الغروب، ورائحة القهوة.' } },

  { id: 'saison-nord',
    t: { fr: 'Saison de la migration vers le Nord', en: 'Season of Migration to the North', ar: 'موسم الهجرة إلى الشمال' },
    a: { fr: 'Tayeb Salih', ar: 'الطيب صالح' },
    m: { homesick: 1, lost: 0.8, lonely: 0.6 },
    p: { fr: "Entre le Nil et l'Europe, un récit de retour et de ce qu'on laisse derrière soi : pour qui vit entre deux rives.",
         en: 'Between the Nile and Europe, a story of return and of what we leave behind: for those who live between two shores.',
         ar: 'بين النيل وأوروبا، حكاية عودة وما نتركه خلفنا: لمن يعيش بين ضفتين.' },
    v: { fr: "Un fleuve qui garde ses secrets, un retour qui n'en est pas tout à fait un.",
         en: "A river that keeps its secrets, a return that isn't quite one.",
         ar: 'نهر يحفظ أسراره، وعودة ليست عودة تمامًا.' } },

  { id: 'darwish',
    t: { fr: "Dans la présence de l'absence", en: 'In the Presence of Absence', ar: 'في حضرة الغياب' },
    a: { fr: 'Mahmoud Darwich', en: 'Mahmoud Darwish', ar: 'محمود درويش' },
    m: { homesick: 0.9, sad: 0.8, nostalgia: 0.7, lonely: 0.6 },
    p: { fr: 'Une prose poétique sur la mémoire, la perte et la terre natale, lente et pleine de lumière.',
         en: 'Poetic prose on memory, loss and the homeland, slow and full of light.',
         ar: 'نثر شعري عن الذاكرة والفقد والوطن، بطيء ومفعم بالضوء.' },
    v: { fr: "Une absence qui parle plus doucement que le bruit.",
         en: 'An absence that speaks more softly than noise.',
         ar: 'غياب يتكلم بصوت أخفض من الضجيج.' } },

  { id: 'statue-sel',
    t: { fr: 'La Statue de sel', en: 'The Pillar of Salt' },
    a: { fr: 'Albert Memmi', ar: 'ألبير ميمي' },
    m: { lost: 0.8, homesick: 0.8, nostalgia: 0.6 },
    p: { fr: "Une enfance à Tunis et la quête d'une identité entre plusieurs mondes.",
         en: 'A childhood in Tunis and the search for an identity between several worlds.',
         ar: 'طفولة في تونس وبحث عن هوية بين عوالم عدة.' },
    v: { fr: 'Des ruelles blanches, des voix mêlées, des questions qui restent ouvertes.',
         en: 'White alleys, mingled voices, questions left open.',
         ar: 'أزقة بيضاء، أصوات متداخلة، أسئلة تبقى مفتوحة.' } },

  { id: 'memoire-chair',
    t: { fr: 'Mémoires de la chair', en: 'Memory in the Flesh', ar: 'ذاكرة الجسد' },
    a: { fr: 'Ahlam Mosteghanemi', ar: 'أحلام مستغانمي' },
    m: { love: 0.9, nostalgia: 0.8, homesick: 0.7, sad: 0.6 },
    p: { fr: "Constantine, Paris, un amour impossible et la mémoire d'un pays : passion, exil et prose qui se lit à voix basse.",
         en: "Constantine, Paris, an impossible love and a nation's memory: passion, exile and prose that begs to be read softly.",
         ar: 'قسنطينة وباريس وحب مستحيل وذاكرة وطن: عشق وغربة ونثر يُقرأ بصوت خافت.' },
    v: { fr: 'Un pont suspendu, un café parisien, un nom murmuré.',
         en: 'A hanging bridge, a Paris café, a name whispered.',
         ar: 'جسر معلّق، مقهى في باريس، اسم يُهمس.' } },

  { id: 'collier-colombe',
    t: { fr: 'Le Collier de la colombe', en: 'The Ring of the Dove', ar: 'طوق الحمامة' },
    a: { fr: 'Ibn Hazm', ar: 'ابن حزم' },
    m: { love: 1, curious: 0.6, dream: 0.5, nostalgia: 0.4 },
    p: { fr: "Un traité andalou du XIe siècle sur l'amour : ses élans, ses silences, ses ruptures, avec une clarté étonnamment moderne.",
         en: 'An 11th-century Andalusian treatise on love: its rush, its silences, its breakups, with startling modern clarity.',
         ar: 'رسالة أندلسية من القرن الحادي عشر عن الحب: لهفته وصمته وقطيعته، بوضوح حديث مدهش.' },
    v: { fr: 'Des jardins de Cordoue, des regards échangés.',
         en: 'Gardens of Córdoba, glances exchanged.',
         ar: 'حدائق قرطبة ونظرات متبادلة.' } },

  { id: 'mille-nuits',
    t: { fr: 'Les Mille et Une Nuits', en: 'One Thousand and One Nights', ar: 'ألف ليلة وليلة' },
    a: { fr: 'Anonyme', en: 'Anonymous', ar: 'مجهول' },
    m: { night: 0.9, dream: 1, curious: 0.7, cozy: 0.5 },
    p: { fr: 'Des contes emboîtés qu\'on lit au hasard, une lampe à côté : parfaits pour les nuits qui refusent de finir.',
         en: 'Nested tales to read at random by a lamp: perfect for nights that refuse to end.',
         ar: 'حكايات متداخلة تُقرأ عشوائيًا إلى جانب مصباح: مثالية لليالٍ ترفض أن تنتهي.' },
    v: { fr: 'Chaque histoire en cache une autre.',
         en: 'Every story hides another.',
         ar: 'كل حكاية تخبّئ أخرى.' } },

  { id: 'meditations',
    t: { fr: 'Pensées pour moi-même', en: 'Meditations', ar: 'التأملات' },
    a: { fr: 'Marc Aurèle', en: 'Marcus Aurelius', ar: 'ماركوس أوريليوس' },
    m: { overwhelmed: 0.9, focus: 0.8, anger: 0.5, curious: 0.5, lost: 0.4 },
    p: { fr: "Les notes d'un empereur à lui-même : de courtes pages pour garder le cap quand tout s'agite.",
         en: "An emperor's notes to himself: short pages to keep your bearings when everything is shaking.",
         ar: 'ملاحظات إمبراطور لنفسه: صفحات قصيرة تحافظ بها على اتجاهك حين يضطرب كل شيء.' },
    v: { fr: "Une lampe de camp, un esprit qui se rappelle l'essentiel.",
         en: 'A camp lantern, a mind recalling what matters.',
         ar: 'مصباح مخيّم، وعقل يتذكّر الأهم.' } },

  { id: 'siddhartha',
    t: { fr: 'Siddhartha', en: 'Siddhartha', ar: 'سيذارتا' },
    a: { fr: 'Hermann Hesse', ar: 'هرمان هسه' },
    m: { lost: 0.8, curious: 0.9, hope: 0.5, overwhelmed: 0.4 },
    p: { fr: 'Un jeune homme cherche la paix de rive en rive : un petit livre calme sur le chemin plus que sur le but.',
         en: 'A young man searches for peace from shore to shore: a small, calm book about the path more than the goal.',
         ar: 'شاب يبحث عن السلام من ضفة إلى ضفة: كتاب صغير هادئ عن الطريق أكثر من الغاية.' },
    v: { fr: 'Le fleuve écoute et répond toujours.',
         en: 'The river listens and always answers.',
         ar: 'النهر يُصغي ويجيب دائمًا.' } },

  { id: 'cent-ans',
    t: { fr: 'Cent ans de solitude', en: 'One Hundred Years of Solitude', ar: 'مئة عام من العزلة' },
    a: { fr: 'Gabriel García Márquez', ar: 'غابرييل غارسيا ماركيز' },
    m: { dream: 1, rain: 0.7, lonely: 0.7, nostalgia: 0.7 },
    p: { fr: 'Macondo, des fantômes et une pluie qui tombe quatre ans : un vertige magique pour rêver sans retenue.',
         en: 'Macondo, ghosts and four years of rain: a magical vertigo for dreaming without restraint.',
         ar: 'ماكوندو والأشباح ومطر يهطل أربع سنوات: دوار سحري للحلم بلا قيود.' },
    v: { fr: 'Des papillons jaunes, une pluie sans fin, un temps qui tourne en rond.',
         en: 'Yellow butterflies, endless rain, time going in circles.',
         ar: 'فراشات صفراء، مطر لا ينتهي، وزمن يدور في حلقة.' } },

  { id: 'persepolis',
    t: { fr: 'Persepolis', en: 'Persepolis', ar: 'برسبوليس' },
    a: { fr: 'Marjane Satrapi', ar: 'مرجان ساترابي' },
    m: { anger: 0.9, homesick: 0.7, hope: 0.5, lost: 0.4 },
    p: { fr: "Une enfance et une adolescence entre Téhéran et l'exil : de la colère mise en dessins, avec humour et tendresse.",
         en: 'A childhood and youth between Tehran and exile: anger turned into drawings, with humour and warmth.',
         ar: 'طفولة ومراهقة بين طهران والمنفى: غضب تحوّل إلى رسوم، بروح الدعابة والدفء.' },
    v: { fr: 'Du noir et blanc, une voix qui ne se laisse pas faire.',
         en: "Black and white, a voice that won't be tamed.",
         ar: 'أبيض وأسود، وصوت لا يُروَّض.' } },

  { id: 'ce-que-jour',
    t: { fr: 'Ce que le jour doit à la nuit', en: 'What the Day Owes the Night', ar: 'ما يدين به النهار لليل' },
    a: { fr: 'Yasmina Khadra', ar: 'ياسمينة خضرا' },
    m: { nostalgia: 0.8, love: 0.8, homesick: 0.7, sad: 0.5 },
    p: { fr: "Oran, l'amitié, un amour tenace et l'ombre de l'histoire : une grande fresque lumineuse et mélancolique.",
         en: 'Oran, friendship, a stubborn love and the shadow of history: a vast, luminous, melancholy fresco.',
         ar: 'وهران والصداقة وحب عنيد وظل التاريخ: لوحة واسعة مضيئة وحزينة.' },
    v: { fr: 'Une mer très bleue, des étés qui reviennent en mémoire.',
         en: 'A deep blue sea, summers returning in memory.',
         ar: 'بحر شديد الزرقة وصيفات تعود في الذاكرة.' } },

  { id: 'frankl',
    t: { fr: 'Découvrir un sens à sa vie', en: "Man's Search for Meaning", ar: 'الإنسان يبحث عن المعنى' },
    a: { fr: 'Viktor E. Frankl', ar: 'فيكتور فرانكل' },
    m: { lost: 1, hope: 0.9, focus: 0.7 },
    p: { fr: "Un psychiatre raconte comment trouver une raison d'avancer, même dans l'épreuve : bref, humain, fortifiant.",
         en: 'A psychiatrist shows how to find a reason to go on, even through ordeal: brief, humane, fortifying.',
         ar: 'طبيب نفسي يحكي كيف نجد سببًا للاستمرار حتى في المحنة: قصير وإنساني ومقوٍّ.' },
    v: { fr: 'Une phrase simple qui remet en marche.',
         en: 'One plain sentence that sets you moving again.',
         ar: 'جملة بسيطة تعيدك إلى الحركة.' } },

  { id: 'vie-devant-soi',
    t: { fr: 'La Vie devant soi', en: 'The Life Before Us', ar: 'الحياة أمامك' },
    a: { fr: 'Romain Gary (Émile Ajar)', ar: 'رومان غاري' },
    m: { lonely: 0.8, sad: 0.7, love: 0.7, hope: 0.7 },
    p: { fr: 'Un enfant et une vieille dame à Belleville : la tendresse sans mode d\'emploi, drôle et bouleversante.',
         en: 'A boy and an old woman in Belleville: tenderness with no manual, funny and moving.',
         ar: 'طفل وسيدة عجوز في بيلفيل: حنان بلا دليل استخدام، طريف ومؤثر.' },
    v: { fr: 'Un sixième étage sans ascenseur, une main qui tient une autre.',
         en: 'A sixth floor with no lift, one hand holding another.',
         ar: 'طابق سادس بلا مصعد، ويد تمسك بيد.' } },

  { id: 'petit-nicolas',
    t: { fr: 'Le Petit Nicolas', en: 'Little Nicholas', ar: 'نيقولا الصغير' },
    a: { fr: 'René Goscinny & Jean-Jacques Sempé', ar: 'غوسيني وسامبيه' },
    m: { joy: 1, nostalgia: 0.7, cozy: 0.5, hope: 0.4 },
    p: { fr: "Des bêtises d'école et de goûters : un bain de rire et de souvenirs d'enfance pour alléger la journée.",
         en: 'School mischief and afternoon snacks: a bath of laughter and childhood memories to lighten the day.',
         ar: 'مقالب مدرسية ووجبات خفيفة بعد الظهر: حمّام من الضحك وذكريات الطفولة لتخفيف اليوم.' },
    v: { fr: 'Une cour de récré, un goûter, un fou rire.',
         en: 'A playground, a snack, a fit of giggles.',
         ar: 'ساحة مدرسة، وجبة خفيفة، نوبة ضحك.' } },

  { id: 'alchimiste',
    t: { fr: "L'Alchimiste", en: 'The Alchemist', ar: 'الخيميائي' },
    a: { fr: 'Paulo Coelho', ar: 'باولو كويلو' },
    m: { hope: 1, dream: 0.8, lost: 0.6, focus: 0.5 },
    p: { fr: 'Un berger part chercher un trésor et trouve surtout le courage de croire à son rêve.',
         en: 'A shepherd sets off for treasure and finds, above all, the courage to trust his dream.',
         ar: 'راعٍ يخرج بحثًا عن كنز فيجد قبل كل شيء شجاعة تصديق حلمه.' },
    v: { fr: 'Un désert, un feu de camp, un signe à suivre.',
         en: 'A desert, a campfire, a sign to follow.',
         ar: 'صحراء ونار مخيّم وعلامة تُتّبع.' } },

  { id: 'little-women',
    t: { fr: 'Les Quatre Filles du docteur March', en: 'Little Women', ar: 'نساء صغيرات' },
    a: { fr: 'Louisa May Alcott', ar: 'لويزا ماي ألكوت' },
    m: { cozy: 1, joy: 0.7, hope: 0.7, love: 0.4 },
    p: { fr: "Quatre sœurs, un foyer, des hivers et des rêves d'avenir : la chaleur d'une maison qui tient bon.",
         en: 'Four sisters, one home, winters and dreams of the future: the warmth of a house that holds firm.',
         ar: 'أربع أخوات وبيت وشتاءات وأحلام المستقبل: دفء بيت يصمد.' },
    v: { fr: 'Une cheminée, des lettres, des éclats de rire dans la neige.',
         en: 'A fireplace, letters, laughter in the snow.',
         ar: 'مدفأة ورسائل وضحكات في الثلج.' } }
];

/* ---------------------------------------------------------------------
   1c) ARABIC-LANGUAGE CATALOGUE
   Books originally written in Arabic (ar:1). Each has an original atmosphere line
   (no quotations from modern copyrighted texts). Titles in French / English are the
   usual published titles where one exists, otherwise a literal translation.
   Fields: g genre(s), c country, e era (heritage | classic | modern),
           ak author aliases, tk title aliases.
   --------------------------------------------------------------------- */
(function addArabicBooks() {
  const mk = (id, t, a, g, c, e, m, p, v, ak) => ({
    id, ar: 1,
    t: { fr: t[0], en: t[1], ar: t[2] },
    a: { fr: a[0], en: a[0], ar: a[1] },
    g, c, e, m,
    p: { fr: p[0], en: p[1], ar: p[2] },
    v: { fr: v[0], en: v[1], ar: v[2] },
    ak: ak || []
  });

  const LIST = [
    mk('voleur-chiens', ['Le Voleur et les Chiens', 'The Thief and the Dogs', 'اللص والكلاب'], ['Naguib Mahfouz', 'نجيب محفوظ'],
      ['novel'], ['eg'], 'modern', { anger: 1, lost: 0.8, lonely: 0.7, night: 0.4 },
      ["Un homme sort de prison avec une seule idée en tête : un roman court et tendu, dans les rues du Caire.",
       'A man leaves prison with a single idea in his head: a short, taut novel set in the streets of Cairo.',
       'رجل يخرج من السجن وفي رأسه فكرة واحدة: رواية قصيرة مشدودة في شوارع القاهرة.'],
      ['Une ville qui avance, un homme resté coincé dans son passé.', 'A city moving on, a man stuck in his past.', 'مدينة تمضي إلى الأمام، ورجل عالق في ماضيه.'],
      ['mahfouz', 'mahfuz', 'mahfoud', 'naguib']),

    mk('bavardages-nil', ['Bavardages sur le Nil', 'Adrift on the Nile', 'ثرثرة فوق النيل'], ['Naguib Mahfouz', 'نجيب محفوظ'],
      ['novel'], ['eg'], 'modern', { lost: 1, night: 0.8, lonely: 0.5, dream: 0.4 },
      ["Sur une péniche du Nil, des amis parlent et fument pour oublier ce qui les ronge : un roman de nuit, d'ironie et de vertige.",
       'On a Nile houseboat, friends talk and smoke to forget what gnaws at them: a novel of night, irony and vertigo.',
       'على عوّامة فوق النيل، أصدقاء يتحدثون ويدخّنون ليهربوا مما ينهشهم: رواية عن الليل والسخرية والدوار.'],
      ['Une péniche qui tangue doucement, des voix dans la fumée.', 'A houseboat rocking gently, voices in the smoke.', 'عوّامة تهتز بهدوء، وأصوات تضيع في الدخان.'],
      ['mahfouz', 'mahfuz', 'mahfoud', 'naguib']),

    mk('passage-miracles', ['Passage des miracles', 'Midaq Alley', 'زقاق المدق'], ['Naguib Mahfouz', 'نجيب محفوظ'],
      ['novel'], ['eg'], 'classic', { nostalgia: 0.7, curious: 0.6, love: 0.5, cozy: 0.3, hope: 0.3 },
      ["Une ruelle du vieux Caire où chaque voisin porte un rêve : une comédie humaine tendre et un peu amère.",
       'An alley in old Cairo where every neighbour carries a dream: a tender, slightly bitter human comedy.',
       'زقاق في القاهرة القديمة يحمل كل جار فيه حلمًا: كوميديا إنسانية حنونة وفيها شيء من المرارة.'],
      ['Un café, une ruelle étroite, des destins qui se croisent à voix haute.', 'A café, a narrow alley, fates crossing out loud.', 'مقهى وزقاق ضيق وأقدار تتقاطع بصوت عالٍ.'],
      ['mahfouz', 'mahfuz', 'mahfoud', 'naguib']),

    mk('mariage-zein', ['Le Mariage de Zein', 'The Wedding of Zein', 'عرس الزين'], ['Tayeb Salih', 'الطيب صالح'],
      ['novel'], ['sd'], 'modern', { joy: 1, hope: 0.7, cozy: 0.5, curious: 0.5, nostalgia: 0.4 },
      ["Un village du Soudan et un homme simple dont la joie contagieuse réunit tout le monde : un conte solaire.",
       'A village in Sudan and a simple man whose contagious joy brings everyone together: a sunlit tale.',
       'قرية في السودان ورجل بسيط تجمع بهجته المعدية الجميع: حكاية مشرقة بالشمس.'],
      ['Des tambours au loin et un village qui sourit avant la fête.', 'Drums in the distance and a village smiling before the feast.', 'طبول من بعيد وقرية تبتسم قبل أن تبدأ الحفلة.'],
      ['salih', 'saleh', 'tayyib']),

    mk('retour-haifa', ['Retour à Haïfa', 'Returning to Haifa', 'عائد إلى حيفا'], ['Ghassan Kanafani', 'غسان كنفاني'],
      ['novel'], ['ps'], 'modern', { homesick: 1, sad: 0.8, nostalgia: 0.7, anger: 0.4, lonely: 0.4 },
      ["Un couple revient dans la maison qu'il a dû quitter : une novella brève et poignante sur l'exil et la mémoire.",
       'A couple returns to the house they were forced to leave: a short, piercing novella on exile and memory.',
       'زوجان يعودان إلى البيت الذي اضطرّا إلى تركه: رواية قصيرة موجعة عن المنفى والذاكرة.'],
      ['Une clé, une porte, et le temps qui a changé de locataire.', 'A key, a door, and time that has changed tenants.', 'مفتاح وباب، والزمن الذي غيّر ساكنيه.'],
      ['kanafani', 'kanafany']),

    mk('ailes-brisees', ['Les Ailes brisées', 'The Broken Wings', 'الأجنحة المتكسرة'], ['Khalil Gibran', 'جبران خليل جبران'],
      ['novel'], ['lb'], 'classic', { love: 1, sad: 0.9, lonely: 0.6, nostalgia: 0.5 },
      ["Un amour de jeunesse impossible, raconté avec une langue de poète : pour les cœurs qui aiment en silence.",
       "An impossible youthful love told in a poet's language: for hearts that love in silence.",
       'قصة حب من أيام الشباب لا تكتمل، بلغة شاعر: لمن يحبّون بصمت.'],
      ['Un jardin au crépuscule, un amour qui reste tu.', 'A garden at dusk, a love that stays unspoken.', 'حديقة عند الغروب وحب يبقى طيّ الصمت.'],
      ['gibran', 'jibran', 'gebran', 'kahlil']),

    mk('larme-sourire', ['Une larme et un sourire', 'A Tear and a Smile', 'دمعة وابتسامة'], ['Khalil Gibran', 'جبران خليل جبران'],
      ['poetry'], ['lb'], 'classic', { sad: 0.9, hope: 0.8, love: 0.6, dream: 0.6, lonely: 0.4 },
      ["De brefs textes en prose poétique où la peine et la joie marchent côte à côte.",
       'Brief prose-poem pieces where sorrow and joy walk side by side.',
       'نصوص قصيرة بنثر شعري يسير فيها الحزن والفرح جنبًا إلى جنب.'],
      ['Une larme qui sèche, un sourire qui reste.', 'A tear drying, a smile staying.', 'دمعة تجف وابتسامة تبقى.'],
      ['gibran', 'jibran', 'gebran', 'kahlil']),

    mk('cheval-seul', ["Pourquoi as-tu laissé le cheval seul ?", 'Why Did You Leave the Horse Alone?', 'لماذا تركت الحصان وحيدًا'], ['Mahmoud Darwich', 'محمود درويش'],
      ['poetry'], ['ps'], 'modern', { homesick: 1, sad: 0.8, nostalgia: 0.8, lonely: 0.7, night: 0.4 },
      ["Un recueil où le poète parle de la maison, de l'enfance et de l'exil, avec une tendresse qui serre la gorge.",
       'A collection where the poet speaks of home, childhood and exile, with a tenderness that tightens the throat.',
       'ديوان يتحدث فيه الشاعر عن البيت والطفولة والمنفى، بحنان يعقد الحلق.'],
      ['Un cheval, une maison vide, et une question qui reste suspendue.', 'A horse, an empty house, and a question left hanging.', 'حصان وبيت فارغ وسؤال يبقى معلّقًا.'],
      ['darwish', 'darwich']),

    mk('aime-reste', ["Je t'aime, je t'aime, et le reste viendra", 'I Love You, I Love You, and the Rest Is Coming', 'أحبك أحبك والبقية تأتي'], ['Nizar Qabbani', 'نزار قباني'],
      ['poetry'], ['sy'], 'modern', { love: 1, joy: 0.5, dream: 0.5, sad: 0.3 },
      ["Des vers d'amour directs et lumineux, dans la langue claire et musicale de Qabbani.",
       "Direct, luminous love poems in Qabbani's clear, musical language.",
       'قصائد حب مباشرة ومشرقة بلغة قباني الصافية الموسيقية.'],
      ['Un café partagé, un nom murmuré, un cœur qui accélère.', 'A shared coffee, a whispered name, a heart speeding up.', 'قهوة مشتركة واسم يُهمَس وقلب يتسارع.'],
      ['qabbani', 'kabbani', 'nizar']),

    mk('mutanabbi', ["Le Divan d'al-Mutanabbi", 'The Diwan of al-Mutanabbi', 'ديوان المتنبي'], ['Al-Mutanabbi', 'أبو الطيب المتنبي'],
      ['poetry'], ['iq'], 'heritage', { anger: 0.8, hope: 0.7, dream: 0.5, curious: 0.4, lost: 0.4 },
      ["Orgueil, ambition et défi en vers de feu : le grand poète arabe du Xᵉ siècle, pour les jours où l'on veut se redresser.",
       'Pride, ambition and defiance in blazing verse: the great tenth-century Arab poet, for days when you want to stand tall.',
       'كبرياء وطموح وتحدٍّ في شعر ملتهب: شاعر العربية الأكبر في القرن العاشر، لأيام تريد فيها أن تنتصب قامتك.'],
      ['Un cavalier, un désert, un vers qui refuse de plier.', 'A rider, a desert, a verse that refuses to bend.', 'فارس وصحراء وبيت شعر يأبى الانحناء.'],
      ['mutanabbi', 'mutanabi', 'moutanabbi']),

    mk('epitre-pardon', ["L'Épître du pardon", 'Epistle of Forgiveness', 'رسالة الغفران'], ['Abou al-Ala al-Maarri', 'أبو العلاء المعري'],
      ['essay', 'fable'], ['sy'], 'heritage', { curious: 1, dream: 0.7, joy: 0.3, lost: 0.3 },
      ["Un voyage imaginaire dans l'au-delà, plein d'ironie et de poètes retrouvés : une aventure d'idées du XIᵉ siècle.",
       'An imaginary trip through the afterlife, full of irony and poets met again: an eleventh-century adventure of ideas.',
       'رحلة متخيَّلة في العالم الآخر، مليئة بالسخرية وبشعراء يلتقيهم الكاتب: مغامرة أفكار من القرن الحادي عشر.'],
      ['Un paradis qui ressemble à une bibliothèque en fête.', 'A paradise that looks like a library throwing a party.', 'جنة تشبه مكتبة تحتفل.'],
      ['maarri', 'maari', 'macarri']),

    mk('kalila-dimna', ['Kalila et Dimna', 'Kalila and Dimna', 'كليلة ودمنة'], ["Ibn al-Muqaffa'", 'ابن المقفع'],
      ['fable', 'stories'], [], 'heritage', { curious: 0.9, cozy: 0.6, hope: 0.5, dream: 0.5, joy: 0.4 },
      ["Des fables d'animaux qui parlent de pouvoir, d'amitié et de ruse : courtes, malicieuses, parfaites à lire à voix haute.",
       'Animal fables about power, friendship and cunning: short, mischievous, perfect to read aloud.',
       'حكايات حيوانات عن السلطة والصداقة والمكر: قصيرة وماكرة ومناسبة جدًا للقراءة بصوت عالٍ.'],
      ["Un lion, un chacal, et une leçon cachée dans la conversation.", 'A lion, a jackal, and a lesson hiding inside the conversation.', 'أسد وابن آوى ودرس يختبئ في الحديث.'],
      ['muqaffa', 'moqaffa']),

    mk('avares', ['Les Avares', 'The Misers', 'البخلاء'], ['Al-Jahiz', 'الجاحظ'],
      ['essay', 'stories'], ['iq'], 'heritage', { joy: 1, curious: 0.7, cozy: 0.4 },
      ["Des anecdotes pleines d'humour sur les avares de Bassora : un rire vieux de mille ans, toujours aussi vif.",
       'Humorous anecdotes about the misers of Basra: laughter a thousand years old, still sharp.',
       'نوادر ساخرة عن بخلاء البصرة: ضحك عمره ألف عام ما زال حيًّا.'],
      ['Un festin refusé avec un luxe de justifications.', 'A feast refused with a luxury of excuses.', 'وليمة تُرفض بكثير من المبررات.'],
      ['jahiz', 'jahez', 'jahidh']),

    mk('hayy-yaqdhan', ['Hayy ben Yaqdhan', 'Hayy ibn Yaqzan', 'حي بن يقظان'], ['Ibn Tufayl', 'ابن طفيل'],
      ['philosophy', 'novel'], ['andalus'], 'heritage', { curious: 1, dream: 0.9, lonely: 0.7, lost: 0.5, hope: 0.4, focus: 0.4 },
      ["Un homme grandit seul sur une île et découvre le monde par la seule raison : un conte philosophique pour les esprits solitaires et curieux.",
       'A man grows up alone on an island and discovers the world through reason alone: a philosophical tale for solitary, curious minds.',
       'إنسان ينشأ وحيدًا في جزيرة ويكتشف العالم بعقله وحده: حكاية فلسفية للعقول المنفردة الفضولية.'],
      ["Une île, le bruit des vagues, et une question qui grandit.", 'An island, the sound of waves, and a question growing.', 'جزيرة وصوت أمواج وسؤال يكبر.'],
      ['tufayl', 'tufail', 'toufayl']),

    mk('erreur-delivrance', ['Erreur et délivrance', 'Deliverance from Error', 'المنقذ من الضلال'], ['Al-Ghazali', 'أبو حامد الغزالي'],
      ['memoir', 'philosophy'], [], 'heritage', { lost: 1, hope: 0.8, curious: 0.7, sad: 0.6, overwhelmed: 0.4, focus: 0.4 },
      ["Le récit d'une crise de doute et de la façon d'en sortir : un témoignage intérieur pour qui cherche un sens.",
       'The story of a crisis of doubt and the way out of it: an inner testimony for anyone searching for meaning.',
       'حكاية أزمة شكٍّ وطريق الخروج منها: شهادة داخلية لمن يبحث عن معنى.'],
      ['Le doute comme une longue nuit, puis une lueur.', 'Doubt like a long night, then a glimmer.', 'الشك كليلة طويلة، ثم بصيص.'],
      ['ghazali', 'ghazzali']),

    mk('interprete-desirs', ["L'Interprète des désirs", 'The Interpreter of Desires', 'ترجمان الأشواق'], ['Ibn Arabi', 'ابن عربي'],
      ['poetry'], ['andalus'], 'heritage', { love: 1, dream: 0.9, night: 0.5, curious: 0.4 },
      ["Des poèmes d'amour mystique d'une grande douceur, où la beauté d'un visage ouvre sur plus grand que lui.",
       'Mystic love poems of great gentleness, where the beauty of a face opens onto something larger.',
       'قصائد حب صوفي رقيقة، يفتح فيها جمال وجه على ما هو أوسع منه.'],
      ['Une colombe, un soir, un nom dit tout bas.', 'A dove, an evening, a name said softly.', 'حمامة ومساء واسم يُنطق بصوت خافت.'],
      ['arabi']),

    mk('oiseau-orient', ["L'Oiseau d'Orient", 'A Bird from the East', 'عصفور من الشرق'], ['Tawfiq al-Hakim', 'توفيق الحكيم'],
      ['novel'], ['eg'], 'classic', { lost: 0.8, lonely: 0.8, homesick: 0.7, love: 0.6, curious: 0.6 },
      ["Un jeune Égyptien à Paris se heurte à une autre manière de vivre et d'aimer : le roman du dépaysement.",
       'A young Egyptian in Paris meets a different way of living and loving: a novel of dislocation.',
       'شاب مصري في باريس يصطدم بطريقة أخرى في العيش والحب: رواية الاغتراب.'],
      ['Un café parisien, un étranger qui observe.', 'A Paris café, a stranger observing.', 'مقهى في باريس وغريب يراقب.'],
      ['hakim', 'hakeem']),

    mk('livre-jours', ['Le Livre des jours', 'The Days', 'الأيام'], ['Taha Hussein', 'طه حسين'],
      ['memoir'], ['eg'], 'classic', { nostalgia: 1, hope: 0.9, curious: 0.6, cozy: 0.4, lonely: 0.4 },
      ["L'enfance d'un garçon aveugle dans un village d'Égypte et sa soif d'apprendre : un récit de courage tranquille.",
       'The childhood of a blind boy in an Egyptian village and his thirst to learn: a story of quiet courage.',
       'طفولة صبي كفيف في قرية مصرية وتعطّشه إلى التعلم: حكاية شجاعة هادئة.'],
      ['Un matin de village, des voix qui récitent, et la curiosité qui avance.', 'A village morning, voices reciting, and curiosity moving forward.', 'صباح في قرية، وأصوات تتلو، وفضول يتقدم.'],
      ['hussein', 'hussain', 'husayn']),

    mk('lampe-oum-hachem', ["La Lampe d'Oum Hachem", "The Saint's Lamp", 'قنديل أم هاشم'], ['Yahya Haqqi', 'يحيى حقي'],
      ['novel'], ['eg'], 'classic', { lost: 0.8, curious: 0.7, homesick: 0.6, hope: 0.6, dream: 0.5 },
      ["Un jeune médecin revient d'Europe et doit réconcilier ce qu'il a appris avec la foi de son quartier : un court roman sur la vie entre deux mondes.",
       'A young doctor comes home from Europe and has to reconcile what he learned with the faith of his neighbourhood: a short novel about living between two worlds.',
       'طبيب شاب يعود من أوروبا ويحاول التوفيق بين ما تعلّمه وإيمان حيّه: رواية قصيرة عن العيش بين عالمين.'],
      ["Une lampe à huile, un quartier, un homme entre deux lumières.", 'An oil lamp, a neighbourhood, a man between two lights.', 'قنديل زيت وحيّ ورجل بين نورين.'],
      ['haqqi', 'haqi']),

    mk('porte-soleil', ['La Porte du soleil', 'Gate of the Sun', 'باب الشمس'], ['Elias Khoury', 'إلياس خوري'],
      ['novel'], ['ps', 'lb'], 'modern', { homesick: 1, sad: 0.8, nostalgia: 0.8, love: 0.6, lonely: 0.5 },
      ["Au chevet d'un homme dans le coma, un médecin recueille des histoires d'exil et d'amour : une grande fresque de la mémoire palestinienne.",
       'At the bedside of a man in a coma, a doctor gathers stories of exile and love: a great fresco of Palestinian memory.',
       'عند سرير رجل في غيبوبة، يجمع طبيب حكايات المنفى والحب: لوحة كبرى للذاكرة الفلسطينية.'],
      ["Une voix qui raconte pour garder quelqu'un en vie.", 'A voice telling stories to keep someone alive.', 'صوت يروي ليُبقي أحدهم على قيد الحياة.'],
      ['khoury', 'khouri']),

    mk('trilogie-grenade', ['Trilogie de Grenade', 'Granada Trilogy', 'ثلاثية غرناطة'], ['Radwa Ashour', 'رضوى عاشور'],
      ['novel'], ['eg', 'andalus'], 'modern', { homesick: 0.8, nostalgia: 0.8, sad: 0.7, hope: 0.6, love: 0.5, lost: 0.4 },
      ["La chute de Grenade vue par une famille sur plusieurs générations : une saga de perte, de résistance et de tendresse.",
       'The fall of Granada seen through one family across generations: a saga of loss, resistance and tenderness.',
       'سقوط غرناطة كما تراه عائلة عبر أجيال: ملحمة فقد ومقاومة وحنان.'],
      ['Une maison, des générations, une patience qui résiste.', 'A house, generations, patience that resists.', 'بيت وأجيال وصبر يقاوم.'],
      ['ashour', 'achour']),

    mk('immeuble-yacoubian', ["L'Immeuble Yacoubian", 'The Yacoubian Building', 'عمارة يعقوبيان'], ['Alaa Al Aswany', 'علاء الأسواني'],
      ['novel'], ['eg'], 'modern', { curious: 0.8, anger: 0.6, love: 0.5, lost: 0.5, overwhelmed: 0.4 },
      ["Les habitants d'un immeuble du centre du Caire, du toit aux caves : une comédie sociale vive et sans naïveté.",
       'The residents of a downtown Cairo building, from rooftop to basement: a lively, clear-eyed social comedy.',
       'سكان عمارة في وسط القاهرة، من السطح إلى القبو: كوميديا اجتماعية حيّة وبلا أوهام.'],
      ['Un vieil ascenseur, mille vies empilées étage par étage.', 'An old elevator, a thousand lives stacked floor by floor.', 'مصعد قديم وآلاف الحيوات متراكمة طابقًا فوق طابق.'],
      ['aswany', 'aswani', 'alaa']),

    mk('dames-lune', ['Les Dames de la lune', 'Celestial Bodies', 'سيدات القمر'], ['Jokha Alharthi', 'جوخة الحارثي'],
      ['novel'], ['om'], 'modern', { nostalgia: 0.9, love: 0.7, curious: 0.6, sad: 0.5, cozy: 0.4 },
      ["Trois sœurs et leur village d'Oman, entre traditions et changement : un roman de mémoire et de liberté.",
       'Three sisters and their Omani village between tradition and change: a novel of memory and freedom.',
       'ثلاث أخوات وقريتهن العمانية بين التقاليد والتغيير: رواية عن الذاكرة والحرية.'],
      ['Un village, la chaleur, et des histoires qui voyagent de maison en maison.', 'A village, the heat, and stories travelling from house to house.', 'قرية وحرّ وحكايات تنتقل من بيت إلى بيت.'],
      ['alharthi', 'harthi', 'jokha']),

    mk('azazel', ['Azazel', 'Azazeel', 'عزازيل'], ['Youssef Ziedan', 'يوسف زيدان'],
      ['novel'], ['eg'], 'modern', { curious: 1, night: 0.8, lost: 0.7, dream: 0.6, love: 0.4 },
      ["Les carnets d'un moine du Vᵉ siècle, entre foi, doute et désir : un roman historique qui se lit comme une confession.",
       'The notebooks of a fifth-century monk caught between faith, doubt and desire: a historical novel that reads like a confession.',
       'مخطوطات راهب من القرن الخامس بين الإيمان والشك والرغبة: رواية تاريخية تُقرأ كاعتراف.'],
      ['Une bougie, un vieux parchemin, une voix qui doute tout bas.', 'A candle, an old parchment, a voice doubting in a whisper.', 'شمعة وورق قديم وصوت يشكّ همسًا.'],
      ['ziedan', 'zidane']),

    mk('tige-bambou', ['La Tige de bambou', 'The Bamboo Stalk', 'ساق البامبو'], ['Saud Alsanousi', 'سعود السنعوسي'],
      ['novel'], ['kw'], 'modern', { homesick: 1, lost: 0.9, lonely: 0.6, sad: 0.5, hope: 0.4 },
      ["Un jeune homme entre les Philippines et le Koweït cherche le monde auquel il appartient : un roman sur l'identité et les racines.",
       'A young man between the Philippines and Kuwait searches for the world he belongs to: a novel about identity and roots.',
       'شاب بين الفلبين والكويت يبحث عن العالم الذي ينتمي إليه: رواية عن الهوية والجذور.'],
      ['Deux pays, deux noms, un seul cœur qui cherche sa place.', 'Two countries, two names, one heart looking for its place.', 'بلدان واسمان وقلب واحد يبحث عن مكانه.'],
      ['sanousi', 'senoussi', 'alsanousi']),

    mk('le-barrage', ['Le Barrage', 'The Dam', 'السد'], ['Mahmoud Messaadi', 'محمود المسعدي'],
      ['novel', 'philosophy'], ['tn'], 'classic', { lost: 0.8, lonely: 0.6, curious: 0.7, dream: 0.6, night: 0.5, sad: 0.4 },
      ["Un texte poétique et dense, classique de la littérature tunisienne, sur la volonté humaine face au destin.",
       'A dense, poetic classic of Tunisian literature about human will facing fate.',
       'نص شعري كثيف من كلاسيكيات الأدب التونسي عن الإرادة الإنسانية في مواجهة القدر.'],
      ['Un fleuve capricieux, un désert qui attend.', 'A capricious river, a desert waiting.', 'نهر متقلب وصحراء تنتظر.'],
      ['messaadi', 'masaadi', 'mesaadi', 'masadi']),

    mk('chants-vie', ['Chants de la vie', 'Songs of Life', 'أغاني الحياة'], ['Aboul-Qacem Chebbi', 'أبو القاسم الشابي'],
      ['poetry'], ['tn'], 'classic', { hope: 1, dream: 0.8, sad: 0.5, joy: 0.5, lost: 0.4 },
      ["Les poèmes de Chebbi, poète tunisien mort à 25 ans, où l'espoir et la vie reviennent comme un refrain : pour se relever.",
       'Poems by Chebbi, the Tunisian poet who died at 25, where hope and life return like a refrain: for getting back up.',
       'قصائد الشابي، الشاعر التونسي الذي رحل في الخامسة والعشرين، يعود فيها الأمل والحياة كلازمة: لتنهض من جديد.'],
      ['Un matin qui se lève, un cœur qui décide de recommencer.', 'A morning rising, a heart deciding to start again.', 'صباح يطلع وقلب يقرر أن يبدأ من جديد.'],
      ['chebbi', 'shabbi', 'chabbi', 'echebbi']),

    mk('italien', ["L'Italien", 'The Italian', 'الطلياني'], ['Chokri Mabkhout', 'شكري المبخوت'],
      ['novel'], ['tn'], 'modern', { nostalgia: 0.8, curious: 0.7, love: 0.6, lost: 0.5, anger: 0.4, sad: 0.4 },
      ["Un jeune homme de Tunis, ses années d'université, ses amours et ses idées : un roman sur une génération tunisienne.",
       'A young man in Tunis, his university years, loves and ideas: a novel about a Tunisian generation.',
       'شاب من تونس وسنوات الجامعة والحب والأفكار: رواية عن جيل تونسي.'],
      ['Les rues de Tunis, un café, des idées qui s\'enflamment.', 'Tunis streets, a café, ideas catching fire.', 'شوارع تونس ومقهى وأفكار تشتعل.'],
      ['mabkhout', 'mabkhut']),

    mk('tour-bars', ['Un tour des bars de la Méditerranée', 'A Tour of the Mediterranean Taverns', 'جولة بين حانات البحر الأبيض المتوسط'], ['Ali Douagi', 'علي الدوعاجي'],
      ['stories'], ['tn'], 'classic', { joy: 0.8, curious: 0.8, nostalgia: 0.6, cozy: 0.5 },
      ["Des récits tunisiens pleins de verve sur la vie de bohème : un humour vieux de près d'un siècle, resté vif.",
       'Tunisian stories full of verve about bohemian life: humour almost a century old, still lively.',
       'حكايات تونسية مفعمة بالحيوية عن حياة البوهيميين: فكاهة عمرها قرابة قرن وما زالت نابضة.'],
      ['Une table de café et des histoires qui s\'allongent avec la nuit.', 'A café table and stories lengthening with the night.', 'طاولة مقهى وحكايات تطول مع الليل.'],
      ['douagi', 'dougui', 'duaji']),

    mk('voyages-battuta', ["Les Voyages d'Ibn Battûta", 'The Travels of Ibn Battuta', 'رحلة ابن بطوطة'], ['Ibn Battûta', 'ابن بطوطة'],
      ['travel'], ['ma'], 'heritage', { curious: 1, dream: 0.8, joy: 0.6, hope: 0.5, homesick: 0.4 },
      ["Vingt-neuf ans de route, du Maroc à la Chine : le grand récit de voyage du XIVᵉ siècle, pour qui rêve d'ailleurs.",
       'Twenty-nine years on the road, from Morocco to China: the great fourteenth-century travel account, for anyone dreaming of elsewhere.',
       'تسعة وعشرون عامًا على الطريق، من المغرب إلى الصين: أعظم كتب الرحلات في القرن الرابع عشر، لمن يحلم بمكان آخر.'],
      ["Une caravane, un port, et l'horizon qui recule.", 'A caravan, a harbour, and a horizon that keeps backing away.', 'قافلة وميناء وأفق يبتعد.'],
      ['battuta', 'battouta', 'batouta', 'battutah']),

    mk('larmes', ['Les Larmes', 'Tears', 'العبرات'], ['Mustafa Loutfi al-Manfalouti', 'مصطفى لطفي المنفلوطي'],
      ['stories'], ['eg'], 'classic', { sad: 1, love: 0.7, lonely: 0.6, nostalgia: 0.5 },
      ["De courts récits sentimentaux à la prose ciselée, pour pleurer un peu et sentir beaucoup.",
       'Short sentimental tales in polished prose, for crying a little and feeling a lot.',
       'قصص قصيرة عاطفية بنثر مصقول، لتبكي قليلًا وتشعر كثيرًا.'],
      ['Un mouchoir, une lettre, un soir de pluie.', 'A handkerchief, a letter, a rainy evening.', 'منديل ورسالة ومساء ماطر.'],
      ['manfaluti', 'manfalouti', 'manfaluti']),

    mk('ne-sois-pas-triste', ['Ne sois pas triste', "Don't Be Sad", 'لا تحزن'], ['Aaidh al-Qarni', 'عائض القرني'],
      ['selfhelp'], ['sa'], 'modern', { sad: 1, hope: 1, overwhelmed: 0.7, lost: 0.6, lonely: 0.5 },
      ["Un guide de réconfort d'inspiration religieuse, en courts chapitres, pour les jours de peine et d'inquiétude.",
       'A short-chapter guide to comfort, rooted in faith, for days of grief and worry.',
       'دليل للسلوى بفصول قصيرة وبروح إيمانية، لأيام الحزن والقلق.'],
      ["Une main sur l'épaule, une page pour respirer.", 'A hand on your shoulder, a page to breathe.', 'يد على الكتف وصفحة تتنفس معها.'],
      ['qarni', 'karni']),

    mk('oreiller-vide', ["L'Oreiller vide", 'The Empty Pillow', 'الوسادة الخالية'], ['Ihsan Abdel Quddous', 'إحسان عبد القدوس'],
      ['novel'], ['eg'], 'classic', { love: 1, sad: 0.8, nostalgia: 0.7, lonely: 0.5 },
      ["Un premier amour manqué qui laisse une trace, raconté avec simplicité : tendre et doux-amer.",
       'A missed first love that leaves a mark, told with simplicity: tender and bittersweet.',
       'حب أول فائت يترك أثرًا، يُروى ببساطة: حنون وفيه مرارة حلوة.'],
      ['Un souvenir tendre, une place vide à côté de soi.', 'A tender memory, an empty place beside you.', 'ذكرى حنونة ومكان خالٍ بجانبك.'],
      ['quddous', 'quddus', 'kaddous', 'abdelquddous']),

    mk('pessoptimiste', ['Le Pessoptimiste', 'The Pessoptimist', 'المتشائل'], ['Émile Habibi', 'إميل حبيبي'],
      ['novel'], ['ps'], 'modern', { curious: 0.8, lost: 0.6, joy: 0.5, sad: 0.5, anger: 0.5 },
      ["Un antihéros palestinien, à la fois pessimiste et optimiste, raconte son histoire avec un humour noir et tendre.",
       'A Palestinian antihero, both pessimist and optimist, tells his story with dark and tender humour.',
       'بطل فلسطيني ضد-بطولي، متشائم ومتفائل في آن، يروي حكايته بسخرية سوداء حنونة.'],
      ['Un rire qui sert de bouclier.', 'Laughter used as a shield.', 'ضحكة تُستعمل درعًا.'],
      ['habibi', 'habibie']),

    mk('saignement-pierre', ['Le Saignement de la pierre', 'Bleeding of the Stone', 'نزيف الحجر'], ['Ibrahim al-Koni', 'إبراهيم الكوني'],
      ['novel', 'fable'], ['ly'], 'modern', { lonely: 0.9, lost: 0.7, dream: 0.7, curious: 0.6, night: 0.5 },
      ["Un Touareg et un animal sauvage dans le Sahara : une fable âpre sur la nature et ce que l'on lui doit.",
       'A Tuareg man and a wild animal in the Sahara: a harsh fable about nature and what we owe it.',
       'رجل من الطوارق وحيوان بريّ في الصحراء: حكاية قاسية عن الطبيعة وما ندين لها به.'],
      ["Du sable à perte de vue et un silence qui parle.", 'Sand to the horizon and a silence that speaks.', 'رمل حتى الأفق وصمت يتكلم.'],
      ['koni', 'kouni']),

    mk('pain-nu', ['Le Pain nu', 'For Bread Alone', 'الخبز الحافي'], ['Mohamed Choukri', 'محمد شكري'],
      ['memoir'], ['ma'], 'modern', { lost: 0.9, anger: 0.8, lonely: 0.7, sad: 0.6, hope: 0.3 },
      ["L'enfance et la jeunesse d'un garçon pauvre de Tanger, racontées sans fard : un récit rugueux et lucide.",
       'The childhood and youth of a poor boy in Tangier, told without varnish: a rough, lucid memoir.',
       'طفولة وشباب صبي فقير في طنجة، يُرويان بلا تجميل: سيرة خشنة وصافية البصيرة.'],
      ['Une ville de port, la faim, et une obstination à survivre.', 'A port city, hunger, and a stubbornness to survive.', 'مدينة ميناء وجوع وإصرار على النجاة.'],
      ['choukri', 'shukri', 'shoukri']),

    mk('frankenstein-bagdad', ['Frankenstein à Bagdad', 'Frankenstein in Baghdad', 'فرانكشتاين في بغداد'], ['Ahmed Saadawi', 'أحمد سعداوي'],
      ['novel'], ['iq'], 'modern', { anger: 0.8, curious: 0.8, night: 0.7, lost: 0.6, overwhelmed: 0.5 },
      ["Dans Bagdad en guerre, un chiffonnier assemble un corps à partir de restes : une fable noire sur la violence et la mémoire.",
       'In wartime Baghdad, a scavenger assembles a body from scraps: a dark fable about violence and memory.',
       'في بغداد الحرب، يجمع بائع خردة جسدًا من بقايا: حكاية سوداء عن العنف والذاكرة.'],
      ['Une ville aux nerfs à vif, une silhouette qui rôde la nuit.', 'A city on edge, a figure prowling the night.', 'مدينة مشدودة الأعصاب وطيف يجول في الليل.'],
      ['saadawi']),

    mk('chant-pluie', ['Le Chant de la pluie', 'Rain Song', 'أنشودة المطر'], ['Badr Shakir al-Sayyab', 'بدر شاكر السياب'],
      ['poetry'], ['iq'], 'classic', { rain: 1, homesick: 0.9, nostalgia: 0.8, sad: 0.7, lonely: 0.5, hope: 0.4 },
      ["Le poème de la pluie et de l'exil, signé d'un des pionniers du vers libre arabe : pour les jours de ciel bas et de pays lointain.",
       'The poem of rain and exile by one of the pioneers of modern Arabic free verse: for low-sky days and faraway homelands.',
       'قصيدة المطر والغربة لأحد رواد الشعر العربي الحر: لأيام السماء المنخفضة والأوطان البعيدة.'],
      ['Des gouttes sur une vitre et un pays loin derrière.', 'Drops on a window and a homeland far behind.', 'قطرات على زجاج النافذة ووطن بعيد خلفها.'],
      ['sayyab', 'sayab', 'sayyaab'])
  ];

  /* meta on the older books */
  for (const b of BOOKS) {
    const meta = BOOK_META[b.id];
    if (meta) Object.assign(b, meta);
    const fix = BOOK_TITLE_FIX[b.id];
    if (fix) Object.assign(b.t, fix);
    if (!b.g) b.g = [];
    if (!b.c) b.c = [];
  }
  for (const b of LIST) BOOKS.push(b);
})();

/* Tracks.  t = title, a = artist/composer, type: 'i' instrumental | 'v' vocal,
   tempo: 'slow' | 'mid' | 'up', m = mood weights, q (optional) = custom search text.
   Playback is a YouTube / Spotify SEARCH link, so nothing can be "broken". */
const TRACKS = [
  { id: 'satie', t: 'Gymnopédie n° 1', a: 'Erik Satie', type: 'i', tempo: 'slow',
    m: { night: 1, nostalgia: 0.8, curious: 0.7, rain: 0.6, overwhelmed: 0.6, sad: 0.5 } },
  { id: 'debussy', t: 'Clair de lune', a: 'Claude Debussy', type: 'i', tempo: 'slow',
    m: { night: 1, dream: 0.9, nostalgia: 0.7, love: 0.6 } },
  { id: 'nuvole', t: 'Nuvole Bianche', a: 'Ludovico Einaudi', type: 'i', tempo: 'slow',
    m: { curious: 0.8, nostalgia: 0.8, rain: 0.7, hope: 0.5 } },
  { id: 'experience', t: 'Experience', a: 'Ludovico Einaudi', type: 'i', tempo: 'mid',
    m: { hope: 1, focus: 0.8, joy: 0.5, dream: 0.4 } },
  { id: 'weightless', t: 'Weightless', a: 'Marconi Union', type: 'i', tempo: 'slow',
    m: { overwhelmed: 1, night: 0.7, curious: 0.6 } },
  { id: 'part', t: 'Spiegel im Spiegel', a: 'Arvo Pärt', type: 'i', tempo: 'slow',
    m: { lonely: 1, sad: 0.8, lost: 0.8, curious: 0.6 } },
  { id: 'richter', t: 'On the Nature of Daylight', a: 'Max Richter', type: 'i', tempo: 'slow',
    m: { sad: 1, lonely: 0.8, nostalgia: 0.7, lost: 0.4 } },
  { id: 'tiersen', t: "Comptine d'un autre été : L'après-midi", a: 'Yann Tiersen', type: 'i', tempo: 'mid',
    m: { nostalgia: 1, cozy: 0.7, rain: 0.6, joy: 0.4, curious: 0.4 } },
  { id: 'yiruma', t: 'River Flows in You', a: 'Yiruma', type: 'i', tempo: 'slow',
    m: { love: 1, rain: 0.7, nostalgia: 0.6 } },
  { id: 'bach-prelude', t: 'Prélude en do majeur, BWV 846', a: 'J.-S. Bach', type: 'i', tempo: 'mid',
    m: { focus: 1, curious: 0.8, hope: 0.3 } },
  { id: 'goldberg', t: 'Variations Goldberg : Aria', a: 'J.-S. Bach (Glenn Gould)', type: 'i', tempo: 'slow',
    m: { night: 1, curious: 0.8, cozy: 0.6, overwhelmed: 0.5 }, q: 'Glenn Gould Goldberg Variations Aria' },
  { id: 'bach-cello', t: 'Suite pour violoncelle n° 1 : Prélude', a: 'J.-S. Bach (Yo-Yo Ma)', type: 'i', tempo: 'mid',
    m: { focus: 0.9, hope: 0.7, cozy: 0.6, curious: 0.5 }, q: 'Yo-Yo Ma Bach Cello Suite No. 1 Prelude' },
  { id: 'evans', t: 'Peace Piece', a: 'Bill Evans', type: 'i', tempo: 'slow',
    m: { overwhelmed: 0.9, night: 0.8, curious: 0.7 } },
  { id: 'miles', t: 'Blue in Green', a: 'Miles Davis', type: 'i', tempo: 'slow',
    m: { night: 1, lonely: 0.8, rain: 0.8, sad: 0.7 } },
  { id: 'chopin', t: 'Nocturne op. 9 n° 2', a: 'Frédéric Chopin', type: 'i', tempo: 'slow',
    m: { night: 1, love: 0.8, nostalgia: 0.8 } },
  { id: 'moonlight', t: 'Sonate n° 14 « Clair de lune » : Adagio', a: 'Ludwig van Beethoven', type: 'i', tempo: 'slow',
    m: { sad: 1, lonely: 0.8, night: 0.8 }, q: 'Beethoven Moonlight Sonata first movement' },
  { id: 'vivaldi', t: "L'Hiver : Largo", a: 'Antonio Vivaldi', type: 'i', tempo: 'slow',
    m: { cozy: 1, rain: 0.8, curious: 0.5 }, q: 'Vivaldi Winter Largo Four Seasons' },
  { id: 'sakamoto', t: 'Energy Flow', a: 'Ryuichi Sakamoto', type: 'i', tempo: 'slow',
    m: { overwhelmed: 0.9, rain: 0.6, night: 0.6, curious: 0.6 } },
  { id: 'hisaishi', t: "One Summer's Day", a: 'Joe Hisaishi', type: 'i', tempo: 'mid',
    m: { dream: 1, nostalgia: 0.9, joy: 0.6 } },
  { id: 'zimmer', t: 'Time', a: 'Hans Zimmer', type: 'i', tempo: 'mid',
    m: { dream: 0.9, focus: 0.8, lost: 0.6, hope: 0.6 } },
  { id: 'frahm', t: 'Says', a: 'Nils Frahm', type: 'i', tempo: 'mid',
    m: { focus: 0.9, dream: 0.7, hope: 0.6 } },
  { id: 'eno', t: 'Music for Airports 1/1', a: 'Brian Eno', type: 'i', tempo: 'slow',
    m: { overwhelmed: 0.9, focus: 0.7, curious: 0.7 } },
  { id: 'brahem', t: 'Le Pas du chat noir', a: { fr: 'Anouar Brahem', ar: 'أنور براهم' }, type: 'i', tempo: 'slow',
    m: { homesick: 1, night: 0.8, nostalgia: 0.8, curious: 0.5 }, q: 'Anouar Brahem Le pas du chat noir' },
  { id: 'fairuz', t: { fr: 'Nassam Alayna El Hawa', ar: 'نسّم علينا الهوا' }, a: { fr: 'Fairuz', ar: 'فيروز' },
    type: 'v', tempo: 'mid', m: { joy: 0.9, nostalgia: 0.8, hope: 0.7, homesick: 0.6, cozy: 0.4 },
    q: 'Fairuz Nassam Alayna El Hawa نسم علينا الهوا' },
  { id: 'oum', t: { fr: 'Enta Omri', ar: 'أنت عمري' }, a: { fr: 'Oum Kalthoum', ar: 'أم كلثوم' },
    type: 'v', tempo: 'slow', m: { love: 1, nostalgia: 0.8, night: 0.8 },
    q: 'Oum Kalthoum Enta Omri أنت عمري' },
  { id: 'brel', t: 'Ne me quitte pas', a: 'Jacques Brel', type: 'v', tempo: 'slow',
    m: { sad: 1, love: 0.8, lonely: 0.6 } },
  { id: 'barbara', t: 'Dis, quand reviendras-tu ?', a: 'Barbara', type: 'v', tempo: 'slow',
    m: { nostalgia: 0.8, love: 0.8, lonely: 0.8, homesick: 0.5 } },
  { id: 'drake', t: 'Pink Moon', a: 'Nick Drake', type: 'v', tempo: 'slow',
    m: { rain: 0.8, lonely: 0.8, night: 0.8, curious: 0.5 } },
  { id: 'boniver', t: 'Holocene', a: 'Bon Iver', type: 'v', tempo: 'slow',
    m: { lost: 0.9, curious: 0.7, hope: 0.6, nostalgia: 0.4 } },
  { id: 'billie', t: "when the party's over", a: 'Billie Eilish', type: 'v', tempo: 'slow',
    m: { sad: 0.9, night: 0.9, lonely: 0.8 } },
  { id: 'fleetwood', t: 'Dreams', a: 'Fleetwood Mac', type: 'v', tempo: 'mid',
    m: { lost: 0.7, hope: 0.7, dream: 0.7, rain: 0.5 } },
  { id: 'armstrong', t: 'What a Wonderful World', a: 'Louis Armstrong', type: 'v', tempo: 'slow',
    m: { hope: 0.8, joy: 0.8, cozy: 0.6, curious: 0.6 } },
  { id: 'beatles', t: 'Here Comes the Sun', a: 'The Beatles', type: 'v', tempo: 'up',
    m: { hope: 1, joy: 0.9 } },
  { id: 'nina', t: 'I Wish I Knew How It Would Feel to Be Free', a: 'Nina Simone', type: 'v', tempo: 'mid',
    m: { hope: 0.9, anger: 0.8, joy: 0.5 } },
  { id: 'emel', t: { fr: 'Kelmti Horra', ar: 'كلمتي حرة' }, a: { fr: 'Emel Mathlouthi', ar: 'أمل مثلوثي' },
    type: 'v', tempo: 'mid', m: { anger: 1, hope: 0.8, focus: 0.4 }, q: 'Emel Mathlouthi Kelmti Horra كلمتي حرة' },
  { id: 'cesaria', t: 'Sodade', a: { fr: 'Cesária Évora', ar: 'سيزاريا إيفورا' }, type: 'v', tempo: 'slow',
    m: { homesick: 1, nostalgia: 0.9, sad: 0.7 } },
  { id: 'norah', t: "Don't Know Why", a: 'Norah Jones', type: 'v', tempo: 'slow',
    m: { rain: 1, cozy: 0.8, love: 0.6, curious: 0.5 } },
  { id: 'chet', t: 'I Fall in Love Too Easily', a: 'Chet Baker', type: 'v', tempo: 'slow',
    m: { love: 0.9, night: 0.9, sad: 0.6 } },
  { id: 'radiohead', t: 'Weird Fishes / Arpeggi', a: 'Radiohead', type: 'v', tempo: 'mid',
    m: { lost: 0.9, dream: 0.8, anger: 0.3 } },
  { id: 'withers', t: 'Lovely Day', a: 'Bill Withers', type: 'v', tempo: 'up',
    m: { joy: 1, hope: 0.8 } },
  { id: 'dalida', t: { fr: 'Salma Ya Salama', ar: 'سلمى يا سلامة' }, a: { fr: 'Dalida', ar: 'داليدا' },
    type: 'v', tempo: 'mid', m: { homesick: 0.8, nostalgia: 0.8, joy: 0.6 }, q: 'Dalida Salma Ya Salama' }
];

/* ---------------------------------------------------------------------
   2) ENGINE
   --------------------------------------------------------------------- */

/* Optional: plug an AI later. Set enabled:true and point `endpoint` to a tiny
   server YOU control (never put an API key in this file: it would be public).
   POST { text, lang, moods:[ids] }  ->  { moods: { nostalgia: 0.8, rain: 0.4 } }
   If the call fails, the local engine is used. */
const AI_CONFIG = { enabled: false, endpoint: '', timeoutMs: 8000 };

async function aiAnalyze(text, lang) {
  if (!AI_CONFIG.enabled || !AI_CONFIG.endpoint) return null;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), AI_CONFIG.timeoutMs);
    const res = await fetch(AI_CONFIG.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, lang, moods: MOOD_IDS }),
      signal: ctrl.signal
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    return data && typeof data.moods === 'object' ? data.moods : null;
  } catch (e) { return null; }
}

/* ---- text normalisation (accents, Arabic diacritics / letter variants) ---- */
function norm(s) {
  s = String(s == null ? '' : s).toLowerCase();
  s = s.normalize('NFD')
       .replace(/[̀-ͯ]/g, '')                 // Latin accents
       .replace(/[ؐ-ًؚ-ٰٟـ]/g, ''); // Arabic marks + tatweel
  s = s.replace(/œ/g, 'oe').replace(/æ/g, 'ae')
       .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
       .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
       .replace(/[’‘`´'’\-_]/g, ' ');
  return s.replace(/\s+/g, ' ').trim();
}
const AR_RE = /[ء-ي]/;
const TOKEN_SPLIT = /[^a-z0-9ء-ي]+/;

const NEGATORS = new Set(['pas', 'jamais', 'not', 'no', 'never', 'without', 'sans', 'aucun', 'ni', 't',
  'لا', 'لم', 'لن', 'ليس', 'مش', 'موش', 'ماني', 'بدون', 'بلا', 'غير'].map(norm));
const INTENSIFIERS = new Set(['tres', 'trop', 'tellement', 'vraiment', 'extremement', 'so', 'very', 'really',
  'extremely', 'too', 'super', 'جدا', 'كثير', 'اوي', 'برشا'].map(norm));

/* ---- compile the lexicon once ---- */
const LEX = {};
for (const id of MOOD_IDS) {
  const c = { exactLat: new Set(), prefLat: [], exactAr: new Set(), subAr: [], phrases: [] };
  for (let raw of MOODS[id].kw) {
    let exact = false, noBoundary = false;
    if (raw.endsWith('$')) { exact = true; raw = raw.slice(0, -1); }
    if (raw.startsWith('~')) { noBoundary = true; raw = raw.slice(1); }
    const k = norm(raw);
    if (!k) continue;
    if (k.includes(' ')) c.phrases.push({ k, nb: noBoundary || AR_RE.test(k) });
    else if (AR_RE.test(k)) (exact ? c.exactAr.add(k) : c.subAr.push(k));
    else (exact ? c.exactLat.add(k) : c.prefLat.push(k));
  }
  LEX[id] = c;
}

function hasPhrase(text, phrase, noBoundary) {
  let i = text.indexOf(phrase);
  while (i !== -1) {
    if (noBoundary || i === 0 || text[i - 1] === ' ') return true;
    i = text.indexOf(phrase, i + 1);
  }
  return false;
}

/* ---- language detection: which language did the person write in? ---- */
const FR_WORDS = new Set(['je', 'suis', 'le', 'la', 'les', 'un', 'une', 'des', 'du', 'de', 'et', 'pas', 'mais',
  'ce', 'cette', 'tres', 'comme', 'avec', 'pour', 'dans', 'sur', 'qui', 'que', 'il', 'elle', 'nous', 'mon', 'ma',
  'mes', 'ai', 'se', 'au', 'aux', 'en', 'est', 'trop', 'envie', 'besoin', 'ca', 'j', 'd', 'l', 'c', 'n', 'qu',
  'ne', 'fait', 'moi', 'toi', 'sens', 'sent', 'ai', 'quelque', 'chose', 'tout', 'encore']);
const EN_WORDS = new Set(['i', 'am', 'the', 'and', 'but', 'with', 'feel', 'feeling', 'so', 'very', 'my', 'is',
  'are', 'was', 'to', 'of', 'it', 'that', 'this', 'im', 'just', 'too', 'really', 'about', 'for', 'not', 'have',
  'been', 'be', 'like', 'some', 'need', 'want', 'today', 'right', 'now', 'ready', 'little', 'bit', 'all', 'at']);

function detectLang(text, fallback) {
  const arCount = (text.match(/[ء-ي]/g) || []).length;
  const latCount = (text.match(/[A-Za-zÀ-ſ]/g) || []).length;
  if (arCount > latCount) return 'ar';
  const toks = norm(text).split(TOKEN_SPLIT).filter(Boolean);
  let fr = 0, en = 0;
  for (const w of toks) { if (FR_WORDS.has(w)) fr++; if (EN_WORDS.has(w)) en++; }
  if (/[éèêàçùôîïœ]/i.test(text)) fr += 1;
  if (fr > en) return 'fr';
  if (en > fr) return 'en';
  return fallback === 'ar' ? 'fr' : (fallback || 'fr');
}

/* ---------------------------------------------------------------------
   PRECISE BOOK SEARCH: titles, authors, genre, country, era, "in Arabic"
   --------------------------------------------------------------------- */
const bareAr = (w) => (AR_RE.test(w) ? w.replace(/^(وال|بال|فال|كال|لل|ال)(?=.{3})/, '') : w);
const cleanWords = (s) => norm(s).split(TOKEN_SPLIT).filter(Boolean);
const hasWords = (hay, needle) => (' ' + hay + ' ').includes(' ' + needle + ' ');

/* words that never count as a title / author on their own */
const FILLER = new Set(['livre', 'livres', 'roman', 'romans', 'book', 'books', 'novel', 'novels', 'de', 'du', 'des', 'la', 'le',
  'les', 'l', 'un', 'une', 'et', 'a', 'an', 'the', 'of', 'and', 'sur', 'par', 'by', 'about', 'pour', 'for', 'en', 'in', 'of',
  'كتاب', 'كتب', 'رواية', 'روايات', 'ديوان', 'قصيدة', 'في', 'من', 'و', 'عن', 'ل', 'لـ'].map(w => bareAr(norm(w))));
/* surnames that are also everyday words: only count as a full name ("إميل حبيبي") */
const AUTHOR_PHRASE_ONLY = new Set(['habibi', 'hussein', 'hussain', 'husayn', 'حبيبي', 'حقي', 'صالح', 'حسين', 'حكيم', 'شكري', 'كوني', 'حزم', 'عربي', 'مجهول',
  'anonyme', 'anonymous', 'hakim', 'hazm'].map(w => bareAr(norm(w))));

function compileKw(list) {
  const c = { exact: new Set(), phrases: [] };
  for (const raw of list) {
    const k = cleanWords(raw).map(bareAr).join(' ');
    if (!k) continue;
    if (k.includes(' ')) c.phrases.push(k); else c.exact.add(k);
  }
  return c;
}
const FCOMP = {};
for (const type of Object.keys(FACETS)) {
  FCOMP[type] = {};
  for (const id of Object.keys(FACETS[type])) FCOMP[type][id] = compileKw(FACETS[type][id].kw);
}
const ARCOMP = compileKw(ARABIC_KW);

/* the forms a token can take: itself, without Latin plural, without Arabic prefix / article */
function forms(tok) {
  const out = [tok];
  if (AR_RE.test(tok)) {
    const b = bareAr(tok); if (b !== tok) out.push(b);
    if (/^[وبفكل]/.test(tok) && tok.length > 3) { const c1 = tok.slice(1); out.push(c1); const b1 = bareAr(c1); if (b1 !== c1) out.push(b1); }
  } else {
    if (tok.length > 3 && tok.endsWith('s')) out.push(tok.slice(0, -1));
    if (tok.length > 4 && tok.endsWith('es')) out.push(tok.slice(0, -2));
    if (tok.length > 4 && tok.endsWith('x')) out.push(tok.slice(0, -1));
  }
  return out;
}

function detectFacets(tokens) {
  const bare = tokens.map(bareAr);
  const text = bare.join(' ');
  const fs = tokens.map(forms);
  const out = { genre: [], country: [], era: [], arabic: false };
  for (const type of Object.keys(FCOMP)) {
    for (const id of Object.keys(FCOMP[type])) {
      const c = FCOMP[type][id];
      if (fs.some(f => f.some(x => c.exact.has(x))) || c.phrases.some(p => hasWords(text, p))) out[type].push(id);
    }
  }
  out.arabic = fs.some(f => f.some(x => ARCOMP.exact.has(x)));
  return out;
}

/* index of title / author keys, built once */
const stripArticle = (s) => s.replace(/^(le|la|les|l|un|une|the|a|an|al|el|du|des) /, '');
function buildIndex(b) {
  const titles = new Set();
  const addTitle = (s) => {
    if (!s) return;
    let n = norm(s).split(/ ou | or /)[0];
    n = cleanWords(stripArticle(n)).map(bareAr).join(' ');
    if (n) titles.add(n);
  };
  ['fr', 'en', 'ar'].forEach(l => addTitle(b.t[l]));
  (b.tk || []).forEach(addTitle);

  const aphr = new Set(), atok = new Set();
  for (const l of ['fr', 'en', 'ar']) {
    const full = b.a && b.a[l]; if (!full) continue;
    for (const part of String(full).split(/&| et | and |,|\(|\)/)) {
      const w = cleanWords(part).map(bareAr); if (!w.length) continue;
      if (w.length >= 2) aphr.add(w.join(' '));
      const last = w[w.length - 1];
      const min = AR_RE.test(last) ? 3 : 4;
      if (last.length >= min && !AUTHOR_PHRASE_ONLY.has(last) && !FILLER.has(last)) atok.add(last);
    }
  }
  (b.ak || []).forEach(a => {
    const w = cleanWords(a).map(bareAr);
    if (w.length > 1) aphr.add(w.join(' ')); else if (w[0] && !AUTHOR_PHRASE_ONLY.has(w[0])) atok.add(w[0]);
  });
  return { id: b.id, titles: [...titles], aphr: [...aphr], atok: [...atok] };
}
const SEARCH_IDX = BOOKS.map(buildIndex);

/* What does this text ask for, beyond a mood? */
function searchBooks(text) {
  const t = norm(text);
  const tokens = t.split(TOKEN_SPLIT).filter(Boolean);
  const facets = detectFacets(tokens);
  const qb = tokens.map(bareAr);
  const q = qb.join(' ');
  const core = qb.filter(w => !FILLER.has(w));
  let lo = 0, hi = qb.length;
  while (lo < hi && FILLER.has(qb[lo])) lo++;
  while (hi > lo && FILLER.has(qb[hi - 1])) hi--;
  const edge = qb.slice(lo, hi).join(' ');
  const edgeN = hi - lo;

  const titleIds = new Set(), authorIds = new Set();
  for (const e of SEARCH_IDX) {
    for (const key of e.titles) {
      if (!key.includes(' ')) {                                  // one-word title: the query must BE that word
        if (core.length === 1 && core[0] === key) { titleIds.add(e.id); break; }
      } else if (hasWords(q, key) || (edgeN >= 2 && edge.length >= 6 && hasWords(key, edge))) { titleIds.add(e.id); break; }
    }
    if (e.aphr.some(p => hasWords(q, p)) || (tokens.length <= 4 && e.atok.some(k => qb.includes(k)))) authorIds.add(e.id);
  }
  const types = ['genre', 'country', 'era'].filter(k => facets[k].length).length + (facets.arabic ? 1 : 0);
  const active = types > 0 || titleIds.size > 0 || authorIds.size > 0;
  /* "lead": the text reads like a request (short, or names a title / author), so exact matches go first.
     In a long mood paragraph a passing "France" or "moderne" only nudges the ranking. */
  const lead = active && (tokens.length <= 10 || titleIds.size > 0 || authorIds.size > 0);
  return { facets, titleIds, authorIds, types, active, lead, precise: titleIds.size > 0 || authorIds.size > 0 || facets.country.length > 0 };
}

/* how well a book answers the search: { bonus, hits, types } */
function facetFit(b, S) {
  const f = S.facets;
  const eraOk = f.era.some(x => (ERA_ACCEPTS[x] || [x]).includes(b.e));
  const genreOk = f.genre.some(x => (b.g || []).includes(x));
  const countryOk = f.country.some(x => (b.c || []).includes(x));
  let bonus = 0, hit = 0;
  if (S.titleIds.has(b.id)) bonus += 3;
  if (S.authorIds.has(b.id)) bonus += 1.8;
  if (genreOk) { bonus += 1.2; hit++; }
  if (countryOk) { bonus += 1.4; hit++; }
  if (eraOk) { bonus += 0.8; hit++; }
  if (f.arabic) { if (b.ar) { bonus += 1; hit++; } else bonus -= 0.6; }
  const strong = S.titleIds.has(b.id) || S.authorIds.has(b.id) || (S.types > 0 && hit === S.types);
  return { bonus, strong, hit };
}

/* ---- the analysis itself ---- */
function analyze(text, opts) {
  opts = opts || {};
  const t = norm(text);
  const tokens = t.split(TOKEN_SPLIT).filter(Boolean);
  const scores = {};
  let total = 0;

  for (const id of MOOD_IDS) {
    const c = LEX[id];
    let s = 0;
    tokens.forEach((tok, i) => {
      let hit = c.exactLat.has(tok) || c.prefLat.some(k => tok.startsWith(k));
      if (!hit && AR_RE.test(tok)) {
        const bare = tok.replace(/^(وال|بال|فال|كال|لل|ال|و|ب|ف|ل)/, '');
        hit = c.exactAr.has(tok) || c.exactAr.has(bare) || c.subAr.some(k => tok.includes(k));
      }
      if (!hit) return;
      const prev = tokens.slice(Math.max(0, i - 2), i);
      if (prev.some(p => NEGATORS.has(p))) return;              // "pas triste", "not sad", "مش حزين"
      s += prev.some(p => INTENSIFIERS.has(p)) ? 1.5 : 1;        // "très triste"
    });
    for (const ph of c.phrases) if (hasPhrase(t, ph.k, ph.nb)) s += 1.5;
    scores[id] = Math.min(s, 4);
    total += scores[id];
  }

  // optional AI contribution (already fetched by the caller)
  if (opts.ai) for (const [id, w] of Object.entries(opts.ai)) {
    if (scores[id] !== undefined && typeof w === 'number') { scores[id] += 3 * Math.max(0, Math.min(1, w)); total += 3 * w; }
  }
  // quick-mood chip boost
  if (opts.tagMood && scores[opts.tagMood] !== undefined) { scores[opts.tagMood] += 3; total += 3; }

  let fallback = false;
  if (total === 0) {                                             // nothing recognised: be gentle, use time of day
    fallback = true;
    const h = (opts.hour != null ? opts.hour : new Date().getHours());
    const byHour = h >= 22 || h < 5 ? { night: 2, cozy: 1.5, curious: 1 }
                 : h < 11 ? { hope: 2, curious: 1.5, joy: 1 }
                 : h < 17 ? { curious: 2, focus: 1.5, dream: 1 }
                 : { cozy: 2, nostalgia: 1.5, curious: 1 };
    for (const [id, w] of Object.entries(byHour)) scores[id] = w;
  }

  const max = Math.max(...Object.values(scores), 0.0001);
  const sc = {};
  let pos = 0, neg = 0;
  for (const id of MOOD_IDS) {
    sc[id] = scores[id] / max;
    if (POSITIVE_MOODS.includes(id)) pos += scores[id];
    if (NEGATIVE_MOODS.includes(id)) neg += scores[id];
  }
  const valence = (pos + neg) ? (pos - neg) / (pos + neg) : 0;   // -1 (heavy) .. +1 (bright)
  const top = MOOD_IDS.filter(id => scores[id] > 0 && sc[id] >= 0.45)
    .sort((a, b) => scores[b] - scores[a]).slice(0, 3);
  return { sc, scores, valence, top, fallback };
}

/* ---- ranking ---- */
function rankItems(list, sc, valence, jitter) {
  jitter = jitter == null ? 0.25 : jitter;
  return list.map(item => {
    let s = 0;
    for (const [m, w] of Object.entries(item.m)) s += (sc[m] || 0) * w;
    if (item.tempo) {                                            // sentiment -> tempo
      if (valence < -0.15 && item.tempo === 'slow') s += 0.12;
      if (valence > 0.15 && item.tempo !== 'slow') s += 0.12;
    }
    return { item, s: s + Math.random() * jitter };
  }).sort((a, b) => b.s - a.s).map(x => x.item);
}

const POOL = 10;   // "Try another" cycles through the 10 best candidates

/* Books: mood score + precise-search bonus + Arabic-first bonus */
const AR_FIRST_BONUS = 0.7;
function rankBooks(list, sc, valence, S, arFirst, jitter) {
  jitter = jitter == null ? (S.lead ? 0.45 : 0.25) : jitter;   // a bit more variety among equally good exact matches
  let strongCount = 0;
  const ranked = list.map(b => {
    let s = 0, dom = null, dw = 0;
    for (const [m, w] of Object.entries(b.m)) { s += (sc[m] || 0) * w; if (w > dw) { dw = w; dom = m; } }
    if (valence > 0.3 && dom && NEGATIVE_MOODS.includes(dom)) s -= 0.3;     // clearly good mood: skip the heaviest books
    const fit = facetFit(b, S);
    s += fit.bonus;
    if (fit.strong) { strongCount++; if (S.lead) s += 5; }                 // exact matches always lead
    else if (S.lead && fit.hit > 0) s += 2;                               // partial matches come next
    if (arFirst && b.ar && !S.precise) s += AR_FIRST_BONUS;                // a named country / title / author overrides "Arabic first"
    return { b, s: s + Math.random() * jitter, strong: fit.strong };
  }).sort((x, y) => y.s - x.s);
  return { books: ranked.map(x => x.b), strongCount };
}

/* A session = one analysed mood + the ranked candidates + where we are in them */
function createSession(text, uiLang, tagId, aiMoods, opts) {
  opts = opts || {};
  const tag = tagId ? TAGS.find(x => x.id === tagId) : null;
  const lang = uiLang || 'fr';                  // suggestions use the language the person CHOSE
  const a = analyze(text, { tagMood: tag && tag.mood, ai: aiMoods });
  const s = buildSession(text, lang, a, opts);
  s.inputLang = detectLang(text, lang);         // the language they wrote in (information only)
  s.tagId = tagId || null; s.ai = aiMoods || null;
  return s;
}
function buildSession(text, lang, a, opts) {
  opts = opts || {};
  const arFirst = opts.arFirst !== false;       // default: Arabic books first
  const S = searchBooks(text);
  const searchOnly = a.fallback && S.active;    // "roman tunisien": no mood words, but a precise request
  let bsc = a.sc;
  if (searchOnly) { bsc = {}; for (const k of Object.keys(a.sc)) bsc[k] = a.sc[k] * 0.25; }   // the request leads, mood only breaks ties
  const rb = rankBooks(BOOKS, bsc, a.valence, S, arFirst);
  return {
    text, lang, moods: a.top, fallback: a.fallback && !S.active, showMoods: !searchOnly, valence: a.valence, sc: a.sc,
    arFirst, search: S, facets: S.facets,
    books: rb.books,
    pool: S.lead && rb.strongCount > 0 ? Math.max(4, Math.min(POOL, rb.strongCount)) : POOL,
    tracks: rankItems(TRACKS, a.sc, a.valence),
    bi: 0, ti: 0
  };
}
/* how the current book relates to the request: 'title' | 'author' | 'facet' | 'mood' */
function whyKind(s, book) {
  const S = s.search;
  if (S && S.active) {
    if (S.titleIds.has(book.id) || S.authorIds.has(book.id)) return 'query';
    if (facetFit(book, S).strong && !s.showMoods) return 'facet';
    if (facetFit(book, S).strong && !s.moods.some(m => (book.m[m] || 0) >= 0.5)) return 'facet';
  }
  return 'mood';
}
const currentBook = s => s.books[s.bi % Math.min(s.pool || POOL, s.books.length)];
const currentTrack = s => s.tracks[s.ti % Math.min(POOL, s.tracks.length)];
function nextPair(s) { s.bi++; s.ti++; return s; }
function nextBook(s) { s.bi++; return s; }
function nextTrack(s) { s.ti++; return s; }
function pinPair(s, bookId, trackId) {         // used when reopening a saved moment
  const b = BOOKS.find(x => x.id === bookId), k = TRACKS.find(x => x.id === trackId);
  if (b) { s.books = [b, ...s.books.filter(x => x !== b)]; s.bi = 0; }
  if (k) { s.tracks = [k, ...s.tracks.filter(x => x !== k)]; s.ti = 0; }
  return s;
}

/* ---- small helpers shared with the UI ---- */
function pick(v, lang) {                       // localised value with graceful fallback
  if (v && typeof v === 'object') {
    const order = lang === 'ar' ? ['ar', 'fr', 'en'] : lang === 'en' ? ['en', 'fr', 'ar'] : ['fr', 'en', 'ar'];
    for (const k of order) if (v[k] != null) return v[k];
    return '';
  }
  return v == null ? '' : v;
}
function musicLinks(track, lang) {
  const q = track.q || (pick(track.a, 'fr') + ' ' + pick(track.t, 'fr'));
  const e = encodeURIComponent(q);
  return { youtube: 'https://www.youtube.com/results?search_query=' + e, spotify: 'https://open.spotify.com/search/' + e };
}

/* Node export for tests (ignored in the browser) */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { MOODS, MOOD_IDS, BOOKS, TRACKS, TAGS, FACETS, searchBooks, whyKind, facetFit, analyze, detectLang, createSession, rankItems, norm,
    currentBook, currentTrack, nextPair, nextBook, nextTrack, pinPair, pick, musicLinks, buildSession };
}

/* ---------------------------------------------------------------------
   3) UI  (runs only in a browser)
   --------------------------------------------------------------------- */
const I18N = {
  fr: {
    headline: 'Comment te sens‑tu, là, maintenant ?',
    tagline: 'Écris quelques mots : je te propose un livre et une musique pour ce moment.',
    label: 'Ton humeur du moment',
    placeholder: "Décris ton humeur ou l'ambiance de ton moment… Tu peux aussi chercher un auteur, un genre ou un pays (ex. « roman tunisien », « Mahfouz »).",
    quick: 'Humeurs rapides',
    quickSearch: 'Ou cherche précisément',
    arFirst: 'Priorité aux livres en arabe',
    arFirstSub: 'Les livres écrits en arabe passent en premier.',
    yourSearch: 'Ce que tu cherches',
    reasonQuery: 'Ça correspond à ta recherche.',
    reasonFacet: 'Un choix qui répond à ta demande.',
    origTitle: 'Titre original',
    arBadge: 'Écrit en arabe',
    pickLang: 'Langue des suggestions',
    find: 'Trouver mon duo',
    needText: "Écris quelques mots d'abord.",
    yourMood: 'Ce que je lis dans ton moment',
    fallback: "Je n'ai pas saisi de mot précis : voici une sélection douce pour cette heure de la journée.",
    book: 'Livre', music: 'Musique', extract: 'Extrait', ambiance: 'Ambiance',
    instrumental: 'Instrumental', vocal: 'Vocal',
    slow: 'Tempo lent', mid: 'Tempo modéré', up: 'Tempo enjoué',
    searchYT: 'Chercher sur YouTube', searchSP: 'Chercher sur Spotify',
    another: 'Un autre duo', swapBook: 'Un autre livre', swapMusic: 'Une autre musique',
    save: 'Garder', saved: 'Gardé', savedToast: 'Ajouté à ton étagère', removedToast: "Retiré de l'étagère",
    navDiscover: 'Découvrir', navShelf: 'Mon étagère',
    shelfTitle: 'Mon étagère',
    shelfSub: 'Tes moments gardés, avec le livre et la musique qui allaient avec.',
    shelfEmpty: "Ton étagère est vide pour l'instant.",
    shelfEmptySub: 'Garde un duo qui te parle : il apparaîtra ici avec la date et tes mots.',
    privacy: 'Tes moments restent sur cet appareil.',
    del: 'Supprimer', confirm: 'Confirmer ?', reopen: 'Revoir ce duo',
    theme: 'Changer de thème', lang: 'Changer de langue', install: 'Installer',
    iosHint: "Pour installer sur iPhone : touche Partager, puis « Sur l'écran d'accueil ».",
    dismiss: 'Fermer', langName: 'FR', locale: 'fr-FR', q: ['« ', ' »']
  },
  en: {
    headline: 'How are you feeling, right now?',
    tagline: "Write a few words and I'll suggest a book and a track for this moment.",
    label: 'Your mood right now',
    placeholder: 'Describe your mood or the atmosphere of your moment… You can also search by author, genre or country (e.g. "Tunisian novel", "Mahfouz").',
    quick: 'Quick moods',
    quickSearch: 'Or search precisely',
    arFirst: 'Arabic books first',
    arFirstSub: 'Books written in Arabic come first.',
    yourSearch: "What you're looking for",
    reasonQuery: 'This matches what you searched for.',
    reasonFacet: 'A pick that fits what you asked for.',
    origTitle: 'Original title',
    arBadge: 'Written in Arabic',
    pickLang: 'Language of suggestions',
    find: 'Find my match',
    needText: 'Write a few words first.',
    yourMood: 'What I read in your moment',
    fallback: "I couldn't catch a precise keyword, so here's a gentle pick for this time of day.",
    book: 'Book', music: 'Music', extract: 'Excerpt', ambiance: 'Atmosphere',
    instrumental: 'Instrumental', vocal: 'Vocal',
    slow: 'Slow tempo', mid: 'Mid tempo', up: 'Upbeat',
    searchYT: 'Search on YouTube', searchSP: 'Search on Spotify',
    another: 'Try another match', swapBook: 'Another book', swapMusic: 'Another track',
    save: 'Keep', saved: 'Kept', savedToast: 'Added to your shelf', removedToast: 'Removed from your shelf',
    navDiscover: 'Discover', navShelf: 'My Shelf',
    shelfTitle: 'My shelf',
    shelfSub: 'Your saved moments, with the book and music that went with them.',
    shelfEmpty: 'Your shelf is empty for now.',
    shelfEmptySub: 'Keep a match you love and it will appear here with the date and your words.',
    privacy: 'Your moments stay on this device.',
    del: 'Delete', confirm: 'Confirm?', reopen: 'Reopen this match',
    theme: 'Toggle theme', lang: 'Change language', install: 'Install',
    iosHint: 'To install on iPhone: tap Share, then “Add to Home Screen”.',
    dismiss: 'Dismiss', langName: 'EN', locale: 'en-GB', q: ['“', '”']
  },
  ar: {
    headline: 'كيف تشعر الآن؟',
    tagline: 'اكتب بضع كلمات، وسأقترح عليك كتابًا وموسيقى تناسب هذه اللحظة.',
    label: 'مزاجك الآن',
    placeholder: 'صف مزاجك أو أجواء لحظتك… ويمكنك أيضًا البحث عن مؤلف أو نوع أدبي أو بلد (مثل «رواية تونسية» أو «نجيب محفوظ»).',
    quick: 'مزاجات سريعة',
    quickSearch: 'أو ابحث بدقة',
    arFirst: 'الأولوية للكتب العربية',
    arFirstSub: 'تظهر الكتب المكتوبة بالعربية أولًا.',
    yourSearch: 'ما تبحث عنه',
    reasonQuery: 'يطابق ما بحثت عنه.',
    reasonFacet: 'اختيار يلبّي ما طلبته.',
    origTitle: 'العنوان الأصلي',
    arBadge: 'مكتوب بالعربية',
    pickLang: 'لغة الاقتراحات',
    find: 'اعثر على ما يناسبني',
    needText: 'اكتب بضع كلمات أولًا.',
    yourMood: 'ما أقرؤه في لحظتك',
    fallback: 'لم ألتقط كلمة محددة، فإليك اقتراحًا هادئًا يناسب هذا الوقت من اليوم.',
    book: 'كتاب', music: 'موسيقى', extract: 'مقتطف', ambiance: 'أجواء',
    instrumental: 'موسيقى بلا كلمات', vocal: 'غنائي',
    slow: 'إيقاع بطيء', mid: 'إيقاع متوسط', up: 'إيقاع مرح',
    searchYT: 'ابحث في يوتيوب', searchSP: 'ابحث في سبوتيفاي',
    another: 'اقتراح آخر', swapBook: 'كتاب آخر', swapMusic: 'موسيقى أخرى',
    save: 'احفظ', saved: 'محفوظ', savedToast: 'أُضيف إلى رفّك', removedToast: 'أُزيل من رفّك',
    navDiscover: 'اكتشف', navShelf: 'رفّي',
    shelfTitle: 'رفّي',
    shelfSub: 'لحظاتك المحفوظة مع الكتاب والموسيقى التي رافقتها.',
    shelfEmpty: 'رفّك فارغ حتى الآن.',
    shelfEmptySub: 'احفظ اقتراحًا أعجبك وسيظهر هنا مع التاريخ وكلماتك.',
    privacy: 'لحظاتك تبقى على هذا الجهاز.',
    del: 'حذف', confirm: 'تأكيد؟', reopen: 'إعادة عرض الاقتراح',
    theme: 'تبديل المظهر', lang: 'تغيير اللغة', install: 'تثبيت',
    iosHint: 'للتثبيت على الآيفون: اضغط «مشاركة» ثم «إضافة إلى الشاشة الرئيسية».',
    dismiss: 'إغلاق', langName: 'ع', locale: 'ar-TN', q: ['«', '»']
  }
};
const LANGS = ['fr', 'en', 'ar'];

const ICONS = {
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  note: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>',
  play: '<polygon points="7 4 20 12 7 20 7 4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  download: '<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/>',
  compass: '<circle cx="12" cy="12" r="9"/><polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5"/>',
  shelf: '<path d="M4 4v16"/><path d="M8.5 4v16"/><path d="M13 5.5l4-1.2 3.6 14.2-4 1.2z"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>'
};
function ico(name, filled) {
  return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="' + (filled ? 'currentColor' : 'none') +
    '" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICONS[name] + '</svg>';
}

/* ---- storage (never throws) ---- */
const store = {
  raw: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  setRaw: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
  json: (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  setJson: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
};
const KEYS = { theme: 'mp.theme', lang: 'mp.lang', shelf: 'mp.shelf', ios: 'mp.iosHintDismissed', arFirst: 'mp.arFirst' };

const state = {
  ui: LANGS.includes(store.raw(KEYS.lang)) ? store.raw(KEYS.lang) : 'fr',
  theme: 'light',
  arFirst: store.raw(KEYS.arFirst) !== '0',        // Arabic books first (default ON)
  view: 'discover',
  session: null,
  tag: null,
  tagText: '',
  shelf: store.json(KEYS.shelf, []),
  busy: false
};
if (!Array.isArray(state.shelf)) state.shelf = [];

const T = (k) => (I18N[state.ui] && I18N[state.ui][k]) || I18N.fr[k] || k;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const reducedMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---- toast ---- */
let toastTimer;
function toast(msg) {
  const n = $('toast');
  n.textContent = msg;
  n.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => n.classList.remove('show'), 2200);
}

/* ---- static texts, direction, icons ---- */
function applyI18n() {
  const html = document.documentElement;
  html.lang = state.ui;
  html.dir = state.ui === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i18n]').forEach(n => { n.textContent = T(n.dataset.i18n); });
  document.querySelectorAll('[data-i18n-aria]').forEach(n => { n.setAttribute('aria-label', T(n.dataset.i18nAria)); });
  $('mood-input').placeholder = T('placeholder');
  $('btn-lang').textContent = T('langName');
  document.title = 'Mood & Page';
  syncInputDir();
  syncSeg();
  renderTags();
  renderShelf();
}
function paintStaticIcons() {
  document.querySelectorAll('[data-icon]').forEach(n => { n.innerHTML = ico(n.dataset.icon); });
}
function syncInputDir() {
  const inp = $('mood-input');
  inp.dir = inp.value.trim() ? 'auto' : (state.ui === 'ar' ? 'rtl' : 'ltr');
}

/* ---- theme ---- */
function applyTheme(theme, persist) {
  state.theme = theme;
  document.documentElement.dataset.theme = theme;
  if (persist) store.setRaw(KEYS.theme, theme);
  const color = theme === 'dark' ? '#2a1511' : '#fdebaa';
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.setAttribute('content', color));
  $('btn-theme').innerHTML = ico(theme === 'dark' ? 'sun' : 'moon');
}

/* ---- views ---- */
function setView(view, fromHash) {
  state.view = view;
  const isShelf = view === 'shelf';
  $('view-discover').hidden = isShelf;
  $('view-shelf').hidden = !isShelf;
  document.querySelectorAll('.tab').forEach(b => {
    const on = b.dataset.view === view;
    b.classList.toggle('is-active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  const v = isShelf ? $('view-shelf') : $('view-discover');
  v.classList.remove('view-enter'); void v.offsetWidth; v.classList.add('view-enter');
  window.scrollTo({ top: 0, behavior: 'auto' });
  if (!fromHash) {
    const target = isShelf ? '#/shelf' : '#/';
    if (location.hash !== target) location.hash = target;
  }
  if (isShelf) renderShelf();
}

/* ---- quick-mood chips ---- */
function renderTags() {
  const html = (list) => list.map(tg =>
    '<button type="button" class="chip' + (tg.kind === 'search' ? ' chip-search' : '') + (state.tag === tg.id ? ' is-active' : '') + '" data-tag="' + tg.id + '">' +
    esc(pick(tg.label, state.ui)) + '</button>').join('');
  $('tags').innerHTML = html(TAGS.filter(tg => tg.kind !== 'search'));
  $('tags-search').innerHTML = html(TAGS.filter(tg => tg.kind === 'search'));
}

/* ---- result cards ---- */
function bestMoodFor(item, session) {
  let best = session.moods[0], bw = -1;
  for (const m of session.moods) { const w = item.m[m] || 0; if (w > bw) { bw = w; best = m; } }
  return best || 'curious';
}
const keyOf = (text, b, k) => text.trim() + '|' + b + '|' + k;
const findSaved = (text, b, k) => state.shelf.find(x => keyOf(x.text, x.bookId, x.trackId) === keyOf(text, b, k));

function whyText(book, s) {
  const lang = s.lang;
  const kind = whyKind(s, book);
  const lead = kind === 'query' ? pick(I18N[lang].reasonQuery, lang)
             : kind === 'facet' ? pick(I18N[lang].reasonFacet, lang)
             : pick(MOODS[bestMoodFor(book, s)].reason, lang);
  return lead + ' ' + pick(book.p, lang);
}
function bookPillsHTML(book, lang) {
  const out = [];
  if (book.g && book.g[0]) out.push(pick(FACETS.genre[book.g[0]].label, lang));
  if (book.c && book.c[0]) out.push(pick(FACETS.country[book.c[0]].label, lang));
  if (book.e) out.push(pick(FACETS.era[book.e].label, lang));
  return out.map(x => '<span class="pill">' + esc(x) + '</span>').join('');
}
function bookCardHTML(book, s, anim) {
  const lang = s.lang, L = I18N[lang];
  const why = whyText(book, s);
  const author = pick(book.a, lang);
  let line;
  if (book.q) {
    const ql = I18N[book.q.lang] || L;
    line = '<blockquote class="line" lang="' + book.q.lang + '" dir="auto"><p>' + ql.q[0] + esc(book.q.text) + ql.q[1] + '</p>' +
      '<cite>' + esc(L.extract) + ' · ' + esc(author) + '</cite></blockquote>';
  } else {
    line = '<blockquote class="line vibe"><p>' + esc(pick(book.v, lang)) + '</p><cite>' + esc(L.ambiance) + '</cite></blockquote>';
  }
  const orig = (book.ar && lang !== 'ar' && book.t.ar)       // Arabic-language book: always show its real title
    ? '<p class="orig" lang="ar" dir="rtl" title="' + esc(L.origTitle) + '">' + esc(book.t.ar) + '</p>' : '';
  return '<article class="card card-book' + (anim ? ' anim' : '') + '" aria-label="' + esc(L.book) + '">' +
    '<header class="card-head"><span class="eyebrow">' + ico('book') + '<span>' + esc(L.book) + '</span></span>' +
    '<button type="button" class="icon-btn sm" data-action="swap-book" aria-label="' + esc(L.swapBook) + '" title="' + esc(L.swapBook) + '">' + ico('refresh') + '</button></header>' +
    '<h2 class="title" dir="auto">' + esc(pick(book.t, lang)) + '</h2>' + orig +
    '<p class="byline" dir="auto">' + esc(author) + '</p>' +
    '<div class="meta">' + (book.ar ? '<span class="pill pill-ar">' + esc(L.arBadge) + '</span>' : '') + bookPillsHTML(book, lang) + '</div>' + line +
    '<p class="why">' + esc(why) + '</p></article>';
}

function trackCardHTML(track, s, anim) {
  const lang = s.lang, L = I18N[lang];
  const links = musicLinks(track, lang);
  const mood = bestMoodFor(track, s);
  return '<article class="card card-music' + (anim ? ' anim' : '') + '" aria-label="' + esc(L.music) + '">' +
    '<header class="card-head"><span class="eyebrow">' + ico('note') + '<span>' + esc(L.music) + '</span></span>' +
    '<button type="button" class="icon-btn sm" data-action="swap-track" aria-label="' + esc(L.swapMusic) + '" title="' + esc(L.swapMusic) + '">' + ico('refresh') + '</button></header>' +
    '<h2 class="title" dir="auto">' + esc(pick(track.t, lang)) + '</h2>' +
    '<p class="byline" dir="auto">' + esc(pick(track.a, lang)) + '</p>' +
    '<div class="meta">' +
      '<span class="pill">' + esc(track.type === 'i' ? L.instrumental : L.vocal) + '</span>' +
      '<span class="pill">' + esc(L[track.tempo]) + '</span>' +
      '<span class="pill pill-mood">' + esc(pick(MOODS[mood].label, lang)) + '</span></div>' +
    '<div class="listen">' +
      '<a class="btn listen-btn yt" href="' + links.youtube + '" target="_blank" rel="noopener noreferrer" aria-label="' + esc(L.searchYT) + '">' + ico('play', true) + '<span>YouTube</span></a>' +
      '<a class="btn listen-btn sp" href="' + links.spotify + '" target="_blank" rel="noopener noreferrer" aria-label="' + esc(L.searchSP) + '">' + ico('play', true) + '<span>Spotify</span></a>' +
    '</div></article>';
}

/* "what I read": mood chips (round) + search chips (square): genre, country, era, language, title, author */
function searchChips(s) {
  const f = s.facets || {}, S = s.search, out = [];
  if (S) {
    const names = new Set();
    for (const b of s.books) {
      if (S.titleIds.has(b.id)) names.add(pick(b.t, s.lang));
      else if (S.authorIds.has(b.id)) names.add(pick(b.a, s.lang));
      if (names.size >= 2) break;
    }
    names.forEach(n => out.push(n));
  }
  (f.genre || []).forEach(id => out.push(pick(FACETS.genre[id].label, s.lang)));
  (f.country || []).forEach(id => out.push(pick(FACETS.country[id].label, s.lang)));
  (f.era || []).forEach(id => out.push(pick(FACETS.era[id].label, s.lang)));
  if (f.arabic) out.push(pick(ARABIC_LABEL, s.lang));
  return out.slice(0, 6);
}
function readHTML(s, L, all) {
  const moods = s.showMoods ? s.moods.map(m => '<span class="mood-chip">' + ico('spark') + esc(pick(MOODS[m].label, s.lang)) + '</span>').join('') : '';
  const facets = searchChips(s).map(x => '<span class="mood-chip facet">' + ico('book') + esc(x) + '</span>').join('');
  const label = s.showMoods ? L.yourMood : L.yourSearch;
  return '<section class="mood-read' + (all ? ' anim' : '') + '"><p class="section-label">' + esc(label) + '</p>' +
    '<div class="mood-chips">' + moods + facets + '</div>' +
    (s.fallback ? '<p class="note">' + esc(L.fallback) + '</p>' : '') + '</section>';
}

function renderResult(anim) {
  const s = state.session, box = $('result');
  if (!s) { box.hidden = true; box.innerHTML = ''; return; }
  const L = I18N[s.lang];
  const b = currentBook(s), k = currentTrack(s);
  const saved = !!findSaved(s.text, b.id, k.id);
  const all = anim === 'all', ab = all || anim === 'book', at = all || anim === 'track';
  box.hidden = false;
  box.lang = s.lang;
  box.dir = s.lang === 'ar' ? 'rtl' : 'ltr';
  box.innerHTML =
    readHTML(s, L, all) +
    bookCardHTML(b, s, ab) + trackCardHTML(k, s, at) +
    '<div class="actions' + (all ? ' anim' : '') + '">' +
      '<button type="button" class="btn secondary' + (saved ? ' is-saved' : '') + '" data-action="save" aria-pressed="' + saved + '">' + ico('heart', saved) + '<span>' + esc(saved ? L.saved : L.save) + '</span></button>' +
      '<button type="button" class="btn primary" data-action="another">' + ico('refresh') + '<span>' + esc(L.another) + '</span></button>' +
    '</div>';
}

function showLoading() {
  const box = $('result');
  box.hidden = false;
  box.innerHTML = '<div class="card skeleton" aria-hidden="true"><i></i><i></i><i></i></div><div class="card skeleton" aria-hidden="true"><i></i><i></i></div>';
}

/* ---- main flow: find a match ---- */
async function findMatch(tagId) {
  if (state.busy) return;
  const input = $('mood-input');
  const text = input.value.trim();
  if (!text) { toast(T('needText')); input.focus(); return; }
  state.busy = true;
  $('btn-find').disabled = true;
  showLoading();
  const lang = detectLang(text, state.ui);
  const [ai] = await Promise.all([AI_CONFIG.enabled ? aiAnalyze(text, lang) : null, sleep(reducedMotion() ? 0 : 650)]);
  state.session = createSession(text, state.ui, tagId || null, ai, { arFirst: state.arFirst });
  state.busy = false;
  $('btn-find').disabled = false;
  renderResult('all');
  $('result').scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
}

/* ---- shelf ---- */
function persistShelf() {
  const ok = store.setJson(KEYS.shelf, state.shelf);
  const badge = $('shelf-badge');
  badge.textContent = state.shelf.length;
  badge.hidden = state.shelf.length === 0;
  return ok;
}
function toggleSave() {
  const s = state.session; if (!s) return;
  const b = currentBook(s), k = currentTrack(s);
  const existing = findSaved(s.text, b.id, k.id);
  if (existing) {
    state.shelf = state.shelf.filter(x => x !== existing);
    toast(T('removedToast'));
  } else {
    state.shelf.unshift({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      ts: Date.now(), text: s.text, lang: s.lang, bookId: b.id, trackId: k.id, moods: s.moods.slice()
    });
    toast(T('savedToast'));
  }
  persistShelf();
  renderResult('none');
}

function renderShelf() {
  const list = $('shelf-list'), empty = $('shelf-empty');
  const items = state.shelf.filter(x => BOOKS.some(b => b.id === x.bookId) && TRACKS.some(k => k.id === x.trackId));
  empty.hidden = items.length > 0;
  list.hidden = items.length === 0;
  const fmt = (ts) => { try { return new Date(ts).toLocaleDateString(T('locale'), { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return new Date(ts).toLocaleDateString(); } };
  list.innerHTML = items.map(it => {
    const b = BOOKS.find(x => x.id === it.bookId), k = TRACKS.find(x => x.id === it.trackId);
    const links = musicLinks(k, state.ui);
    return '<article class="card shelf-card" data-id="' + esc(it.id) + '">' +
      '<header class="shelf-head"><time datetime="' + new Date(it.ts).toISOString() + '">' + esc(fmt(it.ts)) + '</time>' +
      '<button type="button" class="icon-btn sm danger" data-del="' + esc(it.id) + '" aria-label="' + esc(T('del')) + '" title="' + esc(T('del')) + '">' + ico('trash') + '</button></header>' +
      '<p class="shelf-mood" dir="auto">' + esc(it.text) + '</p>' +
      '<div class="pair-row"><span class="pair-ico book">' + ico('book') + '</span><div class="pair-txt"><strong dir="auto">' + esc(pick(b.t, state.ui)) + '</strong><span dir="auto">' + esc(pick(b.a, state.ui)) + '</span></div></div>' +
      '<div class="pair-row"><span class="pair-ico note">' + ico('note') + '</span><div class="pair-txt"><strong dir="auto">' + esc(pick(k.t, state.ui)) + '</strong><span dir="auto">' + esc(pick(k.a, state.ui)) + '</span></div>' +
        '<a class="icon-btn sm play" href="' + links.youtube + '" target="_blank" rel="noopener noreferrer" aria-label="' + esc(T('searchYT')) + '">' + ico('play', true) + '</a></div>' +
      '<button type="button" class="btn ghost small" data-reopen="' + esc(it.id) + '">' + ico('refresh') + '<span>' + esc(T('reopen')) + '</span></button>' +
      '</article>';
  }).join('');
  persistShelf();
}

function reopen(id) {
  const it = state.shelf.find(x => x.id === id); if (!it) return;
  const a = analyze(it.text);
  const s = pinPair(buildSession(it.text, state.ui, a, { arFirst: state.arFirst }), it.bookId, it.trackId);
  state.session = s;
  $('mood-input').value = it.text;
  syncInputDir(); updateCount();
  setView('discover');
  renderResult('all');
  $('result').scrollIntoView({ behavior: 'auto', block: 'start' });
}

/* ---- language: one choice drives the interface AND the suggestions ---- */
function syncSeg() {
  document.querySelectorAll('#lang-seg [data-lang]').forEach(b => {
    const on = b.dataset.lang === state.ui;
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-checked', on ? 'true' : 'false');
  });
}
function setLang(l) {
  if (!LANGS.includes(l) || l === state.ui) { syncSeg(); return; }
  state.ui = l;
  store.setRaw(KEYS.lang, l);
  if (state.tag) {                                   // a quick-mood chip is active: show its text in the new language
    const tg = TAGS.find(x => x.id === state.tag);
    if (tg) { state.tagText = pick(tg.text, l).trim(); $('mood-input').value = state.tagText; updateCount(); }
  }
  applyI18n();
  if (state.session) { state.session.lang = l; renderResult('all'); }   // current book + music, re-shown in the new language
}

/* ---- input helpers ---- */
function updateCount() {
  const inp = $('mood-input');
  $('count').textContent = inp.value.length + '/' + inp.maxLength;
  inp.style.height = 'auto';
  inp.style.height = Math.min(Math.max(inp.scrollHeight, 120), 260) + 'px';
}

/* ---- events ---- */
function bindEvents() {
  $('mood-form').addEventListener('submit', (e) => { e.preventDefault(); const tg = state.tag; findMatch(tg && $('mood-input').value.trim() === state.tagText ? tg : null); });
  $('mood-input').addEventListener('input', () => {
    updateCount(); syncInputDir();
    if (state.tag && $('mood-input').value.trim() !== state.tagText) { state.tag = null; renderTags(); }
  });
  $('mood-input').addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); $('mood-form').requestSubmit(); } });

  const onTag = (e) => {
    const b = e.target.closest('[data-tag]'); if (!b) return;
    const tg = TAGS.find(x => x.id === b.dataset.tag);
    state.tag = tg.id; state.tagText = pick(tg.text, state.ui).trim();
    $('mood-input').value = state.tagText;
    updateCount(); syncInputDir(); renderTags();
    findMatch(tg.id);
  };
  $('tags').addEventListener('click', onTag);
  $('tags-search').addEventListener('click', onTag);

  $('result').addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]'); if (!b || !state.session) return;
    const act = b.dataset.action;
    if (act === 'another') { nextPair(state.session); renderResult('all'); }
    else if (act === 'swap-book') { nextBook(state.session); renderResult('book'); }
    else if (act === 'swap-track') { nextTrack(state.session); renderResult('track'); }
    else if (act === 'save') toggleSave();
  });

  let delTimer;
  $('shelf-list').addEventListener('click', (e) => {
    const del = e.target.closest('[data-del]');
    if (del) {
      if (del.classList.contains('confirm')) {
        state.shelf = state.shelf.filter(x => x.id !== del.dataset.del);
        persistShelf(); renderShelf(); renderResult('none');
        toast(T('removedToast'));
      } else {
        document.querySelectorAll('[data-del].confirm').forEach(n => { n.classList.remove('confirm'); n.innerHTML = ico('trash'); });
        del.classList.add('confirm'); del.innerHTML = '<span class="confirm-txt">' + esc(T('confirm')) + '</span>';
        clearTimeout(delTimer);
        delTimer = setTimeout(() => { del.classList.remove('confirm'); del.innerHTML = ico('trash'); }, 3000);
      }
      return;
    }
    const re = e.target.closest('[data-reopen]');
    if (re) reopen(re.dataset.reopen);
  });

  document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));
  window.addEventListener('hashchange', () => setView(location.hash === '#/shelf' ? 'shelf' : 'discover', true));

  $('btn-theme').addEventListener('click', () => applyTheme(state.theme === 'dark' ? 'light' : 'dark', true));
  $('btn-lang').addEventListener('click', () => setLang(LANGS[(LANGS.indexOf(state.ui) + 1) % LANGS.length]));
  $('lang-seg').addEventListener('click', (e) => { const b = e.target.closest('[data-lang]'); if (b) setLang(b.dataset.lang); });

  /* "Arabic books first": re-rank the current request on the spot */
  $('ar-first').checked = state.arFirst;
  $('ar-first').addEventListener('change', (e) => {
    state.arFirst = e.target.checked;
    store.setRaw(KEYS.arFirst, state.arFirst ? '1' : '0');
    const s = state.session;
    if (s) { state.session = createSession(s.text, state.ui, s.tagId, s.ai, { arFirst: state.arFirst }); renderResult('all'); }
  });

  /* install prompt (Android / desktop Chrome) */
  let deferred = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; $('btn-install').hidden = false; });
  $('btn-install').addEventListener('click', async () => {
    if (!deferred) return;
    deferred.prompt();
    try { await deferred.userChoice; } catch (e) { /* ignore */ }
    deferred = null; $('btn-install').hidden = true;
  });
  window.addEventListener('appinstalled', () => { $('btn-install').hidden = true; });

  /* iPhone hint (Safari has no install prompt) */
  const ua = navigator.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const standalone = window.navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  if (isIOS && !standalone && !store.raw(KEYS.ios)) $('ios-hint').hidden = false;
  $('ios-hint-close').addEventListener('click', () => { $('ios-hint').hidden = true; store.setRaw(KEYS.ios, '1'); });
}

/* ---- boot ---- */
function boot() {
  paintStaticIcons();
  const saved = store.raw(KEYS.theme);
  const prefersDark = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
  applyTheme(saved === 'dark' || saved === 'light' ? saved : (prefersDark ? 'dark' : 'light'), false);
  bindEvents();
  applyI18n();
  updateCount();
  persistShelf();
  setView(location.hash === '#/shelf' ? 'shelf' : 'discover', true);

  if ('serviceWorker' in navigator && !window.__SINGLE_FILE__ && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* offline support is optional */ });
  }
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
}
