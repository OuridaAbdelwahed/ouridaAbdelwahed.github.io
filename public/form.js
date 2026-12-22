/* global window, scrollY, innerHeight, innerWidth, document, matchMedia, requestAnimationFrame, ResizeObserver, devicePixelRatio */
const canvas = document.querySelector('#form');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const compactViewport = matchMedia('(max-width:800px)');
let workStart,
  iShadow = 1,
  position = scrollY,
  draw,
  frame,
  stops = [],
  phase = 0,
  spin = 0,
  tx = 0,
  ty = 0,
  x = 0,
  y = 0,
  last = 0,
  tint = 0;
function init() {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: !compactViewport.matches,
    powerPreference: 'low-power',
  });
  if (!gl) throw Error('Static mode');
  const program = gl.createProgram();
  function shader(type, code) {
    const s = gl.createShader(type);
    gl.shaderSource(s, '#version 300 es\n' + code);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
  }
  shader(
    gl.VERTEX_SHADER,
    `precision highp float;
 layout(location=0) in vec3 p;
 layout(location=1) in vec3 n;
 layout(location=2) in vec2 uv;
 uniform vec3 rot; uniform vec4 layout3d;
 uniform vec3 weights;
 layout(location=3) in vec3 p1;
 layout(location=4) in vec3 n1;
 layout(location=5) in vec3 p2;
 layout(location=6) in vec3 n2;
 out vec3 N,P;out vec2 U;
 mat2 R(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 vec3 turn(vec3 q){q.yz=R(rot.x)*q.yz;q.xz=R(rot.y)*q.xz;q.xy=R(rot.z)*q.xy;return q;}
 void main(){P=turn(mat3(p,p1,p2)*weights);
 N=turn(mat3(n,n1,n2)*weights);U=uv;gl_Position=vec4(P.xy*layout3d.z+layout3d.xy,-P.z*.45*layout3d.z+layout3d.w,1.);}`,
  );
  shader(
    gl.FRAGMENT_SHADER,
    `precision highp float;
 in vec3 N,P;in vec2 U;
 out vec4 frag; uniform float silver;
 float strip(float x,float w){return exp(-x*x/(w*w));}
 void main(){
 vec3 n=normalize(N);
 float t=U.x*128.;
 float strength=1.-smoothstep(.16,.65,fwidth(t));
 float f=cos(6.283185*t);
 vec3 tangent=normalize(dFdx(P)*dFdy(U.y)-dFdy(P)*dFdx(U.y));
 n=normalize(n+tangent*.14*sin(6.283185*t)*strength);
 vec3 r=reflect(vec3(0,0,-1),n);
 float light=.5+.5*r.y;
 float edge=pow(1.-max(0.,n.z),3.);
 float a=r.y+.32*r.x+.15*sin(4.*r.z);
 vec3 col=mix(vec3(.009,.024,.115),vec3(.035,.22,1.),pow(light,1.4));
 col+=vec3(.025,.09,.41)*strip(a+.53,.24);
 col+=vec3(.28,.52,1.)*strip(a-.59,.17);
 col+=vec3(.68,.82,1.)*strip(a-.66,.045);
 col+=vec3(.68,.8,1.)*strip(r.x+.47*r.z+.79,.085)*smoothstep(-.68,.5,r.y);
 col+=vec3(.54,.72,1.)*strip(a+.82,.037);
 col+=vec3(.3,.56,1.)*edge;
 col*=.98+.12*P.z;
 col*=1.-strength*.43*pow(.5+.5*f,5.);
 float lum=dot(col,vec3(.2,.5,.3));
 frag=vec4(mix(col,vec3(lum*.95,lum*1.13,lum*1.36),silver),1.);
 }`,
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('link');
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);

  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  const weights = gl.getUniformLocation(program, 'weights'),
    silver = gl.getUniformLocation(program, 'silver');
  const loc = gl.getUniformLocation(program, 'rot');
  const { sin, cos, PI, hypot } = Math,
    unit = (v) => v.map((a) => a / hypot(...v));
  const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
  let count;
  for (let k = 0; k < 3; k++) {
    const path = (t) =>
      k === 0
        ? [sin(t) + 2 * sin(2 * t), cos(t) - 2 * cos(2 * t), -sin(3 * t) * 1.08]
        : k === 1
          ? [2.4 * cos(t), 2.4 * sin(t), 1.3 * sin(3 * t)]
          : [2.7 * cos(t), 1.65 * sin(2 * t), 1.1 * sin(t)];
    const data = [],
      indices = [],
      rows = compactViewport.matches ? 180 : 280,
      cols = compactViewport.matches ? 28 : 44;
    for (let i = 0; i <= rows; i++) {
      const t = (i / rows) * 2 * PI,
        p = path(t),
        prev = path(t - 0.001),
        v = unit(path(t + 0.001).map((a, j) => a - prev[j]));
      const b = unit(cross(v, [0, 0, 1])),
        c = cross(v, b);
      for (let j = 0; j <= cols; j++) {
        const a = (j / cols) * 2 * PI,
          n = b.map((h, l) => h * cos(a) + c[l] * sin(a));
        data.push(
          ...p.map(
            (q, l) =>
              (q + n[l] * (k === 0 ? 0.79 : 0.94) - (k === 0 && l === 1 ? -0.39 : 0)) /
              (k === 0 ? 4.21 : 3.95),
          ),
          ...n,
          i / rows,
          j / cols,
        );
        const u = i * (cols + 1) + j,
          w = u + cols + 1;
        if (!k && i < rows && j < cols) indices.push(u, w, w + 1, u, w + 1, u + 1);
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    const pos = [0, 3, 5][k];
    for (const idx of [pos, pos + 1]) {
      gl.enableVertexAttribArray(idx);
      gl.vertexAttribPointer(idx, 3, gl.FLOAT, false, 32, (idx - pos) * 12);
    }
    if (!k) {
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
      count = indices.length;
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    }
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  }
  const layout = gl.getUniformLocation(program, 'layout3d');
  draw = () => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Orbit smaller copies in depth as the cluster separates on scroll.
    const cluster = Math.max(0, 1 - phase * 3);
    if (cluster > 0) {
      const total = compactViewport.matches ? 3 : 6;
      for (let j = 0; j < total; j++) {
        const angle = (j * 2 * PI) / total + spin * 2 + x * 0.7 + 0.4;
        const depth = sin(angle * 2 + y);
        const radius = 0.665 + 0.1 * (1 - cluster);
        gl.uniform4f(
          layout,
          cos(angle) * radius,
          sin(angle) * radius,
          (0.225 + 0.066 * depth) * cluster,
          0.37 - 0.29 * depth,
        );
        gl.uniform3f(weights, 0, j % 2, 1 - (j % 2));
        gl.uniform1f(silver, j % 3 === 0 ? 0.05 : 0.96);
        gl.uniform3f(loc, angle + x, 2 * spin + j + y, -angle * 1.8);
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      }
    }
    gl.uniform4f(layout, 0, 0, 1 - 0.27 * cluster, 0);
    const k = Math.floor(phase) % 3,
      m = phase - Math.floor(phase);
    gl.uniform3f(
      weights,
      k === 0 ? 1 - m : k === 2 ? m : 0,
      k === 1 ? 1 - m : k === 0 ? m : 0,
      k === 2 ? 1 - m : k === 1 ? m : 0,
    );
    gl.uniform1f(silver, tint);
    gl.uniform3f(
      loc,
      0.22 + y + 0.52 * sin(spin * 1.6),
      -0.24 + x + 0.65 * sin(spin * 0.86),
      -0.34 + spin,
    );
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
  };
}
const targets = [...document.querySelectorAll('.target')];
const bounds = (el) => {
  const r = el.getBoundingClientRect();
  return { cx: r.left + r.width / 2, cy: r.top + scrollY + r.height / 2, size: r.width };
};
function measure() {
  const W = innerWidth,
    H = innerHeight,
    phone = compactViewport.matches;
  const size = Math.min(
    phone ? 630 : 1050,
    Math.ceil(Math.max(...targets.map((el) => el.clientWidth)) * Math.min(devicePixelRatio, 1.45)),
  );
  if (canvas.width !== size) canvas.width = canvas.height = size;
  stops = [];
  function place(at, cx, cy, size, form, turn, chrome) {
    stops.push({ at, cx, cy, size, form, turn, chrome });
  }
  const hero = bounds(targets[0]);
  place(0, hero.cx, hero.cy, hero.size, 0, 0, 0);
  const story = document.querySelector('.story');
  if (story) {
    const title = bounds(story.querySelector('h2'));
    const note = bounds(story.querySelector('p'));
    const reel = bounds(story.querySelector('.reel'));
    place(title.cy - H * 0.5, W * 0.09, title.cy - W * 0.06, W * 0.18, 0.43, 0.87, 0.82);
    place(note.cy - H * 0.5, W * 0.23, note.cy, W * 0.32, 1, 2.4, 0.1);
    place(reel.cy - H * 0.5, W * 0.5, reel.cy, W * 0.35, 2, 4, 0.87);
  }
  const gallery = document.querySelector('#projects').getBoundingClientRect();
  place(gallery.top + scrollY - H * 0.5, W * 0.5, gallery.top + scrollY, W * 0.08, 2, 4.5, 0.7);
  place(
    gallery.bottom + scrollY - H * 0.5,
    W * 0.85,
    gallery.bottom + scrollY,
    W * 0.08,
    1,
    5,
    0.4,
  );
  const heading = (selector, scale, form, turn, chrome) => {
    const b = bounds(document.querySelector(selector));
    place(b.cy - H * 0.5, W * (phone ? 0.89 : 0.845), b.cy, W * scale, form, turn, chrome);
  };
  heading('#work h2', phone ? 0.16 : 0.21, 1, 1.9, 0.83);
  workStart = stops[stops.length - 1].at;
  targets.slice(1).forEach((el, i) => {
    const b = bounds(el),
      focus = b.cy - H * 0.5;
    const radius = Math.min(H * 0.12, b.size * 0.22);
    const f = i + 1,
      turn = 3 + i * 2.8,
      metal = [0.15, 0.94, 0.43, 0.75][i];
    place(focus - radius, b.cx, b.cy - radius * 0.48, b.size, f, turn - 0.32, metal);
    place(focus + radius, b.cx, b.cy + radius * 0.48, b.size, f, turn + 0.32, metal);
  });
  heading('.extra', 0.15, 5, 14, 0.4);
  const about = bounds(document.querySelector('#profile h2'));
  place(
    about.cy - H * 0.5,
    phone ? W * 0.82 : W * 0.43,
    about.cy,
    W * (phone ? 0.21 : 0.12),
    6,
    16,
    0,
  );
  const pic = bounds(document.querySelector('.portrait'));
  place(
    pic.cy - H * 0.5,
    phone ? W * 0.83 : pic.cx + pic.size * 0.51,
    pic.cy,
    pic.size * 0.4,
    7,
    17.6,
    0.1,
  );
  heading('#experience h2', 0.16, 8, 20, 0.38);
  heading('#experience>div:nth-of-type(2) h2', 0.16, 9, 21.9, 0.05);
  const bio = document.querySelector('#profile').getBoundingClientRect();
  const exit = scrollY + bio.bottom - Math.min(W * 0.04, 52);
  place(exit - H * 0.5, W * (phone ? 0.94 : 0.42), exit, W * 0.1, 7.75, 19, 0.25);
  const cv = bounds(document.querySelector('#cv'));
  place(cv.cy - H * 0.5, W * 0.83, cv.cy, W * 0.16, 10, 23, 0.54);
  const passage = document.querySelector('.passage');
  if (passage) {
    const r = passage.getBoundingClientRect(),
      at = r.top + scrollY,
      travel = r.height - H;
    if (travel > 0) {
      place(at, W * 0.5, at + H * 0.5, Math.min(W * 0.8, H * 0.9), 10.35, 24, 0.9);
      place(
        at + travel * 0.52,
        W * 0.5,
        at + travel * 0.52 + H * 0.5,
        Math.min(W, H) * 0.18,
        10.65,
        26,
        0.67,
      );
      place(at + travel, W * 0.5, at + travel + H * 0.5, Math.min(W, H) * 0.72, 11, 28, 0.85);
    }
  }
  const foot = document.querySelector('footer').getBoundingClientRect();
  const end = Math.max(0, document.documentElement.scrollHeight - H);
  place(
    end,
    W * (phone ? 0.52 : 0.793),
    scrollY + foot.top + foot.height * (phone ? 0.81 : 0.49),
    Math.min(W * (phone ? 0.49 : 0.34), foot.height * 0.94),
    11,
    29,
    0.92,
  );
  stops = stops
    .filter((s, i) => i === 0 || i === stops.length - 1 || (s.at > 0 && s.at < end))
    .sort((a, b) => a.at - b.at);
  schedule();
}
function schedule() {
  if (!frame && draw && !document.hidden && !motion.matches) frame = requestAnimationFrame(tick);
}
function tick(now) {
  frame = 0;
  if (!draw || motion.matches || document.hidden) return;
  const target = Math.max(0, scrollY);
  const elapsed = Math.max(0, now - last);
  const diff = target - position;
  position =
    compactViewport.matches ||
    Math.abs(diff) < 0.35 ||
    Math.abs(diff) > innerHeight * 0.6 ||
    elapsed > 180
      ? target
      : position + diff * (1 - Math.exp(-elapsed / 48));
  const sy = position;
  if (sy < innerHeight * 1.5 || iShadow) {
    iShadow = Math.max(0, 1 - sy / 180);
    targets[0].style.setProperty('--shadow', iShadow);
  }
  let i = 1;
  while (i < stops.length - 1 && stops[i].at < sy) i++;
  const a = stops[i - 1],
    b = stops[i];
  const t = Math.min(1, (sy - a.at) / Math.max(1, b.at - a.at)),
    u = t * t * (3 - 2 * t);
  const lerp = (k) => a[k] + (b[k] - a[k]) * u;
  const change = b.form !== a.form && a.at > 0 && a.turn < 24;
  // Fold the silhouette between sections and keep the surface continuous.
  const fold = change ? Math.sin(Math.PI * t) ** 2 : 0;
  const size = lerp('size') * (1 - fold * (compactViewport.matches ? 0.79 : 0.64));
  const pathX = lerp('cx');
  const swing =
    compactViewport.matches && a.turn >= 1.9 && a.turn < 14 && a.form >= 1 && a.at >= workStart
      ? fold * (innerWidth * 0.955 - pathX)
      : 0;
  const cx = pathX + swing,
    cy = a.cy + (b.cy - a.cy) * (0.22 * t + 0.78 * u) - sy;
  canvas.style.transform =
    'translate3d(' +
    (cx - size / 2) +
    'px,' +
    (cy - size / 2) +
    'px,0) scale(' +
    size / canvas.width +
    ')';
  const angle = lerp('turn');
  canvas.style.opacity = String(1 - 0.84 * Math.max(0, 1 - Math.abs(angle - 28)));
  phase = lerp('form');
  spin = lerp('turn');
  tint = lerp('chrome');
  const ease = 1 - Math.exp(-Math.min(60, now - last) / 90);
  last = now;
  x += (tx - x) * ease;
  y += (ty - y) * ease;
  draw();
  if (position !== target || Math.abs(x - tx) + Math.abs(y - ty) > 0.003) schedule();
}
function start() {
  document.body.classList.remove('live');
  if (motion.matches) return;
  try {
    if (!draw) init();
    measure();
    last = 0;
    position = scrollY;
    tick(0);
    document.body.classList.add('live');
  } catch {
    draw = null;
  }
}
canvas.onwebglcontextlost = (e) => {
  e.preventDefault();
  draw = null;
  document.body.classList.remove('live');
};
canvas.onwebglcontextrestored = start;
motion.addEventListener('change', start);
window.addEventListener('scroll', schedule, { passive: true });
window.addEventListener('resize', measure);
window.addEventListener(
  'pointermove',
  (e) => {
    if (e.pointerType !== 'mouse' || motion.matches) return;
    tx = (e.clientX / innerWidth - 0.5) * 0.5;
    ty = (e.clientY / innerHeight - 0.5) * 0.4;
    schedule();
  },
  { passive: true },
);
document.addEventListener('visibilitychange', schedule);
const observer = new ResizeObserver(measure);
document.querySelectorAll('header,section,footer').forEach((el) => observer.observe(el));
start();
