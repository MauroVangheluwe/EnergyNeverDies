export function setLayerColor(layer,color){
  layer.color=color;layer.colors[0]=color;
  // Bewaar keyframes; schakel uitsluitend hun kleurinvloed uit na een handmatige keuze.
  layer.colorTimeline=false;
}
export function withColorOverrides(config){
  if(!config.layers.some(l=>l.colorTimeline===false))return config;
  return {...config,layers:config.layers.map(l=>l.colorTimeline===false?{...l,keyframes:l.keyframes.filter(k=>k.param!=='color')}:l)};
}
