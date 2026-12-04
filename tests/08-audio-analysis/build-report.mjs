// Rapportage uit het originele JSON-bestand; geen nieuwe audioanalyse.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const source=JSON.parse(fs.readFileSync(path.join(root,'evidence/test-08-audio-analyse.json'),'utf8'));
const duration=source.duration,count=Math.ceil(duration/60);
const minutes=Array.from({length:count},(_,i)=>({start:i*60,end:Math.min(duration,(i+1)*60),samples:0,sum:0,peaks:0,onsets:0}));
for(const frame of source.frames){
  const bucket=minutes[Math.min(count-1,Math.floor(frame.time/60))];
  bucket.samples++;bucket.sum+=frame.amplitude;bucket.peaks+=Number(frame.peakDetected);bucket.onsets+=Number(frame.onsetDetected);
}
const time=t=>`${Math.floor(t/60)}:${String(Math.round(t%60)).padStart(2,'0')}`;
for(const minute of minutes){minute.amplitude=minute.sum/minute.samples;minute.partial=minute.end-minute.start<60;minute.label=`${time(minute.start)}–${time(minute.end)}`;delete minute.sum;}
fs.writeFileSync(path.join(root,'report/minute-summary.json'),JSON.stringify({source:'../evidence/test-08-audio-analyse.json',intervals:'[start, end); het eindtijdstip van het bestand telt mee in het laatste interval',duration,minutes},null,2)+'\n');
const width=1000,height=300,left=52,right=980,plotWidth=right-left,step=plotWidth/count;
const maxAmplitude=Math.ceil(Math.max(...minutes.map(m=>m.amplitude))*10)/10;
const maxEvents=Math.ceil(Math.max(...minutes.flatMap(m=>[m.peaks,m.onsets]))*1.1/10)*10;
const svg=[`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title desc"><title id="title">Breath: amplitude en detecties per minuut</title><desc id="desc">Berekend uit alle ${source.frames.length} meetpunten in het aangeleverde JSON-bestand. De laatste ${duration%60} seconden zijn afzonderlijk gemarkeerd. Amplitude gebruikt de bovenste schaal; aantallen peaks en onsets de onderste.</desc><rect width="100%" height="100%" fill="white"/><g font-family="monospace" font-size="11" fill="#111">`];
for(const [i,m] of minutes.entries())if(m.partial)svg.push(`<rect x="${left+i*step}" y="22" width="${step}" height="245" fill="#fff0eb"/>`);
for(const [top,bottom,max,label] of [[30,112,maxAmplitude,'Gemiddelde amplitude'],[165,247,maxEvents,'Aantal detecties']]){
 svg.push(`<text x="${left}" y="${top-12}">${label}</text>`);
 for(const value of [0,max/2,max]){const y=bottom-value/max*(bottom-top);svg.push(`<path d="M${left},${y}H${right}" stroke="#d8d6d1"/><text x="${left-8}" y="${y+4}" text-anchor="end">${String(Number(value.toFixed(3))).replace('.',',')}</text>`);}
}
const points=minutes.map((m,i)=>`${left+(i+.5)*step},${112-m.amplitude/maxAmplitude*82}`).join(' ');
svg.push(`<polyline points="${points}" fill="none" stroke="#FF4A1C" stroke-width="2"/>`);
for(const [i,m] of minutes.entries()){
 const center=left+(i+.5)*step,y=112-m.amplitude/maxAmplitude*82,bar=step*.22;
 svg.push(`<circle cx="${center}" cy="${y}" r="3" fill="#FF4A1C"><title>${m.label}: gemiddelde amplitude ${m.amplitude.toFixed(6)}</title></circle>`);
 for(const [x,value,color,name] of [[center-bar-2,m.peaks,'#111','peaks'],[center+2,m.onsets,'#FF4A1C','onsets']])svg.push(`<rect x="${x}" y="${247-value/maxEvents*82}" width="${bar}" height="${value/maxEvents*82}" fill="${color}"><title>${m.label}: ${value} ${name}</title></rect>`);
 svg.push(`<text x="${center}" y="265" text-anchor="middle">${m.partial?'11:00–11:12*':`${i}–${i+1}`}</text>`);
}
svg.push('<rect x="52" y="282" width="10" height="8" fill="#111"/><text x="68" y="290">Peaks</text><rect x="150" y="282" width="10" height="8" fill="#FF4A1C"/><text x="166" y="290">Onsets</text><text x="980" y="290" text-anchor="end">Tijd in minuten · * onvolledige minuut</text></g></svg>');
fs.writeFileSync(path.join(root,'report/breath-per-minute.svg'),svg.join('\n')+'\n');
console.log(JSON.stringify({minutes,peakTotal:minutes.reduce((s,m)=>s+m.peaks,0),onsetTotal:minutes.reduce((s,m)=>s+m.onsets,0)},null,2));
