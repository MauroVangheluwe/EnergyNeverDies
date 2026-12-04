import {analyseCircle} from '../../tests/02-brightness/analysis.mjs';
import {analyseConcentrations} from '../../tests/05-interaction-trigger/local-analysis.mjs';
export const DETECTION_MODES=['brightness','color','combined'];
export function detectionFilter(settings){const c=settings.colorFilter||{},number=(v,d,min,max)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):d;return {mode:DETECTION_MODES.includes(settings.mode)?settings.mode:'brightness',threshold:number(settings.threshold,220,0,255),hueStart:number(c.hueStart,200,0,360),hueEnd:number(c.hueEnd,350,0,360),saturationMin:number(c.saturationMin,.3,0,1),brightnessMin:number(c.brightnessMin,.25,0,1)};}
export function hsv(r,g,b){const max=Math.max(r,g,b),min=Math.min(r,g,b),delta=max-min;let hue=0;if(delta){hue=max===r?60*((g-b)/delta%6):max===g?60*((b-r)/delta+2):60*((r-g)/delta+4);hue=(hue+360)%360;}return {hue,saturation:max?delta/max:0,brightness:max/255};}
export function acceptsColor(r,g,b,filter){const c=hsv(r,g,b);const start=filter.hueStart,end=filter.hueEnd;const hue=start<=end?c.hue>=start&&c.hue<=end:c.hue>=start||c.hue<=end;return hue&&c.saturation>=filter.saturationMin&&c.brightness>=filter.brightnessMin;}
export function analyseDetection(data,width,height,settings,{preview:showPreview=true}={}){const f=detectionFilter(settings),roi=settings.roi,core=settings.exclusion;let source=data,threshold=f.threshold;
 if(f.mode!=='brightness'){source=new Uint8ClampedArray(data.length);threshold=127.5;for(let y=Math.max(0,Math.floor(roi.y-roi.r));y<Math.min(height,Math.ceil(roi.y+roi.r));y++)for(let x=Math.max(0,Math.floor(roi.x-roi.r));x<Math.min(width,Math.ceil(roi.x+roi.r));x++){const i=(y*width+x)*4,r=data[i],g=data[i+1],b=data[i+2];const keep=acceptsColor(r,g,b,f)&&(f.mode==='color'||.2126*r+.7152*g+.0722*b>f.threshold);if(keep)source[i]=source[i+1]=source[i+2]=255;}}
 // Dezelfde geometrie en sectorberekeningen, gevoed door precies dezelfde binaire selectie.
 const light=analyseCircle(source,width,height,roi,threshold),sectors=analyseConcentrations(source,width,height,roi,threshold,0,core),preview=showPreview?new Uint8ClampedArray(light.mask):null;
 // De stabiele methode gebruikt de kern WEL voor helderheid, NIET voor concentratie.
 // Oranje betekent helderheid-only; wit betekent beide signalen. Buiten de ROI is zwart.
 if(showPreview)for(let y=Math.max(0,Math.floor(core.y-core.r));y<Math.min(height,Math.ceil(core.y+core.r));y++)for(let x=Math.max(0,Math.floor(core.x-core.r));x<Math.min(width,Math.ceil(core.x+core.r));x++){const i=(y*width+x)*4;if(preview[i]&&(x+.5-core.x)**2+(y+.5-core.y)**2<core.r**2){preview[i]=255;preview[i+1]=135;preview[i+2]=0;}}
 return {light,sectors,preview,filter:f};
}
