/* global document, window, matchMedia, IntersectionObserver, ResizeObserver, requestAnimationFrame */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  if ('IntersectionObserver' in window && !reduce.matches) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) {
            if (entry.boundingClientRect.top > window.innerHeight)
              entry.target.classList.remove('entered');
            continue;
          }
          entry.target.classList.add('entered');
        }
      },
      { rootMargin: '0px 0px -4%' },
    );
    document.querySelectorAll('h1,h2,article h3,.extra,[data-reveal]').forEach((el) => {
      const split = (parent) =>
        [...parent.childNodes].forEach((node) => {
          if (node.nodeType === 1) {
            if (node.tagName === 'B') split(node);
            return;
          }
          if (node.nodeType !== 3) return;
          node.replaceWith(
            ...node.textContent.split(/(\s+)/).map((text) => {
              if (!text.trim()) return text;
              const mask = document.createElement('i');
              const word = document.createElement('i');
              word.textContent = text;

              mask.className = 'mask';
              mask.append(word);
              return mask;
            }),
          );
        });
      split(el);
      el.classList.add('reveal');
      observer.observe(el);
    });
    document.querySelectorAll('.row,.description p,.story p,.copy p').forEach((el) => {
      el.classList.add('rise');
      observer.observe(el);
    });
  }
  // Stagger measured lines, including natural wraps after font loading.
  const syncLines = () => {
    const nodes = [...document.querySelectorAll('.reveal .mask')];
    const offsets = nodes.map((node) => node.offsetTop);
    let row = 0;
    nodes.forEach((node, i) => {
      if (!i || node.closest('.reveal') !== nodes[i - 1].closest('.reveal')) row = 0;
      else if (Math.abs(offsets[i] - offsets[i - 1]) > 4) row++;
      node.style.setProperty('--delay', Math.min(5, row) * 115 + 'ms');
    });
  };
  syncLines();
  document.fonts.ready.then(syncLines);
  window.addEventListener('resize', syncLines);
  const passage = document.querySelector('.passage');
  if (passage) {
    passage.classList.add('ready');
    const rails = passage.querySelector('.rails');
    const rings = Array.from({ length: matchMedia('(max-width:800px)').matches ? 8 : 13 }, () => {
      const ring = document.createElement('i');
      rails.append(ring);
      return ring;
    });
    let start,
      distance,
      queued = false,
      old;
    function render() {
      queued = false;
      const t = Math.min(1, Math.max(0, (window.scrollY - start) / distance));
      if (t === old || reduce.matches) return;
      old = t;
      rings.forEach((ring, i) => {
        const z = (i / rings.length + t * 1.65) % 1;
        ring.style.transform =
          'translateZ(' + (-2200 + z * 2680) + 'px) rotate(' + (z * 46 + t * 135) + 'deg)';
        ring.style.opacity = Math.min(1, z * 5, (1 - z) * 7);
      });

      passage.style.setProperty('--fade', Math.max(0, (t - 0.56) / 0.34));
      passage.style.setProperty('--push', 1.24 - 0.24 * t);
    }
    function request() {
      if (!queued) {
        queued = true;
        requestAnimationFrame(render);
      }
    }
    function layout() {
      start = passage.getBoundingClientRect().top + window.scrollY;
      distance = Math.max(1, passage.offsetHeight - window.innerHeight);
      request();
    }
    new ResizeObserver(layout).observe(document.body);
    window.addEventListener('resize', layout);
    window.addEventListener('scroll', request, { passive: true });
    reduce.addEventListener('change', layout);
    layout();
  }
  const story = document.querySelector('.story');
  if (!story) return;
  const line = story.querySelector('.thread path');
  const reel = story.querySelector('.reel');
  const frames = story.querySelector('.frames');
  const clamp = (x) => Math.min(1, Math.max(0, x));
  let top,
    center,
    pending = false,
    previous;
  function paint() {
    pending = false;
    const h = window.innerHeight,
      y = window.scrollY;
    const progress = reduce.matches ? 1 : clamp((y + h - top) / (h * 0.55 + center - top));
    const zoom = reduce.matches ? 1 : clamp((y + h * 1.19 - center) / (h * 0.69));
    if (previous === progress + zoom) return;
    previous = progress + zoom;
    line.style.strokeDashoffset = 1 - progress;
    const t = zoom * zoom * (3 - 2 * zoom);
    frames.style.transform = 'scale(' + (0.44 + 0.56 * t) + ')';
    frames.style.setProperty('--wash', 0.74 * (1 - t));
  }
  function schedule() {
    if (!pending) {
      pending = true;
      requestAnimationFrame(paint);
    }
  }
  function measure() {
    top = story.getBoundingClientRect().top + window.scrollY;
    const r = reel.getBoundingClientRect();
    center = r.top + window.scrollY + r.height / 2;
    schedule();
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', measure);
  reduce.addEventListener('change', schedule);
  new ResizeObserver(measure).observe(document.body);
  measure();
})();
