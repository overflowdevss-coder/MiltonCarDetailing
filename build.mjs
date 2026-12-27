// Source stays readable; dist/ is what gets uploaded. node build.mjs
import fs from 'fs'; import { build, transform } from 'esbuild';
const out = 'dist'; fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
const rd = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const css = (await transform(rd('scrollcraft.css') + rd('site.css'), { loader: 'css', minify: true })).code;
const js = (await transform(rd('vendor/lenis.min.js') + ';\n' + rd('scrollcraft.js') + ';\n' + 'window.PRICES=' + JSON.stringify(JSON.parse(rd('pricing/model.json'))) + ';\n' + rd('quiz.js') + ';\n' + rd('site.js'), { minify: true })).code;
const ver = (await import('crypto')).createHash('sha1').update(js).digest('hex').slice(0, 8);
fs.writeFileSync(`${out}/app.${ver}.js`, js);
let h = rd('index.html');
const sw = (a, b) => { if (h.split(a).length !== 2) throw new Error('missing: ' + a); h = h.replace(a, () => b); };
sw('<link rel="stylesheet" href="scrollcraft.css">\n', ''); sw('<link rel="stylesheet" href="site.css">', `<style>${css}</style>`);
sw('<script src="vendor/lenis.min.js" defer></script>\n', ''); sw('<script src="scrollcraft.js" defer></script>\n', ''); sw('<script src="quiz.js" defer></script>\n', ''); sw('<script src="site.js" defer></script>', `<script src="app.${ver}.js" defer></script>`);
fs.writeFileSync(`${out}/index.html`, h);
fs.cpSync('assets', out + '/assets', { recursive: true }); fs.cpSync('fonts', out + '/fonts', { recursive: true });
console.log('dist ready', (h.length / 1024 | 0) + 'KB html', (js.length / 1024 | 0) + 'KB js');
