/* A carteira em coverflow, igual no meutino e no Tino pessoal (este arquivo é o mesmo nos dois). O cartão do meio fica de frente e os outros viram de lado, encaixados atrás.
   Não tem começo nem fim. POS é onde a roda está (número quebrado enquanto gira) e ALVO é o cartão onde ela vai parar; cada lugar fica sempre pelo lado mais curto.
   Uso: Roda.html([{ id, nome, dentro }], idEscolhido, id => mudou) devolve o HTML. Toque: data-roda-ver e data-roda-gira, já ligados aqui. */
(() => {
  let POS = 0, ALVO = 0, N = 1, quadro = 0, SEL = null, avisa = () => {}, dedo = null, arrastou = 0;
  const caixa = () => document.getElementById('carteira'), parado = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mod = (a, n) => ((a % n) + n) % n, volta = (i, p) => { const d = mod(i - p, N); return d >= N / 2 ? d - N : d; };
  function lugar(o) {
    const d = Math.abs(o), s = Math.sign(o), perto = Math.min(1, d), longe = Math.max(0, d - 1), op = N === 1 ? 1 : Math.max(0, Math.min(1, (Math.min(N / 2, 3.4) - d) / .45));
    return `--d:${(s * perto).toFixed(4)};--a:${perto.toFixed(4)};--x:${s < 0 ? '-' : ''}1;--n:${longe.toFixed(4)};z-index:${20 - Math.round(d * 2)};opacity:${op.toFixed(3)}${op ? '' : ';visibility:hidden'}`;
  }
  function html(itens, sel, mudou) {
    const n = itens.length, L = n === 2 ? [...itens, ...itens] : itens; cancelAnimationFrame(quadro); quadro = 0; N = L.length; avisa = mudou; SEL = sel; dedo = null;
    POS = ALVO = Math.max(0, itens.findIndex(x => x.id === sel)); requestAnimationFrame(() => caixa()?.addEventListener('wheel', rodinha, { passive: false }));
    return `<ul class="carteira" id="carteira">${L.map((x, i) => { const o = volta(i, POS), on = i === POS, dobro = n === 2 && !on && o < 0;
      return `<li style="${lugar(o)}" ${dobro ? 'aria-hidden="true"' : ''}><button type="button" class="c3${on ? ' on' : ''}" data-roda-ver="${i}" data-id="${x.id}" aria-pressed="${on}" ${dobro ? 'tabindex="-1"' : ''} aria-label="${x.nome}">${x.dentro}</button></li>`; }).join('')}</ul>`;
  }
  const setas = (itens, sel, icone) => itens.length < 2 ? '' : `<button type="button" class="icone-redondo" data-roda-gira="-1" aria-label="Cartão anterior">${icone}</button><span class="c3-pontos" aria-hidden="true">${itens.map(x => `<i data-id="${x.id}" class="${x.id === sel ? 'on' : ''}"></i>`).join('')}</span><button type="button" class="icone-redondo" data-roda-gira="1" aria-label="Próximo cartão">${icone}</button>`;
  const colocar = () => caixa()?.querySelectorAll(':scope > li').forEach((li, i) => { li.style.cssText = lugar(volta(i, POS)); });
  /* gira até o alvo, começando rápido e freando */
  function girar(freio = 120) {
    cancelAnimationFrame(quadro); quadro = 0; const l = caixa(); if (!l) return;
    if (parado()) { POS = ALVO; l.classList.remove('rodando'); return colocar(); }
    l.classList.add('rodando'); let antes = performance.now();
    const passo = t => {
      if (!l.isConnected) { quadro = 0; return; }
      POS += (ALVO - POS) * (1 - Math.exp(-Math.min(64, Math.max(0, t - antes)) / freio)); antes = t; const fim = Math.abs(ALVO - POS) < .002; if (fim) POS = ALVO;
      colocar(); if (fim) { quadro = 0; l.classList.remove('rodando'); } else quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
  }
  /* ao abrir a tela, os cartões chegam girando até o escolhido */
  function entrar() { if (!caixa() || parado()) return; if (N > 1) { POS = ALVO - Math.min(3, N); colocar(); girar(260); } }
  /* o escolhido muda na hora, junto com o que aparece embaixo; a roda chega em seguida */
  function irAte(alvo) {
    ALVO = alvo; const l = caixa(), B = l ? [...l.querySelectorAll('.c3')] : [], on = B[mod(alvo, N)]; if (!on) return;
    const foco = l.contains(document.activeElement), vistos = new Set(), dist = b => Math.abs(volta(+b.dataset.rodaVer, ALVO));
    [...B].sort((a, b) => dist(a) - dist(b)).forEach(b => {
      const eu = b === on, dobro = vistos.has(b.dataset.id); vistos.add(b.dataset.id); b.classList.toggle('on', eu); b.setAttribute('aria-pressed', eu); if (!eu) b.classList.remove('virado');
      b.tabIndex = dobro ? -1 : 0; if (dobro) b.parentElement.setAttribute('aria-hidden', 'true'); else b.parentElement.removeAttribute('aria-hidden');
    });
    if (foco) on.focus({ preventScroll: true });
    if (on.dataset.id !== SEL) { SEL = on.dataset.id; document.querySelectorAll('.c3-pontos i').forEach(x => x.classList.toggle('on', x.dataset.id === SEL)); avisa(SEL); }
    girar();
  }
  /* arrastar com o dedo ou o mouse: a roda acompanha e, ao soltar, o embalo leva adiante */
  document.addEventListener('pointerdown', ev => {
    const l = ev.target.closest?.('#carteira'); arrastou = 0; if (!l || N < 2 || ev.button || !ev.isPrimary) return;
    dedo = { l, id: ev.pointerId, x: ev.clientX, pos: POS, w: l.firstElementChild.offsetWidth * .72, vai: false, rastro: [[ev.timeStamp, ev.clientX]] };
  }, { passive: true });
  document.addEventListener('pointermove', ev => {
    if (dedo && ev.pointerId === dedo.id) {
      const dx = ev.clientX - dedo.x;
      if (!dedo.vai) { if (Math.abs(dx) >= 8) { dedo.vai = true; dedo.x = ev.clientX; dedo.pos = POS; cancelAnimationFrame(quadro); quadro = 0; dedo.l.classList.add('rodando', 'puxando'); try { dedo.l.setPointerCapture(ev.pointerId); } catch { /* o dedo já saiu */ } } }
      else { dedo.rastro.push([ev.timeStamp, ev.clientX]); if (dedo.rastro.length > 6) dedo.rastro.shift(); POS = dedo.pos - dx / dedo.w; colocar(); }
      if (dedo.vai) return;
    }
    /* o cartão do meio inclina com o mouse ou o dedo, e o brilho acompanha */
    const b = ev.target.closest?.('.c3.on'); if (!b || parado()) return;
    const r = b.getBoundingClientRect(), x = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), y = Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height));
    b.style.setProperty('--ry', `${(x - .5) * 34}deg`); b.style.setProperty('--rx', `${(.5 - y) * 26}deg`); b.style.setProperty('--gx', `${x * 100}%`); b.style.setProperty('--gy', `${y * 100}%`);
  }, { passive: true });
  ['pointerout', 'pointercancel'].forEach(n => document.addEventListener(n, ev => { const b = ev.target.closest?.('.c3'); if (b && !b.contains(ev.relatedTarget)) ['--rx', '--ry', '--gx', '--gy'].forEach(k => b.style.removeProperty(k)); }));
  ['pointerup', 'pointercancel'].forEach(n => document.addEventListener(n, ev => {
    if (!dedo || ev.pointerId !== dedo.id) return; const d = dedo; dedo = null; if (!d.vai || !d.l.isConnected) return; d.l.classList.remove('puxando'); arrastou = ev.timeStamp;
    const [t0, x0] = d.rastro[0], [t1, x1] = d.rastro.at(-1), v = n === 'pointerup' && ev.timeStamp - t1 < 90 && t1 > t0 ? -(x1 - x0) / (t1 - t0) / d.w : 0;
    const de = Math.round(d.pos); let para = Math.round(POS + Math.max(-3, Math.min(3, v * 220)));
    if (para === de && Math.abs(POS - d.pos) > .18) para = de + Math.sign(POS - d.pos); irAte(para);
  }));
  document.addEventListener('click', ev => {
    const b = ev.target.closest?.('[data-roda-ver], [data-roda-gira]'), solto = arrastou && ev.timeStamp - arrastou < 350; arrastou = 0;
    if (solto && ev.target.closest?.('#carteira')) { ev.stopPropagation(); ev.preventDefault(); return; } /* soltar depois de arrastar não é um toque */
    if (!b) return; if (b.dataset.rodaGira) return irAte(ALVO + +b.dataset.rodaGira);
    const o = Math.round(volta(+b.dataset.rodaVer, ALVO)); if (o) irAte(ALVO + o); else b.classList.toggle('virado');
  }, true);
  /* rodinha do mouse em cima dos cartões: um por vez. Quem já vinha rolando a página continua rolando a página */
  let rolouPagina = -1e4, junta = 0, ultima = 0, evento = 0; document.addEventListener('scroll', () => { rolouPagina = performance.now(); }, { capture: true, passive: true });
  function rodinha(ev) {
    if (N < 2 || ev.ctrlKey) return; const lado = Math.abs(ev.deltaX) > Math.abs(ev.deltaY), t = performance.now(); if (!lado && t - rolouPagina < 350) return;
    ev.preventDefault(); if (t - ultima < 240) return; if (t - evento > 300) junta = 0; evento = t;
    junta += (lado ? ev.deltaX : ev.deltaY) * (ev.deltaMode ? 30 : 1); if (Math.abs(junta) >= 30) { const s = Math.sign(junta); junta = 0; ultima = t; irAte(ALVO + s); }
  }
  document.addEventListener('keydown', ev => { const s = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (s && N > 1 && ev.target.closest?.('#carteira')) { ev.preventDefault(); irAte(ALVO + s); } });
  window.Roda = { html, setas, entrar };
})();
