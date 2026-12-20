// e1bf0a2bef8b3993c694174160bd27102a8a04e1 client/src/ui/homeDaylight.ts · scripts/sync-home.mjs
/** One daylight sample shared by the HOME background and the figures standing in it.
 * Background owns time/occlusion; the figures only read it. Tutorial lighting is separate. */
export const homeDaylight={ready:false,time:0,sun:.75,sweep:0, leftWindow:.75, rightWindow:.75};
const readyListeners=new Set          ();
/** Notify the figures when the live window lighting takes over from the painted frame. */
export function onHomeDaylightReady(callback         )          {readyListeners.add(callback);return()=>{readyListeners.delete(callback);};}
export function announceHomeDaylightReady(ready=true)      {homeDaylight.ready=ready;for(const callback of readyListeners)callback();}
