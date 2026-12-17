/* aplica o tema antes da primeira pintura, para a tela não piscar */
(function () {
  var t = null;
  try { t = localStorage.getItem('tino-app:tema'); } catch (e) { /* navegador sem armazenamento */ }
  document.documentElement.dataset.tema = t === 'claro' || t === 'escuro' ? t : matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro';
})();
