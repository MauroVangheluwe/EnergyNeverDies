export function moveEvidence(items,id,targetId,after=false) {
  if(id===targetId||!items.some(item=>item.id===id)||!items.some(item=>item.id===targetId))return items;
  const moving=items.find(item=>item.id===id),rest=items.filter(item=>item.id!==id),index=rest.findIndex(item=>item.id===targetId)+(after?1:0);
  return [...rest.slice(0,index),moving,...rest.slice(index)];
}
export function dropPlacement(rectangles,x,y) {
  let nearest=null,distance=Infinity;
  for(const entry of rectangles){const r=entry.rect,dx=Math.max(r.left-x,0,x-r.left-r.width),dy=Math.max(r.top-y,0,y-r.top-r.height),d=dx*dx+dy*dy;if(d<distance){nearest=entry;distance=d;}}
  if(!nearest)return null;const r=nearest.rect,relativeY=(y-r.top)/Math.max(1,r.height);
  return {id:nearest.id,rect:r,axis:relativeY<.22||relativeY>.78?'vertical':'horizontal',after:relativeY>.78?true:relativeY<.22?false:x>r.left+r.width/2};
}
