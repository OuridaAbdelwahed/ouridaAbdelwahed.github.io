/* global scrollY, innerHeight, document, matchMedia, requestAnimationFrame, ResizeObserver, IntersectionObserver, devicePixelRatio */

// A closed tube, swept along three different periodic curves.
const canvas = document.querySelector('#form'),
  stage = canvas.parentElement;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let current = 0,
  paused = motion.matches,
  active = false,
  frame,
  angle = 0,
  x = 0,
  y = 0,
  tx = 0,
  ty = 0,
  last = 0;
const pause = document.querySelector('#pause');
function sync() {
  pause.setAttribute('aria-label', paused ? 'Play animation' : 'Pause animation');
  pause.textContent = paused ? '▶' : 'Ⅱ';
}
pause.onclick = () => {
  paused = !paused;
  sync();
  schedule();
};
motion.onchange = () => {
  paused = motion.matches;
  sync();
  schedule();
};
sync();
let draw, upload;
function init() {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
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
 uniform vec3 rot;
 out vec3 N,P;out vec2 U;
 mat2 R(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 vec3 turn(vec3 q){q.yz=R(rot.x)*q.yz;q.xz=R(rot.y)*q.xz;q.xy=R(rot.z)*q.xy;return q;}
 void main(){P=turn(p);N=turn(n);U=uv;gl_Position=vec4(P.xy,-P.z*.5,1.);}`,
  );
  shader(
    gl.FRAGMENT_SHADER,
    `precision highp float;
 in vec3 N,P;in vec2 U;
 out vec4 frag;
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
 frag=vec4(col,1.);
 }`,
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('link');
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  [3, 3, 2].forEach((v, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, v, gl.FLOAT, false, 32, i * 12);
  });
  const loc = gl.getUniformLocation(program, 'rot');
  const { sin, cos, PI, hypot } = Math,
    unit = (v) => v.map((a) => a / hypot(...v));
  const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
  let count;
  upload = (k) => {
    const path = (t) =>
      k === 0
        ? [sin(t) + 2 * sin(2 * t), cos(t) - 2 * cos(2 * t), -sin(3 * t) * 1.08]
        : k === 1
          ? [2.4 * cos(t), 2.4 * sin(t), 1.3 * sin(3 * t)]
          : [2.7 * cos(t), 1.65 * sin(2 * t), 1.1 * sin(t)];
    const data = [],
      indices = [],
      rows = 384,
      cols = 64;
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
        if (i < rows && j < cols) indices.push(u, w, w + 1, u, w + 1, u + 1);
      }
    }
    count = indices.length;
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
  };
  draw = () => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform3f(
      loc,
      0.22 + y + 0.26 * sin(angle),
      -0.24 + x + 0.36 * sin(angle * 0.68),
      -0.34 + angle * 0.25 + (paused ? 0 : Math.min(1, scrollY / innerHeight) * 0.75),
    );
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
  };
  upload(current);
}
function schedule() {
  if (!frame && draw && active && !document.hidden) frame = requestAnimationFrame(tick);
}
function tick(t) {
  frame = 0;
  if (!active || document.hidden) return;
  let dt = t - last;
  if (dt < 32 && !paused) {
    schedule();
    return;
  }
  last = t;
  if (!paused) angle += Math.min(dt, 50) * 0.00046;
  x += (tx - x) * 0.13;
  y += (ty - y) * 0.13;
  draw();
  if (!paused || Math.abs(tx - x) + Math.abs(ty - y) > 0.002) schedule();
}
function resize() {
  let s = Math.min(1250, Math.round(canvas.clientWidth * Math.min(1.6, devicePixelRatio)));
  if (s && s !== canvas.width) {
    canvas.width = canvas.height = s;
    schedule();
  }
}
stage.onpointermove = (e) => {
  if (motion.matches || paused) return;
  let r = stage.getBoundingClientRect();
  tx = ((e.clientX - r.left) / r.width - 0.5) * 0.9;
  ty = ((e.clientY - r.top) / r.height - 0.5) * 0.8;
  schedule();
};
stage.onpointerleave = () => {
  tx = ty = 0;
  schedule();
};
document.querySelectorAll('[data-dir]').forEach(
  (btn) =>
    (btn.onclick = () => {
      current = (current + Number(btn.dataset.dir) + 3) % 3;
      document.querySelector('#number').textContent = '0' + (current + 1);
      document.querySelector('#poster').src = 'form' + current + '.webp';
      angle = 0;
      upload?.(current);
      schedule();
    }),
);
function start() {
  try {
    init();
    resize();
    draw();
    canvas.style.opacity = 1; stage.classList.add('live');
    pause.hidden = false;
  } catch {
    canvas.style.opacity = 0; stage.classList.remove('live');
    pause.hidden = true;
    draw = null;
  }
}
canvas.onwebglcontextlost = (e) => {
  e.preventDefault();
  draw = null;
  canvas.style.opacity = 0; stage.classList.remove('live');
  pause.hidden = true;
};
canvas.onwebglcontextrestored = () => {
  start();
  schedule();
};
new ResizeObserver(resize).observe(canvas);
new IntersectionObserver(([e]) => {
  active = e.isIntersecting;
  schedule();
}).observe(stage);
document.addEventListener('visibilitychange', schedule);
start();


