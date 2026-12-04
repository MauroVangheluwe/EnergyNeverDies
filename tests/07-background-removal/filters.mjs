const clamp=value=>Math.max(0,Math.min(1,value));
export function filterPlan(options) {
  const method=options.method;
  return method==='combined' ? { ...options.combined } : {
    mask:true, brightness:method==='brightness',color:method==='color',background:method==='background'
  };
}
export function buildGeometryMask(width,height,roi,core,options) {
  const mask=new Float32Array(width*height),plan=filterPlan(options),r2=roi.r**2;
  const outerBand=Math.max(1,r2-(roi.r*.95)**2);
  const innerStart=(core.r*.95)**2,innerBand=Math.max(1,(core.r*1.05)**2-innerStart);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
    let keep=1;
    if(plan.mask){const d=(x+.5-roi.x)**2+(y+.5-roi.y)**2;keep=options.softEdge?clamp((r2-d)/outerBand):Number(d<=r2);}
    if(options.removeCore){const d=(x+.5-core.x)**2+(y+.5-core.y)**2;keep=Math.min(keep,options.softEdge?clamp((d-innerStart)/innerBand):Number(d>=core.r**2));}
    mask[y*width+x]=keep;
  }
  return mask;
}
export function colorWeight(r,g,b,luminance,tolerance) {
  const maximum=Math.max(r,g,b),minimum=Math.min(r,g,b),denominator=Math.max(1,maximum);
  const saturation=(maximum-minimum)/denominator;
  const plasma=clamp((b/denominator-(.75-.15*tolerance))/.15)*clamp((b-g)/denominator/(.25-.12*tolerance))*clamp((luminance-8)/20);
  const white=clamp((.12+.25*tolerance-saturation)/.10)*clamp((luminance-(110-30*tolerance))/35);
  return Math.max(plasma,white);
}
export function applyFilters(data,width,height,options,geometry,reference=null,target=new Uint8ClampedArray(data.length)) {
  const plan=filterPlan(options),strength=options.strength;
  const useReference=plan.background && reference?.length===data.length;
  for(let p=0,i=0;p<width*height;p++,i+=4) {
    let keep=geometry[p];
    if(keep===0&&strength===1){target[i]=target[i+1]=target[i+2]=0;target[i+3]=255;continue;}
    const r=data[i],g=data[i+1],b=data[i+2];
    if(plan.brightness||plan.color){
      const luminance=.2126*r+.7152*g+.0722*b;
      if(plan.brightness)keep=Math.min(keep,clamp((luminance-options.threshold)/12));
      if(plan.color)keep=Math.min(keep,colorWeight(r,g,b,luminance,options.colorTolerance));
    }
    if(useReference){
      const difference=Math.max(Math.abs(r-reference[i]),Math.abs(g-reference[i+1]),Math.abs(b-reference[i+2]));
      keep=Math.min(keep,clamp((difference-options.difference)/15));
    }
    const gain=1-strength*(1-keep);
    target[i]=r*gain;target[i+1]=g*gain;target[i+2]=b*gain;target[i+3]=255;
  }
  return target;
}
export function processingFPS(times) {
  return times.length>1&&times.at(-1)>times[0]?(times.length-1)*1000/(times.at(-1)-times[0]):null;
}
