# Interactive Pet

Interactive Pet is a purely digital fundraising companion for [PetFinder.my](https://www.petfinder.my/). Shelter dogs and cats live in a sunny courtyard, learn from local play, and can hop onto a Windows desktop as a transparent, frameless pet.

The app includes 18 pixel-art breeds, including Mixed Breed, and 3 illustrated courtyards. Behavioral learning stays on the device. There is no live PetFinder.my scraping. PetFinder.my competition data is used strictly for non-commercial demonstration.

**Operating cost:** $0 fixed server or API cost. Gifts shown in the demo are labeled as 100% donated.

## Live preview and Windows installer

- Web courtyard: [https://furever-yard-9x4k2m.pages.dev](https://furever-yard-9x4k2m.pages.dev)
- Windows one-click installer: [InteractivePet-Setup.exe](https://github.com/jayren1121-afk/interactive-pet-foster/releases/latest/download/InteractivePet-Setup.exe)

Download `InteractivePet-Setup.exe`, double-click it, and the app installs automatically. No unzipping is needed. A direct launch shows the desktop pet and opens the web courtyard. After install, **Move to Desktop** on the web courtyard can summon the pet. Only one pet stays on the desktop at a time, and you can switch courtyard pets freely. Switching pets keeps the current desktop stay going.

The tray menu includes **Roaming Area**: Full Screen (default), Bottom Strip, Left Half, Right Half, or Draw Custom Area. The pet stays inside that area, and a custom area can be drawn by dragging a rectangle (Esc cancels). If the saved area no longer fits the current display, the pet returns to Full Screen. While the pet is on the desktop, it may notice the mouse moving inside its roaming area and chase the cursor for a few seconds, more often for playful pets and rarely for shy or calm pets. Ball, treat, naming, and farewell moments take priority.

If a desktop farewell is declined or closed, the pet says goodbye and the desktop rests for 72 hours before another pet can be summoned. Giving a can keeps the visit going with no rest period.

## Desktop Helpers

The Windows desktop pet can help with a few local file chores. Everything stays on the computer. The tray **Desktop Helpers** menu can turn each helper on or off, and all three start on.

- **Dropped files:** Drag a file or folder from Explorer or the desktop onto the pet. The pet looks up and asks **Drop it here?** while the file is over it. The first time, a small window next to the pet asks **Send to Recycle Bin?** After you choose Yes, the pet carries the item to a small trash can, tosses it in, and sends it to the Recycle Bin so it can still be restored. Several files go in one trip. If the Recycle Bin move fails, the pet says so and leaves the file where it was. Drop steps are written to `%APPDATA%/furever-5-day-foster/drop-debug.log`.
- **Recycle Bin tidy-up:** When you send items to the Recycle Bin yourself, the pet notices the new count, runs to the trash can, and cheers. It never reads file names or contents.
- **New downloads:** When a finished file appears in Downloads, the pet carries a small parcel and announces the arrival. Click the parcel to open Downloads with that file selected. Temporary download files are ignored.

These helpers wait if a naming bubble, action box, or farewell ask is open, then play afterward. The pet stays inside the current Roaming Area while it walks.

## Run locally

```bash
npm install
npm run dev          # http://127.0.0.1:5173
npm run build        # static dist/
npm run dist:win     # Windows x64 one-click installer
```

`npm run dist:win` builds the web app and then packages `InteractivePet-Setup.exe` with electron-builder.

## Shelter Back Office

The built-in courtyard roster and the 18 breed pixel-art sprites are the default content. They stay unchanged.

Shelter staff can open the [Shelter Back Office](/shelter) (`/shelter`, or `?shelter=1`) to add animals on top of that default roster. Staff choose each animal’s name. An on-device model then assigns the closest existing breed look and a coat palette from size, fur length, colors, and an optional photo read only in the browser. Staff can re-roll or override the look before saving.

Saved animals join the adoption matcher and courtyard with the shelter-given name and assigned look. The roster is stored locally and can be exported or imported as JSON. With an empty shelter roster, the app behaves exactly as the default courtyard. Everything stays client-side at $0 operating cost. There is no live PetFinder.my lookup.

## License

MIT. See [LICENSE](LICENSE). Pixel sprites in `public/sprites/` are original to this project.
