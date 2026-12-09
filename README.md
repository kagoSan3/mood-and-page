# Mood & Page — Livre & Musique selon l'Humeur

A calm, offline-capable PWA. You write how you feel (French, Arabic or English) and it suggests one book and one piece of music. Moments can be kept on a local shelf (`localStorage`). No account, no server, no tracking.

## Look

Ice-cream palette: Fudge Brownie `#6E3427`, Banana Cream `#FDEBAA`, Strawberry Cream `#FFBAA5`, Pistachio `#C4BE53`. The background is a pastel wallpaper of original doodle friends (sleepy star, tabby kitty, floppy-ear bunny, ice-cream cone, book buddy, boba cup, cloud) drawn as an inline SVG in `index.html` (`<svg class="deco">`). It follows light / dark mode through CSS variables (`--d-*` in `style.css`) and floats gently unless the phone asks for reduced motion.

## Language

Under the quick moods, pick **Français / English / العربية**. Book titles, authors, the atmosphere line, the explanation and the music titles are all shown in that language, and the whole app follows (Arabic switches to right-to-left). Changing the language re-displays the current suggestion instantly. You can write your mood in any of the three languages whatever you picked. Books written in Arabic always show their real Arabic title under the translated one. Two older books use a transliterated or translated Arabic title (*Le Grand Meaulnes* shows « لو غران مولن », *La Statue de sel* shows « تمثال الملح »).

## Arabic first

44 of the 71 books were written in Arabic: classical heritage (al-Mutanabbi, al-Jahiz, Ibn Tufayl, Ibn Battuta, Kalila wa Dimna…), the Nahda and mid-century classics (Gibran, Taha Hussein, Mahfouz, al-Hakim…), modern novels and poetry (Kanafani, Darwish, Khoury, Alharthi, Ziedan, Saadawi…) and a Tunisian shelf (Messaadi, Chebbi, Douagi, Mabkhout). The switch **« Priorité aux livres en arabe »** (on by default, remembered in `mp.arFirst`) gives Arabic books a ranking bonus (`AR_FIRST_BONUS` in the engine). Turn it off for a neutral ranking.

## Precise search

On top of the mood, the text box understands requests in French, Arabic and English:

| You type | You get |
| --- | --- |
| `Mahfouz`, `نجيب محفوظ`, `Camus` | books by that author (spelling variants live in `ak`) |
| `Walden`, `الأيام`, `Palace Walk` | that title (aliases live in `tk`) |
| `roman tunisien`, `رواية فلسطينية`, `Tunisian novel` | genre + country |
| `poésie arabe`, `شعر عربي`, `Arabic poetry` | genre + “written in Arabic” |
| `تراث عربي`, `un classique arabe` | era (heritage / classic / contemporary) |
| `je suis triste, un roman palestinien` | mood **and** request together |

Exact matches always come first when the text reads like a request (short, or naming an author or title); inside a long mood paragraph a passing country or era word only nudges the ranking. The words detected are shown as chips under « Ce que tu cherches », and the explanation says « Ça correspond à ta recherche ». The facets (genres, countries, eras, their words) are in `FACETS` (`01b-facets.js`); every book has `g` (genres), `c` (countries), `e` (era).

## Files

| File | Role |
| --- | --- |
| `index.html` | App shell (bottom navigation: Discover / My Shelf) |
| `style.css` | Ice-cream palette, sticker-style buttons, doodle wallpaper, dark mode, RTL support |
| `app.js` | 71 books (44 in Arabic), 41 tracks, FR/AR/EN keyword + sentiment + precise-search engine, UI |
| `manifest.json` | Makes it installable (name, icons, colours) |
| `sw.js` | Service worker: works offline after the first visit |
| `icons/` | PNG icons (192, 512, maskable, iOS) + SVG |
| `mood-and-page-single-file.html` | Everything in one file, for instant testing |

## Try it

* **Fastest:** open `mood-and-page-single-file.html` in any browser. It works fully, but a single local file cannot be installed as a PWA (browsers need HTTPS for the manifest and service worker).
* **Locally with install support:** in this folder run `python3 -m http.server 8000`, then open `http://localhost:8000`. Chrome treats `localhost` as secure.

## Put it online (needed for install + APK) — free

Any static host works. Easiest options:

1. **Netlify Drop**: drag the whole `mood-and-page` folder onto app.netlify.com/drop. You get an `https://…netlify.app` link in seconds.
2. **GitHub Pages**: push the folder to a repo, then Settings → Pages → deploy from the `main` branch.
3. **Cloudflare Pages**: create a Pages project and upload the folder.

Keep every file together (the icons and `sw.js` must sit next to `index.html`).

## Install on iPhone (Safari)

1. Open your `https://…` link in **Safari** (other iOS browsers can't do this reliably).
2. Tap the **Share** button (square with an arrow). On recent iOS versions it may be under the three dots next to the address bar.
3. Choose **Add to Home Screen**. On iOS 26 keep **Open as Web App** switched on.
4. Tap **Add**. The "Mood & Page" icon appears on your Home Screen and opens full screen like an app.

## Turn it into an Android APK

**Recommended route: PWABuilder (free, no account, no Android Studio).**

1. Deploy the folder (see above) and copy the `https://` link.
2. Go to **pwabuilder.com**, paste the link, press **Start**.
3. Press **Package for stores → Android**, keep the defaults (or change the package ID/app name), then **Generate**.
4. Download the ZIP. It contains an `.apk` (to test and sideload on your phone) and an `.aab` (for Google Play), plus the signing key. **Keep the signing key and its passwords**: you need the same key for every future update.
5. On your phone, copy the `.apk`, open it and allow "Install unknown apps" for your file manager or browser when asked.

Good to know:

* To hide the browser address bar inside the app, publish the `assetlinks.json` file that PWABuilder gives you at `https://your-site/.well-known/assetlinks.json`. Without it, Android shows an address bar.
* "URL to APK" wrappers such as WebIntoApp also start from a public link, so deploy first. Some "HTML to APK" builders accept an uploaded HTML project instead: for those, upload `mood-and-page-single-file.html` renamed to `index.html`, or the whole folder.

## Customise

* **Books / music:** edit the `BOOKS` and `TRACKS` arrays in `app.js`. Each item has mood weights (`m`) between 0 and 1; books also need `g`, `c`, `e` (see Precise search) and `ar: 1` when written in Arabic. Books by public-domain authors carry a real excerpt (`q`, under 15 words). All others use an original atmosphere line (`v`) written for the app instead of a copied passage.
* **Moods and keywords:** edit `MOODS`. A word ending with `$` must match exactly; otherwise it matches any word that starts with it (a stem). Quick-mood chips live in `TAGS`.
* **AI later (optional):** set `AI_CONFIG.enabled = true` and `AI_CONFIG.endpoint` to a small server you control. It receives `{ text, lang, moods }` and returns `{ "moods": { "nostalgia": 0.8, "rain": 0.4 } }`. Never put an API key in this file: it would be public. If the call fails, the local engine is used.
* **After any change** to the files of the hosted PWA, bump `CACHE` in `sw.js` (for example `mood-page-v4`) so installed copies update.

Music links open a YouTube or Spotify **search** for the track, so nothing can be a broken audio file.
