/* As animações de abertura de tela, iguais no meutino e no Tino pessoal (este arquivo é o mesmo nos dois): o título sobe letra por letra, os números contam
   até o valor, as barras enchem e o destaque das abas escorrega até a aba nova (o menu troca na hora, sem escorregar). Inspirado no painel Corbel, refeito sem biblioteca.
   Quem pede menos movimento no aparelho não vê nada disso. Uso: Movimento.tela(elemento) depois de desenhar a tela. */
(() => {
  const EXPO = 'cubic-bezier(.16, 1, .3, 1)', VAI = 'cubic-bezier(.65, 0, .35, 1)', CHEGA = 'cubic-bezier(.22, 1, .36, 1)';
  const parado = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let vez = 0;

  function titulo(raiz) {
    const h = raiz.querySelector('h1'), txt = h?.textContent.trim(); if (!txt || txt.length > 48 || h.querySelector(':not(em)')) return;
    const antes = h.innerHTML, tinha = h.getAttribute('aria-label'), textos = [], w = document.createTreeWalker(h, NodeFilter.SHOW_TEXT); let n = 0; while (w.nextNode()) textos.push(w.currentNode); h.setAttribute('aria-label', txt);
    for (const no of textos) {
      const f = document.createDocumentFragment();
      for (const p of no.data.split(/(\s+)/)) {
        if (!p.trim()) { f.append(p); continue; } const m = document.createElement('span'); m.className = 'mv-palavra'; m.setAttribute('aria-hidden', 'true');
        for (const c of p) { const s = document.createElement('span'); s.textContent = c; m.append(s); s.animate([{ transform: 'translateY(120%)' }, { transform: 'none' }], { duration: 800, delay: n++ * 18, easing: EXPO, fill: 'backwards' }); }
        f.append(m);
      }
      no.replaceWith(f);
    }
    /* acabou: volta a ser um texto comum */
    setTimeout(() => { if (h.isConnected && h.querySelector('.mv-palavra')) { h.innerHTML = antes; if (tinha === null) h.removeAttribute('aria-label'); else h.setAttribute('aria-label', tinha); } }, 820 + n * 18);
  }

  /* os quadros pousam na ordem de leitura */
  function quadros(raiz) {
    const L = []; for (const e of raiz.querySelectorAll('.entrar > *, .bento > *, .grid > .card')) { if (L.length > 11) break; if (!L.some(x => x.contains(e) && x !== e) && !e.matches('.entrar, .grid, .bento, .carteira-c, script, style')) L.push(e); }
    L.forEach((e, i) => e.animate([{ opacity: 0, transform: 'translateY(26px) scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 850, delay: 40 + i * 60, easing: EXPO, fill: 'backwards' }));
  }

  /* só números grandes e sozinhos no texto: "R$ 1.234,56", "38%", "12" */
  const NUM = /^(\s*[−-]?\s*(?:R\$\s*)?)(\d{1,3}(?:\.\d{3})+|\d+)(,\d+)?(\s*%?\s*)$/;
  function numeros(raiz, eu) {
    const L = [], w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    while (L.length < 24 && w.nextNode()) {
      const no = w.currentNode, p = no.parentElement, m = NUM.exec(no.data); if (!m || p.closest('[data-contar], [data-contar0], [data-contar-pct], [data-sem-contar], svg, button:not(.c3), select, textarea, h1, [contenteditable]')) continue;
      if (parseFloat(getComputedStyle(p).fontSize) < 20) continue;
      const casas = m[3] ? m[3].length - 1 : 0, v = +(m[2].replace(/\./g, '') + (m[3] || '').replace(',', '.')); if (v < 2) continue;
      L.push({ no, fim: no.data, v, antes: m[1], depois: m[4], f: new Intl.NumberFormat('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas, useGrouping: true }), escrito: no.data });
    }
    if (!L.length) return; const t0 = performance.now(), dur = 1100;
    /* se a tela mudou o número no meio do caminho, vale o que ela escreveu */
    const poe = (x, s) => { if (x.no.data !== x.escrito) { x.fora = true; return; } if (!x.fora) x.no.data = x.escrito = s; };
    const passo = t => { if (eu !== vez) return acaba(); const k = Math.min(1, Math.max(0, t - t0) / dur), e = 1 - (1 - k) ** 3; L.forEach(x => poe(x, k < 1 ? x.antes + x.f.format(x.v * e) + x.depois : x.fim)); if (k < 1) requestAnimationFrame(passo); };
    const acaba = () => L.forEach(x => poe(x, x.fim)); requestAnimationFrame(passo); setTimeout(acaba, dur + 250);
  }

  function barras(raiz) {
    [...raiz.querySelectorAll('.barra > i, .barras .ench, .pm-b > i')].slice(0, 40).forEach((b, i) => b.animate([{ width: 0 }, {}], { duration: 1000, delay: 250 + i * 45, easing: EXPO, fill: 'backwards' }));
  }

  /* o destaque tem duas bordas que andam cada uma no seu tempo: ele estica até o item novo e depois se recolhe */
  const onde = new Map();
  function destaque(caixa, chave, mexe) {
    const b = caixa?.querySelector('[aria-current]'); if (!b || !b.offsetWidth) { onde.delete(chave); return; }
    caixa.querySelectorAll('.mv-pilula').forEach(x => x.remove()); caixa.querySelectorAll('.mv-sem-fundo').forEach(x => x.classList.remove('mv-sem-fundo'));
    const q = caixa.getBoundingClientRect(), z = b.getBoundingClientRect(), e = getComputedStyle(caixa), W = caixa.offsetWidth, H = caixa.offsetHeight, bl = parseFloat(e.borderLeftWidth) || 0, bt = parseFloat(e.borderTopWidth) || 0;
    const r = { l: z.left - q.left - bl, t: z.top - q.top - bt, r: q.right - z.right - (parseFloat(e.borderRightWidth) || 0), b: q.bottom - z.bottom - (parseFloat(e.borderBottomWidth) || 0), W, H }, a = onde.get(chave); onde.set(chave, r);
    if (!mexe || !a || a.W !== W || a.H !== H || caixa.scrollWidth > caixa.clientWidth + 1 || (Math.abs(a.l - r.l) < 1 && Math.abs(a.t - r.t) < 1)) return; if (e.position === 'static') caixa.style.position = 'relative';
    const c = getComputedStyle(b), p = document.createElement('span'); p.className = 'mv-pilula'; p.setAttribute('aria-hidden', 'true');
    Object.assign(p.style, { background: c.background, borderRadius: c.borderRadius, boxShadow: c.boxShadow, left: r.l + 'px', right: r.r + 'px', top: r.t + 'px', bottom: r.b + 'px' });
    b.classList.add('mv-sem-fundo'); caixa.classList.add('mv-caixa'); caixa.append(p);
    const anda = (lado, vaiNaFrente) => p.animate([{ [lado]: a[{ left: 'l', right: 'r', top: 't', bottom: 'b' }[lado]] + 'px' }, {}], { duration: vaiNaFrente ? 340 : 540, easing: vaiNaFrente ? CHEGA : VAI });
    const dir = r.l > a.l, desce = r.t > a.t, A = [anda('left', !dir), anda('right', dir), anda('top', !desce), anda('bottom', desce)];
    Promise.allSettled(A.map(x => x.finished)).then(() => { if (!p.isConnected) return; b.style.transition = 'none'; b.classList.remove('mv-sem-fundo'); p.remove(); b.getBoundingClientRect(); requestAnimationFrame(() => { b.style.transition = ''; }); });
  }

  function tela(raiz, { abriu = true } = {}) {
    const mexe = abriu && !parado(), eu = abriu ? ++vez : vez;
    raiz.querySelectorAll('.abas').forEach(n => destaque(n, n.getAttribute('aria-label') || 'abas', mexe));
    if (!mexe) return; titulo(raiz); quadros(raiz); numeros(raiz, eu); barras(raiz); window.Roda?.entrar();
  }
  window.Movimento = { tela };
})();
