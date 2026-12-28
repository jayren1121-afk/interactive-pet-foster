/** Flip to "en" before the final Kaggle submission. Keep in sync with src/i18n.ts. */
const LOCALE = "zh";

const STRINGS = {
  en: {
    appTitle: "FurEver Interactive Pet",
    trayTip: "FurEver Interactive Pet",
    openCompanion: "Open companion",
    showPet: "Show desktop pet",
    parkPet: "Park pet in corner",
    quit: "Quit",
  },
  zh: {
    appTitle: "FurEver 互動寵物",
    trayTip: "FurEver 互動寵物",
    openCompanion: "打開陪伴介面",
    showPet: "顯示桌寵",
    parkPet: "把桌寵停靠角落",
    quit: "結束",
  },
};

function t(key) {
  return STRINGS[LOCALE][key];
}

module.exports = { LOCALE, t };
