const LOCALE = "en";

const STRINGS = {
  en: {
    appTitle: "Interactive Pet",
    trayTip: "Interactive Pet",
    openCompanion: "Open courtyard",
    openWebCourtyard: "Open Web Courtyard",
    showPet: "Show desktop pet",
    parkPet: "Park pet in corner",
    centerPet: "Center Pet on Screen",
    quit: "Quit",
    petPat: "Pet",
    feed: "Feed Treat",
    throwBall: "Throw Ball",
    renamePet: "Rename",
    openYard: "Open courtyard",
    hidePet: "Return to courtyard (hide desktop pet)",
    roamingArea: "Roaming Area",
    roamFull: "Full Screen",
    roamBottom: "Bottom Strip",
    roamLeft: "Left Half",
    roamRight: "Right Half",
    roamDraw: "Draw Custom Area...",
    roamAreaSmall: "That area is too small. Draw a larger rectangle.",
    cooldownTitle: "Desktop is resting",
    desktopHelpers: "Desktop Helpers",
    helperTrashDrop: "Take dropped files to Recycle Bin",
    helperRecycleReact: "React when files go to Recycle Bin",
    helperDownloadParcel: "Deliver new downloads",
  },
};

function t(key) {
  return STRINGS[LOCALE][key];
}

module.exports = { LOCALE, t };
