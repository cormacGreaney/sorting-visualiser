(() => {
  const $ = id => document.getElementById(id);
  const css = getComputedStyle(document.documentElement);
  const colour = name => css.getPropertyValue('--' + name).trim();
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const ALGOS = [['bubble', 'Bubble', bubble], ['insertion', 'Insertion', insertion], ['merge', 'Merge', merge], ['quick', 'Quick', quick], ['heap', 'Heap', heap]]
    .map(([id, name, sort]) => ({ id, name, sort }));
  const ORDERS = { shuffled, nearly: nearlySorted, reversed };

  let name = 'Cormac', view = 'race', order = 'shuffled', look = 'name';
  let count = innerWidth < 640 ? 48 : 72;
  let list = shuffled(count);
  let tick = 0, playing = true;
  let boards = [], total = 1;

  function radios(box, group, items, on) {
    box.insertAdjacentHTML('beforeend', items.map(([label, value], k) =>
      `<label><input type="radio" autocomplete="off" name="${group}" value="${value}" ${k ? '' : 'checked'}><span>${label}</span></label>`).join(''));
    box.addEventListener('change', e => on(e.target.value));
  }

  function buildBoards() {
    const shown = view === 'race' ? ALGOS : ALGOS.filter(a => a.id === view);
    $('boards').className = view === 'race' ? 'race' : '';
    $('boards').innerHTML = shown.map(a => `<figure>
      <canvas role="img" aria-label="${a.name} sort, putting the slices back in order"></canvas>
      <figcaption><b>${a.name}</b><em></em><span></span></figcaption></figure>`).join('');
    boards = [...$('boards').children].map((el, k) => {
      const canvas = el.querySelector('canvas');
      canvas.addEventListener('pointerdown', grab);
      canvas.addEventListener('pointermove', scramble);
      return { ...shown[k], canvas, ctx: canvas.getContext('2d'), place: el.querySelector('em'), counts: el.querySelector('span') };
    });
    size();
  }

  function size() {
    for (const b of boards) {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      b.canvas.width = b.canvas.clientWidth * dpr;
      b.canvas.height = b.canvas.clientHeight * dpr;
      b.picture = paint(b.canvas.width, b.canvas.height);
    }
  }

  function paint(w, h) {
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d');
    const ramp = x.createLinearGradient(0, 0, w, 0);
    ['first', 'middle', 'last'].forEach((n, k) => ramp.addColorStop(k / 2, colour(n)));
    x.fillStyle = ramp;
    x.fillRect(0, 0, w, h);
    if (look === 'bars') return c;
    const text = name.toLocaleUpperCase();
    x.font = `900 ${h}px Gabarito, sans-serif`;
    const m = x.measureText(text), up = m.actualBoundingBoxAscent, down = m.actualBoundingBoxDescent;
    const sy = h * .78 / (up + down), sx = Math.min(w * .94 / m.width, sy * 2.4);
    x.translate((w - m.width * sx) / 2, h * .11 + up * sy);
    x.scale(sx, sy);
    x.fillStyle = colour('letters');
    x.fillText(text, 0, 0);
    return c;
  }

  function sortAll() {
    for (const b of boards) { b.log = b.sort(list).log; b.at = -1; }
    total = Math.max(1, ...boards.map(b => b.log.length));
  }

  function catchUp(b) {
    const to = Math.min(Math.floor(tick), b.log.length);
    if (b.at < 0 || to < b.at) { b.now = list.slice(); b.at = b.compares = b.moves = 0; }
    for (; b.at < to; b.at++) {
      const [kind, i, j] = b.log[b.at];
      if (kind === COMPARE) b.compares++;
      else if (kind === SWAP) { [b.now[i], b.now[j]] = [b.now[j], b.now[i]]; b.moves += 2; }
      else { b.now[i] = j; b.moves++; }
    }
  }

  function drawBoard(b) {
    const { ctx, picture, now } = b, { width: w, height: h } = b.canvas, n = now.length;
    const x = i => Math.round(i * w / n);
    ctx.fillStyle = colour('board');
    ctx.fillRect(0, 0, w, h);
    now.forEach((v, i) => {
      const tall = look === 'bars' ? h * (v + 1) / n : h;
      ctx.drawImage(picture, x(v), 0, Math.max(1, x(v + 1) - x(v)), h, x(i), h - tall, x(i + 1) - x(i), tall);
    });
    const step = b.at && b.at < b.log.length && b.log[b.at - 1];
    if (step) for (const i of step[0] === WRITE ? [step[1]] : step.slice(1)) {
      ctx.fillStyle = colour('ink');
      ctx.fillRect(x(i), 0, x(i + 1) - x(i), h);
    }
  }

  const finished = () => tick >= total;
  const ORDINAL = ['1st', '2nd', '3rd', '4th', '5th'];

  function refresh() {
    for (const b of boards) {
      catchUp(b);
      drawBoard(b);
      const done = b.at >= b.log.length;
      const place = boards.filter(o => o.log.length < b.log.length).length;
      b.place.textContent = done && boards.length > 1 ? ORDINAL[place] : '';
      b.counts.textContent = `${b.compares.toLocaleString()} compared, ${b.moves.toLocaleString()} moved`;
    }
    const done = finished();
    $('run').textContent = done ? 'Run again' : playing ? 'Pause' : 'Run';
    $('time').value = Math.min(1, tick / total) * 1000;
    const text = done ? verdict() : '';
    if ($('result').textContent !== text) $('result').textContent = text;
  }

  function verdict() {
    const say = n => n.toLocaleString();
    if (boards.length === 1) {
      const [b] = boards;
      return `${b.name} sort put ${count} slices in order with ${say(b.compares)} comparisons and ${say(b.moves)} moves.`;
    }
    const ranked = [...boards].sort((a, b) => a.log.length - b.log.length), first = ranked[0], last = ranked[4];
    const times = last.log.length / Math.max(1, first.log.length);
    const gap = times >= 1.5 ? `, about ${times < 10 ? +times.toFixed(1) : Math.round(times)} times as many` : '';
    const why = first.id === 'insertion' ? ' Insertion sort is hard to beat when the list starts close to sorted.'
      : last.id === 'quick' ? ' Always picking the last slice is what caught quick sort out.' : '';
    return `${first.name} sort finished first, in ${say(first.log.length)} steps. ${last.name} sort needed ${say(last.log.length)}${gap}.${why}`;
  }

  let last = 0;
  function frame(now) {
    const dt = Math.min(now - last, 50) / 1000;
    last = now;
    if (playing && !finished()) {
      tick += dt * 30 * 1.65 ** $('speed').value;
      if (finished()) playing = false;
      refresh();
      beep();
    }
    requestAnimationFrame(frame);
  }

  function restart() {
    sortAll();
    tick = calm ? total : 0;
    playing = !calm;
    refresh();
  }

  function remix() { list = ORDERS[order](count); restart(); }

  $('run').onclick = () => {
    if (finished()) { tick = 0; playing = true; } else playing = !playing;
    refresh();
  };
  $('time').oninput = e => { playing = false; tick = e.target.value / 1000 * total; refresh(); };

  let audio = null, note = null, gain = null, quiet = 0;
  function beep() {
    if (!audio || $('sound').getAttribute('aria-pressed') !== 'true') return;
    const b = boards.find(o => o.at < o.log.length);
    if (!b || !b.at) return;
    note.frequency.setTargetAtTime(180 * 2 ** (b.now[b.log[b.at - 1][1]] / count * 2.5), audio.currentTime, .008);
    gain.gain.setTargetAtTime(.05, audio.currentTime, .01);
    clearTimeout(quiet);
    quiet = setTimeout(() => gain.gain.setTargetAtTime(0, audio.currentTime, .03), 70);
  }
  $('sound').onclick = e => {
    const on = e.target.getAttribute('aria-pressed') !== 'true';
    if (on && !audio) {
      audio = new AudioContext();
      gain = audio.createGain(); gain.gain.value = 0; gain.connect(audio.destination);
      note = audio.createOscillator(); note.type = 'triangle'; note.connect(gain); note.start();
    }
    e.target.setAttribute('aria-pressed', on);
    e.target.textContent = on ? 'Sound on' : 'Sound off';
  };

  let held = false;
  function grab(e) {
    if (e.button) return;
    held = true;
    e.target.setPointerCapture(e.pointerId);
    if (finished()) list = inOrder(count);
    scramble(e);
  }
  function scramble(e) {
    if (!held) return;
    const r = e.target.getBoundingClientRect(), reach = Math.ceil(count / 10);
    const near = () => Math.max(0, Math.min(count - 1, Math.floor((e.clientX - r.left) / r.width * count + (Math.random() - .5) * 2 * reach)));
    for (let k = 0; k < 3; k++) { const i = near(), j = near(); [list[i], list[j]] = [list[j], list[i]]; }
    sortAll();
    tick = 0;
    playing = false;
    refresh();
  }
  addEventListener('pointerup', () => { if (held) { held = false; restart(); } });
  addEventListener('pointercancel', () => { if (held) { held = false; restart(); } });

  radios($('views'), 'view', [['Race all five', 'race'], ...ALGOS.map(a => [a.name, a.id])], v => { view = v; buildBoards(); restart(); });
  radios($('orders'), 'order', [['Shuffled', 'shuffled'], ['Nearly sorted', 'nearly'], ['Reversed', 'reversed']], v => { order = v; remix(); });
  radios($('looks'), 'look', [['Name', 'name'], ['Bars', 'bars']], v => { look = v; size(); refresh(); });
  $('count').value = $('countout').value = count;
  $('count').oninput = e => { count = +e.target.value; $('countout').value = count; remix(); };
  $('nameform').onsubmit = e => {
    e.preventDefault();
    const typed = $('name').value.trim();
    if (!typed) return $('name').focus();
    name = typed;
    look = 'name';
    $('looks').querySelector('[value=name]').checked = true;
    size();
    remix();
  };

  buildBoards();
  restart();
  document.fonts.load('900 40px Gabarito').then(() => { size(); refresh(); });
  new ResizeObserver(() => { size(); refresh(); }).observe($('boards'));
  requestAnimationFrame(t => { last = t; frame(t); });
})();
