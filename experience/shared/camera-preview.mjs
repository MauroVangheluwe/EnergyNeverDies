// Alleen tekenen: geen pixeluitlezing, detectorpass of cameraconstraint.
export class CameraPreview {
  constructor({video,canvas,context,visible,overlay}){
    Object.assign(this,{video,canvas,context,visible,overlay});this.reset();
  }
  reset(){this.lastFrame=null;this.lastAt=null;this.intervals=[];this.rate=null;}
  draw(now=performance.now(),force=false){
    if(this.video.readyState<2||!this.visible())return false;
    const token=this.video.currentTime;
    if(!force&&token===this.lastFrame)return false;
    this.context.drawImage(this.video,0,0,this.canvas.width,this.canvas.height);
    this.overlay();
    if(token!==this.lastFrame){
      if(this.lastAt!==null&&now-this.lastAt<500){
        this.intervals.push(now-this.lastAt);if(this.intervals.length>30)this.intervals.shift();
        this.rate=1000*this.intervals.length/this.intervals.reduce((a,b)=>a+b,0);
      }else{this.intervals=[];this.rate=null;}
      this.lastAt=now;this.lastFrame=token;
    }
    return true;
  }
}
