window.DORSA_CHANNEL = "dorsa-bday29-yrv-v3-971216-q7x2m";

window.DORSA_SPECIAL_CODES = {
  scratch: "7748",
  finale: "8839",
};

window.DORSA_RANKS = [
  { minXp: 0, title: "کارآگاه برفی ❄️", level: 1 },
  { minXp: 300, title: "کاشف راز 🧭", level: 2 },
  { minXp: 650, title: "شکارچی گنج 🗝️", level: 3 },
  { minXp: 1050, title: "جادوگر نور ✨", level: 4 },
  { minXp: 1450, title: "ستاره کریسمس 🎄", level: 5 },
  { minXp: 1850, title: "ملکه‌ی ۲۹ سالگی 👑", level: 6 },
];

window.DORSA_REWARDS = {
  scratchVoucher: {
    tag: "DORSA · 29TH BIRTHDAY VIP",
    headline: "خرید آزاد هرچی دلت خواست! ✨",
    copy: "از ArinSkin، Rouge یا Sirun Ankyun — هرچی چشمت گرفت مهمونِ منی! ❤️",
  },
  finaleLetter: [
    "مرسی که بهترین همسفرِ زندگی من توی این شهر برفی هستی. امیدوارم ۲۹ سالگیت پر از نور، خنده، سفر و شب‌های گرم کنار هم باشه.",
    "حالا لیوان رو بیار بالا... به سلامتی قشنگ‌ترین متولد ۱۹۹۷ دنیا! 🍷🎄✨",
  ],
};

window.DORSA_STOPS = [
  {
    id: 1,
    startCode: "4183",
    arriveCode: "7392",
    xp: 250,
    mysteryTitle: "پاکتِ اول",
    coords: [40.19020, 44.51846],
    clues: [
      {
        type: "taxi",
        label: "قدم ۱ · حرکت از خونه 🚕",
        text: "از خونه یک **یاندکس** بگیر به این آدرس:",
        yandexQuery: "39 Mesrop Mashtots Ave",
        yandexCoords: [40.18885, 44.51715],
        nextLabel: "از تاکسی پیاده شدم! ←"
      },
      { label: "قدم ۲", text: "توی **بلوار ماشتوتس** برو بالا، سمت **ماتناداران**" },
      { label: "قدم ۳", text: "پلاک **۴۵** · کنار گلفروشی **Cataleya**" },
      { label: "قدم ۴", text: "درِ چوبیِ قدیمی با عدد **۱۹۳۶**!" }
    ],
    reveal: {
      icon: "☕",
      stampLabel: "مهر ۱۹۳۶",
      suggestedTime: "۴۵ تا ۶۰ دقیقه",
      titleFa: "کافه تاریخی ۱۹۳۶",
      nameEn: "Lumen Coffee 1936",
      address: "45 Mesrop Mashtots Ave",
      story: "کتاب‌فروشی سال ۱۹۳۶ با سقف نقاشی‌شده و بهترین هات‌چاکلت ایروان.",
      tasks: [
        "هات‌چاکلت یا قهوه‌ی داغ ☕",
        "اولین عکس زیر سقف ۱۹۳۶ 📸",
        "آرزو با اولین جرعه ✨"
      ],
      bonusRiddle: {
        q: "سال ۱۹۹۷ چه اتفاقِ مهمی افتاد؟",
        options: ["اولین برف ایروان بارید", "درسا به دنیا اومد ✨", "اولین کافه باز شد"],
        correctIndex: 1,
        wrongHint: "گزینه دوم واضحه! 😉",
        winNote: "۲۹ سالِ قشنگ با تو ❤️"
      }
    }
  },
  {
    id: 2,
    startCode: "6249",
    arriveCode: "8517",
    xp: 250,
    mysteryTitle: "پاکتِ دوم",
    coords: [40.19145, 44.51555],
    clues: [
      { label: "قدم ۱", text: "بیا بیرون و برو سمت **کوچه ایساهاکیان**" },
      { label: "قدم ۲", text: "بپیچ داخل پیاده‌راه **تامانیان (Tamanyan)**" },
      { label: "قدم ۳", text: "مستقیم جلو تا **گربه‌ی چاقِ برنزی**!" }
    ],
    reveal: {
      icon: "🎨",
      stampLabel: "مهر هنر",
      suggestedTime: "۴۵ تا ۶۰ دقیقه",
      titleFa: "پلکان هنر و عکاسی",
      nameEn: "Cascade Complex",
      address: "10 Tamanyan St",
      story: "مجسمه‌ها، پله‌برقی‌های سرپوشیده و بهترین نمای ایروان.",
      tasks: [
        "عکس کنار گربه‌ی برنزی 🐈",
        "پله‌برقی‌های سرپوشیده 🎨",
        "۳ تا پرتره خفن از درسا 📸"
      ],
      bonusRiddle: {
        q: "کاسکاد چند تا پله داره؟",
        options: ["۱۸۰ پله", "۵۷۲ پله", "۱۲۰۰ پله"],
        correctIndex: 1,
        wrongHint: "عدد وسطیه! 😉",
        winNote: "۵۷۲ پله — خوبه پله‌برقی هست 😂"
      }
    }
  },
  {
    id: 3,
    startCode: "3951",
    arriveCode: "9146",
    xp: 300,
    hasScratchCard: true,
    mysteryTitle: "پاکتِ سوم",
    coords: [40.18267, 44.51473],
    clues: [
      { label: "قدم ۱", text: "برگرد پایین سمت ساختمون **اپرا**" },
      { label: "قدم ۲", text: "وارد **خیابون شمالی (Northern Ave)** شو" },
      { label: "قدم ۳", text: "با پله‌برقی شیشه‌ای برو زیر زمین (**Tashir Street**)" },
      { label: "قدم ۴", text: "غرفه‌ی شماره‌ی **۶۹ (Pavilion 69)**!" }
    ],
    reveal: {
      icon: "🛍️",
      stampLabel: "مهر طلایی",
      suggestedTime: "۶۰ تا ۹۰ دقیقه",
      titleFa: "بهشت K-Beauty",
      nameEn: "ArinSkin & Rouge",
      address: "Tashir Street Pav 69 + Northern Ave 5",
      story: "ArinSkin همین‌جاست و دو قدم بالاتر شعبه‌ی Rouge در خیابان شمالی ۵.",
      tasks: [
        "گشت بین قفسه‌های K-Beauty ✨",
        "انتخاب هدیه به سلیقه خودت 🛍️",
        "سر زدن به Rouge یا Sirun Ankyun 💄"
      ],
      bonusRiddle: {
        q: "توی روتین پوست درسا چی همیشه برنده‌ست؟",
        options: ["پوست شیشه‌ای و آبرسان ✨", "صابون خشک قدیمیا", "فقط آب سرد!"],
        correctIndex: 0,
        wrongHint: "میزت پر از Drunk Elephant و آبرسانه! 😂",
        winNote: "ملکه Glass Skin 👑✨"
      }
    }
  },
  {
    id: 4,
    startCode: "5824",
    arriveCode: "2673",
    xp: 250,
    mysteryTitle: "پاکتِ چهارم",
    coords: [40.18075, 44.50965],
    clues: [
      { label: "قدم ۱", text: "برگرد بالا و از **بوزاند** برو سمت **ماشتوتس**" },
      { label: "قدم ۲", text: "از عرض **ماشتوتس** رد شو، برو داخل پارک روبه‌رو" },
      { label: "قدم ۳", text: "دنبال بوی دارچین و **کلبه‌های چوبی نورانی**!" }
    ],
    reveal: {
      icon: "🎄",
      stampLabel: "مهر برفی",
      suggestedTime: "۴۵ تا ۶۰ دقیقه",
      titleFa: "دهکده کریسمس",
      nameEn: "Seasons Park Station",
      address: "Diana Abgar Park · 15/5 Mashtots Ave",
      story: "۵۰ کلبه‌ی نورانی، درخت کریسمس و حس‌وحال جادویی دسامبر.",
      tasks: [
        "چرخ بین کلبه‌های نورانی 🎄",
        "نوشیدنی داغ زمستونی ☕",
        "عکس کریسمسی زیر ریسه‌ها 📸"
      ],
      bonusRiddle: {
        q: "بهترین نور عکاسی کنار چراغ‌های کریسمس کیه؟",
        options: ["۱۲ ظهر", "گرگ‌ومیش (Blue Hour) ✨", "تاریکی مطلق با فلاش"],
        correctIndex: 1,
        wrongHint: "آسمون آبیِ غروب + نور طلایی! 📸",
        winNote: "دقیقاً همون نور جادویی ✨"
      }
    }
  },
  {
    id: 5,
    startCode: "7461",
    arriveCode: "3895",
    xp: 250,
    mysteryTitle: "پاکتِ پنجم",
    coords: [40.17762, 44.51258],
    clues: [
      { label: "قدم ۱", text: "بیا روی **ماشتوتس** و بپیچ چپ داخل **امیران**" },
      { label: "قدم ۲", text: "مستقیم توی **خیابون امیران** برو تا قلب شهر" },
      { label: "قدم ۳", text: "روبه‌روی **بلندترین درختِ نورانیِ** ارمنستان!" }
    ],
    reveal: {
      icon: "✨",
      stampLabel: "مهر ستاره",
      suggestedTime: "۴۰ دقیقه",
      titleFa: "میدان جمهوری و بازارچه",
      nameEn: "Republic Square & Shahumyan",
      address: "Republic Square, Yerevan",
      story: "درخت ملی ارمنستان و بازارچه رسمی کریسمس شاهومیان.",
      tasks: [
        "آرزوی بزرگ برای ۲۹ سالگی 🌟",
        "سلفی دوتایی زیر درخت 🤳",
        "قدم کوتاه توی بازارچه 🎄"
      ],
      bonusRiddle: {
        q: "ساختمون‌های میدان جمهوری از چه سنگی‌ان؟",
        options: ["مرمر سفید", "سنگ توف صورتی 🏛️", "آجر قرمز"],
        correctIndex: 1,
        wrongHint: "سنگ آتشفشانیِ معروف ایروان! 😉",
        winNote: "شهر صورتیِ ما 🏛️✨"
      }
    }
  },
  {
    id: 6,
    startCode: "9318",
    arriveCode: "6402",
    xp: 300,
    isFinale: true,
    mysteryTitle: "پاکتِ نهایی",
    coords: [40.18704, 44.50893],
    clues: [
      { label: "قدم ۱", text: "از **امیران** برگرد بالا (یا تاکسی ۳ دقیقه‌ای)" },
      { label: "قدم ۲", text: "تقاطع **خیابون ساریان** بپیچ راست و برو بالا" },
      { label: "قدم ۳", text: "درِ چوبیِ گرمِ **پلاک‌های ۶ تا ۸**!" }
    ],
    reveal: {
      icon: "🍷",
      stampLabel: "مهر فینال",
      suggestedTime: "تا آخر شب 🍷",
      titleFa: "شام و واین فینال",
      nameEn: "Tapastan / In Vino (Saryan)",
      address: "6 Martiros Saryan St",
      story: "معروف‌ترین خیابان واین ایروان برای جشن ۲۹ سالگی.",
      tasks: [
        "میز دنج برای شام تولد 🕯️",
        "دو گیلاس واین ارمنی 🍷",
        "آخرین عکس یادگاری امشب ❤️"
      ],
      bonusRiddle: {
        q: "بهترین هدیه‌ی ۲۹ سالگی چیه؟",
        options: ["کنار هم بودن و خاطره‌های جدید ❤️", "کار کردن!", "خواب ساعت ۹ شب"],
        correctIndex: 0,
        wrongHint: "معلومه کدومه! ❤️",
        winNote: "تا ابد کنار هم 🍷❤️"
      }
    }
  }
];
