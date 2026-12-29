/* IRON CLAN: aurora backdrop.
   One small WebGL shader draws the sky, aurora, stars and mountains. It animates only while the
   Today screen is open in dark mode, and draws a single still frame everywhere else. */
(function () {
  'use strict';
  const FRAG = `
precision highp float;
uniform vec2 R; uniform float T; uniform float M;
float h1(float n){return fract(sin(n)*43758.5453);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
float ridge(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){float v=1.-abs(2.*n2(p)-1.);s+=a*v*v;p=mat2(1.7,1.1,-1.1,1.7)*p+1.7;a*=.5;}return s;}
/* one hanging curtain: a bright lower hem that fades upward, combed into fine rays */
float curtain(vec2 p,float hem,float len,float seed){
  float d=p.y-hem;
  float rays=.55+.45*n1(p.x*34.+seed+n1(p.x*5.+T*.12)*6.)*(.6+.4*n1(p.x*90.+seed));
  float fold=.35+.9*pow(n1(p.x*3.2+seed-T*.05),1.6);
  return smoothstep(-.035,.03,d)*exp(-max(d,0.)/(len*(.55+.7*n1(p.x*6.+seed+T*.07))))*rays*fold;
}
float skyline(float x,float s,float amp){return amp*(.62*n1(x*1.7+s)+.26*n1(x*4.6+s*2.)+.10*n1(x*13.+s)+.04*n1(x*37.+s));}
void main(){
  vec2 u=gl_FragCoord.xy/R; float asp=R.x/R.y; vec2 p=vec2((u.x-.5)*asp,u.y);
  float tall=clamp(1.-asp,0.,.6);
  float base=mix(.40,.43,tall);
  vec3 c=mix(vec3(.030,.085,.105),vec3(.028,.034,.085),smoothstep(base,1.,u.y));
  c+=vec3(.045,.02,.075)*smoothstep(.1,.9,u.x)*smoothstep(.3,1.,u.y);
  /* stars */
  vec2 g=gl_FragCoord.xy/(R.y/260.); vec2 id=floor(g); float st=h2(id);
  float sp=length(fract(g)-.5-.3*(vec2(h2(id+7.),h2(id+13.))-.5));
  c+=vec3(.75,.9,1.)*step(.9935,st)*smoothstep(.34,.0,sp)*(.45+.55*sin(T*.9+st*900.))*smoothstep(base,base+.2,u.y);
  /* aurora: the sky is sheared so the curtains sweep down to the right */
  float w=fbm(vec2(p.x*1.3+T*.018,p.y*1.1-T*.012));
  vec2 q=vec2(p.x*.86+p.y*.55+(w-.5)*.55, p.y+p.x*.42/(1.+tall)+(w-.5)*.22);
  float a=curtain(q,.60+.10*sin(q.x*2.3+T*.06)+.05*sin(q.x*5.1-T*.09),.20,3.);
  float b=curtain(q+vec2(.4,.0),.74+.09*sin(q.x*1.8-T*.05+1.),.24,17.)*.75;
  float e=curtain(q*1.1+vec2(1.3,0.),.50+.06*sin(q.x*3.1+T*.07+2.),.12,41.)*.55;
  float glow=exp(-pow((q.y-.68)*3.1,2.))*(.16+.36*w);
  float hi=smoothstep(.62,1.05,q.y);
  vec3 green=vec3(.12,.98,.52), aqua=vec3(.16,.80,.80), violet=vec3(.42,.28,.78);
  vec3 au=a*mix(green,aqua,hi)+b*mix(vec3(.10,.90,.60),violet,hi)+e*vec3(.10,.72,.62)+glow*vec3(.05,.55,.34);
  c+=au*(.95-.25*smoothstep(.75,1.05,u.y));
  /* far range */
  float amb=.35+.65*clamp(a+b+glow*2.,0.,1.);
  float m1=base-.115+skyline(p.x*1.25+2.,4.,.17)+.115*exp(-pow((p.x-.36*asp*.5)*5.2/max(asp,.75),2.));
  float f1=smoothstep(m1+.0022,m1-.0022,u.y);
  float r1=ridge(vec2(p.x*5.,u.y*7.+p.x*1.5)), sl=ridge(vec2(p.x*11.+u.y*8.,u.y*13.));
  float snow=smoothstep(.36,.62,r1*.65+sl*.42+(u.y-base)*.7);
  vec3 rock=vec3(.018,.026,.034)+vec3(.050,.115,.098)*snow*(.55+1.5*amb)+vec3(.02,.09,.06)*smoothstep(m1-.02,m1,u.y);
  c=mix(c,rock,f1);
  /* near range */
  float m2=base-.225+skyline(p.x*1.6+9.,11.,.15);
  float f2=smoothstep(m2+.0022,m2-.0022,u.y);
  float r2=ridge(vec2(p.x*7.+4.,u.y*10.-p.x*2.));
  c=mix(c,vec3(.010,.016,.022)+vec3(.022,.052,.050)*smoothstep(.42,.75,r2),f2);
  c=mix(c,vec3(.010,.017,.024),smoothstep(base-.12,.02,u.y)*.9);
  /* other screens: calmer and darker so text stays easy to read */
  c=mix(c,vec3(.012,.022,.030)+c*.26,M);
  c+=(h2(gl_FragCoord.xy+T)-.5)/255.;
  gl_FragColor=vec4(pow(max(c,0.),vec3(.92)),1.);
}`;
  let gl, cv, uR, uT, uM, raf = 0, last = 0, clock = 40, calm = 1, ok = false, hold = 0, later = 0;   // hold: stay still while a tab is opening
  const still = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dark = () => document.documentElement.classList.contains('dark');
  const live = () => performance.now() >= hold && dark() && !document.hidden && !still() && document.body.getAttribute('data-active-tab') === 'today' && scrollY < innerHeight;

  function init() {
    cv = document.getElementById('auroraCanvas');
    if (!cv) return;
    gl = cv.getContext('webgl', { antialias: false, alpha: false, depth: false, powerPreference: 'low-power', preserveDrawingBuffer: true });
    if (!gl) return;                                   // the CSS gradient behind the canvas stays visible
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
    try {
      const pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
      gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      uR = gl.getUniformLocation(pr, 'R'); uT = gl.getUniformLocation(pr, 'T'); uM = gl.getUniformLocation(pr, 'M');
      ok = true;
    } catch (e) { console.warn('Aurora off:', e.message); return; }
    cv.classList.add('ready');
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; cv.classList.remove('ready'); });
    let w = 0; const size = () => {                    // phone toolbars change the height while scrolling: only resize on width
      if (innerWidth === w && cv.height) return; w = innerWidth;
      const k = Math.min(devicePixelRatio || 1, 1.5) * (innerWidth > 900 ? .8 : .75);
      cv.width = Math.round(cv.clientWidth * k); cv.height = Math.round(cv.clientHeight * k); draw();
    };
    addEventListener('resize', size); size();
    document.addEventListener('visibilitychange', wake); addEventListener('scroll', wake, { passive: true });
    new MutationObserver(() => { calm = document.body.getAttribute('data-active-tab') === 'today' ? 0 : 1; draw(); hold = performance.now() + 600; clearTimeout(later); later = setTimeout(wake, 620); }).observe(document.body, { attributes: true, attributeFilter: ['data-active-tab'] });
    new MutationObserver(() => { draw(); wake(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    calm = document.body.getAttribute('data-active-tab') === 'today' ? 0 : 1; draw(); wake();
  }
  function draw() { if (!ok || !dark()) return; gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(uR, cv.width, cv.height); gl.uniform1f(uT, clock); gl.uniform1f(uM, calm); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function wake() { if (!raf && ok && live()) { last = 0; raf = requestAnimationFrame(tick); } }
  function tick(t) { raf = 0; if (!live()) return; if (!last || t - last > 40) { clock += last ? Math.min(.1, (t - last) / 1000) : 0; last = t; draw(); } raf = requestAnimationFrame(tick); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
