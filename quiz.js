/* Price quiz. Prices come from pricing/model.json (built from published local
   prices) and any figures you set in pricing/my-prices.json. Nothing is sent
   anywhere: the answers stay in the page until the visitor books. */
(function (G) {
  var SIZE = ['Car', 'Small SUV', 'Large SUV or pickup', 'Minivan'];
  var five = function (n) { return Math.round(n / 5) * 5; }, usd = function (n) { return '$' + n.toLocaleString('en-CA'); };
  var HOURS = { il: [1.5, 2.5], id: [2.5, 4], ex: [1.5, 2.5], fl: [1.5, 2.5], fd: [3.5, 5], p1: [3, 4], p2: [5, 8], hair: [.5, 1], odour: [1, 1], heavy: [1, 1.5] };

  function quote(M, a) {
    var lines = [], lo = 0, hi = 0, h = [0, 0], tips = [], tier = { p1: 'polish', p2: 'polish', c3: 'coat', c5: 'coat' };
    function add(key, name, extra) {
      var s = extra ? M.add[key] : M.services[key], k = extra ? 1 : M.size[tier[key] || 'clean'][a.size];
      lines.push([name, five(s.base * k)]); lo += s.lo * k; hi += s.hi * k;
      if (HOURS[key]) { h[0] += HOURS[key][0]; h[1] += HOURS[key][1]; }
    }
    var inn = a.scope !== 'out', out = a.scope !== 'in', deep = a.inside > 0, polish = out ? { swirls: 'p1', scratches: 'p2' }[a.paint] : null, coat = out && a.protect ? 'c' + a.protect : null;
    if (inn && out && !polish && !coat) add(deep ? 'fd' : 'fl', deep ? 'Deep interior clean, hand wash and wax' : 'Interior clean, hand wash and wax');
    else {
      if (inn) add(deep ? 'id' : 'il', deep ? 'Deep interior clean: vacuum, shampoo, steam, disinfect' : 'Interior clean: vacuum, wipe down, glass');
      if (polish) add(polish, polish === 'p1' ? 'Hand wash and one-step polish' : 'Hand wash and two-step polish');
      if (coat) add(coat, a.protect + '-year ceramic coating');
      if (out && !polish && !coat) add('ex', 'Hand wash and wax');
    }
    if (inn && a.inside === 2) add('heavy', 'Extra time for heavy stains', 1);
    if (inn && a.extras.indexOf('hair') >= 0) add('hair', 'Pet hair removal', 1);
    if (inn && a.extras.indexOf('odour') >= 0) add('odour', 'Odour treatment', 1);
    var total = lines.reduce(function (t, l) { return t + l[1]; }, 0);

    function other(change) { var b = {}; for (var k in a) b[k] = a[k]; for (k in change) b[k] = change[k]; return quote(M, b).total - total; }
    if (inn) tips.push(a.inside === 0 ? 'Your interior doesn’t need a shampoo. A vacuum and wipe down will do it.'
      : a.inside === 1 ? 'Stains and salt sit down in the fibres, so we shampoo and steam them out.'
      : 'Some old stains fade but don’t fully lift. We’ll tell you which ones when we see them.');
    if (a.paint === 'swirls' && out) tips.push('One polish is enough for fine swirls. You don’t need a two-step.');
    if (a.paint === 'scratches' && out) tips.push('Run a fingernail over the worst scratch. If it catches, polishing will soften it but not remove it.');
    if (a.paint === 'good' && out) tips.push('Your paint doesn’t need polishing, so we left it out.');
    if (a.paint === 'unsure' && out && !a._) tips.push('We’ll check the paint in good light first. If it needs a polish, that adds about ' + usd(other({ paint: 'swirls', _: 1 })) + ', and we’ll ask you before doing it.');
    if (coat) tips.push('Want to spend less? Choose wax instead and the price drops by ' + usd(-other({ protect: 0 })) + '.');
    if (!a._ && a.scope !== 'both') { var b = { scope: 'both', _: 1 }; if (!inn) { b.inside = 0; b.extras = []; } else { b.paint = 'good'; b.protect = 0; }
      var d = other(b); if (d > 0) tips.push((inn ? 'Adding a hand wash and wax outside is about ' : 'Adding a light interior clean is about ') + usd(d) + ' more.'); }
    var r = function (n) { n = Math.round(n * 2) / 2; return n % 1 ? (n - .5) + '½' : '' + n; };
    return { total: total, lo: five(lo), hi: five(hi), lines: lines, tips: tips, time: coat ? 'Plan to leave the car overnight. The coating needs time to cure.' : 'About ' + r(h[0]) + ' to ' + r(h[1]) + ' hours.' };
  }
  G.quote = quote; if (typeof document === 'undefined') return;

  var M = G.PRICES, box = document.getElementById('quiz'); if (!M || !box) return;
  var pc = function (i) { return Math.round((M.size.clean[i] - 1) * 100) + '%'; }, sv = M.services;
  var A = { extras: [] }, at = 0;
  var Q = [
    { k: 'size', q: 'What do you drive?', o: [[0, 'Car', 'Sedan, coupe, hatchback or wagon'], [1, 'Small SUV', 'Two rows, like a RAV4, CR-V or Model Y'], [2, 'Large SUV or pickup', 'Three rows, or any truck'], [3, 'Minivan', 'Like a Sienna or Odyssey']],
      why: 'Size sets how long the job takes. Around here a small SUV costs about ' + pc(1) + ' more than a car, and a three-row SUV or pickup about ' + pc(2) + ' more.' },
    { k: 'scope', q: 'What should we clean?', o: [['both', 'Inside and outside'], ['in', 'Inside only'], ['out', 'Outside only']],
      why: 'Doing both in one visit usually saves about ' + usd(five(sv.id.base + sv.ex.base - sv.fd.base)) + ' on a car, because we only set up once.' },
    { k: 'inside', q: 'How does the inside look?', on: function () { return A.scope !== 'out'; }, o: [[0, 'Dusty, with a few crumbs'], [1, 'Some stains or salt marks'], [2, 'Very dirty, with heavy stains']],
      why: 'Dust and crumbs vacuum out. Stains and road salt soak into the fibres, so they need shampoo and steam. That makes the biggest difference to an interior price.' },
    { k: 'extras', q: 'Any pet hair or smells?', many: 1, on: function () { return A.scope !== 'out'; }, o: [['hair', 'Pet hair'], ['odour', 'Smoke or a bad smell']],
      why: 'Pet hair weaves into carpet and has to be worked loose by hand. A smell needs its source cleaned first, or it comes back.' },
    { k: 'paint', q: 'How does the paint look?', on: function () { return A.scope !== 'in'; }, o: [['good', 'Smooth and shiny'], ['swirls', 'Fine swirls, or a bit hazy'], ['scratches', 'Scratches I can see, or faded'], ['unsure', 'I’m not sure']],
      why: 'Try this: shine your phone’s light on a dark panel. Fine lines circling the light are swirl marks. One polish removes most of them. Deeper scratches take two.' },
    { k: 'protect', q: 'How long should the protection last?', on: function () { return A.scope !== 'in'; }, o: [[0, 'A few months', 'Wax, included'], [3, 'About 3 years', 'Ceramic coating'], [5, 'About 5 years', 'Ceramic coating']],
      why: 'Wax is fine if you wash often or plan to sell soon. A ceramic coating costs more now but lasts for years. It also seals in whatever is under it, so swirls get polished out first.' }
  ];
  var live = function () { return Q.filter(function (q) { return !q.on || q.on(); }); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function put(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; }
  function face(o) { var s = el('span', 'opt__t', o[1]); var f = put(el('span', 'opt__f'), s); if (o[2]) f.appendChild(el('span', 'opt__s', o[2])); return f; }
  function back() { var b = el('button', 'quiz__back', 'Back'); b.type = 'button'; b.onclick = function () { at--; draw(1); }; return b; }

  function draw(moved) {
    var qs = live(), q = qs[at], main = el('div', 'quiz__main'), side = el('div', 'quiz__side'), head, bar = box.querySelector('.quiz__bar i');
    bar.style.transform = 'scaleX(' + (at / qs.length).toFixed(3) + ')';
    if (q) {
      head = el('h3', 'quiz__q', q.q); head.id = 'qh';
      var ul = el('ul', 'quiz__opts'); ul.setAttribute('aria-labelledby', 'qh');
      q.o.forEach(function (o) {
        var li = el('li'), c;
        if (q.many) { c = el('label', 'opt'); var i = el('input'); i.type = 'checkbox'; i.checked = A.extras.indexOf(o[0]) >= 0;
          i.onchange = function () { A.extras = A.extras.filter(function (x) { return x !== o[0]; }); if (i.checked) A.extras.push(o[0]); next.firstChild.textContent = A.extras.length ? 'Continue' : 'Neither'; }; put(c, i, face(o)); }
        else { c = put(el('button', 'opt' + (A[q.k] === o[0] ? ' on' : '')), face(o)); c.type = 'button';
          c.onclick = function () { if (box._busy) return; box._busy = 1; A[q.k] = o[0]; ul.querySelectorAll('.on').forEach(function (x) { x.classList.remove('on'); }); c.classList.add('on');
            setTimeout(function () { box._busy = 0; at++; draw(1); }, 260); }; }
        put(ul, put(li, c));
      });
      var nav = el('div', 'quiz__nav'), next;
      if (q.many) { next = put(el('button', 'cta quiz__next'), el('span', '', A.extras.length ? 'Continue' : 'Neither')); next.type = 'button'; next.onclick = function () { at++; draw(1); }; nav.appendChild(next); }
      if (at) nav.appendChild(back());
      put(main, el('p', 'quiz__n', 'Question ' + (at + 1) + ' of ' + qs.length), head, ul, nav);
      put(side, el('h4', '', 'Why we ask'), el('p', '', q.why));
    } else {
      var a = { size: A.size, scope: A.scope, inside: A.inside || 0, extras: A.scope === 'out' ? [] : A.extras, paint: A.scope === 'in' ? null : A.paint, protect: A.scope === 'in' ? 0 : A.protect }, r = quote(M, a);
      head = el('h3', 'quiz__q quiz__q--s', 'Your estimate'); var price = el('p', 'quiz__price', usd(r.total)); price.appendChild(el('span', '', 'before tax'));
      var go = put(el('a', 'cta'), el('span', '', 'Book this detail')); go.href = '#book';
      // On wide screens the form sits at the end of the closing scene, once the tape is off.
      go.onclick = function (e) { var b = document.getElementById('book').getBoundingClientRect(); if (innerWidth > 1100) { e.preventDefault(); e.stopPropagation(); G.dispatchEvent(new CustomEvent('gobook', { detail: b.bottom + scrollY - innerHeight })); } };
      put(main, head, price, r.total >= r.lo && r.total <= r.hi ? el('p', 'quiz__fair', 'Detailers around Milton usually charge ' + usd(r.lo) + ' to ' + usd(r.hi) + ' for this.') : null,
        el('p', 'quiz__firm', 'We confirm the final price when we see your car, before any work starts.'), put(el('div', 'quiz__nav'), go, back()));
      var dl = el('dl', 'quiz__lines'); r.lines.forEach(function (l) { put(dl, put(el('div'), el('dt', '', l[0]), el('dd', '', usd(l[1])))); });
      var tips = el('ul', 'quiz__tips'); r.tips.forEach(function (t) { tips.appendChild(el('li', '', t)); });
      put(side, el('h4', '', 'What’s included for your ' + SIZE[a.size].toLowerCase().replace('suv', 'SUV')), dl, el('h4', '', 'Our advice'), tips, el('h4', '', 'How long it takes'), el('p', '', r.time),
        el('p', 'quiz__src', 'Worked out from prices published by ' + M.meta.shops + ' Ontario detailers, ' + M.meta.milton + ' of them serving Milton. Checked December 2026.'));
      G.dispatchEvent(new CustomEvent('estimate', { detail: { text: usd(r.total) + ' before tax', size: SIZE[a.size], lines: r.lines.map(function (l) { return l[0] + ' ' + usd(l[1]); }) } }));
    }
    var view = box.querySelector('.quiz__view'); view.replaceChildren(main, side); view.classList.toggle('done', !q);
    G.dispatchEvent(new Event('quizsize'));
    if (moved) { head.tabIndex = -1; head.focus({ preventScroll: true });
      var top = view.getBoundingClientRect().top; if (top < 0 || top > innerHeight * .5) scrollTo({ top: top + scrollY - 76, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); }
  }
  draw();
})(typeof window === 'undefined' ? globalThis : window);
