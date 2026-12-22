/* global document,window,matchMedia,IntersectionObserver,ResizeObserver,requestAnimationFrame,Image */
(() => {
  const q = (s) => document.querySelector(s),
    all = (s) => [...document.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)'),
    clamp = (x) => Math.min(1, Math.max(0, x));
  const { sin, cos, PI } = Math;
  const tiles = all('.tile'),
    stage = q('.bioStage'),
    deck = q('.deck'),
    sky = q('.sky canvas'),
    ctx = sky.getContext('2d');
  const headshot = new Image();
  let dots = [],
    pending = false,
    depth = 0,
    area = 0,
    hover = -1;
  function sample(photo, gallery) {
    const c = document.createElement('canvas');
    c.width = 124;
    c.height = 152;
    const g = c.getContext('2d');
    const w = photo.naturalWidth,
      h = photo.naturalHeight;
    if (gallery) g.drawImage(photo, w * 0.485, h * 0.417, w * 0.161, h * 0.15, 0, 0, 124, 152);
    else g.drawImage(photo, w * 0.19, h * 0.025, w * 0.62, h * 0.76, 0, 0, 124, 152);
    const data = g.getImageData(0, 0, 124, 152).data;
    const points = [];
    for (let i = 0; i < data.length / 4; i++) {
      const x = (i % 124) - 62,
        y = Math.floor(i / 124) - 76,
        v = data[i * 4 + 1] / 255;
      if (v > 0.89 || (x * x) / 3200 + (y * y) / 5800 > 1) continue;
      points.push([x, y, gallery ? v : Math.pow(v, 0.8), Math.sin(i * 53.71), Math.cos(i * 73.11)]);
    }
    if (!gallery) {
      dots = points;
      last = -1;
      schedule();
      return;
    }
    const fg = face.getContext('2d');
    fg.fillStyle = '#9ae8ff';
    for (const [x, y, v] of points) {
      fg.globalAlpha = Math.min(1, v * 1.65);
      fg.fillRect(360 + x * 2.9, 230 + y * 2.9, 2.25, 2.25);
    }
    last = -1;
    schedule();
  }
  const face = document.createElement('canvas');
  face.width = 720;
  face.height = 460;
  headshot.onload = () => sample(headshot, false);
  headshot.src = '/images/hero/particle-headshot.webp';
  const galleryPhoto = new Image();
  galleryPhoto.src = q('.portrait').src;
  galleryPhoto.onload = () => sample(galleryPhoto, true);
  function field(p) {
    const w = sky.width,
      h = sky.height,
      scale = Math.min(w / 146, h / 204),
      scatter = 1 - clamp(p * 2.45);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#d6efff';
    for (let i = 0; i < dots.length; i += 1) {
      const [x, y, v, a, b] = dots[i],
        z = 1 + scatter * (a + 0.9) + v * 0.012,
        angle = scatter * 2 * b;
      const u = x * cos(angle) - y * sin(angle),
        j = x * sin(angle) + y * cos(angle);
      const r = scale * (0.82 + scatter * 0.42);
      ctx.globalAlpha = Math.min(1, 0.025 + v * 1.55) * (0.98 - 0.68 * scatter);
      ctx.fillRect(
        w * 0.5 + scale * (z * u + scatter * a * 90),
        h * 0.44 + scale * (z * j + scatter * b * 52),
        r,
        r,
      );
    }
    ctx.globalAlpha = 1;
  }
  function art(c, i, t) {
    const g = c.getContext('2d'),
      w = c.width,
      h = c.height;
    g.save();
    g.scale(w / 720, h / 460);
    const grad = g.createLinearGradient(0, 0, 700, 460);
    grad.addColorStop(0, ['#031324', '#5a52fd', '#ff7841', '#e6e3df'][i]);
    grad.addColorStop(1, ['#123c62', '#b8deff', '#6c1d70', '#858eaa'][i]);
    g.fillStyle = grad;
    g.fillRect(0, 0, 720, 460);
    g.translate(360, 230);
    if (i === 0) {
      g.drawImage(face, -360, -230);
      g.strokeStyle = '#80efff';
      g.shadowColor = '#18baff';
      g.shadowBlur = 14;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(-222, 135 * sin(t));
      g.lineTo(222, 135 * sin(t));
      g.stroke();
    } else if (i === 1) {
      for (let j = 0; j < 35; j++) {
        g.rotate(0.05 + 0.018 * sin(t));
        g.scale(0.931, 0.931);
        g.strokeStyle = 'hsl(' + (226 + j) + ' 90% ' + (94 - j * 2) + '%)';
        g.lineWidth = 12;
        g.beginPath();
        g.roundRect(-318, -318, 636, 636, 60);
        g.stroke();
      }
    } else if (i === 2) {
      for (let j = 0; j < 65; j++) {
        g.rotate(0.097);
        g.strokeStyle = 'hsla(' + (22 + j * 0.47) + ' 100% 76% / .68)';
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(65, 0, 142, 39 + 22 * sin(t + j / 9), t * 0.24, 0, 2 * PI);
        g.stroke();
      }
    } else {
      g.transform(1, 0.48, -1, 0.48, 0, -120);
      for (let x = -3; x <= 3; x++)
        for (let y = -3; y <= 3; y++) {
          g.save();
          g.translate(46 * x, 46 * y);
          const n = 25 + 16 * sin(t + 0.8 * x + 0.66 * y);
          for (let k = 0; k < n; k++) {
            g.fillStyle = k + 1 >= n ? '#fafafd' : '#444e69';
            g.fillRect(k, k, 41, 41);
          }
          g.restore();
        }
    }
    g.restore();
  }
  const tileArt = all('.visual canvas');
  const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+/';
  function decode(el) {
    const label = el.dataset.label;
    if (reduce.matches) return;
    let i = 0;
    const timer = window.setInterval(() => {
      i += 3;
      el.textContent =
        label.slice(0, i) +
        Array.from(
          { length: Math.min(5, Math.max(0, label.length - i)) },
          () => characters[Math.floor(Math.random() * characters.length)],
        ).join('');
      if (i >= label.length || reduce.matches) {
        window.clearInterval(timer);
        el.textContent = label;
      }
    }, 32);
  }
  const seen = new IntersectionObserver((entries) =>
    entries.forEach((e) => {
      if (e.isIntersecting) {
        decode(e.target);
        seen.unobserve(e.target);
      }
    }),
  );
  tiles.forEach((el, i) => {
    const label = el.querySelector('small'),
      title = el.querySelector('strong');
    label.dataset.label = label.textContent;
    label.setAttribute('aria-label', label.textContent);
    seen.observe(label);
    const name = title.textContent;
    title.textContent = '';
    title.setAttribute('aria-label', name);
    [...name].forEach((letter, j) => {
      const part = document.createElement('i');
      part.textContent = letter === ' ' ? '\u00a0' : letter;
      part.style.setProperty('--d', j * 16 + 'ms');
      title.append(part);
    });
    el.addEventListener('pointerenter', () => {
      hover = i;
      schedule();
    });
    el.addEventListener('pointerleave', () => {
      hover = -1;
      schedule();
    });
  });
  const menu = q('#menu'),
    panel = q('#mobile');
  document.addEventListener('click', (e) => {
    if (!panel.hidden && !panel.contains(e.target) && e.target !== menu) menu.click();
  });
  const halo = q('#halo');
  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'mouse') {
        halo.style.opacity = '1';
        halo.style.transform = 'translate3d(' + e.clientX + 'px,' + e.clientY + 'px,0)';
      }
    },
    { passive: true },
  );
  const links = all('#mobile a'),
    sections = links.map((a) => q(a.hash));
  let last = -1,
    offset = 0;
  const rain = q('.rain'),
    particles = rain.getContext('2d');
  function curtain(t) {
    const W = rain.width,
      H = rain.height;
    particles.clearRect(0, 0, W, H);
    for (let i = 0; i < (W < 700 ? 160 : 440); i++) {
      const x = (i * 0.618034) % 1,
        row = (i * 0.41421) % 1,
        u = clamp(t * 1.8 - row * 0.4),
        a = Math.abs(2 * x - 1),
        y = H * (1.2 + row * 0.36 - 4 * u * (1 - u) * (0.42 + a * a * 0.98));
      if (y > H + 18) continue;
      particles.save();
      particles.translate(x * W, y);
      particles.rotate(i + t * 8);
      particles.fillStyle = ['#9bebff', '#8b94ca', '#fafbff', '#295eff'][i % 4];
      particles.beginPath();
      if (i % 3 === 0) particles.arc(0, 0, 7, 0, 2 * PI);
      else if (i % 3 === 1) particles.rect(-6, -6, 12, 12);
      else {
        particles.rect(-8, -2, 16, 4);
        particles.rect(-2, -8, 4, 16);
      }
      particles.fill();
      particles.restore();
    }
  }
  function paint() {
    pending = false;
    const h = window.innerHeight,
      y = window.scrollY,
      still = reduce.matches;
    const rect = stage.getBoundingClientRect(),
      dr = deck.getBoundingClientRect(),
      tr = tiles.map((el) => el.getBoundingClientRect());
    const rr = q('.passage').getBoundingClientRect();
    if (!still && rr.top < h && rr.bottom > 0)
      curtain(clamp((-rr.top / (rr.height - h) - 0.53) * 2.14));
    const focus = sections
      .map((el) => el.getBoundingClientRect().top)
      .findLastIndex((top) => top <= h * 0.45);
    links.forEach((a, i) => a.toggleAttribute('aria-current', i === focus));
    area = rect.top < h * 0.6 && dr.bottom > 0 ? 1 : 0;
    depth = still ? 0.62 : clamp(-rect.top / Math.max(1, rect.height - h));
    if (rect.top < h && rect.bottom > 0) {
      const v = clamp((depth - 0.08) * 4);
      q('.mega').style.opacity = 1 - v;
      q('.mega').style.transform = 'scaleY(' + (1 - 0.65 * v) + ') skewX(' + v * 15 + 'deg)';
      q('.split').style.opacity = clamp((depth - 0.28) * 5);
      q('.split').firstElementChild.style.transform =
        'translateX(' + (1 - clamp((depth - 0.19) * 4)) * -110 + '%)';
      q('.split').lastElementChild.style.transform =
        'translateX(' + (1 - clamp((depth - 0.24) * 4)) * 110 + '%)';
      if (last !== depth || last < 0) {
        field(depth);
        last = depth;
      }
    }
    const speed = still ? 0 : Math.max(-1, Math.min(1, (y - offset) / 120));
    offset = y;

    tr.forEach((r, i) => {
      if (r.top > h || r.bottom < 0) return;
      const v = still ? 0 : clamp((r.top / h - 0.56) * 2.3),
        el = tileArt[i].parentElement;
      el.style.setProperty('--yaw', (i % 2 ? -1 : 1) * v * 22 + 'deg');
      el.style.setProperty('--pitch', -speed * 9 + 'deg');
      el.style.setProperty('--size', 1 - v * 0.14);
      art(tileArt[i], i, still ? 1 : 1.7 + y * 0.002 + (hover === i ? 0.75 : 0));
    });
    if (speed) schedule();
    const v = still ? 1 : clamp((h - dr.top) / Math.min(h * 0.65, dr.height));
    q('.expert').style.setProperty('--twist', -25 + v * 37 + 'deg');
    [...deck.children].forEach((el, i) => {
      const a = 1 - clamp(v * 1.6 - i * 0.19);
      el.style.setProperty(
        '--fan',
        'translateX(' +
          (1.5 - i) * 88 * a +
          '%) rotateY(' +
          -80 * a +
          'deg) rotate(' +
          (i - 1.5) * 10 * a +
          'deg)',
      );
    });
  }
  function schedule() {
    if (!pending) {
      pending = true;
      requestAnimationFrame(paint);
    }
  }
  function resize() {
    rain.width = Math.min(1350, window.innerWidth);
    rain.height = Math.min(900, window.innerHeight);
    sky.width = Math.min(1280, sky.clientWidth);
    sky.height = Math.min(900, sky.clientHeight);
    last = -1;
    schedule();
  }
  new ResizeObserver(resize).observe(stage);
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', resize);
  reduce.addEventListener('change', resize);
  resize();
  const sound = q('#sound');
  if (!window.AudioContext) return;
  sound.hidden = false;
  let ac,
    bus,
    timer,
    beat = 0,
    on = false;
  function tone(freq, end, duration, vol, kind = 'sine') {
    const o = ac.createOscillator(),
      gain = ac.createGain(),
      t = ac.currentTime;
    o.type = kind;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(end, t + duration);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(gain).connect(bus);
    o.start(t);
    o.stop(t + duration + 0.01);
  }
  function play() {
    if (document.hidden || !on) return;
    const b = beat++ % 16;
    if (area) {
      if (b % 4 === 0) {
        tone(73, 72, 3, 0.19, 'triangle');
        tone(110, 111, 2.4, 0.11);
      }
      if (b % 3 === 0) tone(175, 42, 0.42, 0.14);
    } else {
      if (b % 4 === 0) {
        const f = [146.83, 130.81, 110, 164.81][b / 4];
        [1, 1.5, 2.25].forEach((x) => tone(x * f, x * f * 0.997, 1.65, 0.09, 'triangle'));
      }
      if ([0, 3, 8, 10].includes(b)) tone(115, 42, 0.28, 0.32);
      if (b % 4 === 2) tone(1800, 360, 0.055, 0.028, 'triangle');
    }
  }
  sound.onclick = async () => {
    if (!ac) {
      ac = new window.AudioContext();
      bus = ac.createGain();
      bus.gain.value = 0.26;
      bus.connect(ac.destination);
    }
    on = !on;
    sound.setAttribute('aria-pressed', String(on));
    sound.title = on ? 'Mute sound' : 'Enable sound';
    if (on) {
      await ac.resume();
      tone(540, 1180, 0.085, 0.3);
      play();
      timer = window.setInterval(play, 360);
    } else {
      window.clearInterval(timer);
      await ac.suspend();
    }
  };
  document.addEventListener('click', (e) => {
    if (on && e.target.closest('a,button,summary') && !sound.contains(e.target))
      tone(790, 340, 0.082, 0.26);
  });
  document.addEventListener('visibilitychange', () => {
    if (on) {
      if (document.hidden) ac.suspend();
      else ac.resume();
    }
  });
})();
