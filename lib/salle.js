// Relie une télé et des téléphones par deux relais MQTT publics, en 4G comme en Wi-Fi.
// La télé publie son état, les téléphones lui font des demandes et reçoivent une réponse à chacune.
// Dans l'état reçu, « date » est l'heure où il a été fait, « h » celle où il est (re)parti, à l'horloge de la télé.
// Rien ici ne dépend du jeu : le même fichier sert à une autre appli en changeant « base ».
const Salle = (() => {
  const RELAIS = ["wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt"];
  const LETTRES = "ABCDEFGHJKMNPQRSTUVWXYZ";
  const RAPPEL = 4000;   // la télé répète son état, le téléphone redit qu'il est là
  const ABSENT = 13000;  // sans nouvelles depuis ce temps, l'autre est considéré parti

  const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), x => "abcdefghijkmnpqrstuvwxyz23456789"[x & 31]).join("");
  const nouveauCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), x => LETTRES[x % LETTRES.length]).join("");
  const codeOk = c => /^[A-HJKMNP-Z]{4}$/.test(c);
  const lire = b => { try { const d = JSON.parse(b.toString()); return d && typeof d === "object" ? d : null; } catch { return null; } };

  function brancher(sujets, recu, surLien) {
    let etait = false;
    const clients = RELAIS.map(url => {
      const c = mqtt.connect(url, { clientId: "s_" + uid(), reconnectPeriod: 1500, connectTimeout: 8000, keepalive: 20 });
      c.on("connect", () => { c.subscribe(sujets, { qos: 0 }); dire(); });
      c.on("close", dire);
      c.on("error", () => {});
      c.on("message", (sujet, b, paquet) => { if (b.length && b.length < 60000) recu(sujet, b, paquet.retain); });
      return c;
    });
    function dire() {
      const ok = clients.some(c => c.connected);
      if (ok !== etait) { etait = ok; surLien(ok); }
    }
    return {
      envoyer(sujet, d, garder = false) {
        const texte = d === null ? "" : JSON.stringify(d);
        for (const c of clients) if (c.connected) c.publish(sujet, texte, { qos: 0, retain: garder });
      },
      relancer() { for (const c of clients) if (!c.connected) c.reconnect(); },
      fermer() { for (const c of clients) c.end(); },
    };
  }

  // Côté télé. surDemande(id, action) rend la réponse, ou une promesse. surSigne(id, présent) suit les téléphones.
  function ouvrir({ base, code, surDemande, surSigne, surLien = () => {} }) {
    code = codeOk(code) ? code : nouveauCode();
    const pre = base + code + "/";
    const tels = new Map();
    let dernier = null, tour = 0;
    const lien = brancher(pre + "tel/+", recu, ok => { surLien(ok); if (ok) redire(); });

    async function recu(sujet, b) {
      const id = sujet.slice(pre.length + 4), d = lire(b);
      if (!d || !/^[a-z0-9]{6,12}$/.test(id)) return;
      let t = tels.get(id);
      if (!t) {
        if (tels.size > 60) return;
        tels.set(id, t = { vu: 0, la: false, faites: new Map() });
      }
      t.vu = Date.now();
      const la = !d.parti;
      if (la !== t.la) { t.la = la; surSigne(id, la); }
      if (typeof d.m !== "string" || d.m.length > 12 || !d.a || typeof d.a !== "object") return;
      // Une demande arrive par les deux relais, et le téléphone la répète tant qu'il n'a pas de réponse.
      if (!t.faites.has(d.m)) {
        t.faites.set(d.m, d.a.type === "heure" ? null : Promise.resolve(surDemande(id, d.a)).catch(() => null));
        if (t.faites.size > 40) t.faites.delete(t.faites.keys().next().value);
      }
      const r = await t.faites.get(d.m);
      lien.envoyer(pre + "rep/" + id, { m: d.m, r: r || {}, h: Date.now() });
    }

    const redire = () => { if (dernier) lien.envoyer(pre + "etat", { ...dernier, tour: ++tour, h: Date.now() }, true); };
    const minuterie = setInterval(() => {
      for (const [id, t] of tels) if (t.la && Date.now() - t.vu > ABSENT) { t.la = false; surSigne(id, false); }
      redire();
    }, RAPPEL);

    return {
      code,
      publier(etat) { dernier = { ...etat, ouverture, date: Date.now() }; redire(); },
      fermer() {
        clearInterval(minuterie);
        lien.envoyer(pre + "etat", { fini: true, ouverture, tour: ++tour, h: Date.now() });
        lien.envoyer(pre + "etat", null, true);
        setTimeout(lien.fermer, 250);
      },
    };
  }
  const ouverture = Date.now();

  // Côté téléphone. surEtat(etat) reçoit null quand la télé a fermé la salle ou ne répond plus.
  function rejoindre({ base, code, id, surEtat, surLien = () => {} }) {
    const pre = base + code + "/";
    const attentes = new Map();
    let etat = null, vu = 0, muet = true, ecart = 0, aller = Infinity;
    const lien = brancher([pre + "etat", pre + "rep/" + id], recu, ok => { surLien(ok); if (ok) { signe(); regler(); } });

    function recu(sujet, b, garde) {
      const d = lire(b);
      if (!d) return;
      if (sujet === pre + "etat") {
        // Le relais garde le dernier état d'une télé éteinte : il ne remplace jamais un état plus récent.
        if (etat && (d.ouverture === etat.ouverture ? d.tour <= etat.tour : garde && d.ouverture < etat.ouverture)) return;
        etat = d;
        vu = Date.now();
        muet = false;
        surEtat(d.fini ? null : d);
      } else {
        const x = attentes.get(d.m);
        if (!x) return;
        attentes.delete(d.m);
        clearInterval(x.redite);
        const ar = Date.now() - x.debut;
        if (x.une && ar < aller) { aller = ar; ecart = d.h - (x.debut + ar / 2); }
        x.ok(d.r);
      }
    }

    function demander(a) {
      const m = uid();
      const debut = Date.now();
      return new Promise((ok, non) => {
        let fois = 0;
        const x = { ok, debut, une: true, redite: null };
        const dire = () => {
          if (fois >= 12) { clearInterval(x.redite); attentes.delete(m); return non(new Error("sans réponse")); }
          x.une = ++fois === 1;
          lien.envoyer(pre + "tel/" + id, { m, a });
        };
        x.redite = setInterval(dire, 700);
        attentes.set(m, x);
        dire();
      });
    }

    const signe = parti => lien.envoyer(pre + "tel/" + id, parti ? { parti: true } : { la: true });
    async function regler() { for (let i = 0; i < 4; i++) await demander({ type: "heure" }).catch(() => {}); }
    const minuterie = setInterval(() => {
      if (document.visibilityState === "visible") signe();
      if (!muet && Date.now() - vu > ABSENT) { muet = true; surEtat(null); }
    }, RAPPEL);
    const visible = () => {
      if (document.visibilityState === "visible") { lien.relancer(); signe(); } else signe(true);
    };
    document.addEventListener("visibilitychange", visible);

    return {
      demander,
      heure: () => Date.now() + ecart, // l'heure de la télé, pour comparer deux buzz sans pénaliser la 4G
      quitter() {
        clearInterval(minuterie);
        document.removeEventListener("visibilitychange", visible);
        for (const x of attentes.values()) clearInterval(x.redite);
        signe(true);
        setTimeout(lien.fermer, 250);
      },
    };
  }

  function qr(texte, niveau = "M") {
    qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
    const q = qrcode(0, niveau);
    q.addData(texte, "Byte");
    q.make();
    return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  }

  return { ouvrir, rejoindre, qr, uid, codeOk };
})();
