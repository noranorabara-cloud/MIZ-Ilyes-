import type {
  BiomeId,
  ControllerPromptStyle,
  EnemyArchetypeId,
  GamepadVendor,
  Language,
  OathModifierId,
  WeaponId,
} from '../types';

export function getDirection(lang: Language): 'rtl' | 'ltr' {
  return lang === 'ar' ? 'rtl' : 'ltr';
}

export function resolveControllerVendor(
  style: ControllerPromptStyle,
  detected: GamepadVendor
): 'playstation' | 'xbox' {
  if (style === 'playstation') return 'playstation';
  if (style === 'xbox') return 'xbox';
  return detected === 'playstation' ? 'playstation' : 'xbox';
}

export interface ControllerGlyphSet {
  label: string;
  confirm: string;
  cancel: string;
  light: string;
  heavy: string;
  parry: string;
  special: string;
  switchWeapon: string;
  eclipse: string;
  lockOn: string;
  pause: string;
}

export const CONTROLLER_GLYPHS: Record<'playstation' | 'xbox', ControllerGlyphSet> = {
  playstation: {
    label: 'Sony DualSense / DualShock',
    confirm: '✕',
    cancel: '◯',
    light: '□',
    heavy: '△',
    parry: 'L1',
    special: 'R1',
    switchWeapon: 'L2',
    eclipse: 'R2',
    lockOn: 'R3',
    pause: 'OPTIONS',
  },
  xbox: {
    label: 'Xbox Wireless / XInput',
    confirm: 'A',
    cancel: 'B',
    light: 'X',
    heavy: 'Y',
    parry: 'LB',
    special: 'RB',
    switchWeapon: 'LT',
    eclipse: 'RT',
    lockOn: 'RS',
    pause: 'MENU',
  },
};

export interface TutorialSlideContent {
  stepLabel: string;
  title: string;
  subtitle: string;
  body: string;
  tip: string;
  accent: string;
  kind: 'story' | 'combat' | 'defense' | 'progression';
}

export interface LocalizedBiomeContent {
  name: string;
  chapter: string;
  subtitle: string;
  roadMission: string;
  hazardWarning: string;
}

export interface LocalizedBossContent {
  name: string;
  title: string;
  lore: string;
  trickHint: string;
}

export interface LocalizedEnemyContent {
  name: string;
  role: string;
  lore: string;
}

export interface LocalizedCutsceneBeat {
  speaker: string;
  role: string;
  tag?: string;
  text: string;
}

export interface LocalizedStageCutscene {
  title: string;
  locationLabel: string;
  beats: LocalizedCutsceneBeat[];
}

export interface UiCopy {
  titleTagline: string;
  titleSub: string;
  vampireLorePill: string;
  enterEclipse: string;
  castleRoad: string;
  armory: string;
  tutorial: string;
  options: string;
  ost: string;
  androidApp: string;
  shardsLabel: string;
  clearedLabel: string;
  nightmareClearedLabel: string;
  bestRankLabel: string;
  killsLabel: string;
  close: string;
  back: string;
  resume: string;
  restartStage: string;
  returnTitle: string;
  gamePaused: string;
  runStats: string;
  chooseRelic: string;
  healShrine: string;
  healShrineDesc: string;
  victoryTitle: string;
  defeatTitle: string;
  shardsBanked: string;
  retry: string;
  // Stages / Castle Road
  roadTitle: string;
  roadSubtitle: string;
  normalRoadTab: string;
  nightmareRoadTab: string;
  nightmareLockedTip: string;
  nightmareActiveBanner: string;
  oathTitle: string;
  oathStandard: string;
  oathStandardDesc: string;
  oathBloodMoon: string;
  oathBloodMoonDesc: string;
  oathGlass: string;
  oathGlassDesc: string;
  selectedCastle: string;
  missionBriefLabel: string;
  stageHazardLabel: string;
  bossDossierLabel: string;
  bossTrickLabel: string;
  beginHunt: string;
  beginNightmareHunt: string;
  // Cutscene
  skip: string;
  next: string;
  enterBattle: string;
  unknownName: string;
  unknownRole: string;
  kaelenName: string;
  kaelenRole: string;
  // Settings
  settingsTitle: string;
  languageLabel: string;
  audioTab: string;
  visualTab: string;
  controlsTab: string;
  musicVolume: string;
  sfxVolume: string;
  muteAll: string;
  qualityLabel: string;
  fpsLabel: string;
  screenShake: string;
  touchMode: string;
  touchModeAuto: string;
  touchModeAlways: string;
  touchModeOff: string;
  touchSize: string;
  touchOpacity: string;
  touchPreviewTitle: string;
  controllerStyle: string;
  controllerAuto: string;
  controllerPS: string;
  controllerXbox: string;
  controllerVibration: string;
  detectedController: string;
  noController: string;
  resetSave: string;
  resetConfirm: string;
  // Touch buttons short labels
  touchJump: string;
  touchDodge: string;
  touchLight: string;
  touchHeavy: string;
  touchParry: string;
  touchSpecial: string;
  touchSwitch: string;
  touchEclipse: string;
  touchLock: string;
  touchPistols: string;
  // Forge Materials & Switch Passives
  forgeOreLabel: string;
  eclipseCoresLabel: string;
  switchPassiveSword: string;
  switchPassiveScythe: string;
  switchPassiveBlades: string;
  switchPassivePistols: string;
  forgeBonusLabel: string;
  materialsCollected: string;
  // HUD
  hudWave: string;
  hudBossWave: string;
  hudNightmare: string;
  hudSwitch: string;
  hudAwakening: string;
  hudParryReady: string;
  hudPausedTip: string;
  hudOffline: string;
  // Armory
  armoryTitle: string;
  weaponsTab: string;
  skillTreeTab: string;
  runesTab: string;
  bestiaryTab: string;
  equipped: string;
  equip: string;
  upgrade: string;
  maxLevel: string;
  unlock: string;
  unlockCost: string;
  // PWA / Android APK Modal
  installTitle: string;
  installSub: string;
  installNowBtn: string;
  installOfflineReady: string;
  installStepPwa: string;
  installStepPwaDesc: string;
  installStepIos: string;
  installStepIosDesc: string;
  installStepApk: string;
  installStepApkDesc: string;
  installAlreadyInstalled: string;
  androidApkMenu: string;
  apkGitHubTitle: string;
  apkGitHubDesc: string;
  apkGitHubSteps: string[];
  apkLocalTitle: string;
  apkLocalDesc: string;
  apkOutputPathLabel: string;
  apkCopyCommands: string;
  apkCopied: string;
  apkNativeRunning: string;
  // Tutorial
  tutorialTitle: string;
  tutorialSkip: string;
  tutorialPrev: string;
  tutorialNext: string;
  tutorialStart: string;
  // 3D Mode Additions
  mode2D: string;
  mode3D: string;
  mode2DDesc: string;
  mode3DDesc: string;
  road3DTitle: string;
  road3DSubtitle: string;
  chamberLabel: string;
  cameraDistance3D: string;
  cameraSensitivity3D: string;
  invertCameraY3D: string;
  touchCameraHint: string;
  realmCleared3DLabel: string;
  nightmare3DLockedTip: string;
}

const UI_COPY: Record<Language, UiCopy> = {
  en: {
    titleTagline: 'A Vampire Action Roguelite',
    titleSub: 'Crimson Pact · Parries · Multi-Phase Vampire Lords',
    vampireLorePill: 'You are a Vampire Hunter — every foe shares your cursed blood, lost to the Eclipse.',
    enterEclipse: 'Enter the Eclipse',
    castleRoad: 'Castle Road',
    armory: 'Blood Armory',
    tutorial: 'How to Fight',
    options: 'Options',
    ost: 'Soundtrack',
    androidApp: 'Android / APK',
    shardsLabel: 'Crimson Shards',
    clearedLabel: 'Castles Cleared',
    nightmareClearedLabel: 'Nightmare Road',
    bestRankLabel: 'Best Rank',
    killsLabel: 'Vampires Slain',
    close: 'Close',
    back: 'Back',
    resume: 'Resume Hunt',
    restartStage: 'Restart Castle',
    returnTitle: 'Return to Title',
    gamePaused: 'Hunt Paused',
    runStats: 'Run Telemetry',
    chooseRelic: 'Select a Blood Relic',
    healShrine: 'Crimson Font (+45 HP)',
    healShrineDesc: 'Drink purified vitae to restore 45 Health before advancing.',
    victoryTitle: 'Eclipse Conquered',
    defeatTitle: 'Claimed by the Blood Moon',
    shardsBanked: 'Shards Claimed',
    retry: 'Hunt Again',
    roadTitle: 'The Gothic Castle Road',
    roadSubtitle: 'March from fortress to fortress along the Blood Moon road. Clear all 10 castles to unlock the Nightmare Road.',
    normalRoadTab: 'Crimson Road (I–X)',
    nightmareRoadTab: 'Nightmare Eclipse Road',
    nightmareLockedTip: 'Clear all 10 castles on the Crimson Road to unlock the Nightmare Road (+more foes, spikes & pendulums).',
    nightmareActiveBanner: 'NIGHTMARE ROAD: +55% Enemy HP · Extra Vampires · Extra Stage Traps · 2× Shards',
    oathTitle: 'Moonlight Oath',
    oathStandard: 'Silver Pact',
    oathStandardDesc: 'Balanced hunt across the cursed castles.',
    oathBloodMoon: 'Blood Moon (+35% Shards)',
    oathBloodMoonDesc: 'Enemies surge faster with fierce ambushes.',
    oathGlass: 'Fragile Vessel (+50% Shards)',
    oathGlassDesc: 'Deal 35% higher damage, take 35% more.',
    selectedCastle: 'Selected Stronghold',
    missionBriefLabel: 'Mission Objective',
    stageHazardLabel: 'Stronghold Hazards',
    bossDossierLabel: 'Vampire Sovereign',
    bossTrickLabel: 'Boss Combat Trick',
    beginHunt: 'March to Castle',
    beginNightmareHunt: 'Enter Nightmare Castle',
    skip: 'Skip',
    next: 'Continue',
    enterBattle: 'Draw Steel',
    unknownName: 'The Veiled Unknown',
    unknownRole: 'Crimson Patron · Shadow Informant',
    kaelenName: 'Kaelen Noctis',
    kaelenRole: 'Bound Vampire · Eclipse Blade',
    settingsTitle: 'Sanctum Settings',
    languageLabel: 'Language',
    audioTab: 'Audio',
    visualTab: 'Visuals',
    controlsTab: 'Touch & Pad',
    musicVolume: 'Music Volume',
    sfxVolume: 'SFX Volume',
    muteAll: 'Mute All Audio',
    qualityLabel: 'Render Quality',
    fpsLabel: 'Frame Cap',
    screenShake: 'Impact Shake',
    touchMode: 'Touch Buttons',
    touchModeAuto: 'Auto (Touch)',
    touchModeAlways: 'Always On',
    touchModeOff: 'Hidden',
    touchSize: 'Button Size',
    touchOpacity: 'Button Opacity',
    touchPreviewTitle: 'Live Touch Button Preview',
    controllerStyle: 'Controller Icons (Sony / Xbox)',
    controllerAuto: 'Auto Detect',
    controllerPS: 'PlayStation (✕ ◯ □ △)',
    controllerXbox: 'Xbox (A B X Y)',
    controllerVibration: 'Controller Rumble',
    detectedController: 'Connected',
    noController: 'No controller detected — press any button on DualSense, DualShock or Xbox pad',
    resetSave: 'Reset Progress',
    resetConfirm: 'Tap again to confirm full reset',
    touchJump: 'JUMP',
    touchDodge: 'DASH',
    touchLight: 'SLASH',
    touchHeavy: 'HEAVY',
    touchParry: 'PARRY',
    touchSpecial: 'ART',
    touchSwitch: 'SWAP',
    touchEclipse: 'ECLIPSE',
    touchLock: 'LOCK',
    touchPistols: 'GUNS',
    forgeOreLabel: 'Bloodsteel Ore',
    eclipseCoresLabel: 'Eclipse Cores',
    switchPassiveSword: 'Switch Burst: Flame Cleave + Ignites Burn',
    switchPassiveScythe: 'Switch Burst: Vortex Pulls Foes Inward',
    switchPassiveBlades: 'Switch Burst: Frost Nova Freezes Foes',
    switchPassivePistols: 'Switch Burst: 360° Snap Volley',
    forgeBonusLabel: 'Forge Mastery',
    materialsCollected: 'Materials Salvaged',
    hudWave: 'WAVE',
    hudBossWave: 'SOVEREIGN',
    hudNightmare: 'NIGHTMARE',
    hudSwitch: 'Swap',
    hudAwakening: 'ECLIPSE',
    hudParryReady: 'COUNTER',
    hudPausedTip: 'Hold ↓ + Attack for Dive Slam · ↑ + Heavy for Launcher',
    hudOffline: 'Offline Ready',
    armoryTitle: 'The Blood Armory',
    weaponsTab: 'Weapons',
    skillTreeTab: 'Blood Tree',
    runesTab: 'Runes',
    bestiaryTab: 'Vampire Bestiary',
    equipped: 'Equipped',
    equip: 'Equip',
    upgrade: 'Forge',
    maxLevel: 'Maxed',
    unlock: 'Unseal',
    unlockCost: 'Cost',
    installTitle: 'Android APK & Mobile Installation',
    installSub: 'Download app-debug.apk from GitHub Actions, build locally with Capacitor, or install directly.',
    installNowBtn: 'Install App on Device',
    installOfflineReady: 'Offline mode active · Fullscreen Landscape · Touch & Controller Ready',
    installStepPwa: '3. Instant Browser App Install (Zero Waiting)',
    installStepPwaDesc: 'Install directly via Android Chrome to get a standalone fullscreen app icon with offline play, haptic rumble, and zero browser bars.',
    installStepIos: 'iPhone / iPad Safari Install',
    installStepIosDesc: 'Tap the Share button in Safari, then choose "Add to Home Screen" for fullscreen play.',
    installStepApk: '2. Local Capacitor Build (app-debug.apk)',
    installStepApkDesc: 'Requires Node.js 22+, JDK 21, and Android SDK / Android Studio. Run the commands below to compile the APK locally:',
    installAlreadyInstalled: 'App Installed as Standalone',
    androidApkMenu: 'Download Android APK',
    apkGitHubTitle: '1. Download Ready app-debug.apk (GitHub Actions Artifacts)',
    apkGitHubDesc: 'GitHub Actions automatically builds the installable Android APK using Capacitor (.github/workflows/android-apk.yml) with zero local Android setup:',
    apkGitHubSteps: [
      'Push this project to your GitHub repository (main or master branch).',
      'Open the Actions tab on GitHub and select "Build Android APK" (click "Run workflow" if triggering manually).',
      'Once the build completes, scroll down to Artifacts and download "NIGHTFALL-ECLIPSE-debug-apk".',
      'Extract the ZIP archive to obtain app-debug.apk, open it on your Android device, allow "Install unknown apps", and tap Install.',
    ],
    apkLocalTitle: '2. Build app-debug.apk Locally via Capacitor',
    apkLocalDesc: 'Using capacitor.config.json (com.nightfalleclipse.game), run these commands in the project root:',
    apkOutputPathLabel: 'Generated APK file:',
    apkCopyCommands: 'Copy Commands',
    apkCopied: 'Copied!',
    apkNativeRunning: 'Running inside Native Android APK',
    tutorialTitle: 'Vampire Lore & Combat Guide',
    tutorialSkip: 'Skip Guide',
    tutorialPrev: 'Previous',
    tutorialNext: 'Next',
    tutorialStart: 'Begin the Hunt',
    mode2D: '2D MODE',
    mode3D: '3D MODE',
    mode2DDesc: 'Classic 2.5D Gothic Castle Road',
    mode3DDesc: 'Third-Person 3D DMC4 Action Realms',
    road3DTitle: '3D Abyssal Realms',
    road3DSubtitle: 'Explore 4 interconnected multi-chamber 3D strongholds. Clear all 4 realms to unlock 3D Nightmare difficulty.',
    chamberLabel: 'CHAMBER',
    cameraDistance3D: '3D Camera Distance',
    cameraSensitivity3D: '3D Camera Sensitivity',
    invertCameraY3D: 'Invert Camera Vertical Axis',
    touchCameraHint: 'Drag open right screen to rotate 3D camera',
    realmCleared3DLabel: '3D Realms Cleared',
    nightmare3DLockedTip: 'Clear all 4 3D realms to unlock 3D Nightmare mode (+harder waves & traps).',
  },
  ar: {
    titleTagline: 'لعبة أكشن روجلايت لمصاصي الدماء',
    titleSub: 'عهد الدم · الصدّ المثالي · معارك زعماء مصاصي الدماء',
    vampireLorePill: 'أنت صياد مصاص دماء — وكل أعدائك مصاصو دماء مثلك لكنهم فقدوا السيطرة تحت قمر الخسوف.',
    enterEclipse: 'ابدأ رحلة الخسوف',
    castleRoad: 'طريق القلاع',
    armory: 'ترسانة الدم',
    tutorial: 'طريقة القتال والقصة',
    options: 'الإعدادات',
    ost: 'الموسيقى',
    androidApp: 'تثبيت أندرويد / APK',
    shardsLabel: 'شظايا القرمزي',
    clearedLabel: 'القلاع المختومة',
    nightmareClearedLabel: 'طريق الكابوس',
    bestRankLabel: 'أعلى رتبة',
    killsLabel: 'مصاصو دماء هُزموا',
    close: 'إغلاق',
    back: 'رجوع',
    resume: 'استكمال الصيد',
    restartStage: 'إعادة القلعة',
    returnTitle: 'العودة للقائمة',
    gamePaused: 'تم إيقاف القتال',
    runStats: 'إحصائيات الجولة',
    chooseRelic: 'اختر أثر الدم',
    healShrine: 'نبع الدم النقي (+45 صحة)',
    healShrineDesc: 'استعد 45 نقطة صحة قبل التقدم للموجة التالية.',
    victoryTitle: 'تم كسر الخسوف',
    defeatTitle: 'سقطت تحت قمر الدم',
    shardsBanked: 'الشظايا المكتسبة',
    retry: 'قاتل مجدداً',
    roadTitle: 'طريق القلاع القوطية',
    roadSubtitle: 'اسلك الطريق من قلعة إلى أخرى. عند ختم القلاع العشر يُفتح طريق ثانٍ أشد صعوبة بأعداء وأفخاخ أكثر.',
    normalRoadTab: 'الطريق الأول (١–١٠)',
    nightmareRoadTab: 'طريق الكابوس (صعوبة مضاعفة)',
    nightmareLockedTip: 'اختم جميع القلاع العشر في الطريق الأول لفتح طريق الكابوس (+أعداء إضافيين وأفخاخ أكثر).',
    nightmareActiveBanner: 'طريق الكابوس: +55% صحة للأعداء · أعداء أكثر · فخاخ إضافية · شظايا مضاعفة ×2',
    oathTitle: 'قسم القمر',
    oathStandard: 'العهد الفضي',
    oathStandardDesc: 'صعوبة متوازنة على طول طريق القلاع.',
    oathBloodMoon: 'قمر الدم (+35% شظايا)',
    oathBloodMoonDesc: 'الأعداء أسرع وأكثر شراسة مع كمائن إضافية.',
    oathGlass: 'جسد هش (+50% شظايا)',
    oathGlassDesc: 'ضررك أعلى بـ 35% وتستقبل ضرراً أعلى بـ 35%.',
    selectedCastle: 'القلعة المختارة',
    missionBriefLabel: 'مهمة المرحلة',
    stageHazardLabel: 'عوائق القلعة',
    bossDossierLabel: 'زعيم القلعة',
    bossTrickLabel: 'حيلة الزعيم في القتال',
    beginHunt: 'انطلق نحو القلعة',
    beginNightmareHunt: 'ادخل قلعة الكابوس',
    skip: 'تخطي',
    next: 'التالي',
    enterBattle: 'اسحب نصلك',
    unknownName: 'المجهول ذو الوشاح',
    unknownRole: 'مرشد الظلال · مانح المهمات',
    kaelenName: 'كايلن نوكتيس',
    kaelenRole: 'مصاص الدماء المقيد · نصل الخسوف',
    settingsTitle: 'إعدادات المعبد',
    languageLabel: 'اللغة',
    audioTab: 'الصوت',
    visualTab: 'الرسوم',
    controlsTab: 'اللمس والكنترولر',
    musicVolume: 'صوت الموسيقى',
    sfxVolume: 'صوت المؤثرات',
    muteAll: 'كتم كل الأصوات',
    qualityLabel: 'جودة الرسوم',
    fpsLabel: 'حد الإطارات',
    screenShake: 'اهتزاز الضربات',
    touchMode: 'أزرار اللمس',
    touchModeAuto: 'تلقائي للهاتف',
    touchModeAlways: 'ظاهرة دائماً',
    touchModeOff: 'مخفية',
    touchSize: 'حجم أزرار اللمس',
    touchOpacity: 'شفافية أزرار اللمس',
    touchPreviewTitle: 'معاينة شكل الأزرار',
    controllerStyle: 'أيقونات الكنترولر (سوني / إكسبوكس)',
    controllerAuto: 'كشف تلقائي',
    controllerPS: 'سوني بلايستيشن (✕ ◯ □ △)',
    controllerXbox: 'إكسبوكس (A B X Y)',
    controllerVibration: 'اهتزاز الكنترولر',
    detectedController: 'متصل',
    noController: 'لا يوجد كنترولر متصل — اضغط أي زر في يد Sony أو Xbox للتعرف عليها فوراً',
    resetSave: 'تصفير التقدم',
    resetConfirm: 'اضغط مرة أخرى لتأكيد الحذف',
    touchJump: 'قفز',
    touchDodge: 'مراوغة',
    touchLight: 'ضربة',
    touchHeavy: 'قوية',
    touchParry: 'صدّ',
    touchSpecial: 'مهارة',
    touchSwitch: 'تبديل',
    touchEclipse: 'خسوف',
    touchLock: 'تثبيت',
    touchPistols: 'مسدسان',
    forgeOreLabel: 'معدن فولاذ الدم',
    eclipseCoresLabel: 'نوى الخسوف',
    switchPassiveSword: 'عند التبديل: ضربة نارية متفجرة تحرق الأعداء',
    switchPassiveScythe: 'عند التبديل: دوامة تسحب الأعداء القريبين نحوك',
    switchPassiveBlades: 'عند التبديل: صقيع يجمّد الأعداء القريبين فوراً',
    switchPassivePistols: 'عند التبديل: وابل طلقات سريعة 360°',
    forgeBonusLabel: 'قوة الصياغة',
    materialsCollected: 'الموارد المُلتقطة',
    hudWave: 'موجة',
    hudBossWave: 'الزعيم',
    hudNightmare: 'كابوس',
    hudSwitch: 'سلاح',
    hudAwakening: 'خسوف',
    hudParryReady: 'مضاد',
    hudPausedTip: 'اضغط أسفل + هجوم للسقوط الساحق · أعلى + ثقيل للرفع بالهواء',
    hudOffline: 'يعمل بدون إنترنت',
    armoryTitle: 'ترسانة الدم',
    weaponsTab: 'الأسلحة',
    skillTreeTab: 'شجرة الدم',
    runesTab: 'الرونز',
    bestiaryTab: 'موسوعة مصاصي الدماء',
    equipped: 'مُجهز',
    equip: 'تجهيز',
    upgrade: 'ترقية',
    maxLevel: 'أقصى مستوى',
    unlock: 'فتح الختم',
    unlockCost: 'التكلفة',
    installTitle: 'تحميل ملف APK للأندرويد والتثبيت',
    installSub: 'حمّل ملف app-debug.apk الجاهز من GitHub Actions أو ابنِه محلياً عبر Capacitor.',
    installNowBtn: 'تثبيت التطبيق الآن على الهاتف',
    installOfflineReady: 'جاهز للعمل أوفلاين · وضع الشاشة الكاملة · دعم اللمس ويد سوني وإكسبوكس',
    installStepPwa: '٣. التثبيت الفوري من المتصفح (بدون انتظار)',
    installStepPwaDesc: 'اضغط "تثبيت التطبيق الآن" من متصفح Chrome في هاتفك لتظهر اللعبة بأيقونة مستقلة وملء الشاشة وبدون شريط المتصفح.',
    installStepIos: 'تثبيت على آيفون / آيباد',
    installStepIosDesc: 'من متصفح Safari اضغط زر المشاركة ثم اختر "إضافة إلى الشاشة الرئيسية".',
    installStepApk: '٢. البناء المحلي لملف app-debug.apk عبر Capacitor',
    installStepApkDesc: 'يتطلب Node.js 22+ و JDK 21 و Android SDK / Android Studio. نفّذ الأوامر التالية في مجلد المشروع:',
    installAlreadyInstalled: 'التطبيق مثبت بالفعل بوضع ملء الشاشة',
    androidApkMenu: 'تحميل نسخة Android APK',
    apkGitHubTitle: '١. تحميل app-debug.apk الجاهز من GitHub Actions (Artifacts)',
    apkGitHubDesc: 'تم تجهيز مسار البناء التلقائي (.github/workflows/android-apk.yml) لتوليد ملف APK قابل للتثبيت مباشرة دون تثبيت Android Studio على جهازك:',
    apkGitHubSteps: [
      'ارفع ملفات المشروع إلى مستودعك على GitHub (فرع main أو master).',
      'افتح تبويب Actions في GitHub واختر مسار "Build Android APK" (أو اضغط "Run workflow" للتشغيل اليدوي).',
      'بعد اكتمال البناء باللون الأخضر، انزل إلى قسم Artifacts في الأسفل وحمّل الملف "NIGHTFALL-ECLIPSE-debug-apk".',
      'فُكّ ضغط الملف لاستخراج app-debug.apk، ثم انقله إلى هاتفك الأندرويد وافتحه، وفعّل خيار "التثبيت من مصادر غير معروفة" عند الطلب ثم اضغط تثبيت.',
    ],
    apkLocalTitle: '٢. البناء المحلي عبر Capacitor',
    apkLocalDesc: 'يعتمد على إعدادات capacitor.config.json (com.nightfalleclipse.game) وأوامر البناء الجاهزة:',
    apkOutputPathLabel: 'مسار ملف APK الناتج:',
    apkCopyCommands: 'نسخ الأوامر',
    apkCopied: 'تم النسخ',
    apkNativeRunning: 'تعمل اللعبة الآن كتطبيق Android APK أصلي',
    tutorialTitle: 'القصة المختصرة وطريقة القتال',
    tutorialSkip: 'تخطي',
    tutorialPrev: 'السابق',
    tutorialNext: 'التالي',
    tutorialStart: 'ابدأ الصيد الآن',
    mode2D: 'وضع 2D',
    mode3D: 'وضع 3D',
    mode2DDesc: 'طريق القلاع الكلاسيكي ثنائي الأبعاد',
    mode3DDesc: 'أكشن ثلاثي الأبعاد بالكاميرا الحرة (DMC4)',
    road3DTitle: 'العوالم ثلاثية الأبعاد (3D)',
    road3DSubtitle: 'استكشف 4 قلاع وغرف ثلاثية الأبعاد متصلة بالكامل. اختم جميع العوالم الأربعة لفتح صعوبة الكابوس.',
    chamberLabel: 'القاعة',
    cameraDistance3D: 'مسافة الكاميرا (3D)',
    cameraSensitivity3D: 'حساسية دوران الكاميرا (3D)',
    invertCameraY3D: 'عكس محور الكاميرا العمودي',
    touchCameraHint: 'اسحب على يمين الشاشة لتدوير الكاميرا',
    realmCleared3DLabel: 'عوالم 3D المختومة',
    nightmare3DLockedTip: 'اختم جميع العوالم الأربعة لفتح صعوبة الكابوس في وضع 3D.',
  },
  fr: {
    titleTagline: 'Roguelite Action Gothique Vampirique',
    titleSub: 'Pacte Écarlate · Parades · Seigneurs Vampires',
    vampireLorePill: 'Vous êtes un Vampire lié par serment — vos ennemis ont cédé à la folie de la Lune de Sang.',
    enterEclipse: "Entrer dans l'Éclipse",
    castleRoad: 'Route des Châteaux',
    armory: 'Armurerie de Sang',
    tutorial: 'Histoire & Combat',
    options: 'Options',
    ost: 'Bande-Son',
    androidApp: 'Android / APK',
    shardsLabel: 'Éclats Écarlates',
    clearedLabel: 'Châteaux Vaincus',
    nightmareClearedLabel: 'Route Cauchemar',
    bestRankLabel: 'Meilleur Rang',
    killsLabel: 'Vampires Abattus',
    close: 'Fermer',
    back: 'Retour',
    resume: 'Reprendre',
    restartStage: 'Recommencer',
    returnTitle: 'Menu Principal',
    gamePaused: 'Chasse en Pause',
    runStats: 'Bilan de Chasse',
    chooseRelic: 'Choisir une Relique',
    healShrine: 'Calice Purifié (+45 PV)',
    healShrineDesc: 'Restaurez 45 PV avant le prochain assaut.',
    victoryTitle: 'Éclipse Brisée',
    defeatTitle: 'Terrassé par la Lune',
    shardsBanked: 'Éclats Récoltés',
    retry: 'Rechasser',
    roadTitle: 'La Route des Châteaux',
    roadSubtitle: 'Progressez de forteresse en forteresse. Terminez les 10 châteaux pour débloquer la Route du Cauchemar.',
    normalRoadTab: 'Route Écarlate (I–X)',
    nightmareRoadTab: 'Route du Cauchemar',
    nightmareLockedTip: 'Terminez les 10 châteaux pour débloquer une seconde route plus difficile avec plus d’ennemis et de pièges.',
    nightmareActiveBanner: 'CAUCHEMAR : +55% PV Ennemis · Vagues Renforcées · Pièges Doubles · 2× Éclats',
    oathTitle: 'Serment Lunaire',
    oathStandard: 'Pacte d’Argent',
    oathStandardDesc: 'Équilibre classique sur la route des châteaux.',
    oathBloodMoon: 'Lune de Sang (+35% Éclats)',
    oathBloodMoonDesc: 'Ennemis plus rapides et embuscades continues.',
    oathGlass: 'Vaisseau Fragile (+50% Éclats)',
    oathGlassDesc: '+35% dégâts infligés et +35% dégâts subis.',
    selectedCastle: 'Forteresse Choisie',
    missionBriefLabel: 'Objectif de Mission',
    stageHazardLabel: 'Pièges du Château',
    bossDossierLabel: 'Seigneur Vampire',
    bossTrickLabel: 'Ruse du Boss',
    beginHunt: 'Assiéger le Château',
    beginNightmareHunt: 'Entrer en Cauchemar',
    skip: 'Passer',
    next: 'Continuer',
    enterBattle: 'Dégainer',
    unknownName: 'L’Inconnu Voilé',
    unknownRole: 'Émissaire de l’Ombre',
    kaelenName: 'Kaelen Noctis',
    kaelenRole: 'Vampire Assermenté · Lame d’Éclipse',
    settingsTitle: 'Paramètres du Sanctuaire',
    languageLabel: 'Langue',
    audioTab: 'Audio',
    visualTab: 'Visuels',
    controlsTab: 'Tactile & Manette',
    musicVolume: 'Volume Musique',
    sfxVolume: 'Volume Effets',
    muteAll: 'Couper le Son',
    qualityLabel: 'Qualité Graphique',
    fpsLabel: 'Limite FPS',
    screenShake: 'Secousses',
    touchMode: 'Boutons Tactiles',
    touchModeAuto: 'Auto (Tactile)',
    touchModeAlways: 'Toujours Actifs',
    touchModeOff: 'Masqués',
    touchSize: 'Taille Tactile',
    touchOpacity: 'Opacité Tactile',
    touchPreviewTitle: 'Aperçu des Boutons',
    controllerStyle: 'Icônes Manette (Sony / Xbox)',
    controllerAuto: 'Détection Auto',
    controllerPS: 'PlayStation (✕ ◯ □ △)',
    controllerXbox: 'Xbox (A B X Y)',
    controllerVibration: 'Vibrations Manette',
    detectedController: 'Connectée',
    noController: 'Aucune manette détectée — appuyez sur une touche DualSense ou Xbox',
    resetSave: 'Réinitialiser',
    resetConfirm: 'Appuyez encore pour confirmer',
    touchJump: 'SAUT',
    touchDodge: 'ESQ',
    touchLight: 'COUP',
    touchHeavy: 'LOURD',
    touchParry: 'PARADE',
    touchSpecial: 'ART',
    touchSwitch: 'ARME',
    touchEclipse: 'ÉCLIPSE',
    touchLock: 'CIBLE',
    touchPistols: 'PISTOLETS',
    forgeOreLabel: 'Minerai de Sang',
    eclipseCoresLabel: 'Cœurs d’Éclipse',
    switchPassiveSword: 'Switch : Explosion de Flammes & Brûlure',
    switchPassiveScythe: 'Switch : Vortex Attirant les Ennemis',
    switchPassiveBlades: 'Switch : Nova Glaciale Gélifiant la Zone',
    switchPassivePistols: 'Switch : Salve Éclair à 360°',
    forgeBonusLabel: 'Maîtrise de Forge',
    materialsCollected: 'Matériaux Récoltés',
    hudWave: 'VAGUE',
    hudBossWave: 'SEIGNEUR',
    hudNightmare: 'CAUCHEMAR',
    hudSwitch: 'Arme',
    hudAwakening: 'ÉCLIPSE',
    hudParryReady: 'RIPOSTE',
    hudPausedTip: 'Maintenez ↓ + Attaque pour plonger · ↑ + Lourd pour projeter',
    hudOffline: 'Hors-ligne Prêt',
    armoryTitle: 'Armurerie de Sang',
    weaponsTab: 'Armes',
    skillTreeTab: 'Arbre de Sang',
    runesTab: 'Runes',
    bestiaryTab: 'Bestiaire Vampire',
    equipped: 'Équipé',
    equip: 'Équiper',
    upgrade: 'Forger',
    maxLevel: 'Max',
    unlock: 'Briser Sceau',
    unlockCost: 'Coût',
    installTitle: 'Téléchargement APK Android & Installation',
    installSub: 'Téléchargez app-debug.apk depuis GitHub Actions ou compilez-le localement via Capacitor.',
    installNowBtn: "Installer l'Application",
    installOfflineReady: 'Hors-ligne prêt · Plein Écran · Tactile & Manettes Sony/Xbox',
    installStepPwa: '3. Installation Instantanée via Navigateur (PWA)',
    installStepPwaDesc: 'Installez directement depuis Chrome Android pour jouer en plein écran sans barre navigateur.',
    installStepIos: 'Installation iPhone / iPad',
    installStepIosDesc: 'Dans Safari, touchez Partager puis « Sur l’écran d’accueil ».',
    installStepApk: '2. Compilation Locale via Capacitor (app-debug.apk)',
    installStepApkDesc: 'Nécessite Node.js 22+, JDK 21 et Android SDK / Android Studio. Exécutez les commandes ci-dessous :',
    installAlreadyInstalled: 'Application déjà installée',
    androidApkMenu: 'Télécharger APK Android',
    apkGitHubTitle: '1. Télécharger app-debug.apk prêt (GitHub Actions Artifacts)',
    apkGitHubDesc: 'Le workflow (.github/workflows/android-apk.yml) compile automatiquement un APK installable sans configuration locale :',
    apkGitHubSteps: [
      'Poussez ce projet sur votre dépôt GitHub (branche main ou master).',
      'Ouvrez l’onglet Actions sur GitHub et sélectionnez « Build Android APK » (ou cliquez sur « Run workflow »).',
      'Une fois terminé, descendez jusqu’à Artifacts et téléchargez « NIGHTFALL-ECLIPSE-debug-apk ».',
      'Décompressez l’archive ZIP pour récupérer app-debug.apk, ouvrez-le sur Android, autorisez « Sources inconnues » puis touchez Installer.',
    ],
    apkLocalTitle: '2. Compilation Locale via Capacitor',
    apkLocalDesc: 'Utilise capacitor.config.json (com.nightfalleclipse.game) et les scripts intégrés :',
    apkOutputPathLabel: 'Fichier APK généré :',
    apkCopyCommands: 'Copier les commandes',
    apkCopied: 'Copié !',
    apkNativeRunning: 'Exécution en mode APK Android natif',
    tutorialTitle: 'Histoire & Guide de Combat',
    tutorialSkip: 'Passer',
    tutorialPrev: 'Précédent',
    tutorialNext: 'Suivant',
    tutorialStart: 'Lancer la Chasse',
    mode2D: 'MODE 2D',
    mode3D: 'MODE 3D',
    mode2DDesc: 'Route des Châteaux 2.5D Classique',
    mode3DDesc: 'Action 3D Troisième Personne (DMC4)',
    road3DTitle: 'Royaumes 3D Gothiques',
    road3DSubtitle: 'Explorez 4 forteresses 3D interconnectées. Terminez les 4 royaumes pour débloquer le Cauchemar 3D.',
    chamberLabel: 'SALLE',
    cameraDistance3D: 'Distance Caméra 3D',
    cameraSensitivity3D: 'Sensibilité Caméra 3D',
    invertCameraY3D: 'Inverser Axe Vertical Caméra',
    touchCameraHint: 'Glissez à droite pour pivoter la caméra 3D',
    realmCleared3DLabel: 'Royaumes 3D Vaincus',
    nightmare3DLockedTip: 'Terminez les 4 royaumes 3D pour débloquer le mode Cauchemar 3D.',
  },
};

export function getUiCopy(lang: Language): UiCopy {
  return UI_COPY[lang] || UI_COPY.en;
}

export const BIOME_COPY: Record<Language, Record<BiomeId, LocalizedBiomeContent>> = {
  en: {
    cathedral: {
      name: 'The Forgotten Cathedral',
      chapter: 'Castle I',
      subtitle: 'Crimson Nave of Silver Moonlight',
      roadMission: 'Breach the outer nave and silence the frenzied choir.',
      hazardWarning: 'Shatterable Pillars & Crimson Floor Spikes.',
    },
    forest: {
      name: 'The Ashen Forest',
      chapter: 'Castle II',
      subtitle: 'Cemetery Lanterns of Weeping Ironwood',
      roadMission: 'Cross the cursed graves and intercept the Dread Vanguard.',
      hazardWarning: 'Erupting Blood Vents & Floor Spikes.',
    },
    catacombs: {
      name: 'The Sunken Catacombs',
      chapter: 'Castle III',
      subtitle: 'Ossuary of Spectral Ghostfire',
      roadMission: 'Descend into the marrow vaults and purge the necromancy coven.',
      hazardWarning: 'Dense Spikes & Spectral Blood Vents.',
    },
    courtyard: {
      name: 'The Moonlit Courtyard',
      chapter: 'Castle IV',
      subtitle: 'Iron Gates Under the Pale Fang Moon',
      roadMission: 'Fight past winged watchers guarding the inner castle bridge.',
      hazardWarning: 'Swinging Guillotine Pendulums & Pillars.',
    },
    castle: {
      name: 'The Cursed Castle',
      chapter: 'Castle V',
      subtitle: 'Blood-Moon Velvet Battlements',
      roadMission: 'Storm the crimson ramparts and break Lord Vaelen’s guard.',
      hazardWarning: 'Swinging Pendulums & Spiked Trenches.',
    },
    opera: {
      name: 'The Phantom Opera',
      chapter: 'Castle VI',
      subtitle: 'Velvet Balconies & Chandeliers of Sorrow',
      roadMission: 'Survive the aristocrat ambush in the Grand Hall.',
      hazardWarning: 'Blood Vents & Pendulum Traps.',
    },
    belfry: {
      name: 'The Crimson Belfry',
      chapter: 'Castle VII',
      subtitle: 'Clockwork Spires of the Vampire Court',
      roadMission: 'Ascend the midnight gears and halt the Blood Matriarch.',
      hazardWarning: 'Twin Clockwork Pendulums & Spikes.',
    },
    ossuary: {
      name: 'The Pale Ossuary',
      chapter: 'Castle VIII',
      subtitle: 'Bone Chandeliers & Ash-Choked Vaults',
      roadMission: 'Shatter the immortal vanguard protecting the upper reliquary.',
      hazardWarning: 'Double Spike Fields & Blood Vents.',
    },
    ballroom: {
      name: 'The Scarlet Ballroom',
      chapter: 'Castle IX',
      subtitle: 'Mirrored Halls of the Vampire Sovereign',
      roadMission: 'Cut through the royal vampire court before the final altar.',
      hazardWarning: 'Pendulums, Blood Vents & Cover Pillars.',
    },
    temple: {
      name: 'The Abyssal Temple',
      chapter: 'Castle X',
      subtitle: 'Sanctum of the Crimson Eclipse',
      roadMission: 'Confront Seraphiel and end the eternal Blood Moon madness.',
      hazardWarning: 'All Stronghold Traps Active.',
    },
  },
  ar: {
    cathedral: {
      name: 'الكاتدرائية المنسية',
      chapter: 'القلعة ١',
      subtitle: 'بهو القمر الفضي والزجاج القرمزي',
      roadMission: 'اخترق البهو الخارجي وأوقف الجوقة المسعورة من مصاصي الدماء.',
      hazardWarning: 'أعمدة قابلة للتحطيم وأشواك أرضية قرمزية.',
    },
    forest: {
      name: 'غابة الرماد',
      chapter: 'القلعة ٢',
      subtitle: 'فوانيس المقابر بين الأشجار المحترقة',
      roadMission: 'اعبر القبور الملعونة واعترض طليعة الفرسان الممسوسين.',
      hazardWarning: 'فوهات دم متفجرة وأشواك أرضية.',
    },
    catacombs: {
      name: 'السراديب الغارقة',
      chapter: 'القلعة ٣',
      subtitle: 'مقابر اللهب الشبحية تحت الأرض',
      roadMission: 'اهبط إلى أقبية العظام ودمّر طائفة استحضار الدماء.',
      hazardWarning: 'أشواك كثيفة وفوهات دم متكررة.',
    },
    courtyard: {
      name: 'الساحة المقمرة',
      chapter: 'القلعة ٤',
      subtitle: 'بوابات الحديد تحت هلال الأنياب',
      roadMission: 'تخطَّ الحراس المجنحين على جسر القلعة الداخلي.',
      hazardWarning: 'نصل البندول المتأرجح وأعمدة الحماية.',
    },
    castle: {
      name: 'القلعة الملعونة',
      chapter: 'القلعة ٥',
      subtitle: 'أسوار المخمل القرمزي وقمر الدم',
      roadMission: 'اقتحم الأسوار العليا واكسر درع اللورد فايلن.',
      hazardWarning: 'بندول حديدي متأرجح وخنادق أشواك.',
    },
    opera: {
      name: 'أوبرا الأشباح',
      chapter: 'القلعة ٦',
      subtitle: 'شرفات المخمل وثريات الحزن',
      roadMission: 'انجُ من كمين نبلاء مصاصي الدماء داخل القاعة الكبرى.',
      hazardWarning: 'فوهات دم وبندولات قاتلة.',
    },
    belfry: {
      name: 'برج الأجراس القرمزي',
      chapter: 'القلعة ٧',
      subtitle: 'تروس منتصف الليل لبلاط مصاصي الدماء',
      roadMission: 'تسلّق تروس البرج وأوقف سيدة الدم قبل دقة الساعة الأخيرة.',
      hazardWarning: 'بندولان متعاكسان وأشواك أرضية.',
    },
    ossuary: {
      name: 'المعظمة الشاحبة',
      chapter: 'القلعة ٨',
      subtitle: 'ثريات العظام والأقبية المتجمدة',
      roadMission: 'اسحق الحرس الخالد الذي يحمي الممر العلوي للمعبد.',
      hazardWarning: 'حقول أشواك مزدوجة وفوهات دم.',
    },
    ballroom: {
      name: 'قاعة الرقص القرمزية',
      chapter: 'القلعة ٩',
      subtitle: 'مرايا البلاط الملكي لمصاصي الدماء',
      roadMission: 'شقّ طريقك وسط الحرس الملكي قبل الوصول إلى المذبح الأخير.',
      hazardWarning: 'بندولات وفوهات دم وأعمدة قتالية.',
    },
    temple: {
      name: 'معبد الهاوية',
      chapter: 'القلعة ١٠',
      subtitle: 'قدس الأقداس للخسوف الكلي',
      roadMission: 'واجه سيرافييل وأنهِ لعنة الخسوف التي أفقدت عشيرتك صوابها.',
      hazardWarning: 'جميع أفخاخ القلاع مفعلة معاً.',
    },
  },
  fr: {
    cathedral: {
      name: 'Cathédrale Oubliée',
      chapter: 'Château I',
      subtitle: 'Nef Écarlate au Clair de Lune',
      roadMission: 'Brisez la nef extérieure et faites taire le chœur enragé.',
      hazardWarning: 'Piliers destructibles & Piques écarlates.',
    },
    forest: {
      name: 'Forêt de Cendres',
      chapter: 'Château II',
      subtitle: 'Lanternes du Cimetière Maudit',
      roadMission: 'Traversez les tombes et interceptez l’Avant-Garde.',
      hazardWarning: 'Geysers de sang & Piques au sol.',
    },
    catacombs: {
      name: 'Catacombes Englouties',
      chapter: 'Château III',
      subtitle: 'Ossuaire aux Flammes Spectrales',
      roadMission: 'Purgez le coven nécromancien des profondeurs.',
      hazardWarning: 'Piques denses & Éruptions sanguines.',
    },
    courtyard: {
      name: 'Cour au Clair de Lune',
      chapter: 'Château IV',
      subtitle: 'Portes de Fer sous la Lune Croc',
      roadMission: 'Percez les gardes ailés du pont intérieur.',
      hazardWarning: 'Pendules tranchants & Piliers.',
    },
    castle: {
      name: 'Château Maudit',
      chapter: 'Château V',
      subtitle: 'Remparts de Velours Sanglant',
      roadMission: 'Prenez les remparts et affrontez le Seigneur Vaelen.',
      hazardWarning: 'Pendules & Tranchées à piques.',
    },
    opera: {
      name: 'Opéra Fantôme',
      chapter: 'Château VI',
      subtitle: 'Balcons de Velours & Lustres',
      roadMission: 'Survivez à l’embuscade des nobles vampires.',
      hazardWarning: 'Geysers de sang & Pendules.',
    },
    belfry: {
      name: 'Beffroi Écarlate',
      chapter: 'Château VII',
      subtitle: 'Horloges de la Cour Vampire',
      roadMission: 'Escaladez les rouages et stoppez la Matriarche.',
      hazardWarning: 'Doubles pendules & Piques.',
    },
    ossuary: {
      name: 'Ossuaire Pâle',
      chapter: 'Château VIII',
      subtitle: 'Caveaux d’Os et de Givre',
      roadMission: 'Écrasez la phalange immortelle du reliquaire.',
      hazardWarning: 'Piques doubles & Geysers.',
    },
    ballroom: {
      name: 'Salle de Bal Écarlate',
      chapter: 'Château IX',
      subtitle: 'Miroirs de la Cour Royale',
      roadMission: 'Frayez un chemin à travers la garde royale.',
      hazardWarning: 'Pendules, Geysers & Piliers.',
    },
    temple: {
      name: 'Temple Abyssal',
      chapter: 'Château X',
      subtitle: 'Sanctuaire de l’Éclipse Totale',
      roadMission: 'Affrontez Séraphiel pour briser la folie du sang.',
      hazardWarning: 'Tous les pièges sont actifs.',
    },
  },
};

export const BOSS_COPY: Record<Language, Record<string, LocalizedBossContent>> = {
  en: {
    boss_archbishop: {
      name: 'Malakor, Choir of Ash',
      title: 'Fallen Vampire Archbishop',
      lore: 'Once the High Confessor who sealed the cathedral’s blood chalice; when the Eclipse struck, he drank from it and succumbed to crimson madness.',
      trickHint: 'TRICK: His Bell Shockwave cannot be parried (red glint)—jump or dash through it! Parry his Crosier sweeps and Phase 2 dash lunges (gold glint).',
    },
    boss_necromancer: {
      name: 'Vesper, Bone Sovereign',
      title: 'Vampire Arch-Lich',
      lore: 'An elder blood-scholar who fused vampire vitae with ossuary necromancy to raise an undying army beneath the forest.',
      trickHint: 'TRICK: He hovers out of low swings—use Aerial combos or ↑+Heavy launchers! His green Ossuary Eruption is unblockable; wait at range then punish.',
    },
    boss_dread_knight: {
      name: 'Lord Vaelen',
      title: 'Sovereign Vampire Knight',
      lore: 'Your former mentor in the Nightfall Order. Broken by centuries of blood-thirst, he tests every challenger with obsidian ruin.',
      trickHint: 'TRICK: Almost every strike (even his Phase 2 Slam!) flashes GOLD—time your Parry to shatter his poise gauge in two counters.',
    },
    boss_blood_duchess: {
      name: 'Carmilla of the Belfry',
      title: 'Crimson Vampire Matriarch',
      lore: 'Ruler of the velvet court who turned the Grand Opera and Belfry into a hunting ground during the Eternal Eclipse.',
      trickHint: 'TRICK: She teleports into triple Blood-Needle volleys after dodging—Parry the needles back at her or dash behind her Scarlet Waltz!',
    },
    boss_eclipse_seraph: {
      name: 'Seraphiel',
      title: 'First Progenitor of the Eclipse',
      lore: 'The ancient vampire seraph whose awakened heart darkened the sun and drove all vampire bloodlines berserk.',
      trickHint: 'TRICK: Her Corona Nova turns the floor crimson (red glint—jump onto side balconies!), while her Judgment Dive is parryable for massive stun.',
    },
  },
  ar: {
    boss_archbishop: {
      name: 'مالاكور، رئيس جوقة الرماد',
      title: 'مطران مصاصي الدماء الساقط',
      lore: 'كان الحارس الأعلى لكأس الدم المقدس داخل الكاتدرائية، لكنه شرب منه ليلة الخسوف ففقد عقله وتحوّل لوحش متعطش للدماء.',
      trickHint: 'حيلة الزعيم: موجة الجرس الأرضية تلمع بالأحمر ولا يمكن صدّها — اقفز فوقها أو راوغ! أما ضربات الصولجان واندفاع المرحلة الثانية فتلمع بالذهب ويمكنك صدّها (Parry).',
    },
    boss_necromancer: {
      name: 'فيسبر، سيّد العظام',
      title: 'كاهن الموت ومصاص الدماء القديم',
      lore: 'عالِم دم قديم مزج سحر مصاصي الدماء باستحضار الهياكل العظمية ليبني جيشاً لا يموت تحت الغابة.',
      trickHint: 'حيلة الزعيم: يطير في الهواء بعيداً عن الضربات الأرضية — استخدم ضربة الرفع (أعلى + ثقيل) والقتال الجوي! انفجاره الأخضر غير قابل للصد فابتعد فوراً.',
    },
    boss_dread_knight: {
      name: 'اللورد فايلن',
      title: 'فارس الرعب السيادي',
      lore: 'معلّمك السابق في فرسان الغسق. استسلم لظمأ الدم الأبدي وبات يحرس أسوار القلعة بسيفه الأوبسيدي.',
      trickHint: 'حيلة الزعيم: جميع هجماته تقريباً تلمع بالذهب (حتى ضربته القاضية بالمرحلة الثانية) — الصدّ المتقن يكسر توازنه بسرعة ويفتح ثغرة قاتلة!',
    },
    boss_blood_duchess: {
      name: 'كارميلا برج الأجراس',
      title: 'أميرة الدماء المخملية',
      lore: 'ملكة البلاط القرمزي التي حوّلت دار الأوبرا وبرج الساعة إلى مأدبة دم تحت سماء الخسوف.',
      trickHint: 'حيلة الزعيمة: سريعة جداً وتطلق 3 إبر دموية بالمرحلة الثانية — يمكنك صدّ الإبر لتعكسها أو المراوغة خلفها أثناء رقصتها القرمزية.',
    },
    boss_eclipse_seraph: {
      name: 'سيرافييل',
      title: 'الأصل الأول للخسوف الكلي',
      lore: 'مصاصة الدماء السماوية الأولى التي أطفأت الشمس بقلبها الملعون، مما أفقد كل مصاصي الدماء سيطرتهم.',
      trickHint: 'حيلة الزعيمة: موجة الهالة (Nova) تحرق الأرض ولا تُصد — اصعد للشرفات الجانبية! وعندما تغوص نحوك بوميض ذهبي اضغط الصدّ لتُفقِدها توازنها.',
    },
  },
  fr: {
    boss_archbishop: {
      name: 'Malakor, Chœur de Cendres',
      title: 'Archevêque Vampire Déchu',
      lore: 'Ancien gardien du calice sacré, corrompu par l’Éclipse lorsqu’il céda à la soif de sang.',
      trickHint: 'RUSE : L’Onde de Cloche (éclair rouge) est imparable — sautez ! Parez ses coups de crosse et sa charge en Phase 2 (éclair doré).',
    },
    boss_necromancer: {
      name: 'Vesper, Souverain des Os',
      title: 'Archi-Liche Vampire',
      lore: 'Un érudit vampire ayant fusionné sang maudit et nécromancie pour lever une armée éternelle.',
      trickHint: 'RUSE : Il lévite — utilisez les attaques aériennes ! Son éruption verte est imparable, esquivez à distance.',
    },
    boss_dread_knight: {
      name: 'Seigneur Vaelen',
      title: 'Chevalier Vampire Souverain',
      lore: 'Votre ancien mentor, brisé par des siècles de soif écarlate.',
      trickHint: 'RUSE : Presque toutes ses attaques brillent en OR — maîtrisez la Parade pour briser sa posture.',
    },
    boss_blood_duchess: {
      name: 'Carmilla du Beffroi',
      title: 'Matriarche Écarlate',
      lore: 'Souveraine de la cour vampire qui transforme l’Opéra et le Beffroi en terrain de chasse.',
      trickHint: 'RUSE : Parez ses salves d’aiguilles de sang en Phase 2 ou esquivez dans son dos pendant sa Valse.',
    },
    boss_eclipse_seraph: {
      name: 'Séraphiel',
      title: 'Avatar de l’Éclipse Totale',
      lore: 'L’ancêtre vampire dont le cœur éveillé a noirci le soleil et rendu tous les vampires fous.',
      trickHint: 'RUSE : Montez sur les balcons lors de sa Nova (éclair rouge) et parez son Piqué (éclair doré).',
    },
  },
};

export const EXTRA_ENEMY_COPY: Record<Language, Partial<Record<EnemyArchetypeId, LocalizedEnemyContent>>> = {
  en: {
    vampire_duelist: {
      name: 'Crimson Blood-Duelist',
      role: 'Frenzied Aristocrat Vampire',
      lore: 'Noble vampires driven mad by the Blood Moon; they blink behind hunters with blinding triple rapier thrusts.',
    },
    crimson_bat_lord: {
      name: 'Nosferatu Bat-Lord',
      role: 'Hovering Blood Conjurer',
      lore: 'Ancient winged vampires that shriek sonic blood-orbs from mid-air and drain nearby foes.',
    },
    blood_golem: {
      name: 'Sanguine Flesh-Golem',
      role: 'Mutated Vampire Brute',
      lore: 'Vampires who gorged on tainted eclipse vitae until their bodies swelled into hulking crimson juggernauts.',
    },
    thrall: {
      name: 'Feral Vampire Thrall',
      role: 'Mad Blood-Starved Ghoul',
      lore: 'Newly turned vampires who lost all reason beneath the Blood Moon, lunging with blood-soaked claws.',
    },
    inquisitor: {
      name: 'Crimson Inquisitor',
      role: 'Vampire Court Blade',
      lore: 'Fanatical blood-nobles enforcing the Eclipse’s reign with lightning-fast rapier lunges.',
    },
  },
  ar: {
    vampire_duelist: {
      name: 'مبارز الدم القرمزي',
      role: 'مصاص دماء نبيل هائج',
      lore: 'أحد نبلاء مصاصي الدماء الذين أفقدهم قمر الدم صوابهم؛ ينتقل خاطفاً خلف الصياد ليطعن ثلاث طعنات متتالية.',
    },
    crimson_bat_lord: {
      name: 'سيد الخفافيش القرمزي',
      role: 'مصاص دماء مجنّح ساحر',
      lore: 'مصاص دماء عتيق يحلّق في السماء مطلقاً كرات الدم الملعونة وصدمات صوتية متتابعة.',
    },
    blood_golem: {
      name: 'عملاق الدم المتحوّل',
      role: 'وحش دموي ضخم',
      lore: 'مصاص دماء التهم دماء الخسوف الفاسدة حتى تضخم جسده وصار آلة تحطيم لا ترحم.',
    },
    thrall: {
      name: 'مصاص الدماء الهائج',
      role: 'تابع فاقد السيطرة',
      lore: 'مصاص دماء شاب فقد عقله تماماً تحت الخسوف، ينقضّ بمخالب ملطخة بالدماء دون خوف.',
    },
    inquisitor: {
      name: 'محقّق القرمزي',
      role: 'مبارز البلاط المسعور',
      lore: 'من حرس البلاط الدموي، يمزج بين أناقة مصاصي الدماء وجنون الخسوف.',
    },
  },
  fr: {
    vampire_duelist: {
      name: 'Duelliste Écarlate',
      role: 'Vampire Aristocrate Enragé',
      lore: 'Un noble vampire fou furieux qui se téléporte derrière sa proie pour frapper trois fois.',
    },
    crimson_bat_lord: {
      name: 'Seigneur Chauve-Souris',
      role: 'Vampire Ailé Occulte',
      lore: 'Ancien vampire ailé lançant des volées d’orbes sanguines depuis les hauteurs.',
    },
    blood_golem: {
      name: 'Golem de Sang',
      role: 'Colosse Vampire Muté',
      lore: 'Vampire gavé de sang d’Éclipse au point de devenir un mastodonte imparable.',
    },
    thrall: {
      name: 'Rejeton Vampire Enragé',
      role: 'Goule Assoiffée',
      lore: 'Vampire récemment transformé, totalement submergé par la rage de la Lune de Sang.',
    },
    inquisitor: {
      name: 'Inquisiteur Écarlate',
      role: 'Lame de la Cour',
      lore: 'Garde fanatique de la cour vampire frappant à la vitesse de l’éclair.',
    },
  },
};

export const STAGE_CUTSCENE_COPY: Record<Language, Record<BiomeId, LocalizedStageCutscene>> = {
  en: {
    cathedral: {
      title: 'Pact of the Forgotten Nave',
      locationLabel: 'Castle I · The Forgotten Cathedral',
      beats: [
        {
          speaker: 'The Veiled Unknown',
          role: 'Crimson Patron',
          tag: 'Mission & Lore',
          text: 'Awaken, Kaelen. The Total Eclipse has driven every vampire house mad with bloodlust. Only you—bound by the Silver Pact—still command your mind.',
        },
        {
          speaker: 'The Veiled Unknown',
          role: 'Stronghold Intel',
          tag: 'Boss Trick: Malakor',
          text: 'Your first target awaits inside this Cathedral: Archbishop Malakor. Watch his crimson floor spikes, and JUMP over his red-glinting Bell Shockwave—it cannot be parried.',
        },
        {
          speaker: 'Kaelen Noctis',
          role: 'Bound Vampire',
          text: 'They chose frenzy over restraint. I will cut through every maddened kinsman until the Eclipse breaks.',
        },
      ],
    },
    forest: {
      title: 'Blood Roots of the Ironwood',
      locationLabel: 'Castle II · The Ashen Forest',
      beats: [
        {
          speaker: 'The Veiled Unknown',
          role: 'Crimson Patron',
          tag: 'Mission & Hazards',
          text: 'The cursed hounds and feral vampires roam the graves ahead. Boiling Blood Vents erupt beneath the soil—listen for their glow before stepping across.',
        },
        {
          speaker: 'The Veiled Unknown',
          role: 'Boss Trick: Vaelen',
          tag: 'Boss Intel',
          text: 'Your former mentor, Lord Vaelen, guards the castle gate. His greatsword flashes GOLD—master the Parry timing to break his poise in two counters.',
        },
        {
          speaker: 'Kaelen Noctis',
          role: 'Bound Vampire',
          text: 'Forgive me, Vaelen. Better you fall by my silver edge than remain a slave to the Blood Moon.',
        },
      ],
    },
    catacombs: {
      title: 'Descent to the Marrow Crypt',
      locationLabel: 'Castle III · The Sunken Catacombs',
      beats: [
        {
          speaker: 'The Veiled Unknown',
          role: 'Crimson Patron',
          tag: 'Boss Trick: Vesper',
          text: 'Below lies Vesper, the Bone Sovereign—an elder vampire who raised skeletal dragoons. Use ↑+Heavy launchers to strike him mid-air and avoid his green ground eruption.',
        },
        {
          speaker: 'Kaelen Noctis',
          role: 'Bound Vampire',
          text: 'Ghostfire and bone will not shield him from Vespera’s scythe.',
        },
      ],
    },
    courtyard: {
      title: 'Wings Over the Outer Bridge',
      locationLabel: 'Castle IV · The Moonlit Courtyard',
      beats: [
        {
          speaker: 'The Veiled Unknown',
          role: 'Crimson Patron',
          tag: 'Stronghold Intel',
          text: 'Swinging guillotine pendulums guard this bridge while Nosferatu Bat-Lords rain blood orbs from above. Malakor’s remnant choir seeks vengeance here.',
        },
        {
          speaker: 'Kaelen Noctis',
          role: 'Bound Vampire',
          text: 'I will dash between the pendulums and drag their bat-lords from the sky.',
        },
      ],
    },
    castle: {
      title: 'Siege of the Velvet Ramparts',
      locationLabel: 'Castle V · The Cursed Castle',
      beats: [
        {
          speaker: 'The Veiled Unknown',
          role: 'Crimson Patron',
          tag: 'Mission Briefing',
          text: 'You stand at the Citadel’s heart. Mutated Blood Golems and Crimson Duelists patrol the battlements alongside Lord Vaelen’s fiercest assault.',
        },
        {
          speaker: 'Lord Vaelen',
          role: 'Sovereign Vampire Knight',
          text: 'You still cling to mortal restraint, Kaelen? Let the Blood Moon drown your hesitation!',
        },
      ],
    },
    opera: {
      title: 'Aria of the Maddened Court',
      locationLabel: 'Castle VI · The Phantom Opera',
      beats: [
        {
          speaker: 'The Veiled Unknown',
          role: 'Crimson Patron',
          tag: 'Boss Trick: Carmilla',
          text: 'Countess Carmilla commands the opera balconies. Her Phase 2 triple Blood-Needles are deadly—deflect them with Parry or shadow-dash behind her Scarlet Waltz!',
        },
        {
          speaker: 'Carmilla of the Belfry',
          role: 'Crimson Matriarch',
          text: 'How delightful—a rogue vampire crashing my finest symphony. Dance for me!',
        },
      ],
    },
    belfry: {
      title: 'Gears of the Eleventh Hour',
      locationLabel: 'Castle VII · The Crimson Belfry',
      beats: [
        {
          speaker: 'The Veiled Unknown',
          role: 'Crimson Patron',
          tag: 'Stronghold Hazards',
          text: 'Twin clockwork pendulums sweep the catwalks in rhythm. Strike down Carmilla’s belfry duelists before midnight locks the Eclipse forever.',
        },
        {
          speaker: 'Kaelen Noctis',
          role: 'Bound Vampire',
          text: 'Clockwork or steel, nothing outpaces my shadow-step.',
        },
      ],
    },
    ossuary: {
      title: 'The Frozen Reliquary',
      locationLabel: 'Castle VIII · The Pale Ossuary',
      beats: [
        {
          speaker: 'The Veiled Unknown',
          role: 'Crimson Patron',
          tag: 'Boss Intel',
          text: 'Vesper has returned atop the upper vaults with Hexweavers and Blood Golems. Break the pillars for breathing room, and watch the double spike floors.',
        },
        {
          speaker: 'Kaelen Noctis',
          role: 'Bound Vampire',
          text: 'Then I shall send his bones back to dust a second time.',
        },
      ],
    },
    ballroom: {
      title: 'Mirrors of Royal Blood',
      locationLabel: 'Castle IX · The Scarlet Ballroom',
      beats: [
        {
          speaker: 'The Veiled Unknown',
          role: 'Crimson Patron',
          tag: 'Penultimate Mission',
          text: 'Beyond these mirrored halls sits the Abyssal Temple. Carmilla makes her final stand surrounded by her elite Vampire Duelists.',
        },
        {
          speaker: 'Carmilla of the Belfry',
          role: 'Crimson Matriarch',
          text: 'You will not step foot before Seraphiel—not while a drop of royal vitae remains!',
        },
      ],
    },
    temple: {
      title: 'Heart of the Total Eclipse',
      locationLabel: 'Castle X · The Abyssal Temple',
      beats: [
        {
          speaker: 'The Veiled Unknown',
          role: 'Crimson Patron',
          tag: 'Final Boss Trick',
          text: 'At last—Seraphiel, Progenitor of our curse. Climb onto the side stone balconies when her Corona Nova turns the floor crimson, and parry her descending Dive!',
        },
        {
          speaker: 'Seraphiel',
          role: 'Avatar of the Total Eclipse',
          text: 'Why fight your own blood, Kaelen? Join the Eternal Feast—or prove your blade worthy of breaking heaven’s shadow!',
        },
      ],
    },
  },
  ar: {
    cathedral: {
      title: 'عهد الكاتدرائية المنسية',
      locationLabel: 'القلعة ١ · الكاتدرائية المنسية',
      beats: [
        {
          speaker: 'المجهول ذو الوشاح',
          role: 'مرشد الظلال',
          tag: 'القصة والمهمة',
          text: 'استيقظ يا كايلن. لقد أفقد الخسوف الكلي جميع عشائر مصاصي الدماء صوابهم فصاروا وحوشاً بلا عقل. وحدك من قاوم العطش، ومهمتك تطهير القلاع العشر.',
        },
        {
          speaker: 'المجهول ذو الوشاح',
          role: 'معلومات المرحلة وحيلة الزعيم',
          tag: 'حيلة المطران مالاكور',
          text: 'زعيمك الأول هو المطران مالاكور. احذر من الأشواك الأرضية، وعندما يلمع جرسه بالأحمر اقفز فوراً لأن الموجة لا تُصد! أما ضربات صولجانه الذهبية فاصدها لتشلّه.',
        },
        {
          speaker: 'كايلن نوكتيس',
          role: 'مصاص الدماء المقيد',
          text: 'لقد استسلموا لجنون الدم، ولن يوقفهم سوى نصلي الفضي. لنبدأ الصيد.',
        },
      ],
    },
    forest: {
      title: 'جذور الدم في الغابة',
      locationLabel: 'القلعة ٢ · غابة الرماد',
      beats: [
        {
          speaker: 'المجهول ذو الوشاح',
          role: 'مرشد الظلال',
          tag: 'عوائق المرحلة',
          text: 'كلاب الدم ومصاصو الدماء الهائجون ينتشرون بين القبور. راقب فوهات الدم المتفجرة في الأرض قبل أن تطأها قدماك.',
        },
        {
          speaker: 'المجهول ذو الوشاح',
          role: 'حيلة اللورد فايلن',
          tag: 'دليل الزعيم',
          text: 'على البوابة ينتظرك معلمك السابق اللورد فايلن الذي انكسر أمام عطش الدماء. سرّه أن كل ضرباته تلمع بالذهب — أتقن توقيت الصدّ لتسقط دفاعه بضربتين!',
        },
        {
          speaker: 'كايلن نوكتيس',
          role: 'مصاص الدماء المقيد',
          text: 'سامحني يا فايلن... موتك تحت نصلي أرحم من بقائك عبداً لقمر الدم.',
        },
      ],
    },
    catacombs: {
      title: 'الهبوط إلى سراديب العظام',
      locationLabel: 'القلعة ٣ · السراديب الغارقة',
      beats: [
        {
          speaker: 'المجهول ذو الوشاح',
          role: 'مرشد الظلال',
          tag: 'حيلة فيسبر',
          text: 'في الأعماق يحكم فيسبر سيّد العظام، مصاص دماء عتيق يحلّق في الهواء. ارفعه بضربة (أعلى + ثقيل) وقاتله بالجو، واهرب من انفجاره الأخضر غير القابل للصد.',
        },
        {
          speaker: 'كايلن نوكتيس',
          role: 'مصاص الدماء المقيد',
          text: 'لن تحميه العظام ولا اللهب الشبحى من منجل الخسوف.',
        },
      ],
    },
    courtyard: {
      title: 'أجنحة فوق الجسر المقمر',
      locationLabel: 'القلعة ٤ · الساحة المقمرة',
      beats: [
        {
          speaker: 'المجهول ذو الوشاح',
          role: 'مرشد الظلال',
          tag: 'معلومات المرحلة',
          text: 'ساحة القلعة محمية بنصول البندول المتأرجحة وأسياد الخفافيش القرمزيين الذين يقذفون كرات الدم من السماء. راقب توقيت البندول عند المراوغة.',
        },
        {
          speaker: 'كايلن نوكتيس',
          role: 'مصاص الدماء المقيد',
          text: 'سأسقطهم من السماء وأعبر الجسر قبل أن يكتمل البدر.',
        },
      ],
    },
    castle: {
      title: 'حصار الأسوار القرمزية',
      locationLabel: 'القلعة ٥ · القلعة الملعونة',
      beats: [
        {
          speaker: 'المجهول ذو الوشاح',
          role: 'مرشد الظلال',
          tag: 'تحذير المعركة',
          text: 'اقتربت من قلب القلعة! عمالقة الدم ومبارزو البلاط الممسوسون يحرسون الأسوار بجانب اللورد فايلن نفسه.',
        },
        {
          speaker: 'اللورد فايلن',
          role: 'فارس مصاصي الدماء',
          text: 'ما زلت تقاوم طبيعتك يا كايلن؟ دع قمر الدم يبتلعك كما ابتلعنا جميعاً!',
        },
      ],
    },
    opera: {
      title: 'سيمفونية البلاط المسعور',
      locationLabel: 'القلعة ٦ · أوبرا الأشباح',
      beats: [
        {
          speaker: 'المجهول ذو الوشاح',
          role: 'مرشد الظلال',
          tag: 'حيلة كارميلا',
          text: 'الكونتيسة كارميلا تنتظرك على المسرح. حيلتها في المرحلة الثانية إطلاق 3 إبر دموية متتالية — يمكنك صدّ الإبر لتدميرها أو المراوغة خلف رقصتها.',
        },
        {
          speaker: 'كارميلا برج الأجراس',
          role: 'أميرة الدماء',
          text: 'يا لها من مفاجأة... مصاص دماء متمرد يقتحم حفلتي! لنرَ إن كنت تجيد الرقص على وقع أنصالي.',
        },
      ],
    },
    belfry: {
      title: 'تروس الساعة الحادية عشرة',
      locationLabel: 'القلعة ٧ · برج الأجراس القرمزي',
      beats: [
        {
          speaker: 'المجهول ذو الوشاح',
          role: 'مرشد الظلال',
          tag: 'أفخاخ البرج',
          text: 'بندولان عملاقان يتحركان بعكس بعضهما فوق التروس. انتبه لمواضع قدميك أثناء قتال مبارزي الدم.',
        },
        {
          speaker: 'كايلن نوكتيس',
          role: 'مصاص الدماء المقيد',
          text: 'الساعة تقترب من منتصف الليل... سأكسر البرج قبل دقتها الأخيرة.',
        },
      ],
    },
    ossuary: {
      title: 'أقبية الجليد والعظام',
      locationLabel: 'القلعة ٨ · المعظمة الشاحبة',
      beats: [
        {
          speaker: 'المجهول ذو الوشاح',
          role: 'مرشد الظلال',
          tag: 'معلومات الزعيم',
          text: 'عاد فيسبر ليحرس الممر الأخير لمعبد الهاوية ومعه عمالقة الدم. حطّم الأعمدة الحجرية إن احتجت مساحة وحاذر الأشواك المزدوجة.',
        },
        {
          speaker: 'كايلن نوكتيس',
          role: 'مصاص الدماء المقيد',
          text: 'لقد هزمته مرة في السراديب، وهذه المرة سأمحي أثره للأبد.',
        },
      ],
    },
    ballroom: {
      title: 'مرايا البلاط الملكي',
      locationLabel: 'القلعة ٩ · قاعة الرقص القرمزية',
      beats: [
        {
          speaker: 'المجهول ذو الوشاح',
          role: 'مرشد الظلال',
          tag: 'المعركة قبل الأخيرة',
          text: 'خلف هذه القاعة يقع معبد الهاوية. كارميلا جمعت نخبة نبلاء مصاصي الدماء لإيقافك هنا قبل المواجهة النهائية.',
        },
        {
          speaker: 'كارميلا برج الأجراس',
          role: 'أميرة الدماء',
          text: 'لن تخطو خطوة واحدة نحو سيرافييل ما دام في عروقنا دم!',
        },
      ],
    },
    temple: {
      title: 'عرش الخسوف الكلي',
      locationLabel: 'القلعة ١٠ · معبد الهاوية',
      beats: [
        {
          speaker: 'المجهول ذو الوشاح',
          role: 'مرشد الظلال',
          tag: 'حيلة الزعيمة الأخيرة',
          text: 'أخيراً... سيرافييل، منبع لعنة مصاصي الدماء. حيلتها القاتلة هي إشعال الأرضية بموجة الهالة الحمراء — اصعد للشرفات الجانبية عند رؤيتها، واصدّ انقضاضتها الذهبية!',
        },
        {
          speaker: 'سيرافييل',
          role: 'أصل الخسوف الكلي',
          text: 'لماذا تحارب بني جلدتك يا كايلن؟ أطلق وحشك الداخلي... أو اثبت أن نصلك أقوى من لعنة الدم!',
        },
      ],
    },
  },
  fr: {
    cathedral: {
      title: 'Pacte de la Cathédrale',
      locationLabel: 'Château I · Cathédrale Oubliée',
      beats: [
        {
          speaker: 'L’Inconnu Voilé',
          role: 'Émissaire de l’Ombre',
          tag: 'Mission & Histoire',
          text: 'Réveille-toi, Kaelen. L’Éclipse a rendu fous tous les clans vampires. Seul toi, lié par le Pacte d’Argent, gardes encore la raison.',
        },
        {
          speaker: 'L’Inconnu Voilé',
          role: 'Ruse du Boss : Malakor',
          tag: 'Briefing',
          text: 'Malakor règne sur cette nef. SAUTE par-dessus son Onde de Cloche rouge (imparable) et pare ses coups dorés !',
        },
        {
          speaker: 'Kaelen Noctis',
          role: 'Vampire Assermenté',
          text: 'Je purifierai chaque frère perdu jusqu’à briser cette Éclipse.',
        },
      ],
    },
    forest: {
      title: 'Racines de Sang',
      locationLabel: 'Château II · Forêt de Cendres',
      beats: [
        {
          speaker: 'L’Inconnu Voilé',
          role: 'Émissaire de l’Ombre',
          tag: 'Ruse de Vaelen',
          text: 'Évite les geysers de sang. Ton ancien mentor Vaelen garde la porte : ses frappes brillent en OR—pare-les pour briser sa posture !',
        },
        {
          speaker: 'Kaelen Noctis',
          role: 'Vampire Assermenté',
          text: 'Pardonne-moi, Vaelen. Mieux vaut tomber par ma lame que servir la folie.',
        },
      ],
    },
    catacombs: {
      title: 'Caveaux des Os',
      locationLabel: 'Château III · Catacombes Englouties',
      beats: [
        {
          speaker: 'L’Inconnu Voilé',
          role: 'Émissaire de l’Ombre',
          tag: 'Ruse de Vesper',
          text: 'Vesper lévite au-dessus des piques. Utilise ↑+Lourd pour le frapper en vol et fuis son éruption verte.',
        },
      ],
    },
    courtyard: {
      title: 'Ailes sur le Pont',
      locationLabel: 'Château IV · Cour au Clair de Lune',
      beats: [
        {
          speaker: 'L’Inconnu Voilé',
          role: 'Émissaire de l’Ombre',
          tag: 'Pièges du Pont',
          text: 'Esquive les pendules tout en abattant les Seigneurs Chauves-Souris dans les airs.',
        },
      ],
    },
    castle: {
      title: 'Siège des Remparts',
      locationLabel: 'Château V · Château Maudit',
      beats: [
        {
          speaker: 'L’Inconnu Voilé',
          role: 'Émissaire de l’Ombre',
          tag: 'Mission',
          text: 'Golems de Sang et Duellistes vampires défendent la couronne de Vaelen.',
        },
        {
          speaker: 'Seigneur Vaelen',
          role: 'Chevalier Vampire',
          text: 'Cède à ta soif, Kaelen, et rejoins la chasse éternelle !',
        },
      ],
    },
    opera: {
      title: 'Aria Écarlate',
      locationLabel: 'Château VI · Opéra Fantôme',
      beats: [
        {
          speaker: 'L’Inconnu Voilé',
          role: 'Émissaire de l’Ombre',
          tag: 'Ruse de Carmilla',
          text: 'Parez les salves d’aiguilles de sang de Carmilla en Phase 2 ou esquivez dans son dos.',
        },
      ],
    },
    belfry: {
      title: 'Rouages de Minuit',
      locationLabel: 'Château VII · Beffroi Écarlate',
      beats: [
        {
          speaker: 'L’Inconnu Voilé',
          role: 'Émissaire de l’Ombre',
          tag: 'Mission',
          text: 'Synchronise tes esquives entre les deux pendules géants de l’horloge.',
        },
      ],
    },
    ossuary: {
      title: 'Caveau Pâle',
      locationLabel: 'Château VIII · Ossuaire Pâle',
      beats: [
        {
          speaker: 'L’Inconnu Voilé',
          role: 'Émissaire de l’Ombre',
          tag: 'Mission',
          text: 'Vesper revient protéger le sanctuaire final. Brise les piliers si tu es encerclé.',
        },
      ],
    },
    ballroom: {
      title: 'Miroirs de la Cour',
      locationLabel: 'Château IX · Salle de Bal Écarlate',
      beats: [
        {
          speaker: 'L’Inconnu Voilé',
          role: 'Émissaire de l’Ombre',
          tag: 'Avant-Dernier Acte',
          text: 'La garde royale vampire se dresse devant toi. Abats Carmilla une bonne fois pour toutes.',
        },
      ],
    },
    temple: {
      title: 'Cœur de l’Éclipse',
      locationLabel: 'Château X · Temple Abyssal',
      beats: [
        {
          speaker: 'L’Inconnu Voilé',
          role: 'Émissaire de l’Ombre',
          tag: 'Ruse Finale',
          text: 'Séraphiel est la source de la folie vampire. Monte sur les balcons lors de sa Nova rouge et pare son Piqué doré !',
        },
        {
          speaker: 'Séraphiel',
          role: 'Avatar de l’Éclipse',
          text: 'Pourquoi trahir ton propre sang, Kaelen ? Montre-moi la force de ton pacte !',
        },
      ],
    },
  },
};

export const TUTORIAL_SLIDES: Record<Language, TutorialSlideContent[]> = {
  en: [
    {
      stepLabel: '01 / 04 · THE VAMPIRE CURSE',
      title: 'Both Hunter & Prey Are Vampires',
      subtitle: 'Only Kaelen Resisted the Eclipse',
      body: 'Under the Total Eclipse, the ancient vampire clans lost control to an insatiable Blood Madness. Guided by the Veiled Unknown, you march along the Castle Road to stop your fallen kin before eternal night devours the realm.',
      tip: 'Every castle boss holds a unique trick—listen closely to the Unknown’s briefing before entering.',
      accent: '#e11d48',
      kind: 'story',
    },
    {
      stepLabel: '02 / 04 · BLADE, PISTOLS & SWITCH BURSTS',
      title: '4 Weapons & Elemental Weapon-Switch Bursts',
      subtitle: 'Sword Fire · Scythe Pull · Blades Freeze · Twin Pistols',
      body: 'Wield Nocturne Edge, Vespera Reaper, Dusk Fangs, and Nocturne & Ivory Twin Pistols (airborne Rainstorm & Jackpot Barrage). Swapping weapons mid-combo triggers a signature burst: Sword unleashes a Flame Cleave, Scythe pulls enemies inward, Dual Blades freeze nearby foes, and Twin Pistols fire a 360° Snap Volley!',
      tip: 'Higher Style Ranks (D → SSS) multiply Crimson Shards and speed up Awakening charge.',
      accent: '#fb7185',
      kind: 'combat',
    },
    {
      stepLabel: '03 / 04 · PARRY & SHADOW DASH',
      title: 'Read the Gold & Red Glints',
      subtitle: 'Gold = Parryable · Red = Jump or Dash',
      body: 'When an enemy flashes GOLD, tap Parry right before impact to trigger a devastating Perfect Counter and shatter their poise bar. When a boss attack flashes RED, it is unblockable—use Shadow Dash or jump onto stone balconies!',
      tip: 'Release Eclipse Awakening when your energy reaches 50%+ for crimson lifesteal and faster slashes.',
      accent: '#facc15',
      kind: 'defense',
    },
    {
      stepLabel: '04 / 04 · FORGE TO RANK X & NIGHTMARE ROAD',
      title: 'Harvest Ore Drops & Forge Stronger Weapons',
      subtitle: 'Bloodsteel Ore · Eclipse Cores · Blood Tree · Nightmare',
      body: 'Fallen vampires and bosses drop Bloodsteel Ore and rare Eclipse Cores. Spend Shards and forged materials in the Blood Armory to temper weapons up to Rank XII and unlock 16 expanded Blood Tree skills. Clear all castles to unlock Nightmare Road!',
      tip: 'Supports Touch Controls (custom size & opacity) plus PlayStation DualSense & Xbox controllers.',
      accent: '#38bdf8',
      kind: 'progression',
    },
  ],
  ar: [
    {
      stepLabel: '٠١ / ٠٤ · لعنة مصاصي الدماء',
      title: 'البطل والأعداء جميعهم مصاصو دماء',
      subtitle: 'فقط كايلن حافظ على عقله',
      body: 'تحت ضوء الخسوف الدموي، فقدت عشائر مصاصي الدماء السيطرة على نفسها وتحوّل الأعداء إلى وحوش مسعورة. بمساعدة "المجهول ذو الوشاح"، تسلك طريق القلاع العشر لإيقافهم وكشف أسرار كل زعيم.',
      tip: 'اسمع نصيحة المجهول قبل كل قلعة لتعرف عوائقها وحيلة الزعيم السرية.',
      accent: '#e11d48',
      kind: 'story',
    },
    {
      stepLabel: '٠٢ / ٠٤ · الأسلحة الأربعة وضربات التبديل',
      title: 'بدّل الأسلحة لتفعيل قدرات العناصر فوراً',
      subtitle: 'نار السيف · سحب المنجل · تجميد النصلين · مسدسا دانتي',
      body: 'قاتل بأربعة أسلحة: السيف الكبير، المنجل، النصلين، والمسدسين التوأم (مع إطلاق النار الدائري في الهواء). عند التبديل بين الأسلحة أثناء القتال: السيف يُطلق ضربة نارية حارقة، المنجل يجذب الأعداء نحوك، النصلان يُجمدان الأعداء القريبين، والمسدسان يطلقان وابلاً سريعاً حولك!',
      tip: 'كلما ارتفعت رتبة الأسلوب (D إلى SSS) زادت الشظايا التي تكسبها.',
      accent: '#fb7185',
      kind: 'combat',
    },
    {
      stepLabel: '٠٣ / ٠٤ · الصدّ الذهبي والمراوغة',
      title: 'اقرأ الوميض الذهبي والأحمر',
      subtitle: 'الذهبي = قابل للصدّ · الأحمر = اقفز أو راوغ',
      body: 'عندما يلمع هجوم العدو باللون الذهبي اضغط "صدّ" (Parry) قبل الضربة مباشرة لترد بهجمة مضادة مدمّرة. أما الوميض الأحمر فهو هجوم لا يُصد — اهرب منه بالمراوغة أو القفز للشرفات المرتفعة!',
      tip: 'عند امتلاء 50% من الطاقة فعّل "الخسوف" (Eclipse) لتعويض الصحة وتسريع ضرباتك.',
      accent: '#facc15',
      kind: 'defense',
    },
    {
      stepLabel: '٠٤ / ٠٤ · غنائم الصياغة والترقية للرتبة XII',
      title: 'اجمع موارد الأعداء وطوّر ترسانتك',
      subtitle: 'فولاذ الدم · نوى الخسوف · 16 مهارة · طريق الكابوس',
      body: 'يسقط الأعداء والزعماء عند هزيمتهم معدن فولاذ الدم ونوى الخسوف النادرة. استخدمها مع الشظايا في ترسانة الدم لتطوير الأسلحة حتى الرتبة الثانية عشرة (XII) وفتح شجرة المهارات الموسعة. ختم القلاع يفتح طريق الكابوس!',
      tip: 'اللعبة تدعم اللمس بحجم وشفافية قابلة للتعديل، وتدعم يد تحكم Sony و Xbox تلقائياً.',
      accent: '#38bdf8',
      kind: 'progression',
    },
  ],
  fr: [
    {
      stepLabel: '01 / 04 · LA MALÉDICTION VAMPIRE',
      title: 'Chasseur & Ennemis Sont Vampires',
      subtitle: 'Seul Kaelen Garde la Raison',
      body: 'Sous l’Éclipse Totale, les clans vampires ont sombré dans la folie du sang. Guidé par l’Inconnu Voilé, parcourez la Route des Châteaux pour stopper vos semblables.',
      tip: 'Écoutez les briefings avant chaque château pour découvrir les ruses des boss.',
      accent: '#e11d48',
      kind: 'story',
    },
    {
      stepLabel: '02 / 04 · 4 ARMES & EFFETS DE SWITCH',
      title: 'Enchaînements, Pistolets & Switch Élémentaire',
      subtitle: 'Épée Feu · Faux Attraction · Dagues Gel · Doubles Pistolets',
      body: 'Maniez 4 armes dont les Doubles Pistolets Nocturne & Ivoire (tir aérien Rainstorm). Changer d’arme déclenche un effet unique : l’Épée libère une vague de feu, la Faux attire les ennemis, les Dagues gèlent la zone et les Pistolets tirent à 360° !',
      tip: 'Un rang élevé (D → SSS) augmente vos gains d’Éclats.',
      accent: '#fb7185',
      kind: 'combat',
    },
    {
      stepLabel: '03 / 04 · PARADE & ESQUIVE',
      title: 'Lisez les Éclats Dorés et Rouges',
      subtitle: 'Or = Parable · Rouge = Esquive / Saut',
      body: 'Un éclair OR indique une attaque parable : appuyez sur Parade juste avant l’impact pour contre-attaquer. Un éclair ROUGE est imparable : esquivez ou sautez sur les balcons !',
      tip: 'Activez Éclipse dès 50% d’énergie pour voler de la vie et accélérer vos frappes.',
      accent: '#facc15',
      kind: 'defense',
    },
    {
      stepLabel: '04 / 04 · BUTIN DE FORGE & RANG XII',
      title: 'Récoltez du Minerai & Forger au Rang XII',
      subtitle: 'Minerai de Sang · Cœurs · 16 Talents · Cauchemar',
      body: 'Les ennemis et boss lâchent du Minerai de Sang et des Cœurs d’Éclipse. Améliorez vos armes jusqu’au Rang XII et débloquez 16 talents étendus dans l’Arbre de Sang pour conquérir la Route du Cauchemar !',
      tip: 'Compatible tactile personnalisable et manettes PlayStation & Xbox.',
      accent: '#38bdf8',
      kind: 'progression',
    },
  ],
};

export const WEAPON_COPY: Record<Language, Record<WeaponId, { name: string; subtitle: string; description: string }>> = {
  en: {
    sword: {
      name: 'Nocturne Edge',
      subtitle: 'Crimson Demon Greatsword',
      description: 'Heavy crimson cleaves, Drive waves & Void Sever finishers. Switch Burst: Ignites nearby foes in crimson fire.',
    },
    scythe: {
      name: 'Vespera Reaper',
      subtitle: 'Blood-Moon Greatsythe',
      description: 'Sweeping abyssal arcs that shatter poise & cleave crowds. Switch Burst: Vortex pull drags nearby foes inward.',
    },
    dual_blades: {
      name: 'Dusk Fangs',
      subtitle: 'Twin Frost-Blood Daggers',
      description: 'Relentless multi-hit flurries, shadow-step blinks & needles. Switch Burst: Frost Nova freezes nearby foes solid.',
    },
    twin_pistols: {
      name: 'Nocturne & Ivory',
      subtitle: 'Twin Vampire Handguns',
      description: 'Stylish dual-wield crimson-silver pistols with rapid gunfire, airborne Rainstorm spinning shots & Jackpot Barrage. Switch Burst: 360° Snap Volley.',
    },
  },
  ar: {
    sword: {
      name: 'نصل الغسق (Nocturne Edge)',
      subtitle: 'السيف القرمزي الكبير',
      description: 'ضربات قاطعة قوية وموجات دموية. ميزة التبديل: يطلق انفجاراً نارياً عند اختياره يحرق الأعداء.',
    },
    scythe: {
      name: 'منجل فيسبيرا (Vespera)',
      subtitle: 'منجل قمر الدم العملاق',
      description: 'ضربات دائرية واسعة تحطم الدروع. ميزة التبديل: يسحب الأعداء القريبين إليه بدوامة جاذبة.',
    },
    dual_blades: {
      name: 'أنياب الدجى (Dusk Fangs)',
      subtitle: 'النصلان التوأم الجليديان',
      description: 'سلسلة طعنات خاطفة وإبر طائرة. ميزة التبديل: يطلق موجة صقيع تجمّد الأعداء القريبين فوراً.',
    },
    twin_pistols: {
      name: 'نكتورن وأيفوري (المسدسان التوأم)',
      subtitle: 'مسدسا الصياد الفضي والقرمزي',
      description: 'مسدسان مزدوجان بأسلوب دانتي مع إطلاق نار متواصل، مطر الرصاص في الهواء ووابل الجاكبوت. ميزة التبديل: وابل 360°.',
    },
  },
  fr: {
    sword: {
      name: 'Lame Nocturne',
      subtitle: 'Espadon Écarlate',
      description: 'Frappes lourdes, ondes d’énergie et coupes dimensionnelles. Switch : Explosion de flammes brûlant la zone.',
    },
    scythe: {
      name: 'Faux Vespéra',
      subtitle: 'Grande Faux Sanguine',
      description: 'Fauches massives brisant les gardes. Switch : Vortex attirant les ennemis proches vers vous.',
    },
    dual_blades: {
      name: 'Crocs du Crépuscule',
      subtitle: 'Dagues Jumelles de Givre',
      description: 'Rafales ultra-rapides et aiguilles mortelles. Switch : Nova glaciale qui gèle les ennemis.',
    },
    twin_pistols: {
      name: 'Nocturne & Ivoire',
      subtitle: 'Doubles Pistolets Vampiriques',
      description: 'Paires de pistolets façon Dante : tirs rapides, pluie de balles aérienne et Déluge Jackpot. Switch : Salve 360°.',
    },
  },
};

export const OATH_LABELS: Record<Language, Record<OathModifierId, { label: string; desc: string }>> = {
  en: {
    standard: { label: 'Silver Pact', desc: 'Balanced hunt across all ten castles.' },
    blood_moon: { label: 'Blood Moon (+40% Shards)', desc: 'Enemies rush faster with fierce shadow ambushes.' },
    glass_duelist: { label: 'Fragile Vessel (+80% Shards)', desc: 'Deal +60% damage, receive 2× damage.' },
  },
  ar: {
    standard: { label: 'العهد الفضي', desc: 'صعوبة متوازنة عبر القلاع العشر.' },
    blood_moon: { label: 'قمر الدم (+40% شظايا)', desc: 'هجمات أسرع وكمائن إضافية من مصاصي الدماء.' },
    glass_duelist: { label: 'جسد هش (+80% شظايا)', desc: 'تسبّب +60% ضرراً وتستقبل ضرراً مضاعفاً.' },
  },
  fr: {
    standard: { label: 'Pacte d’Argent', desc: 'Chasse équilibrée sur les dix châteaux.' },
    blood_moon: { label: 'Lune de Sang (+40% Éclats)', desc: 'Ennemis plus rapides et embuscades continues.' },
    glass_duelist: { label: 'Vaisseau Fragile (+80% Éclats)', desc: '+60% dégâts infligés, 2× dégâts subis.' },
  },
};

export interface LocalizedStage3DContent {
  name: string;
  subtitle: string;
  architectureSummary: string;
  chambers: string[];
  bossName: string;
  bossTitle: string;
  bossLore: string;
  bossTrick: string;
}

export const STAGE_3D_COPY: Record<
  Language,
  Record<'cathedral' | 'forest' | 'castle' | 'temple', LocalizedStage3DContent>
> = {
  en: {
    cathedral: {
      name: 'Forgotten Cathedral',
      subtitle: 'Grand Nave · Stained-Glass Choir · Boss Sanctum',
      architectureSummary:
        'Towering gothic arches, stained-glass shafts of crimson moonlight, choir balconies, and vaulted boss altar.',
      chambers: ['Outer Nave', 'Stained-Glass Hall', 'Choir Balconies', 'Archbishop Sanctum'],
      bossName: 'Archbishop Malakor',
      bossTitle: 'Censer Sovereign of Ash',
      bossLore:
        'Swings a chained brass censer across wide arcs, unleashes unblockable Bell Shockwaves, and rains crimson hymn orbs.',
      bossTrick:
        'Jump over his RED Bell Shockwaves and Parry his GOLD censer sweeps & Phase 2 martyr lunges.',
    },
    forest: {
      name: 'Ashen Forest',
      subtitle: 'Cemetery Path · Ruined Crypt · Ironwood Clearing',
      architectureSummary:
        'Winding graveyard paths, ruined crypt archways, dense ancient ironwood groves, glowing bone lanterns, and blood vents.',
      chambers: ['Cemetery Gate', 'Ruined Crypt', 'Ironwood Clearing', 'Vanguard Altar'],
      bossName: 'Dread Knight Vaelen',
      bossTitle: 'Oathbreaker Sentinel',
      bossLore:
        'Commands packs of Ashen Hounds and Gargoyle Sentinels from the ruined forest altar.',
      bossTrick:
        'Parry his glowing GOLD halberd thrusts to stagger him, and dodge behind his shield bashes.',
    },
    castle: {
      name: 'Cursed Castle',
      subtitle: 'Crimson Foyer · Twin Staircases · Secret Alcove · Throne Hall',
      architectureSummary:
        'Grand marble hall with royal crimson carpet, curved dual gothic staircases, balcony overlook, secret shard alcove, and throne arena.',
      chambers: ['Grand Foyer', 'Twin Staircase Gallery', 'Crimson Court', 'Throne Sanctuary'],
      bossName: 'Lady Carmilla',
      bossTitle: 'Empress of Velvet Blood',
      bossLore:
        'Dances across the marble throne floor with mist teleports, sweeping blood-rapier waltzes, and 3D crimson needle fans.',
      bossTrick:
        'Watch the crimson mist flash when she blinks behind you—dodge or Parry her needle fans and rapier lunges.',
    },
    temple: {
      name: 'Abyssal Temple',
      subtitle: 'Sunken Stairs · Void Bridges · Monolith Sanctum',
      architectureSummary:
        'Ancient subterranean stone monoliths, suspended abyssal bridges, glowing rune rings, and colossal final sanctum.',
      chambers: ['Chasm Descent', 'Suspended Bridges', 'Rune Monoliths', 'Eclipse Altar'],
      bossName: 'Vaelgor',
      bossTitle: 'Abyssal Sovereign of the Eclipse',
      bossLore:
        'Wields a colossal abyssal greatsword, warps gravity fields, calls falling meteor obelisks, and summons two shadow clones.',
      bossTrick:
        'Dash clear of Meteor telegraphs, destroy his 2 Shadow Clones fast, and Parry his colossal greatsword cleaves.',
    },
  },
  ar: {
    cathedral: {
      name: 'الكاتدرائية المنسية',
      subtitle: 'البهو الكبير · شرفات الجوقة · قدس المطران',
      architectureSummary:
        'أقواس قوطية شاهقة، نوافذ زجاجية ملونة تضيء القاعة، شرفات مرتفعة متصلة ومذبح الزعيم.',
      chambers: ['مدخل البهو', 'قاعة الزجاج الملون', 'شرفات الجوقة', 'مذبح مالاكور'],
      bossName: 'المطران مالاكور',
      bossTitle: 'سيّد المبخرة والرماد',
      bossLore:
        'يلوّح بمبخرة نحاسية ذات سلسلة بضربات دائرية واسعة ويطلق موجات جرس قرمزية وكرات ترنيم.',
      bossTrick:
        'اقفز فوق موجات الجرس الحمراء التي لا تُصد، واضغط الصدّ (Parry) أمام ضربات المبخرة الذهبية.',
    },
    forest: {
      name: 'غابة الرماد',
      subtitle: 'ممر المقابر · السرداب المهدم · ساحة الأشجار الحديدية',
      architectureSummary:
        'طريق مقابر ضبابي، آثار سرداب حجري، غابة أشجار سوداء كثيفة، فوانيس عظمية وفوهات دم.',
      chambers: ['بوابة المقبرة', 'السرداب المهدم', 'ساحة الغابة', 'مذبح الطليعة'],
      bossName: 'فارس الرعب فايلن',
      bossTitle: 'حارس العهد المنكسر',
      bossLore:
        'يقود كلاب الرماد والحراس المجنحين داخل ساحة الغابة الملعونة بدرع حديدي ورمح عملاق.',
      bossTrick:
        'اصدّ طعنات رمحه اللامعة بالذهب لكسر درعه، وراوغ خلفه عند اندفاعه بالترس.',
    },
    castle: {
      name: 'القلعة الملعونة',
      subtitle: 'البهو الملكي · السلالم التوأم · الممر السري · قاعة العرش',
      architectureSummary:
        'قاعة رخامية بسجاد قرمزي، سلالم قوطية منحنية، شرفة عليا، ممر سري للكنوز وقاعة عرش كارميلا.',
      chambers: ['البهو الملكي', 'شرفة السلالم التوأم', 'البلاط القرمزي', 'عرش كارميلا'],
      bossName: 'الليدي كارميلا',
      bossTitle: 'إمبراطورة الدم المخملي',
      bossLore:
        'تتنقل بضباب قرمزي خاطف خلفك وتطلق مراوح إبر دموية ورقصات سيف متتالية.',
      bossTrick:
        'راقب وميض الضباب عند اختفائها خلفك، واصدّ مروحة الإبر الدموية أو اندفاع سيفها.',
    },
    temple: {
      name: 'معبد الهاوية',
      subtitle: 'درج الأعماق · الجسور المعلقة · مذبح الخسوف',
      architectureSummary:
        'مسلات حجرية سحيقة تحت الأرض، جسور معلقة فوق الهاوية، دوائر رونز متوهجة والمذبح الأخير.',
      chambers: ['منحدر الهاوية', 'الجسور المعلقة', 'مسلات الرونز', 'مذبح فايلغور'],
      bossName: 'فايلغور (Vaelgor)',
      bossTitle: 'سيّد الهاوية والخسوف',
      bossLore:
        'يستخدم سيف هاوية عملاق، يطلق حقول جاذبية ساحبة، يسقط نيازك مدمرة ويستدعي نسختين ظلّيتين.',
      bossTrick:
        'ابتعد عن دوائر النيازك، تخلّص من نسختي الظل بسرعة، واصدّ ضربات سيفه الذهبية!',
    },
  },
  fr: {
    cathedral: {
      name: 'Cathédrale Oubliée',
      subtitle: 'Grande Nef · Vitraux · Balcons · Sanctuaire',
      architectureSummary:
        'Voûtes gothiques massives, vitraux lumineux, balcons suspendus et nef du boss.',
      chambers: ['Nef Extérieure', 'Salle des Vitraux', 'Balcons du Chœur', 'Sanctuaire de Malakor'],
      bossName: 'Archevêque Malakor',
      bossTitle: 'Souverain à l’Encensoir',
      bossLore:
        'Fait tournoyer un encensoir enchaîné et déclenche des ondes de cloche imparables.',
      bossTrick:
        'Sautez par-dessus ses ondes ROUGES et parez ses balayages DORÉS.',
    },
    forest: {
      name: 'Forêt de Cendres',
      subtitle: 'Cimetière · Crypte Ruinée · Clairière Sombre',
      architectureSummary:
        'Sentiers de tombes, arches en ruines, arbres géants d’ébène, lanternes et geysers de sang.',
      chambers: ['Sentier du Cimetière', 'Crypte en Ruines', 'Clairière Sombre', 'Autel de l’Avant-Garde'],
      bossName: 'Chevalier d’Effroi Vaelen',
      bossTitle: 'Sentinelle Parjure',
      bossLore:
        'Commande meutes de Molosses et Gargouilles depuis l’autel sylvestre.',
      bossTrick:
        'Parez ses frappes DORÉES pour briser sa posture et contournez son bouclier.',
    },
    castle: {
      name: 'Château Maudit',
      subtitle: 'Hall de Marbre · Escaliers Jumeaux · Passage Secret · Trône',
      architectureSummary:
        'Grand hall royal, escaliers gothiques courbes, galerie haute, passage secret et salle du trône.',
      chambers: ['Grand Hall', 'Galerie des Escaliers', 'Cour Écarlate', 'Salle du Trône'],
      bossName: 'Dame Carmilla',
      bossTitle: 'Impératrice Écarlate',
      bossLore:
        'Se téléporte dans une brume rouge et projette des éventails d’aiguilles sanglantes.',
      bossTrick:
        'Esquivez lorsqu’elle disparaît en brume et parez ses éventails d’aiguilles.',
    },
    temple: {
      name: 'Temple Abyssal',
      subtitle: 'Escaliers Souterrains · Ponts du Vide · Autel Final',
      architectureSummary:
        'Monolithes antiques, plateformes verticales, ponts suspendus et arène de l’Éclipse.',
      chambers: ['Descente du Gouffre', 'Ponts Suspendus', 'Monolithes Runiques', 'Autel de Vaelgor'],
      bossName: 'Vaelgor',
      bossTitle: 'Souverain de l’Abîme',
      bossLore:
        'Manie une lame colossale, contrôle la gravité, fait tomber des météores et invoque deux clones d’ombre.',
      bossTrick:
        'Fuyez les zones de météores, abattez ses 2 clones d’ombre et parez son espadon.',
    },
  },
};

export const STAGE_3D_CUTSCENE_COPY: Record<
  Language,
  Record<'cathedral' | 'forest' | 'castle' | 'temple', LocalizedStageCutscene>
> = {
  en: {
    cathedral: {
      title: 'Ashes of the First Censer',
      locationLabel: 'Realm I · The Forgotten Cathedral',
      beats: [
        {
          speaker: 'Chronicle of Blood',
          role: 'Prologue',
          tag: 'Lore · The Shattered Pact',
          text: 'Before the Eclipse swallowed the sun, four Elder Lords swore to lock away the First Flame of Blood. Now the seals have rotted, and their cathedrals bleed.',
        },
        {
          speaker: 'The Veiled Unknown',
          role: 'Watcher in Ash',
          tag: 'Archbishop Malakor',
          text: 'Archbishop Malakor prays over slaughtered acolytes behind the stained-glass nave. Switch weapons mid-strike—fire burns him, frost halts his frenzy.',
        },
        {
          speaker: 'Kaelen Noctis',
          role: 'Unbroken Hunter',
          text: 'Let his bells toll one final time. I will collect his censer and his bloodsteel.',
        },
      ],
    },
    forest: {
      title: 'Oathbreaker of the Ironwood',
      locationLabel: 'Realm II · The Ashen Forest',
      beats: [
        {
          speaker: 'Chronicle of Blood',
          role: 'Chapter II',
          tag: 'Lore · Graves Without Names',
          text: 'Here lie the knights who defied the Crimson Crown. Their bone lanterns still burn, guiding Dread Knight Vaelen’s silent patrol.',
        },
        {
          speaker: 'The Veiled Unknown',
          role: 'Watcher in Ash',
          tag: 'Tactical Intel',
          text: 'Vaelen once taught you to parry, Kaelen. Answer his golden halberd thrusts with steel, and reap Bloodsteel Ore from his hounds.',
        },
        {
          speaker: 'Dread Knight Vaelen',
          role: 'Oathbreaker Sentinel',
          text: 'Turn back, pupil. Only hounds and traitors walk beneath these blackened boughs.',
        },
      ],
    },
    castle: {
      title: 'Waltz of the Velvet Throne',
      locationLabel: 'Realm III · The Cursed Castle',
      beats: [
        {
          speaker: 'The Veiled Unknown',
          role: 'Watcher in Ash',
          tag: 'Hidden Reliquary',
          text: 'Beyond the twin marble staircases lies Lady Carmilla’s court—and a sealed relic chest tucked inside the secret alcove.',
        },
        {
          speaker: 'Lady Carmilla',
          role: 'Empress of Velvet Blood',
          text: 'Two guns, a crimson claymore, frost fangs, and a reaper’s crescent... come then, hunter. Show me if your dance rivals mine.',
        },
        {
          speaker: 'Kaelen Noctis',
          role: 'Unbroken Hunter',
          text: 'Every phantom step you take leaves silver on the marble. Prepare for Nocturne & Ivory.',
        },
      ],
    },
    temple: {
      title: 'Sovereign of the Abyssal Eclipse',
      locationLabel: 'Realm IV · The Abyssal Temple',
      beats: [
        {
          speaker: 'Chronicle of Blood',
          role: 'Final Rite',
          tag: 'The Suspended Bridges',
          text: 'At the bottom of the sunken chasm floats Vaelgor’s monolith throne—where gravity bows and shadow clones cleave the air.',
        },
        {
          speaker: 'Vaelgor',
          role: 'Abyssal Sovereign',
          text: 'I forged the Total Eclipse to liberate our kind from fleeting daylight! Kneel before the abyssal crown!',
        },
        {
          speaker: 'Kaelen Noctis',
          role: 'Unbroken Hunter',
          text: 'Your crown ends in ash. By blade, scythe, frost, and silver lead—let the Eclipse shatter!',
        },
      ],
    },
  },
  ar: {
    cathedral: {
      title: 'رماد المبخرة الأولى',
      locationLabel: 'العالم الأول · الكاتدرائية المنسية',
      beats: [
        {
          speaker: 'سِفر الدم',
          role: 'مقدمة القصة',
          tag: 'الأسطورة · العهد المكسور',
          text: 'قبل أن يبتلع الخسوفُ الشمسَ، أقسم أربعة أسيادٍ قدامى على ختم الشعلة الأولى للدم. واليوم تعفّنت الأختام وباتت الكاتدرائيات تنزف ناراً وظلاماً.',
        },
        {
          speaker: 'المجهول ذو الوشاح',
          role: 'راصد الرماد',
          tag: 'المطران مالاكور',
          text: 'المطران مالاكور ينتظر خلف قاعة الزجاج الملون. بدّل سلاحك أثناء القتال—السيف الأحمر يُشعل النار، المنجل يسحب الأعداء، والنصلان يُجمّدانهم!',
        },
        {
          speaker: 'كايلن نوكتيس',
          role: 'الصياد الثابت',
          text: 'لتقرع أجراسه للمرة الأخيرة... سآخذ فولاذ الدم ونوى الخسوف من بين رماده.',
        },
      ],
    },
    forest: {
      title: 'ناكثُ العهد في غابة الرماد',
      locationLabel: 'العالم الثاني · غابة الرماد',
      beats: [
        {
          speaker: 'سِفر الدم',
          role: 'الفصل الثاني',
          tag: 'قبور بلا أسماء',
          text: 'هنا يرقد الفرسان الذين عصوا التاج القرمزي. فوانيس العظام ما زالت تتوهج لترشد دورية فارس الرعب فايلن.',
        },
        {
          speaker: 'المجهول ذو الوشاح',
          role: 'راصد الرماد',
          tag: 'تكتيك القتال',
          text: 'فايلن هو من علّمك فن الصدّ يا كايلن. قابل رمحه الذهبي بالصدّ المثالي، واجمع موارد الصياغة من كلابه المسعورة.',
        },
        {
          speaker: 'فارس الرعب فايلن',
          role: 'حارس العهد المنكسر',
          text: 'عد أدراجك يا تلميذي. لا يسير تحت هذه الأغصان السوداء إلا الخونة والوحوش.',
        },
      ],
    },
    castle: {
      title: 'رقصة العرش المخملي',
      locationLabel: 'العالم الثالث · القلعة الملعونة',
      beats: [
        {
          speaker: 'المجهول ذو الوشاح',
          role: 'راصد الرماد',
          tag: 'الكنز الخفي',
          text: 'خلف السلالم الرخامية التوأم يقع بلاط الليدي كارميلا—كما يوجد صندوق كنز سري مختبئ في الممر الجانبي.',
        },
        {
          speaker: 'الليدي كارميلا',
          role: 'إمبراطورة الدم المخملي',
          text: 'مسدسان توأم، وسيف ناري، ومنجل ساحق، ونصلان متجمدان... أرِني يا صياد إن كانت رقصتك تضاهي رقصتي!',
        },
        {
          speaker: 'كايلن نوكتيس',
          role: 'الصياد الثابت',
          text: 'كل خطوة ضبابية تترك أثراً على الرخام. استعدي لنصل الغسق وطلقات نكتورن وأيفوري.',
        },
      ],
    },
    temple: {
      title: 'سيّد خسوف الهاوية',
      locationLabel: 'العالم الرابع · معبد الهاوية',
      beats: [
        {
          speaker: 'سِفر الدم',
          role: 'الطقس الأخير',
          tag: 'الجسور المعلقة',
          text: 'في أعماق الهوة السحيقة يطفو عرش فايلغور فوق مسلات الرونز، حيث تنحني الجاذبية وتنهض نسخ الظل.',
        },
        {
          speaker: 'فايلغور',
          role: 'سيّد الهاوية والخسوف',
          text: 'صنعتُ الخسوف الكلي لأحرر بني جلدتنا من لعنة النهار! اركع أمام تاج الهاوية!',
        },
        {
          speaker: 'كايلن نوكتيس',
          role: 'الصياد الثابت',
          text: 'تاجك ينتهي إلى رماد. بالسيف والمنجل والصقيع والرصاص الفضي—ليتحطم هذا الخسوف!',
        },
      ],
    },
  },
  fr: {
    cathedral: {
      title: 'Cendres du Premier Encensoir',
      locationLabel: 'Royaume I · Cathédrale Oubliée',
      beats: [
        {
          speaker: 'Chronique du Sang',
          role: 'Prologue',
          tag: 'Légende · Le Pacte Brisé',
          text: 'Avant que l’Éclipse n’engloutisse le soleil, quatre Seigneurs jurèrent de sceller la Flamme de Sang. Aujourd’hui les sceaux pourrissent.',
        },
        {
          speaker: 'L’Inconnu Voilé',
          role: 'Veilleur des Cendres',
          tag: 'Archevêque Malakor',
          text: 'Malakor prie derrière les vitraux écarlates. Changez d’arme en plein assaut : le feu l’embrase et le givre fige ses sbires.',
        },
        {
          speaker: 'Kaelen Noctis',
          role: 'Chasseur Inflexible',
          text: 'Que ses cloches sonnent une dernière fois. Je récolterai son acier de sang.',
        },
      ],
    },
    forest: {
      title: 'Parjure de la Forêt Sombre',
      locationLabel: 'Royaume II · Forêt de Cendres',
      beats: [
        {
          speaker: 'Chronique du Sang',
          role: 'Chapitre II',
          tag: 'Tombes Sans Nom',
          text: 'Ici reposent les chevaliers ayant défié la Couronne Écarlate, guidés par les lanternes d’os du Chevalier Vaelen.',
        },
        {
          speaker: 'L’Inconnu Voilé',
          role: 'Veilleur des Cendres',
          tag: 'Conseil Tactique',
          text: 'Vaelen t’a appris à parer. Réponds à sa hallebarde dorée par l’acier et pille le minerai de ses molosses.',
        },
        {
          speaker: 'Chevalier d’Effroi Vaelen',
          role: 'Sentinelle Parjure',
          text: 'Fais demi-tour, disciple. Seuls les traîtres foulent cette terre cendrée.',
        },
      ],
    },
    castle: {
      title: 'Valse du Trône de Velours',
      locationLabel: 'Royaume III · Château Maudit',
      beats: [
        {
          speaker: 'L’Inconnu Voilé',
          role: 'Veilleur des Cendres',
          tag: 'Trésor Caché',
          text: 'Derrière les escaliers jumeaux s’étend la cour de Dame Carmilla — ainsi qu’un coffre secret caché dans l’alcôve.',
        },
        {
          speaker: 'Dame Carmilla',
          role: 'Impératrice Écarlate',
          text: 'Deux pistolets, un espadon ardent, une faux et des crocs de givre… voyons si ta danse vaut la mienne.',
        },
        {
          speaker: 'Kaelen Noctis',
          role: 'Chasseur Inflexible',
          text: 'Prépare-toi à Nocturne & Ivoire.',
        },
      ],
    },
    temple: {
      title: 'Souverain de l’Abîme',
      locationLabel: 'Royaume IV · Temple Abyssal',
      beats: [
        {
          speaker: 'Chronique du Sang',
          role: 'Rite Final',
          tag: 'Ponts Suspendus',
          text: 'Au fond du gouffre flotte le sanctuaire de Vaelgor, où la gravité ploie sous l’Éclipse.',
        },
        {
          speaker: 'Vaelgor',
          role: 'Souverain de l’Abîme',
          text: 'J’ai forgé l’Éclipse Totale pour libérer les nôtres ! Agenouille-toi !',
        },
        {
          speaker: 'Kaelen Noctis',
          role: 'Chasseur Inflexible',
          text: 'Que l’Éclipse éclate en cendres !',
        },
      ],
    },
  },
};


