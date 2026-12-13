/* Append the shared scale after other sheets inject their styles. */
document.addEventListener('DOMContentLoaded', function () {
  var link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'layout.css';
  document.head.appendChild(link);
});
