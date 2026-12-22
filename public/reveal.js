/* global document, window, matchMedia, IntersectionObserver, ResizeObserver, requestAnimationFrame */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  if ('IntersectionObserver' in window && !reduce.matches) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('entered');
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -4%' },
    );
    document.querySelectorAll('h1,h2,article h3,.extra,[data-reveal]').forEach((el) => {
      let n = 0;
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
              word.style.setProperty('--delay', Math.min(n++, 6) * 75 + 'ms');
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
    frames.style.transform = 'scale(' + (0.42 + 0.58 * t) + ') rotate(' + (-5 + 5 * t) + 'deg)';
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
