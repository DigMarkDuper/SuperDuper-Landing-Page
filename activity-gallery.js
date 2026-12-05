(function () {
  'use strict';

  var gallery = document.querySelector('[data-activity-gallery]');
  if (!gallery) return;

  var track = gallery.querySelector('[data-gallery-track]');
  var toggle = gallery.querySelector('[data-gallery-toggle]');
  var toggleLabel = gallery.querySelector('[data-gallery-toggle-label]');
  var toggleIcon = gallery.querySelector('[data-gallery-toggle-icon]');
  if (!track) return;

  function makeLoop() {
    track.querySelectorAll('[data-gallery-clone]').forEach(function (item) { item.remove(); });
    Array.prototype.slice.call(track.children).forEach(function (card) {
      var clone = card.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      clone.setAttribute('data-gallery-clone', 'true');
      var image = clone.querySelector('img');
      if (image) image.loading = 'eager';
      track.appendChild(clone);
    });
  }

  function updateToggle(paused) {
    gallery.setAttribute('data-paused', paused ? 'true' : 'false');
    if (toggle) toggle.setAttribute('aria-pressed', paused ? 'true' : 'false');
    if (toggleLabel) toggleLabel.textContent = paused ? 'Putar foto' : 'Jeda foto';
    if (toggleIcon) toggleIcon.textContent = paused ? '▶' : 'Ⅱ';
  }

  makeLoop();
  if (toggle) toggle.addEventListener('click', function () {
    updateToggle(gallery.getAttribute('data-paused') !== 'true');
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) gallery.setAttribute('data-paused', 'true');
    else if (!toggle || toggle.getAttribute('aria-pressed') !== 'true') gallery.setAttribute('data-paused', 'false');
  });

  fetch('/api/activity-gallery', { headers: { Accept: 'application/json' } })
    .then(function (response) { if (!response.ok) throw new Error('Gallery feed unavailable'); return response.json(); })
    .then(function (data) {
      if (!data || !Array.isArray(data.images) || !data.images.length) return;
      var images = data.images.filter(function (image) {
        return image && /^[A-Za-z0-9_-]+$/.test(image.id) && /^image\//.test(image.mimeType || 'image/jpeg');
      });
      if (!images.length) return;

      track.replaceChildren();
      images.forEach(function (file, index) {
        var figure = document.createElement('figure');
        figure.className = 'activity-card';
        var img = document.createElement('img');
        img.src = 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(file.id) + '&sz=w900';
        img.alt = file.name ? 'Kegiatan Super Duper: ' + file.name : 'Foto kegiatan belajar Super Duper';
        img.loading = index < 4 ? 'eager' : 'lazy';
        img.decoding = 'async';
        figure.appendChild(img);
        track.appendChild(figure);
      });
      makeLoop();
    })
    .catch(function () { /* Keep the embedded Drive photos as a reliable fallback. */ });
}());
