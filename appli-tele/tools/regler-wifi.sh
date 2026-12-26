#!/bin/sh
# Range le nom et le mot de passe du Wi-Fi en cours pour le bouton « QR Wi-Fi » de la télé.
# Rien ne s'affiche et rien n'entre dans un dépôt : ~/.config/tele-soiree/wifi.json, lisible par toi seul.
#   --retirer : efface ce fichier
set -eu
f=$HOME/.config/tele-soiree/wifi.json
if [ "${1:-}" = --retirer ]; then unlink "$f"; echo "Wi-Fi oublié."; exit; fi
id=$(nmcli -t -f TYPE,UUID connection show --active | sed -n 's/^802-11-wireless://p' | head -n 1)
[ -n "$id" ] || { echo "Aucun Wi-Fi en cours sur ce PC." >&2; exit 1; }
mkdir -p "$(dirname "$f")"
umask 077
nmcli -s -e no -g 802-11-wireless.ssid,802-11-wireless-security.psk connection show "$id" |
    python3 -c 'import json, sys
nom, mdp = sys.stdin.read().rstrip("\n").split("\n")
if not mdp: sys.exit("Pas de mot de passe enregistré pour ce Wi-Fi.")
print(json.dumps({"nom": nom, "mdp": mdp}))' > "$f.neuf"
mv "$f.neuf" "$f"
echo "Wi-Fi rangé pour la télé."
