// Service worker PWA Pannes
// Met en cache UNIQUEMENT les fichiers de l'interface (même origine).
// Les appels au serveur (relais Cloudflare workers.dev, ou script Google) ne sont jamais interceptés :
// autre domaine et méthode POST.
//
// v16 : version de cache relevée (titre v16, étiquette « Réservée · NOM » sur les cartes en attente réservées).
// v15 : version de cache relevée (titre v15, filtre C / Z sur la liste des cafés, badge C / Z).
// v14 : version de cache relevée (titre v14, date de livraison : saisie et affichage ; « Livraison » affiché « Livraison machine »).
// v13 : version de cache relevée (titre v13, bloc « Rapports à imprimer » et fiche imprimable).
// v12 : alertes Web Push de la direction : affichage de la notification (même PWA fermée) et ouverture de la PWA au clic.
// v11 : version de cache relevée (titre v11, liste « en cours » triée par type, bloc « À compléter » sous les 4 boutons).
// v10 : version de cache relevée (titre v10, bloc « À compléter » des livraisons Horeca issues d'une vente comptoir).
// v9 : version de cache relevée (titre v9, appels vers le relais Cloudflare par défaut).
// v8 : version de cache relevée (titre v8, lecture rapide, appel « demarrage »).
// v7 : version de cache relevée (démarrage en parallèle dans index.html).
// v6 : ouverture instantanée. Les fichiers de l'interface sont servis TOUT DE SUITE depuis le cache,
// puis remis à jour en arrière-plan depuis GitHub (la nouvelle version est utilisée à l'ouverture
// suivante). Avant, on attendait le réseau d'abord : sur une connexion lente, la page elle-même
// pouvait mettre de longues secondes à s'afficher.
// v29 : cache « pannes-v42 » (« pannes-v43 » réservé au retour v29 -> v28) ; Congés › Corrections (ajouter / retirer VA, RJF, R).
// v28 : cache « pannes-v40 » (« pannes-v41 » réservé au retour v28 -> v27) ; fériés du dimanche : « RJF + R ; +1 RJF aux autres ».
// v27 : cache « pannes-v38 » (« pannes-v39 » réservé au retour v27 -> v26) ; règles « tous les X mois, le [jour] » et
//       « le [1er…dernier] [lundi…dimanche] du mois » (préréglage Containers), ALERTE renommée RAPPEL, café « ⚠ RAPPEL ».
// v26 : cache « pannes-v36 » (« pannes-v37 » réservé au retour v26 -> v25) ; Programmations (interventions créées par le relais), ALERTE.
// v25 : cache « pannes-v34 » (« pannes-v35 » réservé au retour v25 -> v24) ; soleil / lune à côté de chaque écran TV (thème de l'écran).
// v24 : cache « pannes-v32 » (« pannes-v33 » réservé au retour v24 -> v23) ; thème clair « fin » + bouton soleil / lune (affichage seulement).
// v23 : cache « pannes-v30 » (« pannes-v31 » réservé au retour v23 -> v22) ; aujourd'hui en rouge dans le calendrier Congés, boutons « Pi 4 M » / « Pi 3 K ».
// v22 : cache « pannes-v28 » (« pannes-v27 » réservé au retour v21 -> v20, « pannes-v29 » au retour v22 -> v21) ; titre v22, Mois RH et boutons écrans TV dans l'en-tête.
// v17 : cache « pannes-v18 » (« pannes-v17 » reste réservé au retour arrière v16 -> v15) ; titre v17, onglet Congés.
const VERSION = 'pannes-v42';
const FICHIERS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(VERSION)
      .then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((cles) => Promise.all(cles.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  // Ni POST, ni autre domaine : on laisse passer sans rien mettre en cache.
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (!req.url.startsWith(self.registration.scope)) return;

  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const enCache = (await cache.match(req, { ignoreSearch: true })) ||
                    (req.mode === 'navigate' ? await cache.match('./index.html') : undefined);
    // Mise à jour en arrière-plan (sans le cache HTTP du navigateur).
    const reseau = fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' }).then((rep) => {
      if (rep.ok) cache.put(req, rep.clone());
      return rep;
    });
    if (enCache) {
      e.waitUntil(reseau.catch(() => {}));
      return enCache;
    }
    // Pas encore en cache (toute première ouverture) : réseau, avec la page en secours.
    return reseau.catch(() => cache.match('./index.html'));
  })());
});

// ---------- v12 : alertes Web Push ----------
// Contenu envoyé par le relais (chiffré, déchiffré par le navigateur) : { titre, corps, tag, url }.
// Une notification est TOUJOURS affichée (obligatoire sur iPhone, sinon l'abonnement est retiré).
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { corps: e.data ? e.data.text() : '' }; }
  const titre = String(d.titre || 'Pannes – alerte').slice(0, 80);
  e.waitUntil(
    self.registration.showNotification(titre, {
      body: String(d.corps || '').slice(0, 300),
      tag: d.tag ? String(d.tag).slice(0, 100) : undefined,
      icon: 'icon-192.png', badge: 'icon-192.png', lang: 'fr',
      data: { url: d.url || self.registration.scope }
    }).then(() => self.clients.matchAll({ type: 'window' }))
      .then((fenetres) => fenetres.forEach((f) => f.postMessage({ type: 'alerte' })))   // PWA ouverte : « À compléter » relu
  );
});

// Clic : on revient sur la PWA déjà ouverte, sinon on l'ouvre. Jamais d'adresse hors de la PWA.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const portee = self.registration.scope;
  let cible = portee;
  try { const u = new URL((e.notification.data && e.notification.data.url) || portee, portee).href; if (u.startsWith(portee)) cible = u; } catch (x) {}
  e.waitUntil((async () => {
    const fenetres = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const f of fenetres) {
      if (f.url.startsWith(portee)) {
        f.postMessage({ type: 'alerte' });
        try { await f.focus(); } catch (x) {}
        return;
      }
    }
    return self.clients.openWindow(cible);
  })());
});
