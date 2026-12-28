// Bounds of the visible artwork in glassBoard's two 1670 x 379 layers.
// Coordinates are in the production 1670 x 942 authoring space, from center.
// Both inward edges are 99 units from the middle of the market.
export const arc = 0
export const cut = 13
export const ivory = [-.5, 99, 1647/1616, 318/318]
export const onyx = [-1, 99, 1646/1616, 333/318]
export function fit(side,ivoryMask){
 return (ivoryMask & (side>0?1:2)) ? ivory : onyx
}
