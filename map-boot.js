/* Runs after Leaflet (defer order). Retries if the library is still arriving. */
(function bootMap(n) {
  if (window.L && window.initMap) { initMap(); return; }
  if (n < 80) setTimeout(function () { bootMap(n + 1); }, 100);
})(0);
