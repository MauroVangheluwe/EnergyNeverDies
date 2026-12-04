import {clamp} from './utils.mjs';
export const PALETTES={ 'Energy Contrast':['#1345CF','#FF4A1C','#FFD52B'],'Thermal Energy':['#FF4A1C','#A51E1E','#FFD52B'],'Electrical Energy':['#1345CF','#62DFFF','#FF4A1C'],'Energy Transformation':['#1345CF','#FF4A1C','#FFD52B','#FFFFFF'],Monochrome:['#FF4A1C','#FF4A1C','#FF4A1C']};
export const hex=v=>typeof v==='string'&&/^#[a-f\d]{6}$/i.test(v);
export function mixColor(a,b,t){const aa=a.slice(1).match(/../g).map(v=>parseInt(v,16)),bb=b.slice(1).match(/../g).map(v=>parseInt(v,16));return '#'+aa.map((v,i)=>Math.round(v+(bb[i]-v)*clamp(t)).toString(16).padStart(2,'0')).join('');}
