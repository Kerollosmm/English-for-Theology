import type { SheetFilter, SheetNumber } from '../data/terminologyTypes';

export type UiLanguage = 'en' | 'ar';

export const UI_LANGUAGE_STORAGE_KEY = 'st250-ui-lang';

const SHEET_TOPICS_AR: Partial<Record<number, string>> = {
  1: 'الثالوث والمسيح والخلاص',
  2: 'الليتورجيا والأسرار والطبيعة',
  3: 'التجسد والنعمة والفداء',
  4: 'الصفات الإلهية والقداسة',
  7: 'مصطلحات كتابية وليتورجية',
  8: 'الخلاصيات والكريستولوجيا',
  9: 'المجامع والآباء والتفسير',
  10: 'آباء الكنيسة والباترولوجي',
  11: 'نظريات الكفارة والإكليسيولوجيا',
  12: 'كريستولوجيا كيرلس والأسرار',
};

export function getLocalizedSheetShortLabel(
  sheetNumber: SheetNumber | null,
  lang: UiLanguage
): string {
  if (sheetNumber === null) {
    return lang === 'ar' ? 'الكل' : 'All';
  }
  return lang === 'ar' ? `ش${sheetNumber}` : `S${sheetNumber}`;
}

export function getLocalizedSheetLabel(
  sheetNumber: SheetNumber | null,
  lang: UiLanguage,
  customLabel?: string
): string {
  if (sheetNumber === null) {
    return lang === 'ar' ? 'كل الشيتات' : 'All Sheets';
  }
  if (customLabel && customLabel.trim().length > 0) {
    return customLabel.trim();
  }
  return lang === 'ar' ? `شيت ${sheetNumber}` : `Sheet ${sheetNumber}`;
}

export function getLocalizedSheetTopic(
  sheetNumber: SheetNumber | null,
  englishTopic: string,
  lang: UiLanguage,
  totalSheetCount?: number
): string {
  if (lang === 'en') return englishTopic;
  if (sheetNumber === null) {
    const count = totalSheetCount ?? 10;
    return `مجموعة ST250 الكاملة (${count} شيتات)`;
  }
  return SHEET_TOPICS_AR[sheetNumber] ?? (englishTopic || 'شيت مصطلحات مستورد');
}

export interface UiDictionary {
  nav: {
    flashcards: string;
    termIndex: string;
    quickQuiz: string;
    smartMemorize: string;
    studyModesAria: string;
    mobileStudyModesAria: string;
    light: string;
    dark: string;
    switchToLight: string;
    switchToDark: string;
    switchLanguageAria: string;
    quickSearch: string;
    quickSearchAria: string;
  };
  toolbar: {
    regionAria: string;
    sheetFilterAria: string;
    maleVoice: string;
    autoMaleAccent: string;
    maleEnglishUS: string;
    maleEnglishUK: string;
    detectedMaleVoices: string;
    repeatTwice: string;
    termsWord: string;
    masteredProgress: (mastered: number, total: number) => string;
    masteryBreakdownTitle: string;
    masteryBreakdownSubtitle: string;
    masteryRingAria: (pct: number) => string;
    overallMastery: string;
    jumpToSheetHint: string;
  };
  flashcards: {
    title: string;
    subtitle: string;
    playAll: string;
    pausePresentation: string;
    stop: string;
    speedNormal: string;
    speedSlow: string;
    shuffle: string;
    presentationMode: string;
    phaseSpeaking: string;
    phaseRecall: string;
    phaseRevealed: string;
    phaseFinished: string;
    replayDeck: string;
    cardOf: (current: number, total: number) => string;
    entryLabel: (num: string) => string;
    cardLabel: (formatted: string) => string;
    mastered: string;
    markAsMastered: string;
    arabicAidPrefix: string;
    listenNormal: string;
    speakingNormal: string;
    listenSlow: string;
    speakingSlow: string;
    repeatTwice: string;
    replayAudio: string;
    arabicMeaningLabel: string;
    hiddenPrompt: string;
    revealTranslation: string;
    hideTranslation: string;
    flipToBackHint: string;
    flipToFront: string;
    previous: string;
    next: string;
    hideArabicAid: string;
    showArabicAid: string;
    shortcutSpaceKey: string;
    shortcutSpaceAction: string;
    shortcutEnterKey: string;
    shortcutEnterAction: string;
    shortcutArrowsAction: string;
    shortcuts: string;
    mobileSwipeHint: string;
    emptySheet: string;
  };
  termList: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    searchAria: string;
    clearSearch: string;
    filterAll: string;
    filterToStudy: string;
    filterMastered: string;
    showingOf: (visible: number, total: number) => string;
    resetFilters: string;
    noMatchesTitle: string;
    noMatchesHint: string;
    colDone: string;
    colRef: string;
    colEnglish: string;
    colArabic: string;
    colAudio: string;
    masteredLabel: string;
    focusCard: string;
    openInFlashcards: string;
    exampleDrawerTitle: string;
    viewExample: string;
    hideExample: string;
    phoneticLabel: string;
    loadMore: (nextCount: number, remaining: number) => string;
    showingBatchOf: (shown: number, matched: number, total: number) => string;
  };
  quiz: {
    title: string;
    subtitle: string;
    enToAr: string;
    arToEn: string;
    allCount: (count: number) => string;
    emptySheet: string;
    sessionComplete: string;
    correctSuffix: string;
    accuracySummary: (pct: number, total: number) => string;
    retakeQuiz: string;
    practiceMissed: (count: number) => string;
    termsToReview: string;
    questionProgress: (current: number, total: number, sheet: number) => string;
    scoreLabel: (score: number, streak: number) => string;
    chooseArabic: string;
    chooseEnglish: string;
    listenNormal: string;
    listenSlow: string;
    correctFeedback: (answer: string) => string;
    incorrectFeedback: (answer: string) => string;
    nextQuestion: string;
    viewResults: string;
    perfectBadge: string;
    perfectMessage: string;
    passedMessage: string;
    retryMessage: string;
  };
  smartMemorize: {
    title: string;
    subtitle: string;
    heartsLabel: string;
    levelLabel: (level: number) => string;
    xpLabel: (xp: number) => string;
    xpToNext: (current: number, needed: number) => string;
    comboLabel: (mult: number) => string;
    streakLabel: (streak: number) => string;
    sfxOn: string;
    sfxOff: string;
    newSession: string;
    gameSniper: string;
    gameSniperDesc: string;
    gameBuilder: string;
    gameBuilderDesc: string;
    gameBlitz: string;
    gameBlitzDesc: string;
    gameOverTitle: string;
    gameOverSubtitle: string;
    scoreStat: string;
    accuracyStat: string;
    xpEarnedStat: string;
    bestComboStat: string;
    playAgain: string;
    // Game 1: Audio Sniper
    sniperListenPrompt: string;
    sniperReplay: string;
    sniperSlow: string;
    sniperPeek: string;
    sniperPeekUsed: string;
    sniperTimeLeft: (sec: string) => string;
    sniperTimeUp: string;
    sniperHitBonus: (xp: number, bonus: number) => string;
    sniperMiss: (english: string, arabic: string) => string;
    sniperMasteredNote: string;
    sniperNextTarget: string;
    // Game 2: Word Builder
    builderPrompt: string;
    builderPlayAudio: string;
    builderSlowAudio: string;
    builderHint: string;
    builderClear: string;
    builderBackspace: string;
    builderKeyboardTip: string;
    builderSolved: (xp: number) => string;
    builderWrongCheck: string;
    builderCheck: string;
    builderNextWord: string;
    builderSkip: string;
    // Game 3: Speed Match Blitz
    blitzTitle: string;
    blitzInstructions: string;
    blitzTimer: string;
    blitzBestRecord: string;
    blitzNoRecord: string;
    blitzNewRecord: string;
    blitzPairsLeft: (left: number, total: number) => string;
    blitzEnglishCol: string;
    blitzArabicCol: string;
    blitzNextRound: string;
    blitzRoundCleared: (time: string, xp: number) => string;
    emptyPool: string;
    // Pre-game Ready Screen
    startGame: string;
    readyLivesInfo: string;
    readyBestRecordLabel: string;
    sniperRule: string;
    builderRule: string;
    blitzRule: string;
    bestHitsValue: (count: number) => string;
    bestWordsValue: (count: number) => string;
  };
  pwa: {
    installApp: string;
    installIos: string;
    iosGuideTitle: string;
    iosGuideStep1: string;
    iosGuideStep2: string;
    close: string;
    offlineBadge: string;
  };
  searchModal: {
    title: string;
    placeholder: string;
    emptyPrompt: string;
    noResults: string;
    resultsCount: (shown: number, total: number) => string;
    openCard: string;
    escClose: string;
  };
  footer: (count: number) => string;
}

const EN_DICT: UiDictionary = {
  nav: {
    flashcards: 'Flashcards',
    termIndex: 'Term Index',
    quickQuiz: 'Quick Quiz',
    smartMemorize: 'Smart Memorize',
    studyModesAria: 'Study modes',
    mobileStudyModesAria: 'Mobile study modes',
    light: 'Light',
    dark: 'Dark',
    switchToLight: 'Switch to light mode',
    switchToDark: 'Switch to dark mode',
    switchLanguageAria: 'Switch interface language to Arabic',
    quickSearch: 'Search',
    quickSearchAria: 'Quick global search (Ctrl+K)',
  },
  toolbar: {
    regionAria: 'Study controls and audio settings',
    sheetFilterAria: 'Terminology sheet filter',
    maleVoice: 'Male Voice',
    autoMaleAccent: 'Auto Male Accent',
    maleEnglishUS: 'Male · English (US)',
    maleEnglishUK: 'Male · English (UK)',
    detectedMaleVoices: 'Detected Male Voices',
    repeatTwice: 'Repeat 2×',
    termsWord: 'terms',
    masteredProgress: (m, t) => `${m} of ${t} mastered`,
    masteryBreakdownTitle: 'Mastery Breakdown',
    masteryBreakdownSubtitle: 'Progress across all ST250 sheets',
    masteryRingAria: (pct) => `Overall mastery ${pct}%. Open per-sheet breakdown`,
    overallMastery: 'Overall Mastery',
    jumpToSheetHint: 'Tap any sheet to filter',
  },
  flashcards: {
    title: 'Focus Study',
    subtitle: 'Listen to each term, recall the Arabic meaning, and reveal to verify.',
    playAll: 'Play All',
    pausePresentation: 'Pause Presentation',
    stop: 'Stop',
    speedNormal: '1.0× Speed',
    speedSlow: '0.65× Slow',
    shuffle: 'Shuffle',
    presentationMode: 'Presentation Mode',
    phaseSpeaking: 'Speaking English term',
    phaseRecall: 'Pause for active recall',
    phaseRevealed: 'Showing Arabic translation',
    phaseFinished: 'Presentation complete',
    replayDeck: 'Replay Deck',
    cardOf: (c, t) => `Card ${c} of ${t}`,
    entryLabel: (n) => `Entry ${n}`,
    cardLabel: (f) => `Card ${f}`,
    mastered: 'Mastered',
    markAsMastered: 'Mark as Mastered',
    arabicAidPrefix: 'النطق التقريبي:',
    listenNormal: 'Listen (1.0×)',
    speakingNormal: 'Speaking (1.0×)',
    listenSlow: 'Slow (0.65×)',
    speakingSlow: 'Speaking (0.65×)',
    repeatTwice: 'Repeat 2×',
    replayAudio: 'Replay Audio',
    arabicMeaningLabel: 'Arabic Translation',
    hiddenPrompt: 'Arabic translation hidden for active recall',
    revealTranslation: 'Flip to Reveal',
    hideTranslation: 'Flip to Front',
    flipToBackHint: 'Tap card to flip for Arabic translation',
    flipToFront: 'Flip to Front',
    previous: 'Previous',
    next: 'Next',
    hideArabicAid: 'Hide Arabic aid',
    showArabicAid: 'Show Arabic aid',
    shortcutSpaceKey: 'Space',
    shortcutSpaceAction: 'Speak',
    shortcutEnterKey: 'Enter',
    shortcutEnterAction: 'Flip',
    shortcutArrowsAction: 'Navigate',
    shortcuts: 'Space: Speak · Enter: Flip · ← →: Navigate',
    mobileSwipeHint: 'Swipe left or right · Tap card to flip',
    emptySheet: 'No terms available for the selected sheet.',
  },
  termList: {
    title: 'Terminology Index',
    subtitle: 'Search across English and Arabic terms, listen at 1.0× or 0.7× speed, and track mastery.',
    searchPlaceholder: 'Search English or Arabic...',
    searchAria: 'Search English or Arabic terms',
    clearSearch: 'Clear search',
    filterAll: 'All',
    filterToStudy: 'To Study',
    filterMastered: 'Mastered',
    showingOf: (v, t) => `Showing ${v} of ${t} terms`,
    resetFilters: 'Reset filters',
    noMatchesTitle: 'No matching terms found',
    noMatchesHint: 'Try a different English or Arabic keyword, or clear the active mastery filter.',
    colDone: 'Done',
    colRef: 'Ref',
    colEnglish: 'English Term & Pronunciation',
    colArabic: 'Arabic Translation',
    colAudio: 'Audio & Study',
    masteredLabel: 'Mastered',
    focusCard: 'Focus Card',
    openInFlashcards: 'Open in Flashcards',
    exampleDrawerTitle: 'Contextual Example',
    viewExample: 'Example',
    hideExample: 'Hide example',
    phoneticLabel: 'Pronunciation Guide',
    loadMore: (nextCount, remaining) => `Load ${nextCount} More (${remaining} remaining)`,
    showingBatchOf: (shown, matched, total) =>
      shown < matched
        ? `Showing ${shown} of ${matched} matching terms (${total} in sheet)`
        : `Showing ${matched} of ${total} terms`,
  },
  quiz: {
    title: 'Quick Quiz',
    subtitle: 'Test recall with multiple-choice prompts from your active sheet.',
    enToAr: 'English → Arabic',
    arToEn: 'Arabic → English',
    allCount: (c) => `All (${c})`,
    emptySheet: 'Select a sheet with available terms to begin a quiz.',
    sessionComplete: 'Session Complete',
    correctSuffix: 'Correct',
    accuracySummary: (p, t) => `${p}% accuracy across ${t} theological terms`,
    retakeQuiz: 'Retake Quiz',
    practiceMissed: (c) => `Practice Missed (${c})`,
    termsToReview: 'Terms to Review',
    questionProgress: (c, t, s) => `Question ${c} of ${t} · Sheet ${s}`,
    scoreLabel: (sc, st) => `Score: ${sc} · Streak: ${st}`,
    chooseArabic: 'Choose the exact Arabic translation',
    chooseEnglish: 'Choose the matching English term',
    listenNormal: 'Listen (1.0×)',
    listenSlow: 'Slow (0.7×)',
    correctFeedback: (a) => `Correct — ${a}`,
    incorrectFeedback: (a) => `Incorrect — Correct answer: ${a}`,
    nextQuestion: 'Next Question',
    viewResults: 'View Results',
    perfectBadge: '100% Perfect Score! 🏆',
    perfectMessage: 'Legendary! Perfect 100% Score!',
    passedMessage: 'Great Job! You Passed!',
    retryMessage: 'Keep Going! Review & Try Again',
  },
  smartMemorize: {
    title: 'Smart Memorize',
    subtitle: 'Arcade-powered theology retention: earn XP, build combo streaks, and master every sheet.',
    heartsLabel: 'Lives',
    levelLabel: (l) => `Lv. ${l}`,
    xpLabel: (xp) => `${xp} XP`,
    xpToNext: (c, n) => `${c} / ${n} XP`,
    comboLabel: (m) => `${m}x Combo`,
    streakLabel: (s) => `${s} streak`,
    sfxOn: 'SFX On',
    sfxOff: 'SFX Muted',
    newSession: 'Reset Run',
    gameSniper: 'Audio Sniper',
    gameSniperDesc: 'Listen & Strike',
    gameBuilder: 'Word Builder',
    gameBuilderDesc: 'Letter Tiles',
    gameBlitz: 'Speed Match Blitz',
    gameBlitzDesc: '6-Pair Arena',
    gameOverTitle: 'Game Over',
    gameOverSubtitle: 'Out of hearts — great effort! Review your run and jump right back in.',
    scoreStat: 'Hits',
    accuracyStat: 'Accuracy',
    xpEarnedStat: 'Session XP',
    bestComboStat: 'Best Streak',
    playAgain: 'Play Again',
    sniperListenPrompt: 'Listen carefully and strike the matching Arabic translation before time runs out',
    sniperReplay: 'Replay Audio',
    sniperSlow: 'Slow (0.7×)',
    sniperPeek: 'Peek Term',
    sniperPeekUsed: 'Term Revealed',
    sniperTimeLeft: (s) => `${s}s`,
    sniperTimeUp: 'Time expired!',
    sniperHitBonus: (xp, bonus) =>
      bonus > 0 ? `Direct hit! +${xp} XP (+${bonus} speed bonus)` : `Direct hit! +${xp} XP`,
    sniperMiss: (en, ar) => `Missed — ${en} → ${ar}`,
    sniperMasteredNote: 'Marked as Mastered',
    sniperNextTarget: 'Next Target',
    builderPrompt: 'Build the English theological term from the scrambled letter tiles',
    builderPlayAudio: 'Play Audio',
    builderSlowAudio: 'Slow (0.7×)',
    builderHint: 'Hint (Next Letter)',
    builderClear: 'Clear',
    builderBackspace: 'Undo',
    builderKeyboardTip: 'Tip: You can click tiles or type directly on your keyboard (Backspace to undo).',
    builderSolved: (xp) => `Word built! +${xp} XP`,
    builderWrongCheck: 'Not quite right — -1 heart. Check the letter order or use a Hint.',
    builderCheck: 'Check Word',
    builderNextWord: 'Next Word',
    builderSkip: 'Skip Word',
    blitzTitle: '6-Pair Speed Arena',
    blitzInstructions: 'Match each English term on the left with its exact Arabic translation on the right.',
    blitzTimer: 'Time',
    blitzBestRecord: 'Best Record',
    blitzNoRecord: '—',
    blitzNewRecord: 'New Personal Best!',
    blitzPairsLeft: (l, t) => `${t - l} / ${t} pairs matched`,
    blitzEnglishCol: 'English Terms',
    blitzArabicCol: 'Arabic Translations',
    blitzNextRound: 'Next Round',
    blitzRoundCleared: (time, xp) => `Arena cleared in ${time}! +${xp} XP`,
    emptyPool: 'No terms available in the active sheet filter.',
    startGame: 'Start Game',
    readyLivesInfo: '3 Hearts per run',
    readyBestRecordLabel: 'Best Record',
    sniperRule: 'Listen to the spoken English term and pick its exact Arabic translation before the 10-second timer runs out.',
    builderRule: 'Read the Arabic meaning, listen to the pronunciation, and build the English term from scrambled letter tiles.',
    blitzRule: 'Race the stopwatch to match 6 shuffled English terms with their exact Arabic translations.',
    bestHitsValue: (c) => `${c} hits`,
    bestWordsValue: (c) => `${c} words`,
  },
  pwa: {
    installApp: 'Install App',
    installIos: 'Add to Home Screen',
    iosGuideTitle: 'Install on iPhone / iPad',
    iosGuideStep1: 'Tap the Share button in the Safari toolbar.',
    iosGuideStep2: 'Scroll down and tap Add to Home Screen.',
    close: 'Close',
    offlineBadge: 'Offline Mode — Studying from cached data',
  },
  searchModal: {
    title: 'Quick Search',
    placeholder: 'Search English or Arabic theology terms...',
    emptyPrompt: 'Type any English or Arabic term to search across all 282 ST250 entries.',
    noResults: 'No matching terms found. Try another keyword.',
    resultsCount: (shown, total) =>
      shown < total
        ? `Showing ${shown} of ${total} matches`
        : total === 1
          ? '1 match'
          : `${total} matches`,
    openCard: 'Open card',
    escClose: 'Esc to close',
  },
  footer: (count) =>
    `Tyrannus’ Orthodox Theological Seminary · English for Theology ST250 · Sheets 1–4 & 7–12 (${count} Terms)`,
};

const AR_DICT: UiDictionary = {
  nav: {
    flashcards: 'بطاقات المذاكرة',
    termIndex: 'فهرس المصطلحات',
    quickQuiz: 'اختبار سريع',
    smartMemorize: 'الحفظ الذكي',
    studyModesAria: 'أوضاع المذاكرة',
    mobileStudyModesAria: 'أوضاع المذاكرة للهاتف',
    light: 'نهاري',
    dark: 'ليلي',
    switchToLight: 'التبديل إلى الوضع النهاري',
    switchToDark: 'التبديل إلى الوضع الليلي',
    switchLanguageAria: 'Switch interface language to English',
    quickSearch: 'بحث',
    quickSearchAria: 'بحث سريع في جميع المصطلحات (Ctrl+K)',
  },
  toolbar: {
    regionAria: 'أدوات المذاكرة وإعدادات الصوت',
    sheetFilterAria: 'تصفية الشيتات',
    maleVoice: 'صوت الناطق',
    autoMaleAccent: 'لهجة ذكورية تلقائية',
    maleEnglishUS: 'صوت رجالي · إنجليزية (أمريكا)',
    maleEnglishUK: 'صوت رجالي · إنجليزية (بريطانيا)',
    detectedMaleVoices: 'الأصوات الرجالية المتاحة',
    repeatTwice: 'تكرار 2×',
    termsWord: 'مصطلح',
    masteredProgress: (m, t) => `تم حفظ ${m} من ${t}`,
    masteryBreakdownTitle: 'تفصيل التقدم حسب الشيت',
    masteryBreakdownSubtitle: 'نسبة الحفظ في كل شيتات ST250',
    masteryRingAria: (pct) => `نسبة الحفظ ${pct}%. عرض تفصيل الشيتات`,
    overallMastery: 'الإجمالي الكلي',
    jumpToSheetHint: 'اضغط على أي شيت للانتقال إليه',
  },
  flashcards: {
    title: 'المذاكرة المركزة',
    subtitle: 'استمع لكل مصطلح، تذكّر المعنى العربي، ثم اكشف الترجمة للتحقق.',
    playAll: 'تشغيل الكل',
    pausePresentation: 'إيقاف مؤقت',
    stop: 'إيقاف',
    speedNormal: 'سرعة 1.0×',
    speedSlow: 'بطيء 0.65×',
    shuffle: 'خلط',
    presentationMode: 'وضع العرض التلقائي',
    phaseSpeaking: 'جاري نطق المصطلح الإنجليزي',
    phaseRecall: 'مهلة للتذكر النشط',
    phaseRevealed: 'عرض الترجمة العربية',
    phaseFinished: 'اكتمل العرض',
    replayDeck: 'إعادة التشغيل',
    cardOf: (c, t) => `بطاقة ${c} من ${t}`,
    entryLabel: (n) => `بند ${n}`,
    cardLabel: (f) => `بطاقة ${f}`,
    mastered: 'محفوظ',
    markAsMastered: 'تم الحفظ',
    arabicAidPrefix: 'النطق التقريبي:',
    listenNormal: 'استماع (1.0×)',
    speakingNormal: 'جاري النطق (1.0×)',
    listenSlow: 'بطيء (0.65×)',
    speakingSlow: 'جاري النطق (0.65×)',
    repeatTwice: 'تكرار 2×',
    replayAudio: 'إعادة النطق',
    arabicMeaningLabel: 'الترجمة العربية',
    hiddenPrompt: 'الترجمة العربية مخفية للمراجعة النشطة',
    revealTranslation: 'اقلب البطاقة للترجمة',
    hideTranslation: 'العودة للوجه الأمامي',
    flipToBackHint: 'اضغط على البطاقة لقلبها وإظهار الترجمة',
    flipToFront: 'العودة للوجه الأمامي',
    previous: 'السابق',
    next: 'التالي',
    hideArabicAid: 'إخفاء النطق العربي',
    showArabicAid: 'إظهار النطق العربي',
    shortcutSpaceKey: 'Space',
    shortcutSpaceAction: 'نطق',
    shortcutEnterKey: 'Enter',
    shortcutEnterAction: 'قلب البطاقة',
    shortcutArrowsAction: 'تنقل',
    shortcuts: 'Space: نطق · Enter: قلب البطاقة · ← →: تنقل',
    mobileSwipeHint: 'اسحب يميناً أو يساراً · اضغط لقلب البطاقة',
    emptySheet: 'لا توجد مصطلحات متاحة للشيت المحدد.',
  },
  termList: {
    title: 'فهرس المصطلحات',
    subtitle: 'ابحث في المصطلحات الإنجليزية والعربية، استمع بسرعة 1.0× أو 0.7×، وتابع تقدم الحفظ.',
    searchPlaceholder: 'ابحث بالإنجليزية أو العربية...',
    searchAria: 'البحث في المصطلحات الإنجليزية أو العربية',
    clearSearch: 'مسح البحث',
    filterAll: 'الكل',
    filterToStudy: 'للمراجعة',
    filterMastered: 'محفوظ',
    showingOf: (v, t) => `عرض ${v} من أصل ${t} مصطلح`,
    resetFilters: 'إعادة ضبط الفلاتر',
    noMatchesTitle: 'لا توجد نتائج مطابقة',
    noMatchesHint: 'جرّب كلمة مفتاحية أخرى بالإنجليزية أو العربية، أو امسح فلتر الحفظ.',
    colDone: 'تم',
    colRef: 'المرجع',
    colEnglish: 'المصطلح الإنجليزي والنطق',
    colArabic: 'الترجمة العربية',
    colAudio: 'الصوت والمذاكرة',
    masteredLabel: 'محفوظ',
    focusCard: 'بطاقة مركزة',
    openInFlashcards: 'فتح في بطاقات المذاكرة',
    exampleDrawerTitle: 'مثال لاهوتي في السياق',
    viewExample: 'مثال',
    hideExample: 'إخفاء المثال',
    phoneticLabel: 'دليل النطق',
    loadMore: (nextCount, remaining) => `عرض ${nextCount} مصطلحاً إضافياً (متبقي ${remaining})`,
    showingBatchOf: (shown, matched, total) =>
      shown < matched
        ? `عرض ${shown} من أصل ${matched} نتيجة (${total} في الشيت)`
        : `عرض ${matched} من أصل ${total} مصطلح`,
  },
  quiz: {
    title: 'اختبار سريع',
    subtitle: 'اختبر حفظك عبر أسئلة اختيار من متعدد من الشيت المحدد.',
    enToAr: 'إنجليزي ← عربي',
    arToEn: 'عربي ← إنجليزي',
    allCount: (c) => `الكل (${c})`,
    emptySheet: 'اختر شيتاً يحتوي على مصطلحات لبدء الاختبار.',
    sessionComplete: 'انتهت الجلسة',
    correctSuffix: 'صحيح',
    accuracySummary: (p, t) => `دقة ${p}% عبر ${t} مصطلح لاهوتي`,
    retakeQuiz: 'إعادة الاختبار',
    practiceMissed: (c) => `تدريب على الأخطاء (${c})`,
    termsToReview: 'مصطلحات تحتاج للمراجعة',
    questionProgress: (c, t, s) => `سؤال ${c} من ${t} · شيت ${s}`,
    scoreLabel: (sc, st) => `النتيجة: ${sc} · سلسلة: ${st}`,
    chooseArabic: 'اختر الترجمة العربية الدقيقة',
    chooseEnglish: 'اختر المصطلح الإنجليزي المطابق',
    listenNormal: 'استماع (1.0×)',
    listenSlow: 'بطيء (0.7×)',
    correctFeedback: (a) => `إجابة صحيحة — ${a}`,
    incorrectFeedback: (a) => `إجابة خاطئة — الصحيح: ${a}`,
    nextQuestion: 'السؤال التالي',
    viewResults: 'عرض النتيجة',
    perfectBadge: '100% درجة كاملة! 🏆',
    perfectMessage: 'أسطورة! قفّلت الاختبار بالكامل!',
    passedMessage: 'عاش جداً! نتيجة ممتازة!',
    retryMessage: 'قربت جداً! راجع الكلمات وجرب تاني',
  },
  smartMemorize: {
    title: 'الحفظ الذكي',
    subtitle: 'تحديات تفاعلية للحفظ السريع: اجمع نقاط الخبرة، ضاعف الكومبو، وأتقن كل الشيتات.',
    heartsLabel: 'القلوب',
    levelLabel: (l) => `مستوى ${l}`,
    xpLabel: (xp) => `${xp} نقطة`,
    xpToNext: (c, n) => `${c} / ${n} XP`,
    comboLabel: (m) => `كومبو ${m}x`,
    streakLabel: (s) => `سلسلة ${s}`,
    sfxOn: 'المؤثرات: مفعل',
    sfxOff: 'المؤثرات: صامت',
    newSession: 'جولة جديدة',
    gameSniper: 'قناص الصوت',
    gameSniperDesc: 'استمع واختر بسرعة',
    gameBuilder: 'بناء الكلمة',
    gameBuilderDesc: 'ترتيب الحروف',
    gameBlitz: 'ساحة التوصيل السريع',
    gameBlitzDesc: 'تطابق 6 أزواج',
    gameOverTitle: 'انتهت القلوب!',
    gameOverSubtitle: 'نفدت المحاولات في هذه الجولة — أداء رائع! راجع نتيجتك وابدأ من جديد.',
    scoreStat: 'الإصابات',
    accuracyStat: 'الدقة',
    xpEarnedStat: 'نقاط الجولة',
    bestComboStat: 'أعلى سلسلة',
    playAgain: 'العب مجدداً',
    sniperListenPrompt: 'استمع جيداً للمصطلح واختر الترجمة العربية الصحيحة قبل انتهاء الوقت',
    sniperReplay: 'إعادة الصوت',
    sniperSlow: 'بطيء (0.7×)',
    sniperPeek: 'تلميح الكلمة',
    sniperPeekUsed: 'تم كشف الكلمة',
    sniperTimeLeft: (s) => `${s} ث`,
    sniperTimeUp: 'انتهى الوقت!',
    sniperHitBonus: (xp, bonus) =>
      bonus > 0 ? `إصابة مباشرة! +${xp} XP (+${bonus} مكافأة سرعة)` : `إصابة مباشرة! +${xp} XP`,
    sniperMiss: (en, ar) => `أخطأت — ${en} ← ${ar}`,
    sniperMasteredNote: 'أُضيف إلى المحفوظات',
    sniperNextTarget: 'الهدف التالي',
    builderPrompt: 'كوّن المصطلح الإنجليزي من مربعات الحروف المبعثرة',
    builderPlayAudio: 'تشغيل الصوت',
    builderSlowAudio: 'بطيء (0.7×)',
    builderHint: 'تلميح (الحرف التالي)',
    builderClear: 'مسح',
    builderBackspace: 'تراجع',
    builderKeyboardTip: 'ملاحظة: يمكنك النقر على الحروف أو الكتابة مباشرة من لوحة المفاتيح (Backspace للتراجع).',
    builderSolved: (xp) => `أحسنت! تم بناء المصطلح · +${xp} XP`,
    builderWrongCheck: 'الترتيب غير صحيح — خسرت قلباً. راجع الحروف أو استخدم تلميحاً.',
    builderCheck: 'تحقق من الكلمة',
    builderNextWord: 'الكلمة التالية',
    builderSkip: 'تخطي',
    blitzTitle: 'ساحة التوصيل السريع (6 أزواج)',
    blitzInstructions: 'طابق كل مصطلح إنجليزي مع ترجمته العربية الصحيحة بأسرع وقت ممكن.',
    blitzTimer: 'الوقت',
    blitzBestRecord: 'أفضل رقم قياسي',
    blitzNoRecord: '—',
    blitzNewRecord: 'رقم قياسي جديد!',
    blitzPairsLeft: (l, t) => `تم تطابق ${t - l} من ${t}`,
    blitzEnglishCol: 'المصطلحات الإنجليزية',
    blitzArabicCol: 'الترجمة العربية',
    blitzNextRound: 'الجولة التالية',
    blitzRoundCleared: (time, xp) => `تم إنهاء الساحة في ${time}! +${xp} XP`,
    emptyPool: 'لا توجد مصطلحات متاحة في الشيت المحدد.',
    startGame: 'ابدأ اللعبة',
    readyLivesInfo: '3 قلوب لكل جولة',
    readyBestRecordLabel: 'أفضل رقم قياسي',
    sniperRule: 'استمع للمصطلح الإنجليزي واختر ترجمته العربية الدقيقة قبل انتهاء مهلة الـ 10 ثوانٍ.',
    builderRule: 'اقرأ المعنى العربي واستمع للنطق، ثم ركّب المصطلح الإنجليزي من مربعات الحروف المبعثرة.',
    blitzRule: 'سابق الساعة لتوصيل 6 مصطلحات إنجليزية بترجماتها العربية الصحيحة بأسرع وقت ممكن.',
    bestHitsValue: (c) => `${c} إصابة`,
    bestWordsValue: (c) => `${c} كلمة`,
  },
  pwa: {
    installApp: 'تثبيت التطبيق',
    installIos: 'إضافة للشاشة الرئيسية',
    iosGuideTitle: 'التثبيت على iPhone / iPad',
    iosGuideStep1: 'اضغط على زر المشاركة (Share) في شريط سفاري.',
    iosGuideStep2: 'مرّر للأسفل واضغط على إضافة إلى الشاشة الرئيسية (Add to Home Screen).',
    close: 'إغلاق',
    offlineBadge: 'وضع عدم الاتصال — يتم العرض من الذاكرة المحلية',
  },
  searchModal: {
    title: 'بحث سريع',
    placeholder: 'ابحث عن أي مصطلح بالإنجليزية أو العربية...',
    emptyPrompt: 'اكتب أي كلمة بالإنجليزية أو العربية للبحث في جميع الـ 282 مصطلحاً.',
    noResults: 'لا توجد نتائج مطابقة. جرّب كلمة أخرى.',
    resultsCount: (shown, total) =>
      shown < total ? `عرض ${shown} من أصل ${total} نتيجة` : `${total} نتيجة`,
    openCard: 'فتح البطاقة',
    escClose: 'Esc للإغلاق',
  },
  footer: (count) =>
    `كلية تيرانس اللاهوتية الأرثوذكسية · الإنجليزية للاهوت ST250 · الشيتات 1–4 و7–12 (${count} مصطلح)`,
};

export function getDictionary(lang: UiLanguage): UiDictionary {
  return lang === 'ar' ? AR_DICT : EN_DICT;
}

export function getSheetRecordKey(filter: SheetFilter): string {
  return `st250-blitz-best-${filter}`;
}

export function getGameRecordKey(
  gameId: 'sniper' | 'builder' | 'blitz',
  filter: SheetFilter
): string {
  if (gameId === 'blitz') return getSheetRecordKey(filter);
  return `st250-${gameId}-best-${filter}`;
}
