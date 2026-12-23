// 01 銀の返し. The controller clock is in seconds, including the stagger.
export const DRAW_FLIGHT=.740,DRAW_GAP=DRAW_FLIGHT*.215;
export const drawDuration=(count:number)=>DRAW_FLIGHT+(count-1)*DRAW_GAP;
