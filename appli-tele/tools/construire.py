#!/usr/bin/env python3
"""Fabrique dist/Jukebox.wgt. Le Wi-Fi vient de ~/.config/tele-soiree/wifi.json, hors de tout dépôt."""
import json, os, pathlib, zipfile

ici = pathlib.Path(__file__).resolve().parent.parent
dist = ici / 'dist'
dist.mkdir(exist_ok=True)
wgt = dist / 'Jukebox.wgt'

if not (ici / 'service/source.js').exists():
    raise SystemExit('Il manque service/source.js : la source de musique est à écrire, voir service/source.exemple.js')

fichiers = [ici / 'config.xml'] + sorted(f for d in ('tele', 'service') for f in (ici / d).rglob('*') if f.is_file() and f.name != 'source.exemple.js')
wifi = pathlib.Path.home() / '.config/tele-soiree/wifi.json'

ancien = os.umask(0o077)
with zipfile.ZipFile(wgt, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in fichiers:
        z.write(f, f.relative_to(ici))
    z.write(ici / 'icones/icon.png', 'icon.png')
    z.write(ici / 'icones/icon_16b9.png', 'icon_16b9.png')
    if wifi.exists():
        w = json.loads(wifi.read_text())
        z.writestr('tele/wifi.local.js', 'const WIFI = ' + json.dumps({'nom': w['nom'], 'mdp': w['mdp']}) + ';\n')
os.umask(ancien)
print(f"{wgt} : {wgt.stat().st_size // 1024} Ko, {len(fichiers) + 2} fichiers, Wi-Fi {'réglé' if wifi.exists() else 'pas réglé'}")
