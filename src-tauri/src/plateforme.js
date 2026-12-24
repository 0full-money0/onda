// volta — script chargé dans la page de ta plateforme (Apple Music, Spotify, YouTube Music),
// dans la fenêtre cachée où tu es connecté. Il lit ta musique et la joue avec ton compte.
// Il n'a aucun accès à volta : il répond en écrivant dans l'adresse de la page (#volta=…), que volta vient lire.
(function () {
  if (window.top !== window || window.__volta) return;
  var H = location.hostname;
  var APPLE = H === 'music.apple.com', SPOTIFY = H === 'open.spotify.com', YTM = H === 'music.youtube.com';
  if (!APPLE && !SPOTIFY && !YTM) return;
  var dort = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var attendre = async function (f, ms) { for (var t = 0; t < ms; t += 150) { var v = null; try { v = f(); } catch (e) {} if (v) return v; await dort(150); } return null; };
  var silence = false;   // volta a demandé le silence : rien ne doit sortir de cette page

  // Le son : la page démarre souvent en muet dans une fenêtre cachée. On rend le son, sauf si volta a demandé le silence.
  var medias = function () { return Array.prototype.slice.call(document.querySelectorAll('audio, video')); };
  setInterval(function () {
    medias().forEach(function (m) {
      if (silence) { m.muted = true; if (!m.paused) try { m.pause(); } catch (e) {} }
      else if (m.muted) m.muted = false;
    });
  }, 400);

  // ---------- Apple Music ----------
  var discret = true;   // page cachée : on la vide de ce qui coûte (vidéos d'ambiance, images)
  var peindre = function () {};
  if (APPLE) {
    try { discret = sessionStorage.getItem('voltaVoir') !== '1'; } catch (e) {}
    // leçon : dans une fenêtre cachée, le navigateur ralentit les minuteries et le lecteur d'Apple cale ; un verrou tenu l'en empêche
    try { navigator.locks && navigator.locks.request('volta-lecture', function () { return new Promise(function () {}); }); } catch (e) {}
    // leçon : le 1er titre attendait 16 s sa licence ; préparer Widevine au chargement le fait partir en 1,5 s
    setTimeout(function () {
      try {
        navigator.requestMediaKeySystemAccess('com.widevine.alpha', [{ initDataTypes: ['cenc'], audioCapabilities: [{ contentType: 'audio/mp4; codecs="mp4a.40.2"' }] }])
          .then(function (a) { return a.createMediaKeys(); })
          .then(function (k) {
            window.__voltaCles = k;
            var s = k.createSession();
            var pssh = new Uint8Array([0,0,0,0x22,0x70,0x73,0x73,0x68,0,0,0,0,0xed,0xef,0x8b,0xa9,0x79,0xd6,0x4a,0xce,0xa3,0xc8,0x27,0xdc,0xd5,0x1d,0x21,0xed,0,0,0,0x02,0x22,0x00]);
            return s.generateRequest('cenc', pssh).then(function () { return s.close(); });
          }).catch(function () {});
      } catch (e) {}
    }, 1200);
    // leçon : l'accueil caché télécharge sans fin des vidéos d'ambiance et retardait le 1er titre de 20 s
    var ambiance = function (u) { return /mvod\.itunes\.apple\.com|\/HLSMusic/.test(String(u && u.url ? u.url : u)); };
    var f0 = window.fetch; window.fetch = function (u) { return ambiance(u) ? Promise.reject(new TypeError('volta')) : f0.apply(this, arguments); };
    var o0 = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (m, u) { if (ambiance(u)) arguments[1] = 'data:,'; return o0.apply(this, arguments); };
    var style = null;
    peindre = function () {
      var r = document.documentElement; if (!r) return;
      if (discret && !style) { style = document.createElement('style'); style.textContent = 'body{display:none!important}'; r.appendChild(style); }
      if (!discret && style) { style.remove(); style = null; }
    };
    peindre(); document.addEventListener('DOMContentLoaded', peindre);
    // page cachée : ni vidéo ni image ; seul le lecteur audio d'Apple (<audio id="apple-music-player">) joue
    var P = HTMLMediaElement.prototype, jouer0 = P.play;
    P.play = function () { return discret && !(this instanceof HTMLAudioElement) ? Promise.resolve() : jouer0.apply(this, arguments); };
    [[P, 'src'], [HTMLImageElement.prototype, 'src'], [HTMLImageElement.prototype, 'srcset'], [HTMLSourceElement.prototype, 'srcset']].forEach(function (x) {
      var d = Object.getOwnPropertyDescriptor(x[0], x[1]); if (!d || !d.set) return;
      Object.defineProperty(x[0], x[1], { configurable: true, enumerable: d.enumerable, get: d.get, set: function (v) { if (!(discret && !(this instanceof HTMLAudioElement))) d.set.call(this, v); } });
    });
    // leçon : l'accueil d'Apple calcule sans arrêt (l'edit tombait à 44 images/s) ; sa page de recherche ne fait rien
    setInterval(function () {
      if (!discret || /\/search/.test(location.pathname) || performance.now() < 9000) return;
      history.pushState({}, '', '/' + (location.pathname.split('/')[1] || 'fr') + '/search');
      window.dispatchEvent(new PopStateEvent('popstate', { state: {} }));
    }, 4000);
  }
  var mk = function () { return window.MusicKit && MusicKit.getInstance && MusicKit.getInstance(); };
  var pochetteApple = function (a, t) { return a && a.artwork && a.artwork.url ? a.artwork.url.replace('{w}', t || 300).replace('{h}', t || 300) : ''; };
  var titreApple = function (x) {
    var a = x.attributes || {}, pp = a.playParams || {};
    return { id: pp.catalogId || (x.type === 'songs' ? x.id : '') || '', lib: x.id || '', nom: a.name || '', artiste: a.artistName || '', album: a.albumName || '', ms: a.durationInMillis || 0, pochette: pochetteApple(a) };
  };
  // leçon : au bout du titre, Apple enchaîne tout seul sur ses suggestions, et le compteur de son <audio> additionne alors
  // les chansons (51 min affichées). La file, c'est volta qui la tient : on coupe cet enchaînement, on lit le temps du titre
  // en cours, et on signale si un autre titre que le nôtre s'est mis à jouer.
  var notre = null, temps = { id: '', base: 0 };
  var seul = function (m) { try { if (m.autoplayEnabled) m.autoplayEnabled = false; } catch (e) {} };
  var positionApple = function (m) {
    var e = document.getElementById('apple-music-player'), fin = e ? e.currentTime || 0 : 0, gros = m.currentPlaybackTime || 0, id = (m.nowPlayingItem || {}).id || '', d = fin - gros;
    if (!fin) return gros;
    if (Math.abs(d) < 2.5) { temps = { id: id, base: 0 }; return fin; }
    // « gros » est arrondi à la seconde : le plus petit écart vu sur ce titre donne le vrai début
    if (temps.id !== id || !temps.base || Math.abs(d - temps.base) > 2.5) temps = { id: id, base: d }; else temps.base = Math.min(temps.base, d);
    return Math.max(0, fin - temps.base);
  };
  var apple = {
    compte: async function () { var m = await attendre(mk, 15000); return { pret: !!m, connecte: !!(m && m.isAuthorized) }; },
    biblio: async function () {
      var m = await attendre(mk, 15000); if (!m) throw 'pas-pret'; if (!m.isAuthorized) throw 'connexion';
      var get = async function (p, q) { try { var r = await m.api.music(p, q); return (r && r.data && r.data.data) || []; } catch (e) { return []; } };
      var r = await Promise.all([get('/v1/me/library/songs', { limit: 100 }), get('/v1/me/library/playlists', { limit: 100 }), get('/v1/me/recent/played/tracks', { limit: 30 }), get('/v1/me/library/recently-added', { limit: 30 })]);
      var titres = r[0].map(titreApple), off = 100;
      while (titres.length === off && off < 3000) { var p = await get('/v1/me/library/songs', { limit: 100, offset: off }); titres = titres.concat(p.map(titreApple)); off += 100; }
      return {
        titres: titres.filter(function (t) { return t.nom; }),
        playlists: r[1].map(function (x) { var a = x.attributes || {}; return { id: x.id, nom: a.name || '', pochette: pochetteApple(a) }; }),
        recents: r[2].map(titreApple).filter(function (t) { return t.nom; }),
        ajouts: r[3].filter(function (x) { return x.type === 'library-albums' || x.type === 'library-playlists'; }).map(function (x) { var a = x.attributes || {}; return { id: x.id, type: x.type, nom: a.name || '', artiste: a.artistName || '', pochette: pochetteApple(a) }; }),
      };
    },
    liste: async function (a) {
      var m = mk(); if (!m || !m.isAuthorized) throw 'connexion';
      // du catalogue : les titres phares d'un artiste, un album, une playlist
      var cat = { artists: '/view/top-songs', albums: '/tracks', playlists: '/tracks' }[a.catalogue];
      if (cat) { var c = await m.api.music('/v1/catalog/' + (m.storefrontId || 'fr') + '/' + a.catalogue + '/' + a.id + cat, { limit: a.catalogue === 'artists' ? 50 : 100 }); return { titres: ((c && c.data && c.data.data) || []).filter(function (t) { return t.type === 'songs'; }).map(titreApple).filter(function (t) { return t.nom; }) }; }
      var genre = a.type === 'library-albums' ? 'albums' : 'playlists';
      var r = await m.api.music('/v1/me/library/' + genre + '/' + a.id + '/tracks', { limit: 100 });
      return { titres: ((r && r.data && r.data.data) || []).map(titreApple).filter(function (t) { return t.nom; }) };
    },
    chercher: async function (a) {
      var m = await attendre(mk, 15000); if (!m) throw 'pas-pret';
      var u = '/v1/catalog/' + (m.storefrontId || 'fr') + '/search', page = function (o) { return m.api.music(u, { term: a.q, types: 'songs', limit: 25, offset: o }).catch(function () { return null; }); };
      var r = await Promise.all([m.api.music(u, { term: a.q, types: 'songs,artists,albums,playlists', limit: 25 }), page(25), page(50)]);
      var lire = function (x, k) { return ((((x && x.data && x.data.results) || {})[k] || {}).data || []); };
      var liste = function (k) { return lire(r[0], k).map(function (x) { var t = x.attributes || {}; return { id: x.id, catalogue: k, nom: t.name || '', artiste: t.artistName || t.curatorName || '', pochette: pochetteApple(t) }; }).filter(function (x) { return x.nom; }); };
      return { titres: lire(r[0], 'songs').concat(lire(r[1], 'songs'), lire(r[2], 'songs')).map(titreApple), artistes: liste('artists').slice(0, 6), albums: liste('albums'), playlists: liste('playlists').slice(0, 12) };
    },
    // la station d'une chanson : la même que « Créer une station » dans Apple Music, dix titres à la fois
    station: async function (a) {
      var m = await attendre(mk, 15000); if (!m) throw 'pas-pret'; if (!m.isAuthorized) throw 'connexion';
      var st = a.station || '', nom = a.nom || '', pays = m.storefrontId || 'fr';
      if (!st) {
        var id = a.id;
        if (!id) { var r = await m.api.music('/v1/catalog/' + pays + '/search', { term: a.q, types: 'songs', limit: 1 }); var s = ((((r && r.data && r.data.results) || {}).songs || {}).data || [])[0]; if (!s) throw 'introuvable'; id = s.id; }
        var x = await m.api.music('/v1/catalog/' + pays + '/songs/' + id + '/station'), d = ((x && x.data && x.data.data) || [])[0]; if (!d) throw 'introuvable';
        st = d.id; nom = (d.attributes || {}).name || '';
      }
      var n = await m.api.music('/v1/me/stations/next-tracks/' + st, { limit: 10 }, { method: 'POST' });
      return { station: st, nom: nom, titres: ((n && n.data && n.data.data) || []).filter(function (t) { return t.type === 'songs'; }).map(titreApple).filter(function (t) { return t.nom && t.id; }) };
    },
    jouer: async function (a) {
      silence = false;
      var m = await attendre(mk, 20000); if (!m) throw 'pas-pret'; if (!m.isAuthorized) throw 'connexion';
      var id = a.id;
      if (!id) {
        var r = await m.api.music('/v1/catalog/' + (m.storefrontId || 'fr') + '/search', { term: a.q, types: 'songs', limit: 1 });
        var s = ((((r && r.data && r.data.results) || {}).songs || {}).data || [])[0];
        if (!s) throw 'introuvable';
        id = s.id;
      }
      // leçon (Windows) : ces deux promesses peuvent ne jamais répondre alors que le titre est prêt
      notre = null; seul(m);
      await Promise.race([m.setQueue({ song: id }), dort(2500)]); seul(m);
      m.volume = a.volume == null ? 1 : a.volume; m.play().catch(function () {});
      // leçon : un « play » donné pendant le chargement se perd -> on relance tant que le son n'avance pas
      var au = function () { var e = document.getElementById('apple-music-player'); return e ? e.currentTime : 0; };
      var t0 = au(), bouge = false;
      for (var i = 0; i < 24 && !bouge; i++) {
        await dort(500);
        var t = au(); bouge = m.isPlaying && t > t0 + 0.2; t0 = t;   // le compteur peut repartir de zéro : on compare à la mesure d'avant
        if (!bouge && i % 3 === 2) m.play().catch(function () {});
      }
      var np = m.nowPlayingItem; if (np) notre = { id: np.id, titre: np.title || '' };
      return { id: id, enCours: !bouge };
    },
    etat: async function () {
      var m = mk(); if (!m) throw 'pas-pret';
      var np = m.nowPlayingItem, autre = !!(np && notre && np.id !== notre.id && np.title !== notre.titre); seul(m);
      return { joue: !!m.isPlaying, autre: autre, pos: Math.round(positionApple(m) * 1000), a: Date.now(), duree: np ? np.playbackDuration || 0 : 0, titre: np ? np.title || '' : '' };
    },
    pause: async function () { var m = mk(); if (m) m.pause(); },
    reprendre: async function () { silence = false; var m = mk(); if (m) m.play().catch(function () {}); },
    aller: async function (a) { var m = mk(); if (m) await m.seekToTime((a.ms || 0) / 1000); },
    volume: async function (a) { var m = mk(); if (m) m.volume = a.v; },
    silence: async function () { silence = true; var m = mk(); if (m) { try { m.pause(); } catch (e) {} } },
  };

  // ---------- Spotify (le lecteur web caché est l'appareil de lecture) ----------
  var jeton = null;
  if (SPOTIFY) {
    // le jeton que le lecteur web utilise déjà pour ton compte
    var fs0 = window.fetch;
    window.fetch = function (u, init) {
      try {
        var h = (init && init.headers) || (u && u.headers), x = h && (h.get ? h.get('authorization') : (h.authorization || h.Authorization));
        if (x && /^Bearer /i.test(x)) jeton = x;
      } catch (e) {}
      return fs0.apply(this, arguments);
    };
  }
  var sp = async function (chemin, opts) {
    await attendre(function () { return jeton; }, 20000);
    if (!jeton) throw 'connexion';
    opts = opts || {}; opts.headers = { Authorization: jeton, 'Content-Type': 'application/json' };
    var r = await fetch('https://api.spotify.com' + chemin, opts);
    if (r.status === 401) throw 'connexion';
    if (r.status === 403) throw 'premium';
    if (r.status === 204 || r.status === 202) return null;
    if (!r.ok) throw 'erreur ' + r.status;
    return r.json();
  };
  var titreSp = function (t) { var im = ((t.album || {}).images || []); return t && t.name ? { id: t.uri || '', nom: t.name, artiste: (t.artists || []).map(function (x) { return x.name; }).join(', '), album: (t.album || {}).name || '', ms: t.duration_ms || 0, pochette: (im[1] || im[0] || {}).url || '' } : null; };
  var appareil = async function () { var d = ((await sp('/v1/me/player/devices')) || {}).devices || []; return d.find(function (x) { return /web player/i.test(x.name || ''); }); };
  var boutonLecture = function () { return document.querySelector('[data-testid="control-button-playpause"]'); };
  var joueUI = function () { var b = boutonLecture(); return !!b && /pause/i.test(b.getAttribute('aria-label') || ''); };
  var spotify = {
    compte: async function () { await attendre(function () { return jeton; }, 12000); return { pret: true, connecte: !!jeton && !/login/.test(location.pathname) }; },
    biblio: async function () {
      var r = await Promise.all([sp('/v1/me/tracks?limit=50'), sp('/v1/me/playlists?limit=50'), sp('/v1/me/player/recently-played?limit=30').catch(function () { return { items: [] }; })]);
      var titres = (r[0].items || []).map(function (i) { return titreSp(i.track); }).filter(Boolean);
      for (var o = 50; o < Math.min(r[0].total || 0, 2000); o += 50) {
        var p = await sp('/v1/me/tracks?limit=50&offset=' + o).catch(function () { return { items: [] }; });
        titres = titres.concat((p.items || []).map(function (i) { return titreSp(i.track); }).filter(Boolean));
      }
      return {
        titres: titres,
        playlists: (r[1].items || []).filter(Boolean).map(function (p) { return { id: p.id, nom: p.name || '', pochette: ((p.images || [])[0] || {}).url || '' }; }),
        recents: (r[2].items || []).map(function (i) { return titreSp(i.track); }).filter(Boolean),
        ajouts: [],
      };
    },
    liste: async function (a) { var r = await sp('/v1/playlists/' + a.id + '/tracks?limit=100'); return { titres: (r.items || []).map(function (i) { return titreSp(i.track); }).filter(Boolean) }; },
    chercher: async function (a) { var r = await sp('/v1/search?type=track&limit=50&q=' + encodeURIComponent(a.q)); return { titres: ((r.tracks || {}).items || []).map(titreSp).filter(Boolean) }; },
    jouer: async function (a) {
      silence = false;
      var uri = a.id;
      if (!uri) { var t = (((await sp('/v1/search?type=track&limit=1&q=' + encodeURIComponent(a.q))).tracks || {}).items || [])[0]; if (!t) throw 'introuvable'; uri = t.uri; }
      var d = await appareil().catch(function () { return null; });
      if (d) { try { await sp('/v1/me/player/play?device_id=' + encodeURIComponent(d.id), { method: 'PUT', body: JSON.stringify({ uris: [uri] }) }); return { id: uri }; } catch (e) { if (e !== 'premium') throw e; } }
      // sans Premium : la page du titre, puis son bouton lecture
      history.pushState({}, '', '/track/' + uri.split(':').pop()); window.dispatchEvent(new PopStateEvent('popstate', { state: {} }));
      var b = await attendre(function () { return document.querySelector('[data-testid="action-bar-row"] [data-testid="play-button"]'); }, 9000);
      if (!b) throw 'page'; b.click();
      if (!(await attendre(joueUI, 7000))) throw 'lecture';
      return { id: uri };
    },
    etat: async function () {
      var t0 = Date.now(), r = await sp('/v1/me/player');
      return { joue: !!(r && r.is_playing), pos: (r && r.progress_ms) || 0, a: Math.round((t0 + Date.now()) / 2), duree: (r && r.item && r.item.duration_ms) || 0, titre: (r && r.item && r.item.name) || '' };
    },
    pause: async function () { try { await sp('/v1/me/player/pause', { method: 'PUT' }); } catch (e) { if (joueUI()) boutonLecture().click(); } },
    reprendre: async function () { silence = false; try { await sp('/v1/me/player/play', { method: 'PUT' }); } catch (e) { if (!joueUI() && boutonLecture()) boutonLecture().click(); } },
    aller: async function (a) { await sp('/v1/me/player/seek?position_ms=' + Math.round(a.ms || 0), { method: 'PUT' }); },
    volume: async function (a) { medias().forEach(function (m) { m.volume = a.v; }); },
    silence: async function () { silence = true; try { await spotify.pause(); } catch (e) {} },
  };

  // ---------- YouTube Music (le son vient de ta plateforme : c'est permis ici) ----------
  var ytAuth = async function () {
    var c = document.cookie.match(/(?:^|; )(?:SAPISID|__Secure-3PAPISID)=([^;]+)/); if (!c) return '';
    var ts = Math.floor(Date.now() / 1000), h = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(ts + ' ' + c[1] + ' ' + location.origin));
    return 'SAPISIDHASH ' + ts + '_' + Array.from(new Uint8Array(h)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  };
  var yt = async function (point, corps) {
    await attendre(function () { return window.ytcfg && ytcfg.get && ytcfg.get('INNERTUBE_CONTEXT'); }, 20000);
    var auth = await ytAuth();
    corps.context = ytcfg.get('INNERTUBE_CONTEXT');
    var h = { 'Content-Type': 'application/json', 'X-Origin': location.origin, 'X-Goog-AuthUser': '0' }; if (auth) h.Authorization = auth;
    var r = await fetch('/youtubei/v1/' + point + '?prettyPrint=false', { method: 'POST', credentials: 'include', headers: h, body: JSON.stringify(corps) });
    if (r.status === 401 || r.status === 403) throw 'connexion';
    if (!r.ok) throw 'erreur ' + r.status;
    return r.json();
  };
  var parcourir = function (o, out) {
    if (!o || typeof o !== 'object') return out;
    if (Array.isArray(o)) { o.forEach(function (x) { parcourir(x, out); }); return out; }
    if (o.musicResponsiveListItemRenderer) out.lignes.push(o.musicResponsiveListItemRenderer);
    if (o.musicTwoRowItemRenderer) out.cartes.push(o.musicTwoRowItemRenderer);
    for (var k in o) if (k !== 'musicResponsiveListItemRenderer' && k !== 'musicTwoRowItemRenderer') parcourir(o[k], out);
    return out;
  };
  var texte = function (c) { return ((((c || {}).musicResponsiveListItemFlexColumnRenderer || {}).text || {}).runs || []).map(function (r) { return r.text; }).join(''); };
  var vignette = function (t) { var l = ((((t || {}).musicThumbnailRenderer || {}).thumbnail || {}).thumbnails) || []; return ((l[l.length - 1] || {}).url || '').replace(/=w\d+-h\d+/, '=w400-h400'); };
  var titreYt = function (r) {
    var c = r.flexColumns || [], nom = texte(c[0]); if (!nom) return null;
    var id = (r.playlistItemData || {}).videoId || '';
    if (!id) try { id = r.overlay.musicItemThumbnailOverlayRenderer.content.musicPlayButtonRenderer.playNavigationEndpoint.watchEndpoint.videoId; } catch (e) {}
    if (!id) return null;
    var dt = texte(c[1]).split(' • ');
    return { id: id, nom: nom, artiste: dt[0] === 'Titre' || dt[0] === 'Song' ? dt[1] || '' : dt[0], album: '', ms: 0, pochette: vignette(r.thumbnail) };
  };
  var video = function () { return document.querySelector('video'); };
  var ytmusic = {
    compte: async function () { await attendre(function () { return window.ytcfg && ytcfg.get; }, 15000); return { pret: true, connecte: !!(window.ytcfg && ytcfg.get && ytcfg.get('LOGGED_IN')) }; },
    biblio: async function () {
      var a = parcourir(await yt('browse', { browseId: 'FEmusic_liked_videos' }), { lignes: [], cartes: [] });
      var p = parcourir(await yt('browse', { browseId: 'FEmusic_liked_playlists' }), { lignes: [], cartes: [] });
      var h = await yt('browse', { browseId: 'FEmusic_history' }).catch(function () { return {}; });
      return {
        titres: a.lignes.map(titreYt).filter(Boolean),
        playlists: p.cartes.map(function (r) { var id = ((r.navigationEndpoint || {}).browseEndpoint || {}).browseId || ''; return id.indexOf('VL') === 0 ? { id: id, nom: ((r.title || {}).runs || []).map(function (x) { return x.text; }).join(''), pochette: vignette(r.thumbnailRenderer) } : null; }).filter(Boolean),
        recents: parcourir(h, { lignes: [], cartes: [] }).lignes.map(titreYt).filter(Boolean).slice(0, 30),
        ajouts: [],
      };
    },
    liste: async function (a) { return { titres: parcourir(await yt('browse', { browseId: a.id }), { lignes: [], cartes: [] }).lignes.map(titreYt).filter(Boolean) }; },
    chercher: async function (a) {
      // filtre « Titres » de la recherche YouTube Music
      return { titres: parcourir(await yt('search', { query: a.q, params: 'EgWKAQIIAWoKEAkQBRAKEAMQBA%3D%3D' }), { lignes: [], cartes: [] }).lignes.map(titreYt).filter(Boolean).slice(0, 20) };
    },
    jouer: async function (a) {
      silence = false;
      var id = a.id;
      if (!id) { var r = await ytmusic.chercher({ q: a.q }); if (!r.titres[0]) throw 'introuvable'; id = r.titres[0].id; }
      setTimeout(function () { location.href = '/watch?v=' + encodeURIComponent(id); }, 50);
      return { id: id, enCours: true };
    },
    etat: async function () { var v = video(); return { joue: !!(v && !v.paused), pos: v ? Math.round(v.currentTime * 1000) : 0, a: Date.now(), duree: v && isFinite(v.duration) ? Math.round(v.duration * 1000) : 0, titre: (navigator.mediaSession && navigator.mediaSession.metadata && navigator.mediaSession.metadata.title) || '' }; },
    pause: async function () { var v = video(); if (v) v.pause(); },
    reprendre: async function () { silence = false; var v = video(); if (v) v.play(); },
    aller: async function (a) { var v = video(); if (v) v.currentTime = (a.ms || 0) / 1000; },
    volume: async function (a) { var v = video(); if (v) v.volume = a.v; },
    silence: async function () { silence = true; var v = video(); if (v) v.pause(); },
  };

  var service = APPLE ? apple : SPOTIFY ? spotify : ytmusic;
  // la page voit elle-même si volta l'a montrée (pour te connecter) ou rangée (2 pixels dans un coin)
  setInterval(function () { if (innerWidth > 0) window.__volta.voir(innerWidth > 200); }, 500);
  window.__volta = {
    // montrer la page (pour te connecter) ou la cacher. Apple : les images bloquées pendant qu'elle était cachée reviennent au rechargement.
    voir: function (oui) {
      if (discret === !oui) return;
      discret = !oui; try { sessionStorage.setItem('voltaVoir', oui ? '1' : '0'); } catch (e) {}
      if (APPLE) { if (oui) location.reload(); else peindre(); }
    },
    appel: function (n, op, args) {
      var repondre = function (o) { location.hash = 'volta=' + n + '.' + encodeURIComponent(JSON.stringify(o)); };
      var f = service[op];
      if (!f) return repondre({ ok: false, pourquoi: 'inconnu' });
      Promise.resolve().then(function () { return f(args || {}); })
        .then(function (r) { var o = r || {}; o.ok = true; repondre(o); })
        .catch(function (e) { repondre({ ok: false, pourquoi: String(e && e.message || e) }); });
    },
  };
})();
