/* ============================================================
   efectos.js — 5 efectos de animación web estilo Apple
   para tomasflores.com (módulo genérico y reutilizable)

   Sin dependencias externas: vanilla JS con scroll + rAF.
   No se usa GSAP/ScrollTrigger porque estos 5 efectos se
   resuelven con position: sticky + progreso de scroll, y así
   el sitio no carga librerías pesadas (mejor en celular).

   Respeta "prefers-reduced-motion": si el visitante lo tiene
   activo, los efectos se muestran en su estado final, sin animar.

   Carga: un solo <script src="efectos.js" defer></script>
   antes de cerrar </body>. Se activa solo donde encuentre
   las clases .fx-* en el HTML.
   ============================================================ */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Progreso 0..1 de un elemento "alto" (wrap) mientras pasa por la pantalla.
     El wrap tiene un hijo .fx-sticky fijo (position: sticky) y altura extra
     (p. ej. 300vh): ese recorrido es lo que el scroll "gasta" animando. */
  function wrapProgress(wrap) {
    var r = wrap.getBoundingClientRect();
    var total = wrap.offsetHeight - window.innerHeight;
    if (total <= 0) return 0;
    var p = -r.top / total;
    return Math.min(1, Math.max(0, p));
  }

  function clamp01(v) { return Math.min(1, Math.max(0, v)); }

  var jobs = []; // funciones que se ejecutan en cada frame de scroll

  /* ---------------------------------------------------------
     1) IMAGE SEQUENCE — .fx-seq
     El scroll pasa las fotos una por una, como video.
     HTML mínimo:
       <div class="fx-seq" data-count="90"
            data-pattern="frames/foto-{n}.jpg" data-start="1">
         <img class="fx-seq-img" alt="...">
       </div>
     - data-pattern: ruta con {n} = número de foto (foto-1.jpg, foto-2.jpg…)
     - data-count:   cuántas fotos hay en la secuencia
     - data-start:   primer número (default 1)
     NOTA: Tomas debe proveer la secuencia de imágenes ya exportada
     (ideal: JPG de máx. 1200px de ancho para que cargue rápido).
     --------------------------------------------------------- */
  document.querySelectorAll('.fx-seq').forEach(function (box) {
    var img = box.querySelector('.fx-seq-img');
    if (!img) return;
    var count = parseInt(box.getAttribute('data-count') || '0', 10);
    var start = parseInt(box.getAttribute('data-start') || '1', 10);
    var pattern = box.getAttribute('data-pattern') || '';
    if (!count || !pattern) return;

    var frames = [];
    for (var i = 0; i < count; i++) {
      var pre = new Image();
      pre.src = pattern.replace('{n}', start + i);
      frames.push(pre);
    }
    var last = -1;
    function render() {
      var idx = Math.min(count - 1, Math.floor(wrapProgress(box) * count));
      if (idx !== last) { last = idx; img.src = frames[idx].src; }
    }
    if (reduceMotion) { img.src = frames[Math.floor(count / 2)].src; return; }
    jobs.push(render); render();
  });

  /* ---------------------------------------------------------
     2) PIN AND SCRUB — .fx-hscroll
     La sección se queda fija y el scroll mueve el contenido
     interno en horizontal.
     HTML mínimo:
       <div class="fx-hscroll">
         <div class="fx-hscroll-track">
           <div class="fx-panel">…</div>
           <div class="fx-panel">…</div>
           <div class="fx-panel">…</div>
         </div>
       </div>
     La altura del recorrido se ajusta sola según el ancho
     del track (más paneles = más scroll).
     --------------------------------------------------------- */
  document.querySelectorAll('.fx-hscroll').forEach(function (box) {
    var track = box.querySelector('.fx-hscroll-track');
    if (!track) return;
    function sizeIt() {
      var extra = Math.max(0, track.scrollWidth - window.innerWidth);
      box.style.height = 'calc(100vh + ' + extra + 'px)';
    }
    function render() {
      var extra = Math.max(0, track.scrollWidth - window.innerWidth);
      track.style.transform = 'translateX(' + (-extra * wrapProgress(box)) + 'px)';
    }
    sizeIt();
    window.addEventListener('resize', function () { sizeIt(); render(); });
    if (reduceMotion) { track.style.transform = 'none'; box.style.height = 'auto'; return; }
    jobs.push(render); render();
  });

  /* ---------------------------------------------------------
     3) TEXT HIGHLIGHT — .fx-highlight
     El texto se ilumina palabra por palabra al bajar.
     HTML mínimo:
       <p class="fx-highlight">Tu texto largo aquí.</p>
     Solo usa el texto que ya está en el elemento; no agrega
     ni cambia palabras.
     --------------------------------------------------------- */
  document.querySelectorAll('.fx-highlight').forEach(function (el) {
    var words = el.textContent.trim().split(/\s+/);
    el.textContent = '';
    var spans = words.map(function (w) {
      var s = document.createElement('span');
      s.className = 'fx-word';
      s.textContent = w;
      el.appendChild(s);
      el.appendChild(document.createTextNode(' '));
      return s;
    });
    if (reduceMotion) { spans.forEach(function (s) { s.style.opacity = 1; }); return; }
    function render() {
      var r = el.getBoundingClientRect();
      // Empieza cuando el texto entra al 85% de la pantalla y
      // termina cuando llega al 40%.
      var p = clamp01((window.innerHeight * 0.85 - r.top) / (window.innerHeight * 0.45));
      var lit = Math.floor(p * spans.length);
      spans.forEach(function (s, i) { s.style.opacity = i < lit ? 1 : ''; });
    }
    jobs.push(render); render();
  });

  /* ---------------------------------------------------------
     4) SCALE REVEAL — .fx-scale
     La foto empieza chiquita y crece hasta llenar la pantalla.
     HTML mínimo:
       <div class="fx-scale">
         <div class="fx-scale-frame">
           <img src="foto.jpg" alt="...">
         </div>
       </div>
     El alto del recorrido se define en el CSS (250vh) o con
     data-scroll="300" (en vh) en el contenedor.
     --------------------------------------------------------- */
  document.querySelectorAll('.fx-scale').forEach(function (box) {
    var frame = box.querySelector('.fx-scale-frame');
    if (!frame) return;
    var vh = parseInt(box.getAttribute('data-scroll') || '250', 10);
    box.style.height = vh + 'vh';
    if (reduceMotion) { frame.style.transform = 'scale(1)'; frame.style.borderRadius = '0'; return; }
    function render() {
      var p = wrapProgress(box);
      var s = 0.35 + 0.65 * p;              // de 35% a 100%
      frame.style.transform = 'scale(' + s + ')';
      frame.style.borderRadius = (24 * (1 - p)) + 'px';
    }
    jobs.push(render); render();
  });

  /* ---------------------------------------------------------
     5) STACKED CARDS — .fx-stack
     Las tarjetas se apilan una sobre otra al bajar.
     HTML mínimo:
       <div class="fx-stack">
         <div class="fx-card">…</div>
         <div class="fx-card">…</div>
         <div class="fx-card">…</div>
       </div>
     Cada tarjeta se queda pegada (sticky) con un pequeño
     desplazamiento para que se vea el borde de la anterior.
     --------------------------------------------------------- */
  document.querySelectorAll('.fx-stack').forEach(function (stack) {
    var cards = stack.querySelectorAll('.fx-card');
    cards.forEach(function (card, i) {
      card.style.top = 'calc(8vh + ' + (i * 14) + 'px)';
      card.style.zIndex = i + 1;
    });
    if (reduceMotion) return;
    // La tarjeta anterior se achica un poco cuando la siguiente la cubre.
    function render() {
      cards.forEach(function (card, i) {
        if (i === cards.length - 1) return;
        var next = cards[i + 1].getBoundingClientRect();
        var p = clamp01(1 - (next.top - window.innerHeight * 0.12) / (window.innerHeight * 0.6));
        card.style.transform = 'scale(' + (1 - 0.06 * p) + ')';
        card.style.filter = 'brightness(' + (1 - 0.15 * p) + ')';
      });
    }
    jobs.push(render); render();
  });

  /* Motor común: un solo listener de scroll con rAF. */
  if (jobs.length) {
    var ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        jobs.forEach(function (fn) { fn(); });
        ticking = false;
      });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
  }
})();
