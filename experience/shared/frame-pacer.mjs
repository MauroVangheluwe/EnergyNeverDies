// Bewaar de geplande cadans bij kleine rAF-variaties; haal gemiste frames niet in.
export class FramePacer {
  constructor(){this.reset();}
  reset(){this.next=null;this.fps=null;}
  ready(now,fps){
    if(!fps){this.reset();return true;}
    const period=1000/fps;
    if(this.next===null||this.fps!==fps){this.fps=fps;this.next=now+period;return true;}
    if(now < this.next-Math.min(2,period*.15))return false;
    this.next=now-this.next>=period?now+period:this.next+period;
    return true;
  }
}
