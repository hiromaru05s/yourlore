// e1bf0a2bef8b3993c694174160bd27102a8a04e1 client/src/ui/webglRenderer.ts · scripts/sync-home.mjs
import {WebGLRenderer,                            } from 'three';
/** Preserve every authored renderer option. Production avoids synchronous driver
 * diagnostic readbacks on each newly linked shader; development keeps full logs. */
export function createWebGLRenderer(options                         )              {
 const renderer=new WebGLRenderer(options);
 renderer.debug.checkShaderErrors=import.meta.env?.DEV??true;
 return renderer;
}
