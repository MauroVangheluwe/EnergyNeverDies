// Alleen echte webcamlichtpixels binnen de ROI; geen gegenereerde beeldbron.
export function extractPlasma(data, width, height, roi, threshold, previous = null) {
  const mask = new Uint8ClampedArray(data.length), samples = [];
  let mass = 0, sumX = 0, sumY = 0, change = 0, count = 0;
  for (let y = Math.max(0,Math.floor(roi.y-roi.r)); y < Math.min(height,Math.ceil(roi.y+roi.r)); y++) {
    for (let x = Math.max(0,Math.floor(roi.x-roi.r)); x < Math.min(width,Math.ceil(roi.x+roi.r)); x++) {
      if ((x+.5-roi.x)**2+(y+.5-roi.y)**2 > roi.r**2) continue;
      const i=(y*width+x)*4;
      const luminance=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];
      const gain=Math.max(0,Math.min(1,(luminance-threshold)/12));
      mask[i]=data[i]*gain; mask[i+1]=data[i+1]*gain; mask[i+2]=data[i+2]*gain; mask[i+3]=255;
      const value=.2126*mask[i]+.7152*mask[i+1]+.0722*mask[i+2];
      const before=previous ? .2126*previous[i]+.7152*previous[i+1]+.0722*previous[i+2] : 0;
      change+=Math.abs(value-before); count++; mass+=value; sumX+=(x+.5)*value; sumY+=(y+.5)*value;
      if (value>8 && Math.abs(value-before)>12 && x%3===0 && y%3===0) samples.push({x:x+.5,y:y+.5,r:mask[i]/255,g:mask[i+1]/255,b:mask[i+2]/255});
    }
  }
  return { mask, samples, activity:count ? change/count/255 : 0, centroid:mass ? {x:sumX/mass,y:sumY/mass} : null };
}
export function projectPoint(point, roi, width=640, height=360) {
  const radius=Math.min(width,height)*.43;
  return {x:width/2+(point.x-roi.x)/roi.r*radius,y:height/2+(point.y-roi.y)/roi.r*radius};
}
