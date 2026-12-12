import { setup } from './film.js';
await document.fonts.load('600 60px "Cormorant Garamond"');
await document.fonts.load('italic 600 150px "Cormorant Garamond"');
const TL = await (await fetch('timeline.json')).json();
const draw = await setup(document.getElementById('c'), document.getElementById('o'), TL);
window.render = t => draw(t);
render(0); window.READY = true;
