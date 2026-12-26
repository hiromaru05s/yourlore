// LORE 13-01. Run with node scripts/generate-card-frames.mjs.
// Pre-render the inks once per type so galleries and canvas effects share a cached image.
import { mkdirSync, writeFileSync } from 'node:fs';
const dir = new URL('../client/public/art/biblion/moon/', import.meta.url);
mkdirSync(dir, {recursive:true});
const save = (file, svg) => writeFileSync(new URL(file+'.svg',dir), svg+'\n');
const colors={
 mon:['#1b3168','#3257b6','#b4cdf8'],
 spell:['#044b62','#078fad','#9be8ed'],
 quick:['#812c17','#dc5b16','#ffd080'],
 persistent:['#104931','#14834a','#a2dfa5'],
 quest:['#472268','#8742ad','#e2bafa'],
 trap:['#581633','#a73960','#ffb8bf']
};
const atk='M2 20 6 16 3 13 5 11 13 19 11 21 8 18 4 22ZM7 11 16 2 23 1 22 8 13 17ZM12 12 14 13 21 4Z'
const hp='M2 3 12 1 22 3V12Q20 19 12 23 4 19 2 12ZM12 5 6 6V12Q7 16 12 19Z'
for (const [name,path] of Object.entries({attack:atk,health:hp})) {
  save(name, `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 24 24"><path fill="#e9c78a" fill-rule="evenodd" d="${path}"/></svg>`);
}
const twin = shape => shape+'<g transform="translate(400 0) scale(-1 1)">'+shape+'</g>';
const gradient = (id, stops, x=0, y=1) => `<linearGradient id="${id}" x2="${x}" y2="${y}">`+
  stops.map(([off,col,a=1])=>`<stop offset="${off}" stop-color="${col}" stop-opacity="${a}"/>`).join('')+'</linearGradient>';
const grain = [0,1,2].map(i=>{
  let dots='';
  for(let j=i;j<500;j+=3) dots+=`M${(j*j*7.193%107).toFixed(1)} ${((j*11.35+j*j*1.372)%107).toFixed(1)}h${.65+i}v.78h-${.65+i}Z`;
  return `<path fill="${i?'#090511':'#ffefd9'}" d="${dots}"/>`;
}).join('\n');
const ink='#080e19', paper='#fff2d7';
const defs = [
  `<pattern id="stock" width="107" height="107" patternUnits="userSpaceOnUse"><g opacity=".084">${grain}</g></pattern>`,
  gradient('ink',[[0,'#1b2230'],[.52,'#111825'],[1,'#0b111c']]),
  gradient('shimmer',[[0,paper,0],[.22,paper,.5],[.5,paper,.73],[.78,paper,.5],[1,paper,0]],1,0),
  gradient('fall',[[0,'#060912',.42],[1,'#060912',0]]),
  gradient('mist',[[0,ink,0],[.1,ink,.024],[.23,ink,.14],[.34,ink,.34],[.45,ink,.6],[.56,ink,.795],[.67,ink,.88],[.8,ink,.92],[1,ink,.965]]),
].join('\n');

for(const [type,[d,c,f]] of Object.entries({...colors,egg:colors.mon})) {
  for(const h of [625,500]) {
    // Field tiles omit the title. Keep both corner radii and bottom baseline in print units.
    const rim=(x,w,color)=>`<rect x="${x}" y="${x}" width="${400-2*x}" height="${h-2*x}" rx="${15-x}" fill="none" stroke="${color}" stroke-width="${w}"/>`;
    const depth=h===625?239:176;
    const foot=type==='mon'? `<path d="M200 561V595" stroke="${f}" stroke-width="1.35" opacity=".6"/>` :
      twin(`<path d="M22 577l60 -1.7 13 1.7 -13 1.7Z" fill="${f}"/>`);
    save((h===625?'':'field-')+type,`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="${2*h}" viewBox="0 0 400 ${h}" preserveAspectRatio="none">
<defs>
${defs}
</defs>
<rect width="400" height="19" fill="${c}"/>
<rect y="18" width="400" height="74" fill="url(#fall)"/>
${twin(`<path d="M0 0H101C86 32 112 94 48 96L0 96Z" fill="${c}"/>
<path d="M0 0H95C82 38 98 87 44 87H0Z" fill="url(#ink)"/>
<path d="M9 88H44Q88 88 89 43L92 11" fill="none" stroke="white" stroke-width="2.5"/>`)}
<rect y="${h-depth}" width="400" height="${depth}" fill="url(#mist)"/>
<g transform="translate(0 ${h-625})">
<rect x="61" y="548" width="278" height="1.6" fill="url(#shimmer)"/>
${foot}
${twin(`<path d="M13 613V552L17 603 75 613Z" fill="${c}"/>`)}
</g>
${rim(2,4,'#090f1c')}${rim(10.75,4.5,d)}${rim(13,1.25,f)}
${twin(`<rect width="200" height="${h}" fill="url(#stock)"/>`)}
${rim(5.75,5.5,'#fff')}
</svg>`);
  }
}
const glyphs={
aura:'M12 1C13 8 15 11 21 12 15 13 13 16 12 23 11 16 9 13 3 12 9 11 11 8 12 1ZM6 2Q-1 12 6 22Q-6 12 6 2M18 2Q25 12 18 22Q30 12 18 2',
dual:'M1 1 7 3 17 14 20 11 22 13 19 16 23 20 20 23 16 19 13 22 11 20 14 17 3 7ZM23 1 21 7 16 12 13 9 18 3ZM8 13 11 16 10 17 13 20 11 22 8 19 4 23 1 20 5 16 2 13 4 11 7 14Z',
boundary:'M1 5 8 1V6L5 8V20L1 23ZM23 19 16 23V18L19 16V4L23 1ZM15 1 7 14H11L9 23 17 10H13Z',
counter:'M1 10 11 1V6Q23 7 22 16Q21 23 8 23Q26 15 11 12V19Z',
ambush:'M1 17Q4 4 12 1 20 4 23 17L17 21 18 15 12 22 6 15 7 21ZM5 11 9 15 12 13 15 15 19 11 12 12Z',
majesty:'M1 5 7 10 12 2 17 10 23 5 20 17H4ZM4 19H20V22H4ZM12 10 10 13 12 16 14 13Z',
guts:'M12 22C9 19 1 14 1 8 1 1 9 0 12 6 15 0 23 1 23 8 23 14 15 20 12 22ZM4 10V12H9L10 10 13 17 16 12H20V10H15L14 12 10 6 8 10Z',
void:'M22 13C22 25 5 27 2 15-1 4 12-3 19 4 25 11 17 19 11 15 7 12 11 8 14 10 14 7 9 7 7 10 3 19 16 24 22 13Z',
taunt:'M12 1 22 5V11Q21 19 12 23 3 19 2 11V5ZM12 5 6 8V11Q7 16 12 19Z',
evade:'M1 8 7 4H17L21 1 23 3 10 21 4 22 14 9ZM1 12H10L7 15H1ZM16 19 20 13H24L19 19Z',
decay:'M5 17C-3 11 2 1 12 1S27 11 19 17V21L15 23V19H13V23H11V19H9V23L5 21ZM5 9Q4 16 10 13V11ZM19 9 14 11V13Q20 16 19 9Z',
relic:'M12 0 17 7 13 13V16L21 12 19 18 12 24 5 18 3 12 11 16V13L7 7ZM2 2 7 6 6 10 1 6ZM22 2 17 6 18 10 23 6Z'}
// 07 月弧. Keep the translucent ink inside the image for native and canvas prints.
for (const [key,path] of Object.entries(glyphs)) {
  save('passive-'+key,`<svg xmlns="http://www.w3.org/2000/svg" width="210" height="210" viewBox="0 0 210 210">
<defs><radialGradient id="ink" cx=".4" cy=".34" r=".892"><stop stop-color="#313d51" stop-opacity=".741"/><stop offset="1" stop-color="#060c1b" stop-opacity=".851"/></radialGradient></defs>
<circle cx="105" cy="105" r="105" fill="url(#ink)"/>
<circle cx="105" cy="105" r="100.5" fill="none" stroke="#ffdd9c" stroke-opacity=".71" stroke-width="9"/>
<path transform="translate(36 36) scale(5.75)" fill="#ffebc5" fill-opacity=".922" fill-rule="evenodd" d="${path}"/>
</svg>`);
}
