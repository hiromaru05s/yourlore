export function mountFeatures(rail: HTMLElement, translate:(label:string)=>string): {
  sync(enabled:boolean, allowMotion:boolean):void;
  step(delta:number):void;
  localize():void;
  destroy():void;
};
