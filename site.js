/* Milton Car Detailing: page-local behaviour. The scroll engine is untouched.
   Rules that keep it fluid:
   - layout is read on load and real resizes only, never inside the frame loop
   - per frame, only transform and opacity change; before/after splits are two
     counter-moving layers, so the browser never repaints a photograph
   - shaders compile in the background and lower their own resolution if a
     device cannot hold its frame rate */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var root = document.documentElement;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var small = matchMedia('(max-width: 760px), (max-width: 1100px) and (orientation: portrait)');
  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var span = function (p, a, b) { return clamp((p - a) / (b - a)); };
  var ease = function (t) { return t * t * (3 - 2 * t); };
  var mix = function (a, b, t) { return a + (b - a) * t; };
  var move = function (el, x, y, s) {
    var t = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0)' + (s === undefined ? '' : ' scale(' + s.toFixed(4) + ')');
    if (el._t !== t) { el._t = t; el.style.transform = t; }
  };
  // Pictures of scenes that are not on screen are taken off the compositor. Their text stays readable to assistive tech.
  var show = function (els, on) { els.forEach(function (el) { if (el._v !== on) { el._v = on; el.style.visibility = on ? '' : 'hidden'; } }); };
  var fade = function (el, o) { o = o.toFixed(3); if (el._o !== o) { el._o = o; el.style.opacity = o; } };

  root.classList.add('live');
  if (window.ScrollCraft) ScrollCraft.mount(document.body);

  /* Desktop wheels get inertia. Touch keeps its native momentum, which no
     script can match; only the scene easing below is added on top. */
  var lenis = null;
  if (window.Lenis && fine && !reduce) lenis = new Lenis({ lerp: 0.095, wheelMultiplier: 0.95, autoRaf: true, anchors: true });

  /* ------------------------------------------------------------ measure -- */
  var line = $('line'), tape = $('tape'), ride = $('ride'), stage0 = $('heroStage');
  var wall = $('wall'), type = $('type'), camA = $('camA'), camB = $('camB'), lights = $('lights');
  var cabA = $('cabA'), cabB = $('cabB'), cabDark = $('cabDark'), cabScrim = $('cabScrim');
  var ids = ['hero', 'paint', 'wash', 'cabin', 'work', 'book'], S = {}, vw, vh, dpr;
  var splits = {}; ['hero', 'cabin', 'book'].forEach(function (k) { splits[k] = [$(k + 'Clip'), $(k + 'Inner')]; });
  var $c = { lamp: $('lamp'), wash: $('washCanvas') };
  function list(id) {
    var li = Array.prototype.slice.call(document.querySelectorAll('#' + id + ' li')), now = -1;
    return function (n) { if (n !== now) { now = n; li.forEach(function (el, i) { el.className = i === n ? 'on' : ''; }); } };
  }
  var washStep = list('steps'), cabStep = list('csteps');
  function measure() {
    vw = root.clientWidth; vh = stage0.offsetHeight; dpr = devicePixelRatio || 1;
    ids.forEach(function (id) {
      var el = $(id), r = el.getBoundingClientRect();
      S[id] = { el: el, top: r.top + scrollY, h: r.height, stage: el.querySelector('[data-sc-stage]') };
    });
    ride._w = ride.offsetWidth;
    lift = Math.max(0, line.offsetHeight - document.querySelector('.cabin__copy').offsetTop + 16);
    if (lamp) lamp.size();
    if (wash) wash.size();
    if (cab) cab.size();
    kick();
  }
  var pin = function (s, y) { return clamp((y - s.top) / Math.max(s.h - vh, 1)); };
  // Left of x shows the clip's content. side = -1 keeps the right side instead.
  function split(k, x, side) {
    x = Math.round(x * dpr) / dpr;
    var o = side < 0 ? x : x - vw;
    move(splits[k][0], o, 0); move(splits[k][1], -o, 0);
  }

  /* --------------------------------------------------------- frame loop -- */
  var ys = scrollY, raf = 0, then = 0, lamp = null, wash = null, cab = null, state = '';
  var lift = 0, mx = 0, my = 0, tmx = 0, tmy = 0;
  function frame(now) {
    raf = 0;
    var dt = Math.min(now - then, 50) || 16; then = now;
    var y = scrollY, k = 1 - Math.exp(-dt / 85), busy = false;
    // Lenis already smooths the desktop. Touch gets a light glide, equal at 60 and 120 Hz.
    ys = reduce || lenis || Math.abs(y - ys) > vh * 2.5 ? y : ys + (y - ys) * k;
    if (Math.abs(y - ys) < 0.3) ys = y;
    var pk = 1 - Math.exp(-dt / 160); mx += (tmx - mx) * pk; my += (tmy - my) * pk;
    if (Math.abs(tmx - mx) + Math.abs(tmy - my) > 0.002) busy = true;

    var hp = pin(S.hero, ys), pp = pin(S.paint, ys), wp = pin(S.wash, ys), cp = pin(S.cabin, ys), bq = span(ys, S.book.top - vh * 0.12, S.book.top + (S.book.h - vh) * 0.75);
    var push = ease(span(hp, 0.42, 1)), dark = span(hp, 0.78, 0.985);
    var hx = 62 - 17 * ease(span(hp, 0.05, 0.42)) + 15 * push;
    var px = 60 * (1 - ease(span(pp, 0.42, 0.82)));
    var cx = 100 - 46 * ease(span(cp, 0.16, 0.66));
    var bx = small.matches ? 0 : 54 * (1 - ease(bq));
    var inHero = ys < S.paint.top, inPaint = !inHero && ys < S.wash.top, inWash = !inHero && !inPaint && ys < S.cabin.top;

    show([wall, camA, splits.hero[0]], inHero); show([$c.lamp], !inHero && inPaint); show([$c.wash], inWash);
    // One photograph at a time, so two uploads never share a frame.
    show([splits.cabin[0]], !cab && ys >= S.cabin.top - vh * 1.4 && ys < S.work.top + vh);
    show([cabA], !cab && ys >= S.cabin.top - vh * 0.7 && ys < S.work.top + vh);

    /* 1. The camera walks into the paint until the car is all there is. */
    if (inHero) {
      var z = reduce ? 1 : Math.pow(small.matches ? 4.6 : 4.2, push) * (1 + 0.03 * ease(span(hp, 0, 0.42)));
      split('hero', hx / 100 * vw);
      move(camA, mx * -13, my * -7, z); move(camB, mx * -13, my * -7, z);
      move(wall, mx * -4, my * -2, reduce ? 1.03 : 1.03 + 0.5 * push);
      move(type, mx * 5 - vw * 0.09 * push, my * 3, reduce ? 1 : 1 + 0.35 * push);
      fade(type, 1 - span(hp, 0.4, 0.58));
      fade(lights, dark);
    }
    /* Scenes change in the dark, so no page edge is ever seen moving. */
    fade(S.paint.stage, inHero ? 0 : 1); fade(S.wash.stage, inHero || inPaint ? 0 : 1); // The cabin is painted, invisibly, one screen early so its photographs are already on the GPU.
    fade(S.cabin.stage, ys < S.cabin.top ? (ys > S.cabin.top - vh ? 0.004 : 0) : 1);

    if (inPaint && lamp) { fade(lamp.cv, span(pp, 0, 0.05) * (1 - span(pp, 0.95, 0.998))); busy = lamp.draw(pp, px, dt) || busy; }
    if (inWash) {
      var st = span(wp, 0.03, 0.93) * 5;
      if (wash) { fade(wash.cv, span(wp, 0, 0.05) * (1 - span(wp, 0.95, 0.998))); busy = wash.draw(st, dt) || busy; }
      var n = Math.min(4, Math.floor(st));
      washStep(n);
    }
    if (ys > S.cabin.top - vh && ys < S.work.top + vh) {
      // Four stops, one sweep of the tape at each. Without WebGL the photographs do one long sweep instead.
      var cs = span(cp, 0.1, 0.92) * 4, ci = Math.min(3, Math.floor(cs)), cf = cs - ci;
      cabStep(ci);
      if (cab) {
        cx = ci < 3 ? mix(104, -5, ease(span(cf, 0.24, 0.9))) : 104;
        if (ys >= S.cabin.top - 1) busy = cab.draw(cs, cx, now, dt) || busy;
      } else {
        split('cabin', cx / 100 * vw);
        var cz = reduce ? 1.02 : 1.16 - 0.13 * ease(cp);
        move(cabA, mx * -10, my * -6, cz); move(cabB, mx * -10, my * -6, cz);
      }
      fade(cabDark, 1 - span(cp, 0, 0.07)); fade(cabScrim, span(cp, 0.01, 0.07));
    }
    if (ys > S.book.top - vh * 1.5) split('book', bx / 100 * vw, -1);

    /* 2. The tape. */
    var mid = ys + vh * 0.5, x, o = 1, end = mid >= S.book.top;
    if (inHero) { x = hx; o = 1 - 0.72 * dark; }
    else if (inPaint) { x = px; o = (0.28 + 0.72 * span(pp, 0.1, 0.18)) * clamp(px / 4); }
    else if (inWash) { x = 100; o = 0; }
    else if (mid < S.work.top) {
      x = cx; o = small.matches ? clamp((100 - cx) / 4) : clamp((55 - cx) / 4);
      if (cab && cp > 0.93) { x = 54; o = small.matches ? 0 : span(cp, 0.96, 1); }
    }
    else if (!end) x = 54;
    else x = bx;
    // How much of the screen a pinned scene owns. The button (and on phones the
    // tape) steps back while ordinary reading text is passing under it.
    var own = 0;
    [S.hero, S.paint, S.wash, S.cabin].forEach(function (s) { own = Math.max(own, Math.min(s.top + s.h, ys + vh) - Math.max(s.top, ys)); });
    own /= vh;
    if (small.matches) o = end || mid >= S.work.top ? 0 : o * clamp((own - 0.93) / 0.06);
    move(line, x / 100 * vw - (end ? 40 * ease(bq) : 0), 0); fade(line, o);
    if (small.matches) move(tape, 0, ys >= S.cabin.top && mid < S.work.top ? -lift : inHero ? vh * 0.36 * (1 - ease(span(hp, 0.44, 0.66))) : 0);
    if (!small.matches) move(ride, Math.min(Math.max((inWash || (ys >= S.cabin.top && mid < S.work.top) ? 100 : x) / 100 * vw, 130), vw - 130) - ride._w / 2, 0);
    ride.classList.toggle('off', (small.matches ? own < 0.985 : own < 0.73) || end);

    var sig = [Math.round(x), Math.round(hp * 40), Math.round(wp * 60), Math.round(cp * 40), lamp ? lamp.sig : ''].join('|');
    if (sig !== state) { state = sig; line.setAttribute('data-sc-verify-state', sig); }
    if (ys !== y || busy) kick();
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  /* ------------------------------------------------------- shader tools -- */
  var VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var HASH = 'float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\n';
  function context(id) {
    var cv = $(id), gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    return { cv: cv, gl: gl, ext: gl.getExtension('KHR_parallel_shader_compile') };
  }
  function program(g, fs) {
    var gl = g.gl, pr = gl.createProgram();
    [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, 'precision highp float;\n' + fs]].forEach(function (d) {
      var s = gl.createShader(d[0]); gl.shaderSource(s, d[1]); gl.compileShader(s); gl.attachShader(pr, s);
    });
    gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr); return pr;
  }
  // Waits for the driver's background compile, so a shader never stalls a scroll.
  function ready(g, list, done) {
    (function poll() {
      if (g.ext && !list.every(function (p) { return g.gl.getProgramParameter(p, g.ext.COMPLETION_STATUS_KHR); })) return setTimeout(poll, 30);
      if (!list.every(function (p) { return g.gl.getProgramParameter(p, g.gl.LINK_STATUS); })) { console.warn(list.map(function (p) { return g.gl.getProgramInfoLog(p); }).join(' ')); return; }
      done(list.map(function (p) {
        var u = { p: p }, n = g.gl.getProgramParameter(p, g.gl.ACTIVE_UNIFORMS);
        for (var i = 0; i < n; i++) { var nm = g.gl.getActiveUniform(p, i).name; u[nm] = g.gl.getUniformLocation(p, nm); }
        return u;
      }));
    })();
  }
  // Steps resolution down when a run of drawn frames is slow. Never steps back up mid-visit.
  function governor(apply) {
    var sum = 0, n = 0;
    return function (dt) {
      if (dt > 45 && !n) return;
      sum += dt; if (++n < 14) return;
      if (sum / n > 21) apply(); sum = n = 0;
    };
  }

  /* ------------------------------------------ signature: inspection lamp --
     Each hairline scratch glints only where it runs square to the direction
     of the lamp, which is why real swirl marks appear as rings around it.
     The scratches are drawn once into textures (strength + angle); each frame
     only relights them. */
  var BAKE = HASH + [
    'uniform vec3 A,B;uniform float K,H;',
    'vec2 scr(vec2 p,float s,float seed){vec2 g=p/s,id=floor(g),f=fract(g),b=vec2(0.);',
    ' for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 o=vec2(float(i),float(j)),c=id+o+seed;',
    '  float r=h(c),t=h(c+7.7)*3.14159;vec2 d=vec2(cos(t),sin(t)),q=f-o-vec2(h(c+3.1),h(c+5.3));',
    '  float u=dot(q,d),v=dot(q,vec2(-d.y,d.x))+(r-.5)*.5*u*u,w=(.42+.42*r)/s;',
    '  float m=smoothstep(w*1.7,w*.3,abs(v))*smoothstep(.95,.35,abs(u))*(.35+.65*r);',
    '  if(m>b.x)b=vec2(m,t/3.14159);}return b;}',
    'void main(){vec2 p=vec2(gl_FragCoord.x,H-gl_FragCoord.y)/K;gl_FragColor=vec4(scr(p+A.z,A.x,A.y),scr(p+B.z,B.x,B.y));}'
  ].join('\n');
  var LAMP = HASH + [
    'uniform vec2 R,L;uniform float D,O,K;uniform sampler2D T0,T1,T2;',
    'float g(vec2 t,vec2 l){float a=t.y*3.14159;float k=max(0.,1.-abs(cos(a)*l.x+sin(a)*l.y));k*=k;float k2=k*k;return t.x*k2*k2*k*sqrt(max(k,0.));}',
    'void main(){',
    '  vec2 p=vec2(gl_FragCoord.x,R.y*K-gl_FragCoord.y)/K,uv=gl_FragCoord.xy/(R*K);',
    '  float r=distance(p,L),u=max(min(R.x,R.y)/900.,.55);',
    '  float dirty=smoothstep(1.,-1.,p.x-D);',
    '  vec3 col=mix(vec3(.022,.029,.035),vec3(.012,.014,.017),p.y/R.y),cool=vec3(.89,.95,1.);',
    '  float wide=exp(-r/(260.*u)),near=exp(-r/(80.*u));',
    '  float disc=smoothstep(27.*u,25.*u,r),ring=smoothstep(2.4,0.,abs(r-33.*u));',
    '  vec3 fin=cool*(disc*.95+ring*.22+near*.20+wide*.055);',
    '  vec3 dul=vec3(.95,.95,.92)*(smoothstep(46.*u,8.*u,r)*.8+near*.30+wide*.13);',
    '  if(dirty>0.&&wide>.004){vec2 l=normalize(L-p+.01);vec4 a=texture2D(T0,uv),b=texture2D(T1,uv),c=texture2D(T2,uv);',
    '    float s=g(a.xy,l)*.8+g(a.zw,l)*.8+g(b.xy,l)+g(b.zw,l)+g(c.xy,l);dul+=vec3(1.,.985,.95)*s*(wide*1.15+near*.4);}',
    '  col+=mix(fin,dul,dirty)*O;',
    '  float q=p.x/R.x,cy=R.y*(.60-.17*q-.10*q*q),d1=p.y-cy,d2=p.y-cy+R.y*(.30+.05*q);',
    '  float fd=smoothstep(-.1,.5,q)*smoothstep(1.25,.7,q);',
    '  float crisp=smoothstep(-R.y*.05,-R.y*.047,d2)*exp(-max(d2+R.y*.05,0.)/(R.y*.055))*.16+smoothstep(1.6,0.,abs(d1))*.17+exp(-max(d1,0.)/(R.y*.10))*step(0.,d1)*.045;',
    '  float haze=exp(-abs(d2)/(R.y*.10))*.05+exp(-abs(d1)/(R.y*.05))*.035;',
    '  col+=cool*mix(crisp*fd,haze,dirty)*(.35+.65*O);',
    '  float fl=h(floor(gl_FragCoord.xy)+.37);col+=cool*step(.985,fl)*wide*.13*O;',
    '  col+=(fl-.5)*.012;gl_FragColor=vec4(col,1.);}'
  ].join('\n');

  function makeLamp() {
    var g = context('lamp'), stage = $('paintStage'); if (!g) return;
    var gl = g.gl, cv = g.cv, bake = program(g, BAKE), show = program(g, LAMP);
    ready(g, [bake, show], function (U) {
      var B = U[0], P = U[1], W, H, K = Math.min(devicePixelRatio || 1, small.matches ? 2 : 1.5);
      var tex = [0, 1, 2].map(function () { return gl.createTexture(); }), fb = gl.createFramebuffer();
      var lx = null, ly, vx = 0, vy = 0, hand = null, lost = false, last = '';
      cv.addEventListener('webglcontextlost', function () { lost = true; root.classList.remove('gl'); cv.style.display = 'none'; });
      function point(e) { var r = stage.getBoundingClientRect(); hand = [e.clientX - r.left, e.clientY - r.top]; kick(); }
      stage.addEventListener('pointermove', point, { passive: true });
      stage.addEventListener('pointerdown', point, { passive: true });
      stage.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { hand = null; kick(); } });
      var slow = governor(function () { if (K > 0.8) { K = Math.max(0.75, K * 0.8); me.size(); } });
      var me = {
        cv: cv, sig: '',
        size: function () {
          if (lost) return;
          W = stage.clientWidth; H = stage.clientHeight; cv.width = Math.round(W * K); cv.height = Math.round(H * K);
          gl.viewport(0, 0, cv.width, cv.height); gl.useProgram(B.p); gl.uniform1f(B.K, K); gl.uniform1f(B.H, cv.height);
          gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
          [[15, 1, 0, 19, 71, 5], [26, 17, 0, 36, 31, 9], [58, 53, 0, 58, 53, 0]].forEach(function (s, i) {
            gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cv.width, cv.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
            [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (f) { gl.texParameteri(gl.TEXTURE_2D, f, gl.NEAREST); });
            [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (f) { gl.texParameteri(gl.TEXTURE_2D, f, gl.CLAMP_TO_EDGE); });
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex[i], 0);
            gl.uniform3f(B.A, s[0], s[1], s[2]); gl.uniform3f(B.B, s[3], s[4], s[5]); gl.drawArrays(gl.TRIANGLES, 0, 3);
          });
          gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(P.p);
          gl.uniform1i(P.T0, 0); gl.uniform1i(P.T1, 1); gl.uniform1i(P.T2, 2); last = '';
        },
        draw: function (p, x, dt) {
          if (lost) return false;
          // Unattended, the lamp drifts across the panel with the scroll.
          var t = ease(p), tx = hand ? hand[0] : W * (small.matches ? 0.34 + 0.3 * t : 0.3 + 0.32 * t),
              ty = hand ? hand[1] : H * (0.36 - 0.05 * Math.sin(t * 6.28));
          if (lx === null || reduce) { lx = tx; ly = ty; }
          // A critically damped spring: the lamp has weight, and never overshoots.
          var w = 0.014, n = Math.max(1, Math.ceil(dt / 8)), d = dt / n;
          for (var i = 0; i < n; i++) { vx += (w * w * (tx - lx) - 2 * w * vx) * d; vy += (w * w * (ty - ly) - 2 * w * vy) * d; lx += vx * d; ly += vy * d; }
          var on = ease(span(p, 0.12, 0.2)), key = [lx.toFixed(1), ly.toFixed(1), x.toFixed(2), on.toFixed(3)].join();
          if (key !== last) {
            last = key; slow(dt);
            gl.uniform2f(P.R, W, cv.height / K); gl.uniform2f(P.L, lx, ly); gl.uniform1f(P.D, x / 100 * W); gl.uniform1f(P.O, on); gl.uniform1f(P.K, K);
            gl.drawArrays(gl.TRIANGLES, 0, 3); me.sig = Math.round(lx / 8) + ',' + Math.round(on * 10);
          }
          return Math.abs(tx - lx) + Math.abs(ty - ly) > 0.4;
        }
      };
      root.classList.add('gl'); lamp = me; me.size(); me.draw(0.3, 60, 16); gl.flush(); last = ''; lx = null; vx = vy = 0; kick();
    });
  }

  /* --------------------------------------------------------- the wash -----
     One panel, five steps, scrubbed by the scroll: salt, rinse, foam, clay,
     dry, polish. Noise comes from one small texture so phones can afford it. */
  var WASH = HASH + [
    'uniform vec2 R;uniform float K,S,F;uniform sampler2D N;',
    'float n(vec2 p){return texture2D(N,p/128.).r;}',
    'float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return n(i+f+.5);}',
    'float fs(vec2 p){return ns(p)*.55+ns(p*2.1+5.)*.28+ns(p*4.3+9.)*.17;}',
    'float fb(vec2 p){return n(p)*.52+n(p*2.03+7.)*.27+n(p*4.1+3.)*.14+n(p*8.3)*.07;}',
    // the light a glossy side panel reflects; w is how blurred the finish makes it
    'float band(vec2 q,float w){float y=q.y-(.36-.10*q.x-.07*q.x*q.x);',
    ' float a=smoothstep(-.17-w,-.17+w,y)*smoothstep(.0+w,.0-w,y);float b=smoothstep(.30-w,.30+w*.6,y)*exp(-max(y-.30,0.)*7.);',
    ' return a*(.45+.55*smoothstep(-.17,.0,y))+b*.26;}',
    'vec4 drop(vec2 p,float s,float seed){vec2 g=p/s,id=floor(g),f=fract(g)-.5;float r=h(id+seed);',
    ' vec2 o=(vec2(h(id+seed+3.1),h(id+seed+9.2))-.5)*.5;f-=o;f.y*=.92;float rad=.10+.27*r*r;float d=length(f)/rad;',
    ' return vec4(f/rad,smoothstep(1.,.86,d)*step(.34,r),d);}',
    // nearest bubble centre: xy points from it, z is the distance
    'vec3 cell(vec2 p,float s){vec2 g=floor(p),f=fract(p);vec3 b=vec3(0.,0.,9.);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 o=vec2(float(i),float(j)),v=f-o-vec2(h(g+o+s),h(g+o+s+3.7));float d=length(v);if(d<b.z)b=vec3(v,d);}return b;}',
    'void main(){',
    '  vec2 p=vec2(gl_FragCoord.x,R.y*K-gl_FragCoord.y)/K,q=p/R;float a=R.x/R.y;vec2 m=p/min(R.x,R.y)*F;',
    '  float s0=clamp(S,0.,1.),s1=clamp(S-1.,0.,1.),s2=clamp(S-2.,0.,1.),s3=clamp(S-3.,0.,1.),s4=clamp(S-4.,0.,1.);',
    '  float wob=(ns(vec2(m.x*5.,2.))-.5)*.30+(ns(vec2(m.x*17.,9.))-.5)*.13+(ns(vec2(m.x*44.,21.))-.5)*.03;',
    '  float f0=mix(-.25,1.25,s0)+wob-q.y;float rin=smoothstep(0.,.025,f0);',
    '  float f1=mix(-.3,1.45,min(s1/.5,1.))+wob*1.3-q.y;float soap=smoothstep(0.,.16,f1);',
    '  float f2=mix(-.3,1.3,clamp((s1-.55)/.45,0.,1.))+wob*1.2-q.y;float off=smoothstep(0.,.05,f2);',
    '  float fc=mix(-.15,1.15,s2)-q.x+(n(vec2(m.y*20.,4.))-.5)*.05;float clay=smoothstep(0.,.02,fc);',
    '  float fd=mix(-.15,1.15,s3)-(1.-q.x)+(q.y-.5)*.16;float dry=smoothstep(0.,.012,fd);',
    '  float fp=mix(-.2,1.2,s4)-q.x+(q.y-.5)*-.2;float pol=smoothstep(0.,.16,fp);',
    '  float w=mix(.11,.004,pol);float lit=band(q,w);vec3 cool=vec3(.86,.94,1.);',
    '  vec3 col=mix(vec3(.020,.026,.032),vec3(.008,.010,.013),q.y)+cool*lit*mix(.30,.62,pol)+vec3(.022,.024,.026)*(1.-pol);',
    // salt: a dried film with streaks, and grit sitting on top of it
    '  float film=smoothstep(.30,.72,fb(m*7.)*.62+n(vec2(m.x*34.,m.y*3.))*.38);float grit=smoothstep(.62,.84,ns(m*210.))*smoothstep(.35,.6,fb(m*13.+4.));',
    '  float sal=(film*.62+.10)*mix(1.,.42,rin)*(1.-soap)+grit*.75*(1.-rin);sal*=1.-off;',
    '  col=mix(col,vec3(.55,.53,.48)*(.24+lit*.9),clamp(sal,0.,.92));',
    // bonded specks only clay will lift
    '  vec2 cg=m*40.,ci=floor(cg);float ch=h(ci+5.);float sp=smoothstep(.17,.07,length(fract(cg)-.5+(vec2(h(ci),h(ci+2.))-.5)*.6)-.09*h(ci+6.))*step(.80,ch)*(1.-clay);',
    '  sp*=1.-soap*(1.-off);',
    // water, until it is dried off
    '  float wet=rin*(1.-dry)*(1.-soap*(1.-off));',
    '  if(wet>.01){vec4 A=drop(m*100.,3.1,1.),B=drop(m*100.+9.,6.4,7.);vec4 d=B.z>.01?B:A;float e=max(A.z,B.z)*wet;',
    '    float li=band(q+vec2(-d.x*.05,-d.y*.16),.02);vec3 dc=vec3(.012,.016,.02)+cool*(li*.75+pow(max(0.,dot(normalize(vec3(d.xy,.75)),normalize(vec3(-.45,-.62,.75)))),34.)*1.1+smoothstep(.55,1.,d.w)*max(d.y,0.)*.16);',
    '    col=mix(col,dc,e*.94);}',
    '  col=mix(col,vec3(.50,.27,.12)*(.30+lit*1.1),sp*.85*rin);col+=cool*exp(-abs(fc)*60.)*.10*step(.001,s2)*step(s2,.999);',
    '  col+=cool*((exp(-max(f0,0.)*26.)*step(0.,f0)*.20)*step(.001,s0)*step(s0,.999)+(exp(-max(f2,0.)*26.)*step(0.,f2)*.16)*step(.56,s1)*step(s1,.999));',
    // foam: two sizes of bubble, thick at the top of the slide
    '  float co=soap*(1.-off);if(co>.01){vec2 fm=m+vec2(0.,-s1*.10),lq=fm*vec2(6.,4.4);vec3 B=cell(fm*44.,3.),C=cell(fm*120.,8.);',
    '    float run=ns(vec2(m.x*19.+ns(m*6.)*1.4,fm.y*2.2-s1*1.5)),lump=(fs(lq)-fs(lq+vec2(.22,.34)))*1.5;',
    '    float th=co*1.35-.42*smoothstep(.55,.95,run)-.10*B.z;',
    '    float sh=.74+lump+.10*smoothstep(.2,.55,C.z)-.07*smoothstep(.30,.08,C.z)+.16*smoothstep(.13,.03,length(C.xy+vec2(.12,.16)))+.10*smoothstep(.30,.48,B.z)*smoothstep(.62,.5,B.z);',
    '    vec3 fo=mix(vec3(.30,.36,.41),vec3(.93,.97,1.),clamp(sh,0.,1.))*(.46+.46*smoothstep(1.2,.0,q.y));col=mix(col,fo,smoothstep(.02,.62,th)*.97);}',
    '  col+=cool*exp(-abs(fd)*90.)*.10*step(.001,s3)*step(s3,.999)+cool*exp(-abs(fp-.08)*14.)*.05*step(.001,s4)*step(s4,.999);',
    '  col+=(h(gl_FragCoord.xy*.73)-.5)*.012;gl_FragColor=vec4(col,1.);}'
  ].join('\n');

  function makeWash() {
    var g = context('washCanvas'), stage = $('washStage'); if (!g) return;
    var gl = g.gl, cv = g.cv;
    ready(g, [program(g, WASH)], function (U) {
      var P = U[0], W, H, K = Math.min(devicePixelRatio || 1, small.matches ? 2 : 1.25), last = '', lost = false;
      cv.addEventListener('webglcontextlost', function () { lost = true; cv.style.display = 'none'; });
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); noise(gl);
      [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (f) { gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR); });
      gl.useProgram(P.p); gl.uniform1i(P.N, 0);
      var slow = governor(function () { if (K > 0.75) { K = Math.max(0.6, K * 0.8); me.size(); } });
      var me = {
        cv: cv,
        size: function () { W = stage.clientWidth; H = stage.clientHeight; cv.width = Math.round(W * K); cv.height = Math.round(H * K); gl.viewport(0, 0, cv.width, cv.height); last = ''; },
        draw: function (st, dt) {
          var key = st.toFixed(4); if (lost || key === last) return false; last = key; slow(dt);
          gl.uniform2f(P.R, W, cv.height / K); gl.uniform1f(P.K, K); gl.uniform1f(P.S, st); gl.uniform1f(P.F, small.matches ? 0.62 : 1);
          gl.drawArrays(gl.TRIANGLES, 0, 3); return false;
        }
      };
      // One unseen draw makes the driver finish its work now, not on arrival.
      root.classList.add('wgl'); wash = me; me.size(); me.draw(1.4, 16); gl.flush(); last = ''; kick();
    });
  }

  /* ------------------------------------------------------- the interior --
     The two cabin photographs live on the GPU as textures. The camera walks to
     each area and only that area is cleaned as the tape crosses it: floor,
     dash, then seat and console. Dust, wet sheen, steam and mist are drawn. */
  var CABIN = HASH + [
    'uniform vec2 R,C,V,Q;uniform float K,X,I,F,T,U;uniform sampler2D D,G,N;',
    'float n(vec2 p){return texture2D(N,p/128.).r;}',
    'float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return n(i+f+.5);}',
    'float fs(vec2 p){return ns(p)*.5+ns(p*2.03+5.)*.27+ns(p*4.1+9.)*.15+ns(p*8.2+3.)*.08;}',
    'void main(){vec2 p=vec2(gl_FragCoord.x,R.y*K-gl_FragCoord.y)/K,uv=C+(p-vec2(R.x*.5,U*.5))*V,w=vec2(Q.x+uv.x*Q.y,uv.y);',
    '  vec3 a=texture2D(D,uv).rgb,b=texture2D(G,uv).rgb;float d=p.x-X,left=smoothstep(1.,-1.,d);',
    '  float fl=max(smoothstep(.60,.68,w.y)*smoothstep(.535,.575,w.x),max(smoothstep(.90,.94,w.y),smoothstep(.22,.17,w.x)));',
    '  float da=(1.-fl)*smoothstep(.585,.625,w.x)*smoothstep(.66,.60,w.y),se=(1.-fl)*(1.-da);',
    '  float dirt=fl*(I<.5?left:0.)+da*(I<.5?1.:I<1.5?left:0.)+se*(I<1.5?1.:I<2.5?left:0.);',
    '  vec3 col=mix(b,a,dirt);float u=min(R.x,R.y)/900.;',
    // vacuum: grit lifts and streams into the line
    '  if(I<.5&&d<0.){float e=-d/(300.*u);for(int k=0;k<2;k++){float kk=float(k),row=(p.y+(fs(vec2(d*.012,p.y*.02+kk*9.))-.5)*34.*u)/((4.2+kk*3.4)*u),ri=floor(row);',
    '    float s=log(1.-d/(30.*u))*(3.2+2.4*h(vec2(ri,kk)))+X*.035+h(vec2(ri,kk+4.))*31.,si=floor(s),r=h(vec2(si,ri+kk*57.));vec2 f=vec2(fract(s),fract(row))-.5;',
    '    float ln=.10+.34*h(vec2(ri,si+3.));col+=vec3(.80,.72,.60)*step(.87,r)*smoothstep(.34,.08,abs(f.y))*smoothstep(ln,ln*.3,abs(f.x))*smoothstep(1.,.05,e)*(.25+.6*h(vec2(si+9.,ri)))*fl*F;}}',
    // wipe: the cloth leaves the surface damp, and it flashes off behind it
    '  if(I>.5&&I<1.5&&d>0.){float e=exp(-d/(210.*u)),s=.55+.9*fs(vec2(d*.006,p.y*.05/u));float l=dot(b,vec3(.33));col+=vec3(.80,.92,1.)*(l*1.0*s+.035*s)*e*da*F;}',
    // steam: hugs the line, climbs and thins out
    '  if(I>1.5&&I<2.5&&F>0.){vec2 q=p/(230.*u);q.x+=(fs(q*.8+vec2(0.,T*.10))-.5)*1.1;float m=fs(vec2(q.x*1.15,q.y*.75+T*.34+X*.004));',
    '    float e=exp(-abs(d+30.*u)/(210.*u))+.28*exp(-abs(d)/(520.*u));float s=smoothstep(.36,.80,m)*e*smoothstep(1.05,.55,p.y/U)*F;',
    '    col=mix(col,vec3(.80,.86,.90),clamp(s*1.1,0.,.88));}',
    // disinfect: a fine spray drifts down over the touch points and settles
    '  if(I>2.5&&F>0.){float cl=smoothstep(.40,.85,fs(p/(300.*u)+vec2(T*.05,-T*.12)))*.46;vec2 g=vec2(p.x+sin(p.y*.02+T)*5.,p.y-T*46.*u)/(7.*u),id=floor(g),f=fract(g)-.5;',
    '    float r=h(id),k=smoothstep(.16*r+.05,.0,length(f-(vec2(h(id+3.),h(id+7.))-.5)*.6))*step(.62,r);',
    '    vec2 g2=vec2(p.x-sin(p.y*.015)*4.,p.y-T*78.*u)/(23.*u),i2=floor(g2);float r2=h(i2+11.);k+=smoothstep(.10,.0,length(fract(g2)-.5-(vec2(r2,h(i2+2.))-.5)*.6))*step(.7,r2)*1.2;',
    '    col=mix(col,vec3(.78,.86,.92),(cl+k*.30)*F*smoothstep(1.,.5,p.x/R.x+.1));}',
    // on phones the photograph ends above the words
    '  if(U<R.y-1.)col=mix(vec3(.027,.035,.043),col,smoothstep(1.,.86,p.y/U)*smoothstep(1.,.95,uv.y));',
    '  gl_FragColor=vec4(col+(h(gl_FragCoord.xy*.71)-.5)*.010,1.);}'
  ].join('\n');

  function noise(gl) {
    var px = new Uint8Array(128 * 128 * 4), s = 11; for (var i = 0; i < px.length; i++) { s = s * 16807 % 2147483647; px[i] = s >> 8 & 255; }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 128, 128, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
  }
  function makeCab() {
    var pics = [cabB.querySelector('img'), cabA.querySelector('img')], g = context('cabCanvas'), stage = S.cabin.stage; if (!g || !window.createImageBitmap) return;
    var gl = g.gl, cv = g.cv, maps = [];
    function bind(i, repeat) {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (f) { gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR); });
      if (!repeat) [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (f) { gl.texParameteri(gl.TEXTURE_2D, f, gl.CLAMP_TO_EDGE); });
    }
    // Decoded off the main thread, then uploaded one per idle moment.
    function feed(i) {
      if (i === 2) return begin();
      var im = pics[i]; im.loading = 'eager';
      (im.decode ? im.decode() : Promise.resolve()).then(function () { return createImageBitmap(im); }).then(function (bmp) {
        idle(function () { bind(i); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, bmp); maps[i] = [bmp.width, bmp.height]; bmp.close(); feed(i + 1); });
      }).catch(function () {});
    }
    var prog = program(g, CABIN); feed(0);
    function begin() { ready(g, [prog], function (U) {
      var P = U[0], W, H, box, iw = maps[1][0], ih = maps[1][1], K = Math.min(devicePixelRatio || 1, small.matches ? 2.5 : 1.5), last = '', lost = false, views, t0 = 0, tall = iw / ih < 1.3;
      cv.addEventListener('webglcontextlost', function () { lost = true; cab = null; root.classList.remove('cgl'); kick(); });
      bind(2, true); noise(gl); gl.useProgram(P.p); gl.uniform1i(P.D, 0); gl.uniform1i(P.G, 1); gl.uniform1i(P.N, 2);
      // The phone photograph is a crop of the wide one; areas are given in wide coordinates.
      var qx = tall ? 670 / 2720 : 0, qw = tall ? 1500 / 2720 : 1;
      var slow = governor(function () { if (K > 0.8) { K = Math.max(0.75, K * 0.8); me.size(); } });
      // centre and zoom that put a point of the photograph at a point of the screen
      function view(x, y, z, ax, ay, under) {
        var s = Math.max(W / iw, box / ih) * z, vx = W / (iw * s), vy = box / (ih * s), lim = function (c, v) { return Math.min(Math.max(c, v / 2), 1 - v / 2); };
        return [lim((x - qx) / qw + (0.5 - ax) * vx, vx), under ? y + (0.5 - ay) * vy : lim(y + (0.5 - ay) * vy, vy), Math.log(z)];
      }
      var me = {
        size: function () {
          if (lost) return;
          W = stage.clientWidth; H = stage.clientHeight; box = small.matches ? H * 0.64 : H;
          cv.width = Math.round(W * K); cv.height = Math.round(H * K); gl.viewport(0, 0, cv.width, cv.height); last = '';
          var p = small.matches, ax = p ? 0.5 : 0.30, ay = p ? 0.46 : 0.52;
          views = [view(.5, .5, 1.03, .5, .5), view(p ? .70 : .685, p ? .80 : .84, p ? 1.65 : 1.95, ax, ay, p), view(.72, .40, p ? 1.45 : 2, ax, ay), view(.49, .66, p ? 1.3 : 1.75, ax, ay), view(.585, .40, p ? 1.75 : 2.3, ax, ay), view(.5, .5, 1.03, .5, .5)];
        },
        draw: function (cs, x, now, dt) {
          if (lost) return false;
          var i = Math.min(3, Math.floor(cs)), f = cs - i, a = views[i], b = views[i + 1], t = ease(span(f, 0, 0.32));
          if (i === 3 && f > 0.72) { a = b; b = views[5]; t = ease(span(f, 0.72, 1)); }
          if (reduce) t = t < .5 ? 0 : 1;
          var z = Math.exp(mix(a[2], b[2], t)), s = Math.max(W / iw, box / ih) * z, live = !reduce && (i === 2 || (i === 3 && f < 0.86));
          var fx = i === 3 ? span(f, 0.1, 0.3) * (1 - span(f, 0.6, 0.86)) : span(f, 0.24, 0.36) * (1 - span(f, 0.84, 0.97));
          var key = [cs.toFixed(4), x.toFixed(2), mx.toFixed(3), my.toFixed(3)].join(); if (!live && key === last) return false; last = key; slow(dt);
          if (!t0) t0 = now;
          gl.uniform2f(P.R, W, cv.height / K); gl.uniform2f(P.C, mix(a[0], b[0], t) + mx * .004, mix(a[1], b[1], t) + my * .003); gl.uniform2f(P.V, 1 / (iw * s), 1 / (ih * s)); gl.uniform2f(P.Q, qx, qw);
          gl.uniform1f(P.K, K); gl.uniform1f(P.X, x / 100 * W); gl.uniform1f(P.I, i); gl.uniform1f(P.F, fx); gl.uniform1f(P.T, reduce ? 3 : (now - t0) / 1000 % 600); gl.uniform1f(P.U, box);
          gl.drawArrays(gl.TRIANGLES, 0, 3); return live;
        }
      };
      me.size(); root.classList.add('cgl'); me.draw(2.5, 50, performance.now(), 16); gl.flush(); last = ''; cab = me; kick();
    }); }
  }

  /* The 3D scenes start three screens down. They are prepared at the first sign of
     life (scroll, touch, key, pointer), so loading stays light and a bounce costs nothing. */
  var ric = window.requestIdleCallback, idle = function (f) { if (ric) ric(f, { timeout: 500 }); else setTimeout(f, 60); }, woke = false;
  // Nearest scene first, one at a time, with a gap so scrolling never waits for two.
  function warm() { idle(function () { makeLamp(); setTimeout(function () { idle(function () { makeWash(); setTimeout(function () { idle(makeCab); }, 250); }); }, 250); }); }
  var signs = ['scroll', 'pointermove', 'pointerdown', 'touchstart', 'keydown'];
  function wake() {
    if (woke) return; woke = true;
    signs.forEach(function (e) { removeEventListener(e, wake); });
    warm();
    var im = Array.prototype.slice.call(document.querySelectorAll('img[loading="lazy"]'));
    (function next() { var i = im.shift(); if (!i) return; i.loading = 'eager'; (i.decode ? i.decode() : Promise.resolve()).then(next, next); })();
  }
  signs.forEach(function (e) { addEventListener(e, wake, { passive: true }); });
  if (fine && !reduce) addEventListener('pointermove', function (e) { tmx = e.clientX / vw * 2 - 1; tmy = e.clientY / vh * 2 - 1; kick(); }, { passive: true });

  /* ------------------------------------------------------------ booking -- */
  var dial = function (n) { n = String(n).replace(/[^\d+]/g, ''); return /^\d{10}$/.test(n) ? '+1' + n : n; };
  var C = window.CONFIG || {}, form = $('form'), out = $('out'), picked = $('picked');
  var est = null;
  addEventListener('quizsize', measure);
  addEventListener('estimate', function (e) { est = e.detail; picked.hidden = false; picked.textContent = 'Your estimate: ' + est.text + ', ' + est.size.toLowerCase().replace('suv', 'SUV') + '. We’ll include the details with your request.'; });
  addEventListener('gobook', function (e) { if (lenis) lenis.scrollTo(e.detail, { duration: 1.6 }); else scrollTo({ top: e.detail, behavior: reduce ? 'instant' : 'smooth' }); });
  if (C.phone || C.email) {
    var d = $('direct'); d.hidden = false; d.append('Or reach us directly: ');
    [[C.phone, 'tel:' + dial(C.phone)], [C.email, 'mailto:' + C.email]].forEach(function (c, i) {
      if (!c[0]) return;
      if (i && C.phone) d.append(', ');
      var a = document.createElement('a'); a.href = c[1]; a.textContent = c[0]; d.append(a);
    });
  }
  function check(i) {
    var bad = !i.value.trim(), old = i.parentNode.querySelector('.err');
    if (old) old.remove();
    i.setAttribute('aria-invalid', bad); i.removeAttribute('aria-describedby');
    if (bad) {
      var e = document.createElement('p'); e.className = 'err'; e.id = i.id + '-err';
      e.textContent = { n: 'Add your name.', c: 'Add a phone number or email so we can reply.', v: 'Tell us which car it is.' }[i.id];
      i.after(e); i.setAttribute('aria-describedby', e.id);
    }
    return !bad;
  }
  form.addEventListener('input', function (e) { if (out.firstChild) { out.textContent = ''; form.parentNode.classList.remove('ready'); } if (e.target.getAttribute('aria-invalid') === 'true') check(e.target); });
  form.addEventListener('submit', function (e) {
    e.preventDefault(); out.textContent = '';
    var bad = Array.prototype.filter.call(form.querySelectorAll('input'), function (i) { return !check(i); });
    if (bad.length) { bad[0].focus(); return; }
    var msg = 'Name: ' + form.n.value + '\nContact: ' + form.c.value + '\nVehicle: ' + form.v.value + (est ? '\nEstimate: ' + est.text + ' (' + est.size + ')\n- ' + est.lines.join('\n- ') : '');
    if (C.email) {
      location.href = 'mailto:' + C.email + '?subject=' + encodeURIComponent('Detail request: ' + form.v.value) + '&body=' + encodeURIComponent(msg);
      out.textContent = 'Your mail app should open with the request filled in. Press send there to finish.';
      return;
    }
    if (C.phone) {
      var num = dial(C.phone), act = document.createElement('p'); act.className = 'reach';
      out.textContent = 'Your request is ready but not sent yet. Text it to us or call to pick a time.';
      [['Text my request', 'sms:' + num + '?&body=' + encodeURIComponent(msg), 'cta'], ['Call ' + C.phone, 'tel:' + num, '']].forEach(function (d) {
        var l = document.createElement('a'), t = document.createElement('span'); l.href = d[1]; l.className = d[2]; t.textContent = d[0]; l.append(t); act.append(l);
      });
      out.append(act); form.parentNode.classList.add('ready'); act.firstChild.focus({ preventScroll: true });
    } else out.textContent = 'Online booking is not connected yet, so nothing has been sent. ';
    var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Copy my request';
    b.onclick = function () {
      navigator.clipboard.writeText(msg).then(function () { b.textContent = 'Copied'; }, function () { b.textContent = 'Copying was blocked by the browser'; });
    };
    out.append(b);
  });

  /* -------------------------------------------------------------- start -- */
  measure();
  addEventListener('scroll', kick, { passive: true });
  // Phone address bars resize the window on every flick. The stages do not change, so neither do we.
  addEventListener('resize', function () { if (root.clientWidth !== vw || stage0.offsetHeight !== vh) measure(); });
  addEventListener('load', measure);
  if (document.fonts) document.fonts.ready.then(measure);
})();
