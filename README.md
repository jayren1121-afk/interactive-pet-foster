# Interactive Pet

Interactive Pet is a purely digital fundraising companion for [PetFinder.my](https://www.petfinder.my/). Shelter dogs and cats live in a sunny courtyard, learn from local play, and can hop onto a Windows desktop as a transparent, frameless pet.

The app includes 18 pixel-art breeds, including Mixed Breed, and 3 illustrated courtyards. Behavioral learning stays on the device. There is no live PetFinder.my scraping. PetFinder.my competition data is used strictly for non-commercial demonstration.

**Operating cost:** $0 fixed server or API cost. Gifts shown in the demo are labeled as 100% donated.

## Live preview and Windows installer

- Web courtyard: [https://furever-yard-9x4k2m.pages.dev](https://furever-yard-9x4k2m.pages.dev)
- Windows one-click installer: [InteractivePet-Setup.exe](https://github.com/jayren1121-afk/interactive-pet-foster/releases/latest/download/InteractivePet-Setup.exe)

Download `InteractivePet-Setup.exe`, double-click it, and the app installs automatically. No unzipping is needed. A direct launch shows the desktop pet and opens the web courtyard. After install, **Move to Desktop** on the web courtyard can summon the pet.

## Run locally

```bash
npm install
npm run dev          # http://127.0.0.1:5173
npm run build        # static dist/
npm run dist:win     # Windows x64 one-click installer
```

`npm run dist:win` builds the web app and then packages `InteractivePet-Setup.exe` with electron-builder.

## License

MIT. See [LICENSE](LICENSE). Pixel sprites in `public/sprites/` are original to this project.
