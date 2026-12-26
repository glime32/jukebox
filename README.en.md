# Jukebox

The phone page of a party jukebox running on a TV: https://glime32.github.io/jukebox/ [Version française](README.md)

The TV shows a QR code and a 4-letter code. Everyone scans it, looks up a song and adds it, and the TV draws from the list at random without repeating anything until every song has played. You can remove what you added and vote to skip the current song.

It works on mobile data as well as Wi-Fi, with no account and nothing to install. Giving a name is optional.

The TV app is not in this repository: without it, the page has nobody to talk to.

## Network

The TV and the phones talk through two public MQTT relays, EMQX and HiveMQ, both at the same time. Nothing is stored elsewhere, but searches, the list and first names go through them unencrypted.

`lib/salle.js` handles the room and the relays, and knows nothing about the jukebox.
