# Jukebox

A party jukebox for Samsung TVs: https://glime32.github.io/jukebox/ is the phone page. [Version française](README.md)

<p align="center"><img src="docs/accueil.png" width="80%" alt="Home screen on the TV: a QR code standing in an empty record bin"></p>

The TV shows a QR code and a 4-letter code. Everyone scans it, looks up a song and adds it. The TV draws from the list at random without repeating anything until every song has played: the current cover faces you, past ones are on the left, next ones on the right. You can remove what you added and vote to skip the current song.

Phones work on mobile data as well as Wi-Fi, with no account and nothing to install. Giving a name is optional. The interface is in French.

**Download:** [latest release](https://github.com/glime32/jukebox/releases/latest), the source only: the music part is yours to write.

## One piece is missing, on purpose

**The music source is not included.** The TV app is complete except for the file that looks songs up and provides their sound. Without it, the app won't build.

You have to write it: copy `appli-tele/service/source.exemple.js` to `source.js` and fill in three functions.

| Function | Gets | Returns (a promise) |
| --- | --- | --- |
| `chercher(mots)` | a guest's search, or a link | up to 20 results: `{ id, titre, chaine, duree: '3:25', vignette }` |
| `piste(id)` | the chosen id | `{ id, titre, artiste, duree: 205, fort: 0, images, vignette }` |
| `ouvrir(id, plage)` | the id and the `Range` header | the HTTP response carrying the sound, as `audio/mp4` |

Ids are 11 characters long. `titre` is the title, `chaine` the channel, `duree` the length, `vignette` a thumbnail, and `fort` how many decibels the song is above -14 LUFS (0 if unknown). It can be your own music, served by a computer at home.

## The TV app

- `tele/`: the page on screen. `file.js` holds the list and the draw, `bac.js` the covers, `tele.js` the rest.
- `service/`: a small Node program started with the app, which stops 10 s after it. `pochette.js` looks up the real album cover on Deezer.
- `tools/construire.py` builds `dist/Jukebox.wgt`, to be signed with your Samsung certificate and installed on a TV in developer mode.
- `tools/regler-wifi.sh` (optional, Linux) stores the current Wi-Fi for the "QR Wi-Fi" button. The password stays on your computer and in the package you build: don't share that package.
- `node tools/essai-file.js` checks the draw.

If the covers stutter, the app switches to a lighter version by itself.

Tested in a browser, not yet on a real TV.

## Network

The TV and the phones talk through two public MQTT relays, EMQX and HiveMQ, both at the same time. Nothing is stored elsewhere, but searches, the list and first names go through them unencrypted.

`lib/salle.js` handles the room and the relays, and knows nothing about the jukebox.

## Licences

MIT for this code. The font is Instrument Sans (OFL licence, in `lib/`), the QR code comes from Kazuhiko Arase's [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT).
