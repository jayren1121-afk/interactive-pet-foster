/** Flip to "en" before the final Kaggle submission. Keep in sync with src/i18n.ts. */
const LOCALE = "zh";

const STRINGS = {
  en: {
    appTitle: "FurEver Interactive Pet",
    trayTip: "FurEver Interactive Pet",
    openCompanion: "Open courtyard",
    showPet: "Show desktop pet",
    parkPet: "Park pet in corner",
    quit: "Quit",
    petPat: "Pet / Pat",
    feed: "Feed Treat",
    openYard: "Open courtyard",
    hidePet: "Return to courtyard (hide desktop pet)",
  },
  zh: {
    appTitle: "FurEver 互動寵物",
    trayTip: "FurEver 互動寵物",
    openCompanion: "打開庭院",
    showPet: "顯示桌寵",
    parkPet: "把桌寵停靠角落",
    quit: "結束程式",
    petPat: "摸摸牠",
    feed: "餵零食",
    openYard: "打開庭院",
    hidePet: "收回庭院（隱藏桌寵）",
  },
};

function t(key) {
  return STRINGS[LOCALE][key];
}

module.exports = { LOCALE, t };
