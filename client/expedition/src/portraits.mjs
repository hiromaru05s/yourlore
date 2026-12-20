// Separate animation cels traced in the native 1672 × 941 painting coordinates.
// Each joint has its own pivot. The contact surfaces (elbows, knee and desk)
// stay in the base pose even when the upper body turns.
const {sin,cos,PI}=Math;
function draw(c,d,fill,edge,width=1.2){
  const path=new Path2D(d);
  if(fill){c.fillStyle=fill;c.fill(path);}
  if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke(path);}
}
function part(c,img,outline){
  c.save();c.clip(outline);c.drawImage(img,0,0,1672,941);c.restore();
}
function joint(c,x,y,r,dx=0,dy=0){
  c.translate(x+dx,y+dy);c.rotate(r);c.translate(-x,-y);
}
// Eyelids close quickly and reopen with a longer settle.
function lid(c,t,x,y,angle,width,h,skin){
  const f=(t+1)%7.6;
  const beat=u=>Math.max(0,1-Math.abs(u)/(u<0 ? .096 : .17));
  const a=Math.max(beat(f-2.5),beat(f-5.78),.78*beat(f-6.18));
  if(a<=0)return;
  c.save();c.translate(x,y);c.rotate(angle);c.scale(width,h);
  const k=-1.16+2.13*a;
  draw(c,`M-1 -1.2 Q0 -1.8 1 -.9 L1.04 ${k} Q0 ${k+.67} -1.05 ${k-.13}Z`,skin);
  draw(c,`M-1.1 ${k-.43} Q0 ${k+.31} 1 ${k-.06} Q.15 ${k+.71} -1.1 ${k-.08}Z`,'#382329');
  c.restore();
}
// Two curved edges share a root and a free tip. The tip lags the wind at
// the root. Different locks are allowed to cross one another and the eyes.
function lock(c,t,x,y,dx,dy,thickness,bend,wind,fill,lit){
  const pulse=sin(t*2.85)+.43*cos(t*5.3);
  const tip=wind*(sin(t*2.85-.87)+.33*cos(t*5.3-1.1));
  c.save();c.translate(x,y);c.rotate(Math.atan2(dy,dx));
  const n=Math.hypot(dx,dy), b=bend+pulse*wind*.32;
  const upper=`M0 0 Q${n*.62} ${b-thickness} ${n} ${tip}`;
  draw(c,upper+` Q${n*.6} ${b+thickness} 0 0`,fill);
  draw(c,upper,null,lit,1.25);
  c.restore();
}
const scout={
  back:new Path2D('M708 680 Q784 543 856 494 L1035 391 L1102 342 L1268 398 L1415 467 L1517 585 L1558 728 L1610 822 L1659 864 L1672 880 L1672 941 H776 L774 815 L840 657 L851 666 L808 635 L805 607Z'),
  lower:new Path2D('M0 680 L366 728 L703 779 L771 793 L840 704 L855 600 L976 545 L1122 547 L1299 621 L1379 662 L1435 701 L1432 731 L1468 748 L1475 854 L1507 814 L1547 801 L1602 830 L1672 878 V941 H0Z'),
  chest:new Path2D('M914 471 Q984 419 1038 378 L1065 316 L1231 251 L1380 263 L1430 325 Q1475 340 1497 451 L1550 531 L1535 602 L1508 624 L1459 602 L1403 655 L1323 671 L1083 588 L955 567 Q898 567 914 471Z'),
  arm:new Path2D('M928 544 Q970 446 1048 482 L1135 529 L1205 543 L1258 536 L1306 561 L1327 604 L1359 613 L1327 707 L1268 692 L1287 629 L1217 614 L1119 572 Q1062 516 1002 572Z'),
  right:new Path2D('M1451 601 L1513 588 L1539 689 L1558 730 L1569 778 L1580 799 L1602 830 L1647 847 L1672 881 L1672 896 L1581 893 L1532 873 L1472 881 L1471 858 L1497 830 L1478 719Z'),
  scarf:new Path2D('M375 350 Q405 329 503 319 Q637 195 868 305 L935 333 L958 333 Q1014 268 1081 286 L1127 267 L1172 302 L1096 326 Q982 436 855 470 L796 508 L642 532 L682 490 L654 461 L590 448 L533 472 Q610 398 747 439 L778 403 L815 387 Q775 365 753 325 Q650 278 539 375 L560 339 L471 356 L432 349 L389 388 L410 350Z'),
  head:new Path2D('M1036 240 Q1057 191 1126 181 L1167 130 L1108 142 L1205 88 L1282 50 L1334 31 Q1407 44 1503 129 L1498 162 L1477 189 L1491 211 L1464 249 L1455 275 L1462 299 L1432 319 L1399 333 L1305 359 L1174 302 L1092 270 Q1082 279 1067 281Z'),
  collar:new Path2D('M1010 328 Q1071 276 1119 287 L1206 314 L1285 344 L1391 325 L1436 310 L1393 378 L1335 427 L1263 420 L1194 375 L1138 344 L1099 313Z'),
};
function seated(c,t,img){
  const breath=sin(1.57*t-.75)+.18*sin(3.14*t), lift=-6.5*breath;
  const breeze=sin(t*2.12)+.34*sin(4.5*t);
  const nod=.027*sin(t*1.47-.9)+.039*cos(.76*t);
  const glance=.5-.5*cos(1.17*t);
  c.save();
  joint(c,1054,397,.019*breeze,0,lift*.42);
  part(c,img,scout.back);
  c.restore();
  c.save();joint(c,1110,304,.038*breeze,0,lift);
  part(c,img,scout.scarf);
  lock(c,t,795,307,-362,45,23,87,16,'#252637','#42404b');
  lock(c,t+.38,764,445,-217,23,14,39,19,'#272738','#343343');
  c.restore();
  c.save();
  joint(c,1220,601,.011*breath,2.5*breath,lift);
  part(c,img,scout.chest);
  // The folded hood overlaps the scarf, including at the top of an inhale.
  draw(c,'M1068 259 L1121 251 L1238 304 L1195 348 L1080 293Z','#292b3c');
  draw(c,'M1085 270 Q1117 295 1161 295 L1102 254Z','#353342');
  c.save();
  joint(c,1292,320,nod,-2.8*breath,1.5*sin(1.8*t));
  part(c,img,scout.head);
  lid(c,t,1351,219,.24,17,10,'#ce9675');
  lid(c,t,1416,226,-.39,10,9,'#cd9171');
  lock(c,t+.32,1432,139,71,38,8,18,12,'#533c35','#e9ae78');
  lock(c,t,1439,152,73,53,5,28,15,'#553b35','#f5bc87');
  lock(c,t+.8,1453,190,28,71,6,-22,13,'#483737','#efb486');
  lock(c,t+.5,1421,153,24,106,9,-29,11,'#463336','#b7825e');
  lock(c,t+.1,1402,166,-35,80,11,-16,14,'#3e3032','#493433');
  lock(c,t-.25,1380,155,-17,56,5,-14,9,'#483735','#694837');
  lock(c,t+.6,1313,206,15,66,7,12,10,'#463436','#664238');
  lock(c,t+.4,1303,213,-1,78,4,21,11,'#44312e','#392727');
  c.restore();
  part(c,img,scout.collar);
  c.restore();
  part(c,img,scout.lower);
  part(c,img,scout.right);
  // The pouch and belt sit behind the gloved hand and its card.
  draw(c,'M1296 600 L1357 612 L1359 650 L1327 710 L1266 692Z','#413435');
  draw(c,'M1265 654 L1338 675 L1331 699 L1264 680Z','#302a30','#5b4640');
  c.save();joint(c,991,539,-.053*glance+.008*breath);
  part(c,img,scout.arm);
  // A catch of sky moves down the face of the card when the wrist tips.
  c.globalAlpha=.16*glance;
  draw(c,`M1307 612 L1350 623 L1330 ${637+42*glance} L1282 683Z`,'#ffdda5');
  c.restore();
}
const vendor={
  apron:new Path2D('M802 941 L851 689 L849 651 L898 621 L925 627 L922 595 L964 576 L1037 538 L1193 531 L1196 672 L1148 698 L1023 711 V941Z'),
  body:new Path2D('M923 604 C964 489 1065 366 1176 337 L1209 323 L1329 418 L1319 575 L1251 639 L1142 680 L1092 621 L1003 659 L939 640Z'),
  sleeve:new Path2D('M1043 509 Q1073 388 1158 374 Q1218 369 1222 478 L1235 556 L1260 580 L1236 693 L1128 692 L1101 638 L1091 552 L1049 557Z'),
  support:new Path2D('M1303 411 L1371 391 L1391 400 Q1402 422 1389 430 L1362 449 L1374 550 L1385 618 L1377 674 L1334 665 L1300 612 L1318 543 L1313 452Z'),
  head:new Path2D('M1210 228 L1246 215 L1243 185 L1280 187 Q1343 146 1400 194 L1421 213 L1429 231 Q1451 236 1456 284 L1462 327 L1430 352 L1400 360 L1408 385 L1390 391 L1387 401 L1371 409 L1350 427 L1311 402 L1279 415 L1240 343 L1237 318 L1241 283 L1228 261 L1225 242Z'),
  cuff:new Path2D('M1106 657 Q1141 562 1227 574 L1274 581 L1261 665 L1227 700 L1156 697Z'),
  hand:new Path2D('M1219 692 L1252 593 Q1338 572 1402 526 L1458 479 Q1467 475 1511 486 L1527 514 L1535 541 L1526 545 L1510 524 L1506 540 L1496 545 L1488 556 L1476 559 L1469 554 L1431 575 L1412 576 Q1295 669 1219 692Z'),
  counter:new Path2D('M1021 708 L1135 694 L1264 691 L1332 663 L1400 658 H1672 V941 H1021Z'),
};
function merchant(c,t,img){
  const breath=sin(1.36*t)+.19*sin(2.72*t-.55), lift=-6*breath;
  const tilt=.052*sin(t*.92)+.019*sin(t*1.65);
  // The shoulder rotates about the supported elbow. The jaw rests on the
  // other palm, keeping a small rocking motion as the eyes follow the coin.
  part(c,img,vendor.apron);
  part(c,img,vendor.counter);
  c.save();joint(c,1014,645,-.012*breath,-1*breath,lift*.98);
  part(c,img,vendor.body);
  c.restore();
  c.save();joint(c,1179,637,-.012*breath,0,lift*.94);
  part(c,img,vendor.sleeve);
  c.restore();
  c.save();joint(c,1349,654,-.014*sin(.92*t),0,lift*.25);
  part(c,img,vendor.support);
  // The forearm crosses the supporting sleeve. Extend its occluded fabric.
  draw(c,'M1318 542 L1369 552 L1370 609 L1314 600Z','#bb8e70');
  draw(c,'M1305 599 L1325 618 L1374 595 L1377 619 Q1345 658 1294 654Z','#ad856e');
  draw(c,'M1329 628 Q1361 625 1377 605',null,'#674b43',1.5);
  c.save();joint(c,1353,422,tilt);
  draw(c,'M1202 340 L1236 307 L1298 328 L1313 380 L1282 409 L1242 389Z','#ad8d76');
  part(c,img,vendor.head);
  lid(c,t+.3,1381,339,.5,14,9,'#c18e6c');
  lock(c,t,1410,229,79,60,10,29,13,'#483430','#d49366');
  lock(c,t+.34,1407,238,49,101,11,-39,16,'#3d3031','#db9361');
  lock(c,t+.7,1436,254,-12,112,10,-41,19,'#372c2d','#916551');
  lock(c,t+.28,1430,263,-44,99,12,-24,16,'#362d2d','#47363a');
  lock(c,t+.44,1383,268,-31,87,5,16,12,'#352b2d','#423139');
  lock(c,t+.62,1387,198,-104,-17,8,43,15,'#382e2e','#925e46');
  lock(c,t+.14,1426,229,-82,-71,6,37,14,'#3a2f30','#c18a60');
  lock(c,t+.56,1298,201,-64,-27,9,-30,13,'#332d30','#29242a');
  lock(c,t+.04,1273,216,-63,-6,11,-46,15,'#302b2f','#27252c');
  lock(c,t+.36,1268,242,-59,12,8,-33,14,'#373034','#302930');
  lock(c,t+.72,1250,258,-37,44,7,-33,10,'#342b2d','#321f23');
  c.restore();c.restore();
  c.save();
  joint(c,1227,667,.033*sin(1.62*t)-.022*cos(.78*t));
  part(c,img,vendor.hand);
  draw(c,'M1223 690 Q1299 668 1412 576',null,'#563634',1.3);
  c.translate(1529,539);
  c.rotate(.29*sin(t*1.62-.85)+.08*sin(t*3.11));
  c.scale(.72+.27*cos(2.3*t),1);
  draw(c,'M0 0 C20 -2 21 38 0 39 C-20 38 -20 0 0 0Z','#8d5634','#3b2c2c',2);
  c.beginPath();c.ellipse(0,19,13.2,17.8,0,0,2*PI);c.clip();
  c.fillStyle='#b47943';c.fillRect(-20,-2,42,48);
  draw(c,'M0 3 Q21 17 0 36 Q-22 17 0 3Z','#8d552d','#efb76b',2);
  draw(c,'M0 8 L6 19 L0 28 L-6 19Z','#d59853');
  const glint=28*sin(t*2.3);
  draw(c,`M${glint+7} 0 l-18 42 h6 l18 -42Z`,'#ffdb9099');
  c.restore();
  part(c,img,vendor.cuff);
}
export function portrait(c,t,img,shop){
  if(!img?.naturalWidth)return;
  c.save();c.scale(1000/1672,562/941);
  if(shop)merchant(c,t,img);else seated(c,t,img);
  c.restore();
}
