import { renderFilm, setTimeline, buildEvents, DUR } from './film.js';
import * as F from './film.js';
const cv = document.getElementById('c'), g = cv.getContext('2d');
await Promise.all(['500', '700', '800'].map(w => document.fonts.load(`${w} 40px Archivo`)));
setTimeline(await (await fetch('timeline.json')).json());
window.DUR = F.DUR;
window.EV = buildEvents();
window.render = t => renderFilm(g, t);
window.READY = true;
