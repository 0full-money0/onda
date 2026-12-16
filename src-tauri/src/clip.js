// volta — dans le lecteur YouTube du clip (et seulement lui) : la meilleure image, 1080p.
// Si la connexion n'arrive pas à suivre (deux arrêts pour charger), on redescend en 720p.
(function () {
  if (!/(^|\.)youtube(-nocookie)?\.com$/.test(location.hostname) || location.pathname.indexOf('/embed') !== 0) return;
  var arrets = 0, avant = 0, cible = 'hd1080', depuis = Date.now();
  setInterval(function () {
    var p = document.getElementById('movie_player');
    if (!p || !p.setPlaybackQualityRange) return;
    var e = p.getPlayerState ? p.getPlayerState() : -1;
    if (e === 3 && avant === 1 && Date.now() - depuis > 4000) { arrets++; depuis = Date.now(); if (arrets >= 2) cible = 'hd720'; }
    avant = e;
    var n = (p.getAvailableQualityLevels && p.getAvailableQualityLevels()) || [];
    var q = n.indexOf(cible) >= 0 ? cible : n.indexOf('hd720') >= 0 ? 'hd720' : n[0] === 'highres' ? n[1] : n[0];
    if (q && p.getPlaybackQuality && p.getPlaybackQuality() !== q) p.setPlaybackQualityRange(q, q);
  }, 500);
})();
