"use strict";
/* Hollowdeep's pixel art: the dungeon, everything that lives in it, the Inn, the map and the spells, painted from the state of the game.
   The game draws with it, and so does the card on the home page, so the card always shows the game as it is.
   The picture is 320 by 220. The dungeon is seen from the same spot as in the line drawings in index.html (the eye is .7 of a square
   behind the near edge of the square you stand on), so a door or a stair is in the same place in both looks.
   HollowdeepArt.Stage   turns a run of game states into moving pictures: you walk and turn, monsters come and go, the rest fades in.
   HollowdeepArt.still(s)   one state, standing still.
   HollowdeepArt.clip(t)   a recorded game for the home page, t seconds in.
   A state s is what the game hands over (see view() in index.html): {mode, lv, depth, x, y, dir, mon, map, ...}.
   Stone keeps its pattern as you move: every shade belongs to a spot on the wall, so walls never shimmer, and at rest they are quite still. */
const HollowdeepArt=(()=>{
const W=320,H=220,N=20;
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16);
const rnd=(a,b=0,c=0)=>{let n=Math.imul(a|0,374761393)+Math.imul(b|0,668265263)+Math.imul(c|0,2147385882);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296};
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,mix=(a,b,k)=>a+(b-a)*k,sin=Math.sin,cos=Math.cos,PI=Math.PI,floor=Math.floor,ease=k=>k<=0?0:k>=1?1:k*k*(3-2*k);
const noise=(x,y,s=0)=>{const i=floor(x),j=floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return mix(mix(rnd(i,j,s),rnd(i+1,j,s),u),mix(rnd(i,j+1,s),rnd(i+1,j+1,s),u),v)};
const HEX=new Map(),col=c=>{let v=HEX.get(c);if(v===undefined){v=(255<<24|parseInt(c.slice(5,7),16)<<16|parseInt(c.slice(3,5),16)<<8|parseInt(c.slice(1,3),16))>>>0;HEX.set(c,v)}return v};
/* pick from a list of colours by a fractional step, dithering between neighbours */
const ramp=(cs,v,x,y)=>{v=clamp(v,0,cs.length-1);const i=floor(v);return cs[v-i>BAYER[(floor(y)&3)*4+(floor(x)&3)]?i+1:i]};
const NIGHT='#07060f',INK='#160d18';

/* ---------- the painter ---------- */
class Pic{
  constructor(w=W,h=H){this.w=w;this.h=h;this.d=new Uint32Array(w*h)}
  p(x,y,c){if(!c)return;x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=this.w||y>=this.h)return;this.d[y*this.w+x]=typeof c==='string'?col(c):c}
  rect(x,y,w,h,c){x=Math.round(x);y=Math.round(y);for(let j=0;j<h;j++)for(let i=0;i<w;i++)this.p(x+i,y+j,c)}
  each(x,y,w,h,f){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){const c=f(i,j);if(c)this.p(i,j,c)}}
  poly(pts,c){let y0=1e9,y1=-1e9;for(const q of pts){y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1])}y0=Math.max(0,Math.ceil(y0-.5));y1=Math.min(this.h-1,floor(y1+.5));
    for(let y=y0;y<=y1;y++){const xs=[];for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];if((a[1]<=y)!==(b[1]<=y))xs.push(a[0]+(y-a[1])/(b[1]-a[1])*(b[0]-a[0]))}
      xs.sort((a,b)=>a-b);for(let k=0;k+1<xs.length;k+=2)for(let x=Math.round(xs[k]);x<Math.round(xs[k+1]);x++)this.p(x,y,typeof c==='function'?c(x,y):c)}}
  ell(cx,cy,rx,ry,c){for(let y=floor(cy-ry);y<=cy+ry;y++)for(let x=floor(cx-rx);x<=cx+rx;x++){const u=(x-cx)/(rx+.3),v=(y-cy)/(ry+.3);if(u*u+v*v<=1)this.p(x,y,typeof c==='function'?c(x,y,u,v):c)}}
  line(x0,y0,x1,y1,c,w=1){const n=Math.max(1,Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0))));for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n,y=y0+(y1-y0)*i/n;if(w===1)this.p(x,y,c);else this.rect(x-(w-1)/2,y-(w-1)/2,w,w,c)}}
  path(pts,c,w=1){for(let i=0;i+1<pts.length;i++)this.line(pts[i][0],pts[i][1],pts[i+1][0],pts[i+1][1],c,w)}
  spr(x,y,rows,pal,flip){rows.forEach((r,j)=>{for(let i=0;i<r.length;i++){const c=pal[r[flip?r.length-1-i:i]];if(c)this.p(x+i,y+j,c)}})}
  /* lay another picture on top, moved, with a dark edge so it stands off what is behind */
  put(s,edge,dx=0,dy=0){const a=s.d,w=s.w,h=s.h,e=edge&&col(edge);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const o=y*w+x;if(a[o])this.p(x+dx,y+dy,a[o]);else if(e&&((x>0&&a[o-1])||(x<w-1&&a[o+1])||(y>0&&a[o-w])||(y<h-1&&a[o+w])))this.p(x+dx,y+dy,e)}}
  /* light on what is already painted. k(x,y) from 0 to 1, c the light's colour */
  glow(x0,y0,x1,y1,k,c=[1.85,1.45,1.1],add=[40,18,4]){for(let y=Math.max(0,floor(y0));y<Math.min(this.h,y1);y++)for(let x=Math.max(0,floor(x0));x<Math.min(this.w,x1);x++){const v=floor(clamp(k(x,y))*6+BAYER[(y&3)*4+(x&3)])/6;if(v<=0)continue;const o=y*this.w+x,q=this.d[o],f=(n,i)=>Math.min(255,n*(1+(c[i]-1)*v)+add[i]*v);this.d[o]=(255<<24|f(q>>16&255,2)<<16|f(q>>8&255,1)<<8|f(q&255,0))>>>0}}
}

/* ---------- torchlight ----------
   You carry the torch. Near things are warm and bright, far ones cold and dim, in steps. ZONES steps of light, each a table for red, green and blue. */
const ZONES=16,LUT=(()=>{const t=[];for(let z=0;z<ZONES;z++){const k=z/(ZONES-1),a=ease(k*4.5),w=ease((k-.16)/.78),m=[mix(.34,1.28,w)*a,mix(.33,.99,w)*a,mix(.58,.70,w)*a],o=[7,6,15],L=m.map((v,i)=>{const T=new Uint8Array(256);for(let n=0;n<256;n++)T[n]=Math.min(255,Math.round(n*v+o[i]*(1-k)));return T});t.push(L)}return t})();
const SPAN=8.2,NEARS=1024,LIT=new Float32Array(NEARS+1);   // light by the square of the distance from the player
for(let i=0;i<=NEARS;i++){const r=Math.sqrt(i/NEARS)*SPAN,l=1/(1+(r/1.75)**2);LIT[i]=(ZONES-1.001)*clamp(Math.pow(l*1.05,.72)*clamp((SPAN-.4-r)/1.6))}
const lit=r2=>LIT[Math.min(NEARS,r2*(NEARS/(SPAN*SPAN))|0)];
const dim=(c,z)=>{const L=LUT[z];return(255<<24|L[2][c>>16&255]<<16|L[1][c>>8&255]<<8|L[0][c&255])>>>0};

/* ---------- stone and wood ----------
   One square of wall is 128 by 88, one of floor or ceiling 128 by 128. Each is kept at four sizes across and four down, averaged, for the distance. */
const sizes=p=>{const o=[];for(let mv=0;mv<5;mv++)for(let mu=0;mu<5;mu++){const w=p.w>>mu,h=Math.max(1,p.h>>mv),d=new Uint32Array(w*h),a=1<<mu,b=p.h/h;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let r=0,g=0,l=0,n=0;for(let j=floor(y*b);j<floor((y+1)*b);j++)for(let i=x*a;i<x*a+a;i++){const c=p.d[j*p.w+i];r+=c&255;g+=c>>8&255;l+=c>>16&255;n++}d[y*w+x]=(255<<24|l/n<<16|g/n<<8|r/n)>>>0}
  o.push({w,h,d})}return o};
const STONE=['#191621','#322d3c','#534d60','#776f83','#9c94a4','#c2bac0','#e9e2da'],MOSS=['#26301f','#43542c','#69803a'],WOOD=['#2a130f','#54291a','#854627','#b46a37','#dc9a56','#f6cc8c'],IRON=['#1c1b28','#3c3b4c','#6b6b80','#a7a7b8','#e2e2ea'];
/* rows of dressed stone with a narrow rib at either end, so that you can count the squares down a passage */
function masonry(sd){const p=new Pic(128,88),rows=[0,15,29,44,59,73,88];
  for(let r=0;r<6;r++){const y0=rows[r],y1=rows[r+1],cuts=[6];let x=6+(r&1?14:28)+floor(rnd(r,sd,1)*8);while(x<108){cuts.push(x);x+=22+floor(rnd(r,x,sd)*14)}cuts.push(122);
    for(let c=0;c+1<cuts.length;c++){const a=cuts[c],b=cuts[c+1],t=3+(rnd(r*9+c,sd,2)-.5)*1.7,ch=rnd(r,c,sd+5);
      p.each(a,y0,b-a,y1-y0,(x,y)=>{const i=x-a,j=y-y0,w=b-a-1,h=y1-y0-1;if(i===w||j===h)return STONE[0];
        const co=(i===0||i===w-1)&&(j===0||j===h-1);if(co)return STONE[1];
        let v=t+(noise(x/7,y/4,sd+r)-.5)*.95;if(j===0)v+=1.3;else if(i===0)v+=.7;if(j===h-1)v-=1.2;else if(i===w-1)v-=.8;
        if(ch>.8&&i+j*.8<7+rnd(r,c,9)*4)v-=.9;return STONE[clamp(Math.round(v),1,6)]});
      if(ch<.14){let X=a+6+rnd(c,r,sd)*(b-a-12),Y=y0+1;for(let k=0;k<11&&Y<y1-2;k++){p.p(X,Y,STONE[1]);p.p(X+1,Y,STONE[5]);Y++;X+=rnd(k,c,sd+r)>.5?1:rnd(k,c,sd)>.6?-1:0}}}}
  /* a little moss low down */
  p.each(6,62,116,26,(x,y)=>{const n=noise(x/9,y/5,sd+40)+(y-62)/60;return n>.98&&rnd(x,y,sd)>.25?MOSS[clamp(floor((n-.98)*9),0,2)]:null});
  /* ribs */
  for(const e of[0,1])for(let y=0;y<88;y++){const r=floor(y/22),j=y%22;for(let i=0;i<6;i++){const X=e?127-i:i;p.p(X,y,j===21?STONE[0]:STONE[clamp((i===5?1:i===4?3:4)+(j===0?1:0)-(j===20?1:0)+(e?-0:0),0,6)])}}
  ao(p);return p}
/* darker towards the floor and the ceiling */
function ao(p){p.each(0,0,128,88,(x,y)=>{const k=Math.min(y,(87-y)*.8),m=k<1?.5:k<3?.68:k<6?.84:1;if(m===1)return null;const c=p.d[y*128+x];return(255<<24|(c>>16&255)*m<<16|(c>>8&255)*m<<8|(c&255)*m)>>>0})}
const DW=28,DH=66;   // a door: half its width, and its height
function planks(p,x0,y0,w,h,n,fx=1){p.each(x0,y0,w,h,(x,y)=>{const k=(x-x0)/w*n,i=floor(k),f=k-i,sh=rnd(i,7)*1.2;if(f<1/(w/n))return WOOD[0];let v=2.2+sh+(noise(i*9+x/2.2,y/13,4)-.5)*1.7;if(f<2.2/(w/n))v+=1;if(f>1-1.3/(w/n))v-=.9;return WOOD[clamp(Math.round(v),1,5)]})}
function band(p,x0,y,w){p.rect(x0,y,w,5,IRON[1]);p.rect(x0,y,w,1,IRON[3]);p.rect(x0,y+4,w,1,IRON[0]);for(let x=x0+4;x<x0+w-2;x+=9){p.rect(x,y+1,3,3,IRON[2]);p.p(x,y+1,IRON[4]);p.p(x+2,y+3,IRON[0])}}
const LEAF=(()=>{const p=new Pic(64,66);planks(p,0,0,64,66,6);band(p,0,9,64);band(p,0,48,64);p.ell(51,33,5,6,IRON[1]);p.ell(51,33,3.4,4.4,IRON[3]);p.ell(51,33,2,3,WOOD[1]);p.rect(49,27,5,3,IRON[4]);return p})();
function doorway(sd,leaf){const p=masonry(sd),y0=88-DH;
  /* pale frame stones round it, so that a door shows from far off */
  for(let y=y0-8;y<88;y++)for(const e of[-1,1]){const j=(y-y0+8)%15;for(let i=0;i<8;i++){const X=e<0?64-DW-1-i:64+DW+i;p.p(X,y,i===7||j===14?STONE[0]:STONE[clamp((j===0||i===0?6:5)-(j===13?1:0)-(i>5?1:0),0,6)])}}
  for(let x=64-DW-8;x<64+DW+8;x++)for(let j=0;j<8;j++){const i=(x-64+DW+8)%18;p.p(x,y0-8+j,i===17||j===7?STONE[0]:STONE[j===0||i===0?6:5])}
  p.rect(64-6,y0-10,12,10,STONE[5]);p.rect(64-6,y0-10,12,1,STONE[6]);p.rect(64-6,y0-10,1,10,STONE[6]);p.rect(64+5,y0-9,1,9,STONE[2]);
  if(leaf)for(let y=0;y<66;y++)for(let x=0;x<2*DW;x++){const sh=x<1||y<2?.45:1,c=LEAF.d[y*64+floor(x*64/(2*DW))];p.p(64-DW+x,y0+y,(255<<24|(c>>16&255)*sh<<16|(c>>8&255)*sh<<8|(c&255)*sh)>>>0)}
  p.each(64-DW,86,2*DW,2,(x,y)=>leaf?WOOD[0]:null);return p}
function flags(){const p=new Pic(128,128),ys=[0,30,64,96,128];for(let r=0;r<4;r++){const cs=r&1?[0,40,86,128]:[0,26,66,98,128];for(let c=0;c+1<cs.length;c++){const a=cs[c],b=cs[c+1],y0=ys[r],y1=ys[r+1],t=2.35+(rnd(r,c,3)-.5)*1.1;
    p.each(a,y0,b-a,y1-y0,(x,y)=>{const i=x-a,j=y-y0,w=b-a-1,h=y1-y0-1;if(i>=w-0||j>=h)return STONE[0];if((i<2||i>w-3)&&(j<2||j>h-3)&&i+j<3)return STONE[0];let v=t+(noise(x/11,y/11,8)-.5)*.9;if(j===0||i===0)v+=1;if(j===h-1||i===w-1)v-=.9;return STONE[clamp(Math.round(v),1,5)]})}}
  for(let k=0;k<16;k++){const x=6+rnd(k,1)*116,y=6+rnd(k,2)*116;p.rect(x,y,2,1,STONE[1]);p.p(x,y+1,STONE[4])}return p}
function vault(){const p=new Pic(128,128);for(let r=0;r<4;r++)for(let c=0;c<4;c++){const o=r&1?16:0,a=c*32,y0=r*32,t=1.75+(rnd(r,c,21)-.5)*.9;p.each(a,y0,32,32,(x,y)=>{const i=(x+o)%32,j=y-y0;if(i===31||j===31)return STONE[0];let v=t+(noise(x/12,y/12,5)-.5)*1.1;if(i===0||j===0)v+=.7;if(i===30||j===30)v-=.6;return STONE[clamp(Math.round(v),0,4)]})}return p}
/* ---------- rooms ----------
   Furniture that stands along a wall is part of the wall: the same 128 by 88 dots, with the pieces where the line drawing has them (PAN in index.html).
   u: -1 to 1 along the wall, v: 0 at the floor to 2 at the ceiling. Capitals are untouched, small letters already searched */
const BU=u=>Math.round(64+u*64),BV=v=>Math.round(88-v*44),BOOKS=[['#3a1018','#7c2430','#b8443c'],['#10283c','#24567c','#4c8cb0'],['#1a3420','#34683c','#68a054'],['#3c2410','#80501c','#c48c38'],['#2a1840','#54347c','#8c64b4'],['#3a3434','#7c7068','#c0b4a0']],MAIL=['#22222e','#484c60','#7c839c','#b8c0d4','#f4f8ff'],BRASS=['#5a2c14','#9c5c1e','#d89a34','#ffd75e','#fff6b0'];
function niche(p,w,top){const x0=64-w,x1=64+w;p.each(x0-5,top-5,w*2+10,93-top,(x,y)=>{const e=Math.abs(x-64)/w,a=top+(e*e)*12;if(y<a-5)return null;const inn=x>=x0&&x<x1&&y>=a;if(!inn){const j=(y-top+50)%13;return j===12||x===x0-5||x===x1+4?STONE[0]:STONE[j===0||x===x0-4?6:4]}
  const k=clamp(Math.min(x-x0,x1-1-x)/7)+clamp((y-a)/9)*.6;return ramp(['#0a0812','#151020','#221a2e','#30263c'],k*1.5+(noise(x/5,y/5,9)-.5)*.9,x,y)});p.rect(x0-5,85,w*2+10,3,STONE[3]);p.rect(x0-5,85,w*2+10,1,STONE[5])}
function shelves(full){const p=masonry(11),x0=BU(-.84),x1=BU(.84),y0=BV(1.68);p.rect(x0-1,y0-1,x1-x0+2,89-y0,WOOD[0]);p.each(x0,y0,x1-x0,88-y0,(x,y)=>x<x0+5||x>=x1-5||y<y0+6?ramp(WOOD,(y===y0||x===x0||x===x1-5?4.2:2.6)+(noise(x/(y<y0+6?9:2),y/(y<y0+6?2:9),3)-.5)*1.4,x,y):ramp(['#120810','#1e0e16','#2c1620'],(y%24)/12+.2,x,y));
  for(const[sy,n]of[[BV(1),0],[BV(.5),1],[86,2]]){const top=n===0?y0+6:n===1?BV(1)+4:BV(.5)+4;let x=x0+6,i=0;
    while(x<x1-8){const w=3+floor(rnd(i,n,4)*4),h=(sy-top)*(.66+rnd(i,n,5)*.28),c=BOOKS[floor(rnd(i,n,6)*6)],gap=full?rnd(i,n,7)>.9:rnd(i,n,7)>.16;if(!gap){const lean=rnd(i,n,8)>.9?2:0;for(let y=0;y<h;y++)for(let a=0;a<w;a++){const X=x+a+Math.round(lean*(y/h)),b=y/h;p.p(X,sy-1-y,a===w-1?'#0c060c':(b>.72&&b<.8||b>.16&&b<.22)?(rnd(i,n,9)>.4?BRASS[a===0?3:2]:c[0]):c[a===0?2:a<w-2?1:0])}x+=lean}x+=w;i++}
    p.rect(x0+5,sy,x1-x0-10,4,WOOD[2]);p.rect(x0+5,sy,x1-x0-10,1,WOOD[4]);p.rect(x0+5,sy+3,x1-x0-10,1,WOOD[0])}
  if(!full){const a=x1-6,c=y0+7;for(let i=0;i<5;i++)p.line(a,c,a-20+i*4,c+3+i*5,'#8a8296');for(let j=1;j<4;j++)p.path([0,1,2,3,4].map(i=>[a+(-20+i*4)*j/4,c+(3+i*5)*j/4+1]),'#8a8296');for(const[x,y,c]of[[40,BV(.5)-4,1],[58,82,3]]){p.rect(x,y,13,4,BOOKS[c][1]);p.rect(x,y,13,1,BOOKS[c][2]);p.rect(x+1,y+2,11,1,'#e6d3aa')}}
  /* a candle on top */ao(p);return p}
function coffin(shut){const p=masonry(27);niche(p,40,BV(1.86));const P=[[BU(-.5),88],[BU(-.5),BV(1.3)],[BU(-.28),BV(1.66)],[BU(.28),BV(1.66)],[BU(.5),BV(1.3)],[BU(.5),88]],Q=[[BU(-.38),84],[BU(-.38),BV(1.24)],[BU(-.2),BV(1.52)],[BU(.2),BV(1.52)],[BU(.38),BV(1.24)],[BU(.38),84]],S=['#2c3444','#4a566c','#74849c','#a4b4c4','#dce8e8'];
  const grow=(R,k)=>R.map(([x,y])=>[64+(x-64)*k,y===88||y===84?y:50+(y-50)*k]);p.poly(grow(P,1.05),INK);p.poly(P,(x,y)=>ramp(S,2.5-(x-64)/32*.9-(y-40)/70+(noise(x/6,y/6,3)-.5)*1.1,x,y));
  if(shut){p.poly(Q,(x,y)=>ramp(S,2+(x-64)/40*.7+(noise(x/5,y/7,6)-.5)*.9,x,y));p.path(Q.concat([Q[0]]),S[0]);p.path(Q.map(([x,y])=>[x+1,y+1]),S[4]);
    /* a sleeping face and folded hands, cut in the stone */p.ell(64,33,8,10,S[3]);p.ell(65,34,7,9,S[2]);p.ell(63,32,6,8,S[4]);p.ell(64,33,6,8,S[3]);p.rect(59,32,4,1,S[0]);p.rect(66,32,4,1,S[0]);p.rect(64,33,1,4,S[1]);p.rect(61,39,7,1,S[0]);p.path([[54,31],[57,22],[64,19],[71,22],[74,31]],S[1]);
    for(const s of[-1,1]){p.line(64+s*13,48,64+s*2,58,S[1],4);p.line(64+s*13,47,64+s*2,57,S[3],3)}p.rect(62,46,4,34,BRASS[1]);p.rect(62,46,3,34,BRASS[3]);p.rect(55,52,18,4,BRASS[1]);p.rect(55,52,18,3,BRASS[3]);p.rect(62,46,1,34,BRASS[4]);p.rect(55,52,18,1,BRASS[4])}
  else{p.poly(Q,(x,y)=>ramp(['#07060c','#120e1a','#1e1826'],(y-20)/50+(noise(x/4,y/4,2)-.5),x,y));const B=['#7c6460','#b69c80','#e6d3aa','#fff6dc'];p.ell(63,68,6,6,B[1]);p.ell(62,67,5,5,B[2]);p.rect(59,67,3,3,INK);p.rect(64,67,3,3,INK);p.rect(60,73,6,1,B[0]);for(const[a,b,c,d]of[[50,82,62,78],[66,81,79,83],[55,84,70,79],[74,76,78,83]]){p.line(a,b,c,d,B[0],3);p.line(a,b-1,c,d-1,B[2])}
    p.poly([[86,88],[92,30],[101,24],[107,34],[104,88]],INK);p.poly([[87,88],[93,32],[100,26],[105,35],[102,88]],(x,y)=>ramp(S,2.6-(x-94)/14+(noise(x/5,y/6,3)-.5),x,y))}
  ao(p);return p}
function blade(p,x,y0,y1){p.rect(x-3,y0+4,7,y1-y0-14,INK);p.poly([[x-2.5,y0+5],[x+.5,y0],[x+3.5,y0+5],[x+3.5,y1-10],[x-2.5,y1-10]],(a)=>MAIL[a<x?4:a===x?2:3]);p.rect(x-8,y1-11,17,4,BRASS[1]);p.rect(x-8,y1-11,17,2,BRASS[3]);p.rect(x-1,y1-7,4,8,WOOD[2]);p.rect(x-1,y1-7,1,8,WOOD[4]);p.ell(x+.5,y1+2,2.5,2.5,BRASS[3])}
function rack(full){const p=masonry(42);for(const v of[1.3,.5]){const y=BV(v);p.rect(BU(-.86),y-5,BU(.86)-BU(-.86),11,INK);p.each(BU(-.86)+1,y-4,BU(.86)-BU(-.86)-2,9,(x,a)=>ramp(WOOD,(a===y-4?4.4:a===y+4?1:2.8)+(noise(x/11,a/2,7)-.5)*1.3,x,a));for(const u of[-.78,.78]){p.ell(BU(u),y,2.4,2.4,IRON[1]);p.ell(BU(u)-.5,y-.5,1.4,1.4,IRON[3])}}
  if(full){blade(p,BU(-.55),BV(1.62),BV(.3));
    {const x=BU(-.1),y=BV(1.4);p.rect(x-2,BV(1.68),5,BV(.08)-BV(1.68),INK);p.rect(x-1,BV(1.66),3,BV(.1)-BV(1.66),WOOD[3]);p.rect(x-1,BV(1.66),1,BV(.1)-BV(1.66),WOOD[5]);p.poly([[x+2,y-9],[x+11,y-14],[x+17,y-6],[x+18,y+4],[x+14,y+13],[x+2,y+7]],INK);p.poly([[x+2,y-7],[x+10,y-12],[x+15,y-5],[x+16,y+4],[x+13,y+10],[x+2,y+5]],(a)=>MAIL[a>x+12?4:a>x+7?3:2]);p.rect(x-5,y-5,5,10,MAIL[1]);p.rect(x-5,y-5,5,2,MAIL[3])}
    {const x=BU(.5);p.rect(x-2,BV(1.5),5,BV(.25)-BV(1.5),INK);p.rect(x-1,BV(1.48),3,BV(.27)-BV(1.48),WOOD[2]);p.rect(x-1,BV(1.48),1,BV(.27)-BV(1.48),WOOD[4]);p.poly([[x+.5,BV(1.78)],[x+7,BV(1.5)],[x+.5,BV(1.32)],[x-6,BV(1.5)]],INK);p.poly([[x+.5,BV(1.74)],[x+5,BV(1.5)],[x+.5,BV(1.35)],[x-4,BV(1.5)]],a=>MAIL[a<=x?4:2]);p.rect(x-3,BV(1.33),7,3,'#a8242c')}}
  else{p.line(BU(.3),BV(.42),BU(.44),85,WOOD[2],3);p.line(BU(.3)-1,BV(.42),BU(.44)-1,85,WOOD[4]);for(const u of[-.55,-.1,.5]){p.rect(BU(u)-1,BV(1.3)-1,3,8,IRON[1]);p.rect(BU(u)-1,BV(1.3)-1,1,7,IRON[3])}}
  ao(p);return p}
function suit(full){const p=masonry(3);niche(p,34,BV(1.9));const x=64;p.rect(x-2,BV(1.5),5,BV(.06)-BV(1.5),INK);p.rect(x-1,BV(1.5),3,BV(.06)-BV(1.5),WOOD[3]);p.rect(x-20,BV(.1),41,6,INK);p.rect(x-19,BV(.1)+1,39,4,WOOD[3]);p.rect(x-19,BV(.1)+1,39,1,WOOD[5]);
  if(!full){p.rect(x-20,BV(1.34),41,6,INK);p.rect(x-19,BV(1.34)+1,39,4,WOOD[3]);p.rect(x-19,BV(1.34)+1,39,1,WOOD[5]);ao(p);return p}
  const M=(a,b,k=0)=>ramp(MAIL,2.9+k-(a-x)/18-(b-BV(1.2))/34+(noise(a/5,b/5,4)-.5)*.6,a,b),pl=(R,k)=>{const cx=R.reduce((n,q)=>n+q[0],0)/R.length,cy=R.reduce((n,q)=>n+q[1],0)/R.length;p.poly(R.map(([a,b])=>[a+Math.sign(a-cx)*1.6,b+Math.sign(b-cy)*1.6]),INK);p.poly(R,(a,b)=>M(a,b,k))};
  pl([[x-15,BV(.72)],[x+15,BV(.72)],[x+19,BV(.34)],[x-19,BV(.34)]],-.9);for(let i=-3;i<4;i++)p.line(x+i*5,BV(.7),x+i*6,BV(.36),MAIL[0]);
  pl([[x-17,BV(1.3)],[x-8,BV(1.38)],[x+8,BV(1.38)],[x+17,BV(1.3)],[x+15,BV(.7)],[x-15,BV(.7)]],0);p.line(x,BV(1.3),x,BV(.74),MAIL[1]);p.line(x+1,BV(1.3),x+1,BV(.74),MAIL[4]);p.rect(x-15,BV(.8),31,4,'#714230');p.rect(x-15,BV(.8),31,1,'#b0784c');p.rect(x-3,BV(.8)-1,7,6,BRASS[3]);p.rect(x-1,BV(.8)+1,3,2,INK);
  for(const s of[-1,1]){p.ell(x+s*20,BV(1.2),9,9,INK);p.ell(x+s*20,BV(1.2),7.5,7.5,(a,b,u,v)=>ramp(MAIL,2.8-u*1.1-v*1.3,a,b))}
  p.ell(x,BV(1.58),11,11,INK);p.ell(x,BV(1.58),9.5,9.8,(a,b,u,v)=>ramp(MAIL,2.9-u*1.2-v*.8,a,b));p.rect(x-8,BV(1.58)-1,17,3,INK);p.rect(x-1,BV(1.58)+2,2,7,INK);p.poly([[x-2,BV(1.78)],[x+3,BV(1.78)],[x+12,BV(1.94)+4],[x+4,BV(1.94)]],'#a8242c');p.line(x-1,BV(1.8),x+5,BV(1.94)+1,'#dc4a38',2);ao(p);return p}
/* plain wall, but one stone sits loose in it and lets the cold through */
function oddWall(){const p=masonry(3),x0=BU(-.32),x1=BU(.3),y0=BV(1.2),y1=BV(.8);p.rect(x0-1,y0-1,x1-x0+2,y1-y0+2,STONE[0]);p.each(x0,y0+1,x1-x0,y1-y0-1,(x,y)=>{const i=x-x0,j=y-y0;return ramp(['#2c3040','#4a5266','#747f90','#a0aab4','#ccd4d4'],2+(noise(x/6,y/4,9)-.5)*1.2+(j===1||i===0?1.3:0)-(j===y1-y0-1||i===x1-x0-1?1.3:0),x,y)});
  for(const P of[[[x0,y0],[x0-4,y0-7],[x0-1,y0-14],[x0-6,y0-19]],[[x1,y1],[x1+6,y1+6],[x1+3,y1+13],[x1+8,y1+18]],[[x1-4,y0],[x1+3,y0-8]],[[x0+10,y1],[x0+5,y1+9]]]){p.path(P.map(([x,y])=>[x+1,y]),STONE[5]);p.path(P,'#07060c',2)}p.path([[62,y0+2],[58,y0+7],[65,y0+10],[62,y1-2]],'#22303c');
  for(let i=0;i<7;i++)p.p(x0+3+i*6,y1+3+(i*5)%4,STONE[5]);return p}
/* what the walls and floors of each kind of room are made of */
function panelled(){const p=masonry(11);p.each(0,38,128,50,(x,y)=>{const i=x%32,j=y-38;if(j<5)return ramp(WOOD,j===0?4.6:j===4?.6:3.2,x,y);if(y>82)return ramp(WOOD,y===83?3.8:2,x,y);const e=i<4||i>27||j<9||y>78;return ramp(WOOD,(e?2.7:1.9)+(i===0||i===28?-1.6:i===4||j===9?-1.3:i===27||y===78?1:0)+(noise(x/2.2,y/12,6)-.5)*1.2,x,y)});ao(p);return p}
function carved(s,gold){const p=masonry(s),C=gold?BRASS:STONE.slice(1);p.each(0,16,128,15,(x,y)=>{const j=y-16;if(j===0||j===14)return STONE[0];if(j===1||j===12)return C[3];if(j===13||j===2)return C[1];const i=x%16-7.5,v=j-7,r=Math.hypot(i,v*1.1);return gold?(r<3?C[4]:r<4.6?C[1]:Math.abs(i)>6?C[3]:C[2]):(Math.abs(i)<3.4&&v>-4&&v<3?((v===0||v===-1)&&Math.abs(Math.abs(i)-1.5)<1?INK:C[3]):v>2&&Math.abs(i)<2?C[2]:C[1])});return p}
function boards(cs,sd,straw){const p=new Pic(128,128);p.each(0,0,128,128,(x,y)=>{const r=floor(x/16),i=x%16,o=floor(rnd(r,sd)*64),j=(y+o)%64;if(i===15||j===63)return cs[0];return ramp(cs,2.1+(rnd(r,floor((y+o)/64),sd)-.5)*1.3+(i===0?.8:0)+(noise(x/2.2,y/17,sd+1)-.5)*1.5,x,y)});for(let r=0;r<8;r++)for(const j of[3,59]){const y=(j-floor(rnd(r,sd)*64)+128)%64;for(const k of[0,64]){p.p(r*16+4,y+k,cs[0]);p.p(r*16+10,y+k,cs[0])}}if(straw)for(let i=0;i<70;i++){const x=rnd(i,1)*120,y=rnd(i,2)*120,a=rnd(i,3)*6;p.line(x,y,x+cos(a)*7,y+sin(a)*7,i&1?'#c8a050':'#8c6c34')}return p}
function carpet(){const p=boards(WOOD,5);p.each(8,8,112,112,(x,y)=>{const e=Math.min(x-8,119-x,y-8,119-y);if(e<1)return'#2a0c14';if(e<3)return BRASS[2];if(e<8)return'#54141e';if(e<10)return BRASS[1];const d=(Math.abs(x%28-14)+Math.abs(y%28-14));return ramp(['#4a0e1a','#6e1822','#96282c','#c44838'],d<4?2.9:d<6?.3:1.3+(noise(x/3,y/3,2)-.5)*.8,x,y)});return p}
function checks(a,b,sd){const p=new Pic(128,128);p.each(0,0,128,128,(x,y)=>{const i=x%32,j=y%32,c=((x>>5)+(y>>5))&1?a:b;if(i===31||j===31)return STONE[0];return ramp(c,1.6+(noise(x/9,y/9,sd)-.5)*1.3+(i===0||j===0?.9:0)-(i===30||j===30?.7:0)+(rnd(x>>5,y>>5,sd)-.5)*.5,x,y)});return p}
const roomTiles=()=>({pan:{B:sizes(shelves(true)),b:sizes(shelves(false)),S:sizes(coffin(true)),s:sizes(coffin(false)),W:sizes(rack(true)),w:sizes(rack(false)),M:sizes(suit(true)),m:sizes(suit(false))},odd:sizes(oddWall()),
  walls:{library:sizes(panelled()),crypt:sizes(carved(27)),vault:sizes(carved(42,1))},
  floors:{library:sizes(carpet()),store:sizes(boards(['#1c1210','#3c2820','#5c4030','#7c5a40','#a07c58'],9,1)),crypt:sizes(checks(['#1e2436','#303a52','#46546e','#64748c'],['#161a28','#242c40','#364058','#4c5a74'],4)),armory:sizes(checks(['#3a2024','#5c3230','#80483e','#a4644c'],['#2c2630','#443c48','#605664','#807688'],6)),vault:sizes(checks(['#4c3014','#8c5c20','#c08c34','#ecc458'],['#1c1a30','#2e2c4c','#444470','#605f94'],8))}});
let RT=null;
let TILES=null;const tiles=()=>TILES||(TILES={wall:[3,11,27,42].map(s=>sizes(masonry(s))),door:sizes(doorway(8,true)),gate:sizes(doorway(8,false)),leaf:LEAF,floor:sizes(flags()),roof:sizes(vault())});

/* ---------- the view down a passage ----------
   cam: {x,y} where you stand, in squares; a: which way, in quarter turns (0 north, 1 east); c: how far behind that spot the eye is.
   gate: a door being walked through: {id, open, gone}. */
const edgeN=(lv,x,y)=>y<=0||y>=N?1:lv.wn[y*N+x],edgeW=(lv,x,y)=>x<=0||x>=N?1:lv.ww[y*N+x];
const ZB=new Float32Array(W),BOT=new Int16Array(W),TOP=new Int16Array(W);
function hall(out,lv,cam,gate,lamps){
  const T=tiles(),rm=lv.room,RM=rm?RT||(RT=roomTiles()):null,d=out.d,A=cam.a*PI/2,Dx=sin(A),Dy=-cos(A),Rx=-Dy,Ry=Dx,Px=cam.x,Py=cam.y,c=cam.c===undefined?1.2:cam.c,Ex=Px-c*Dx,Ey=Py-c*Dy,square=Math.abs(cam.a-Math.round(cam.a))<1e-4,K=.5/.7/160;
  /* more light from torches on the wall, on the title screen */
  const more=lamps?(x,y)=>{let l=0;for(const q of lamps){const r=(x-q[0])**2+(y-q[1])**2;l+=q[2]/(1+r*3.2)}return l}:null;
  for(let X=0;X<W;X++){const s=(X+.5-160)*K,rx=Dx+s*Rx,ry=Dy+s*Ry;let t=.7,mx,my;
    if(square){const q=.7-c+1e-4;mx=floor(Px+q*Dx);my=floor(Py+q*Dy)}
    else{/* start where the line of sight enters the square you stand on */mx=floor(Px);my=floor(Py);let a=.02,b=99;for(const[e,r,m]of[[Ex,rx,mx],[Ey,ry,my]]){if(Math.abs(r)<1e-9)continue;let u=(m-e)/r,v=(m+1-e)/r;if(u>v){const w=u;u=v;v=w}a=Math.max(a,u);b=Math.min(b,v)}if(a>b){ZB[X]=99;BOT[X]=TOP[X]=110;continue}t=a+1e-5}
    const sx=rx>0?1:-1,sy=ry>0?1:-1;let z=99,u=0,kind=0,id=0,side=0,fr=null;
    for(let n=0;n<40;n++){const tx=Math.abs(rx)<1e-9?1e9:((sx>0?mx+1:mx)-Ex)/rx,ty=Math.abs(ry)<1e-9?1e9:((sy>0?my+1:my)-Ey)/ry;let e;
      if(tx<ty){t=tx;const gx=sx>0?mx+1:mx;e=my<0||my>=N?1:edgeW(lv,gx,my);u=sx>0?Ey+t*ry-my:my+1-Ey-t*ry;id=400+my*N+gx;side=1;if(!e)mx+=sx}
      else{t=ty;const gy=sy>0?my+1:my;e=mx<0||mx>=N?1:edgeN(lv,mx,gy);u=sy<0?Ex+t*rx-mx:mx+1-Ex-t*rx;id=gy*N+mx;side=0;if(!e)my+=sy}
      if(e&&gate&&gate.id===id){fr={z:t,u,id,side};if(side)mx+=sx;else my+=sy;continue}
      if(e){z=t;kind=e;break}if(t>SPAN+1)break}
    ZB[X]=z;if(z>=99){BOT[X]=TOP[X]=110;continue}
    let tl=kind===2?T.door:null;if(!tl&&rm&&mx>=0&&my>=0&&mx<N&&my<N){const c=my*N+mx,k=c*4+(side?sx>0?1:3:sy>0?2:0),q=lv.pan[k],o=rm[c];tl=q?RM.pan[q.off?q.k.toLowerCase():q.k]:lv.odd[k]!==undefined?RM.odd:o?RM.walls[lv.rooms[o-1].kind]:null}
    wall(out,X,z,u,side,tl||T.wall[floor(rnd(id,5)*4)],rx,ry,0);
    if(fr)FRONT.push([X,fr,rx,ry])}
  /* floor and ceiling, a row at a time */
  const ft=T.floor,rt=T.roof,lat=Math.abs(Rx)>.7;
  for(let y=0;y<H;y++){const up=y<110,z=77/(up?109.5-y+.5:y-109.5);if(z>SPAN+1)continue;
    const ml=clamp(floor(Math.log2(Math.max(1,z*.57*1.25))),0,4),md=clamp(floor(Math.log2(Math.max(1,z*z/77*128*.8))),0,4),mip=lat?md*5+ml:ml*5+md,t0=(up?rt:ft)[mip],tw=t0.w,th=t0.h,x0=Ex+z*(Dx-160*K*Rx+.5*K*Rx),y0=Ey+z*(Dy-160*K*Ry+.5*K*Ry),ix=z*K*Rx,iy=z*K*Ry;
    for(let X=0;X<W;X++){if(up?y>=TOP[X]:y<BOT[X])continue;const gx=x0+X*ix,gy=y0+X*iy,cx=floor(gx),cy=floor(gy),fx=gx-cx,fy=gy-cy;
      if(cx<0||cy<0||cx>=N||cy>=N){d[y*W+X]=col(NIGHT);continue}
      let l=lit((gx-Px)**2+(gy-Py)**2);if(more)l=Math.min(ZONES-1.01,l+more(gx,gy)*(ZONES-1)*.8);
      const f=lv.feat[cy*N+cx],o=rm&&!up?rm[cy*N+cx]:0,td=(o?RM.floors[lv.rooms[o-1].kind][mip]:t0).d;
      if(f&&fx>.235&&fx<.765&&fy>.235&&fy<.765&&(up?f==='U':f==='D'||f==='P')){d[y*W+X]=up?shaft(gx,gy,Ex,Ey,z,cx,cy,l):hole(f,fx,fy,gx,gy,Ex,Ey,cx,cy,l,X,y);continue}
      /* a worn rim round an opening, and shade along the foot of a wall */
      let m=0;if(f&&(up?f==='U':f==='D'||f==='P')&&fx>.2&&fx<.8&&fy>.2&&fy<.8)m=up?2:f==='D'?(fx>.215&&fx<.785&&fy>.215&&fy<.785?-5:3.4):-2.2;
      else{const q=.085;if((fx<q&&edgeW(lv,cx,cy))||(fx>1-q&&edgeW(lv,cx+1,cy))||(fy<q&&edgeN(lv,cx,cy))||(fy>1-q&&edgeN(lv,cx,cy+1)))m=-1.6}
      const tu=fx*tw|0,tv=fy*th|0,zz=clamp(l+m-(up?1.1:.3),0,ZONES-1.01);let k=zz|0;if(zz-k>BAYER[(tv&3)*4+(tu&3)])k++;
      const q=td[tv*tw+tu],L=LUT[k];d[y*W+X]=(255<<24|L[2][q>>16&255]<<16|L[1][q>>8&255]<<8|L[0][q&255])>>>0}}
  /* the door you are walking through: its leaf swings away from you, and its frame melts as you pass */
  if(gate){let lf=null;if(gate.open>0){const g=gate,a=g.open*1.72,hw=DW/128;/* hinge on the left as seen from this side */const hx=g.x-Rx*hw,hy=g.y-Ry*hw,vx=Rx*cos(a)+Dx*sin(a),vy=Ry*cos(a)+Dy*sin(a);lf={hx,hy,vx,vy,l:hw*2}}
    for(const[X,q,rx,ry]of FRONT){if(lf){/* where the line of sight meets the leaf */const de=rx*lf.vy-ry*lf.vx;if(Math.abs(de)>1e-6){const t=((lf.hx-Ex)*lf.vy-(lf.hy-Ey)*lf.vx)/de,m=((lf.hx-Ex)*ry-(lf.hy-Ey)*rx)/de;if(m>=0&&m<=lf.l&&t>.2&&t<ZB[X]){const yt=110-77/t,yb=110+77/t,y0=yb-(yb-yt)*DH/88,L=floor(clamp(lit((Ex+t*rx-Px)**2+(Ey+t*ry-Py)**2)-1,0,ZONES-1.01)),tu=clamp(m/lf.l*64|0,0,63);for(let y=Math.max(0,Math.ceil(y0));y<Math.min(H,yb);y++){const tv=clamp((y+.5-y0)/(yb-y0)*66|0,0,65);if(BAYER[(tv&3)*4+(tu&3)]<gate.gone)continue;d[y*W+X]=dim(LEAF.d[tv*64+tu],L)}}}}
      wall(out,X,q.z,q.u,q.side,T.gate,rx,ry,gate.gone,lf?1:0)}}
  FRONT.length=0;
  function wall(out,X,z,u,side,tile,rx,ry,gone,holed){const h=77/z,y0=110-h,y1=110+h,a=Math.max(0,Math.ceil(y0-.5)),b=Math.min(H,Math.ceil(y1-.5));if(holed===undefined){TOP[X]=a;BOT[X]=b}
    const gx=Ex+z*rx,gy=Ey+z*ry,len=Math.hypot(rx,ry),fac=Math.abs(side?rx:ry)/len;let l=lit((gx-Px)**2+(gy-Py)**2)-(1-fac)*1.1+.35;if(more)l+=more(gx,gy)*(ZONES-1);l=clamp(l,0,ZONES-1.01);
    /* how many of the wall's dots fall on one of ours, across and down */
    const dz=(side?Math.abs((Rx*ry-rx*Ry)/(rx*rx)):Math.abs((Ry*rx-ry*Rx)/(ry*ry)))*K*Math.abs(z*(side?rx:ry)),mu=clamp(floor(Math.log2(Math.max(1,dz*128*.9))),0,4),mv=clamp(floor(Math.log2(Math.max(1,z*.57*1.05))),0,4),t=tile[mv*5+mu],tw=t.w,th=t.h,tu=clamp(u*tw|0,0,tw-1),li=l|0,lf=l-li,in_=Math.abs(u-.5)<DW/128,top=y1-(y1-y0)*DH/88;
    for(let y=a;y<b;y++){if(holed!==undefined&&in_&&y>=top){continue}const tv=clamp((y+.5-y0)/(y1-y0)*th|0,0,th-1),B=BAYER[(tv&3)*4+(tu&3)];if(gone&&B<gone)continue;const q=t.d[tv*tw+tu],L=LUT[lf>B?li+1:li];out.d[y*W+X]=(255<<24|L[2][q>>16&255]<<16|L[1][q>>8&255]<<8|L[0][q&255])>>>0}}
}
const FRONT=[];
/* looking into an opening in the floor. The line of sight goes on down until it meets a side, a step or the dark.
   P: a ragged pit with two broken boards across it. D: stairs, going down to the north */
const EYE=.34375;
function hole(f,fx,fy,gx,gy,Ex,Ey,cx,cy,l,X,y){
  if(f==='P'){const a=fx-.5,b=fy-.5,rag=.235+noise(fx*16,fy*16,cx+cy)*.05;if(Math.max(Math.abs(a),Math.abs(b))>rag){const k=clamp(l-2.4,0,ZONES-1)|0;return dim(col(STONE[1+(rnd(fx*40|0,fy*40|0)*2.4|0)]),k)}
    /* boards */
    for(const s of[1,-1]){const u=(a+s*b)*.7071,v=(a-s*b)*.7071;if(Math.abs(u)<.042&&!(s>0&&v>-.05&&v<.1)){const e=Math.abs(u),n=rnd(v*40|0,s);return dim(col(WOOD[e>.034?1:n>.8?2:u*s<-.018?4:3]),Math.max(4,clamp(l+1.5,0,ZONES-1)|0))}}
    const dx=gx-Ex,dy=gy-Ey;let m=9;for(const[g,v,c]of[[gx,dx,cx],[gy,dy,cy]]){if(Math.abs(v)<1e-6)continue;const w=(v>0?c+.77:c+.23),q=(w-g)/v;if(q>0)m=Math.min(m,q)}
    const dp=m*Math.hypot(dx,dy);return dp<.035?dim(col(STONE[2]),Math.max(1,l-3)|0):dp<.075?dim(col(STONE[1]),Math.max(1,l-4)|0):col(NIGHT)}
  /* the eye is taken as higher than it is, so that the steps show from any distance */
  const dx=gx-Ex,dy=gy-Ey,len=Math.hypot(dx,dy),s=.008/len,ST=.53/4,RI=.085,DN=.008*1.5;let px=gx,py=gy,dp=0,on=clamp(floor((.765-fy)/ST),0,3);
  for(let i=0;i<110;i++){const v=.765-(py-cy),st=clamp(floor(v/ST),0,3),td=(st+1)*RI-.04;
    if(dp>=td){const face=st<on&&dp-DN<td+RI*.9&&dp>td+DN,e=v/ST-st,k=clamp(Math.max(l,7)+4-st*2.9,1,ZONES-1);return face||e>.84?col(st>1?NIGHT:'#1a1016'):dim(col(e<.38?STONE[6]:STONE[[5,4,3,1][st]]),k|0)}
    on=st;px+=dx*s;py+=dy*s;dp+=DN;const u=px-cx,w=py-cy;if(u<.235||u>.765||w<.235||w>.765){const k=l-2.5-dp*14,j=floor(dp/.06);return k<.5||dp>.2?col(NIGHT):dim(col(STONE[dp/.06-j<.2?1:j&1?3:2]),k|0)}}
  return col(NIGHT)}
/* and up through one in the ceiling: pale light falls down the shaft */
function shaft(gx,gy,Ex,Ey,z,cx,cy,l){const dx=gx-Ex,dy=gy-Ey;let m=9,sd=0;[[gx,dx,cx],[gy,dy,cy]].forEach(([g,v,c],i)=>{if(Math.abs(v)<1e-6)return;const w=v>0?c+.765:c+.235,q=(w-g)/v;if(q>0&&q<m){m=q;sd=i}});
  const up=EYE*m,at=sd?gx+dx*m-cx:gy+dy*m-cy,row=floor(up/.055),br=(floor(at/.13+(row&1)*.5)),e=up/.055-row,f=at/.13+(row&1)*.5-br;
  if(up>.36)return col('#cfe0ff');const c=e<.16||f<.1?'#28304e':rnd(row,br,4)>.5?'#6f80b4':'#5f6ea2';return dim(col(c),clamp(6+up*18+l*.3,0,ZONES-1)|0)}

/* ---------- what lives down here ----------
   Creatures are modelled from rounded parts, lit from the upper left. They stand on the same 20 by 20 grid as the line drawings (ART in index.html):
   g(x,y) is a spot on it, so each fills the same space in both looks. f: {b: breath, -1 to 1; k: 0 at rest, 1 striking; z: asleep}. */
const BW=176,BH=142,FOOT=130,g=(x,y)=>[BW/2+(x-10)*6.72,FOOT-y*5.24],gs=a=>{const o=[];for(let i=0;i<a.length;i+=2)o.push(g(a[i],a[i+1]));return o};
/* a smooth closed line through the points */
const round=(P,n=7)=>{const o=[],L=P.length;for(let i=0;i<L;i++){const a=P[(i+L-1)%L],b=P[i],c=P[(i+1)%L],d=P[(i+2)%L];for(let j=0;j<n;j++){const t=j/n,t2=t*t,t3=t2*t;o.push([0,1].map(k=>.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t2+(3*b[k]-a[k]-3*c[k]+d[k])*t3)))}}return o};
class Beast extends Pic{
  constructor(){super(BW,BH)}
  /* sh: shapes, each [x,y,...] round through those grid points; {l:[x,y,...],w:[...]} a limb with its widths; {e:[x,y,rx,ry]} an oval (radii in dots); {p:[...]} straight-edged */
  part(sh,cs,o={}){const w=this.w,h=this.h,m=new Uint8Array(w*h),q=new Pic(w,h);let x0=w,y0=h,x1=0,y1=0;
    for(const s of Array.isArray(sh[0])||typeof sh[0]==='object'?sh:[sh]){
      if(Array.isArray(s))q.poly(round(gs(s)),1);else if(s.p)q.poly(gs(s.p),1);else if(s.e){const c=g(s.e[0],s.e[1]);q.ell(c[0],c[1],s.e[2],s.e[3],1)}
      else{const L=gs(s.l),n=L.length-1;for(let i=0;i<n;i++){const a=L[i],b=L[i+1],l=Math.max(1,Math.hypot(b[0]-a[0],b[1]-a[1])),A=s.w[Math.min(i,s.w.length-1)]/2,B=s.w[Math.min(i+1,s.w.length-1)]/2;for(let j=0;j<=l;j++){const k=j/l;q.ell(mix(a[0],b[0],k),mix(a[1],b[1],k),mix(A,B,k),mix(A,B,k),1)}}}}
    for(let i=0;i<w*h;i++)if(q.d[i]){m[i]=1;const x=i%w,y=i/w|0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
    if(x1<x0)return this;x0=Math.max(1,x0-1);y0=Math.max(1,y0-1);x1=Math.min(w-2,x1+1);y1=Math.min(h-2,y1+1);
    const D=new Float32Array(w*h),T=new Float32Array(w*h),r=o.r||7;for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const i=y*w+x;if(m[i])D[i]=Math.min(D[i-1]+1,D[i-w]+1,D[i-w-1]+1.4,D[i-w+1]+1.4,99)}
    for(let y=y1;y>=y0;y--)for(let x=x1;x>=x0;x--){const i=y*w+x;if(m[i])D[i]=Math.min(D[i],D[i+1]+1,D[i+w]+1,D[i+w+1]+1.4,D[i+w-1]+1.4)}
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const i=y*w+x;if(m[i]){const k=1-Math.min(D[i]/r,1);T[i]=r*Math.sqrt(1-k*k)}}
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const i=y*w+x;if(m[i])D[i]=(T[i]*2+T[i-1]+T[i+1]+T[i-w]+T[i+w])/6;else D[i]=0}
    if(o.edge!==0){const e=col(o.edge||INK);for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const i=y*w+x;if(!m[i]&&(m[i-1]||m[i+1]||m[i-w]||m[i+w]))this.d[i]=e}}
    const n=cs.length-1,up=o.up||0,tx=o.tex;for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const i=y*w+x;if(!m[i])continue;const nx=(D[i-1]-D[i+1])/2,ny=(D[i-w]-D[i+w])/2,l=(-.5*nx-.62*ny+.6)/Math.sqrt(nx*nx+ny*ny+1);
      let v=clamp(l*1.06)*n+up;if(tx)v+=tx(x,y);v=clamp(v,0,n);let a=floor(v);const fr=clamp((v-a-.5)*2+.5);this.d[i]=col(cs[fr>BAYER[(y&3)*4+(x&3)]?Math.min(n,a+1):a])}
    return this}
  /* things that shine in the dark: eyes, flames */
  shine(x,y,w,h,c){const v=(col(c)&0xffffff|0xfe000000)>>>0;for(let j=0;j<h;j++)for(let i=0;i<w;i++)this.p(Math.round(x)+i,Math.round(y)+j,v)}
  eye(x,y,c,z,w=3,h=2){const[a,b]=g(x,y);this.rect(a-1,b-1,w+2,h+2,INK);if(z)this.rect(a,b+h-1,w,1,'#6a5050');else{this.shine(a,b,w,h,c[0]);this.shine(a+(w>>1),b,1,1,c[1]||'#ffffff')}}
}
const fur=(s,a=1.1)=>(x,y)=>(noise(x/1.6+y*.3,y/4.2,s)-.5)*2*a,skin=(s,a=.7)=>(x,y)=>(noise(x/5,y/5,s)-.5)*2*a,scales=(x,y)=>{const r=y>>2,c=(x+(r&1)*3)%6;return(y&3)===3||c===0?-1:(y&3)===0?.6:0};
const BONE=['#4a3438','#7c6460','#b69c80','#e6d3aa','#fff6dc'],GREENS=['#16281e','#28502c','#44803a','#74ae48','#b0da68'],FLESH=['#4c2630','#84443e','#bc7050','#e6a478','#ffd6a8'],STEEL=['#2b2c40','#555a78','#8f97b4','#cbd3e6','#ffffff'],HIDE=['#2a1620','#4e2a2a','#7c4a34','#ae7546','#dca868'],LEATHER=['#24141a','#48282a','#714230','#9c6440'],RED=['#33081c','#6a1428','#a8242c','#dc4a38','#ff8c54'],ROBE=['#120c24','#241a44','#3c2c68','#5c4894','#8a78c4'],GREY=['#22222e','#41424f','#686a78','#9698a4','#c8cad0'],GOLD=['#5a2c14','#9c5c1e','#d89a34','#ffd75e','#fff6b0'],PALE=['#4a4258','#8a7c90','#c4b4b8','#eadcd4','#ffffff'];
const jag=(p,pts,n,d,c)=>{for(let i=0;i<n;i++){const k=(i+.5)/n,a=g(mix(pts[0],pts[2],k),mix(pts[1],pts[3],k));p.poly([[a[0]-2,a[1]],[a[0]+2.4,a[1]],[a[0]+.2,a[1]+d]],c)}};   // a row of teeth
const claws=(p,x,y,dx,c='#e6d3aa')=>{const[a,b]=g(x,y);for(const i of[-3,0,3]){p.line(a+i,b,a+i+dx,b+4,c);p.p(a+i+dx,b+5,c)}};
const MONSTERS={
rat(p,f){const b=f.b,k=f.k,F=['#281c26','#4a3638','#755a4e','#a5846a','#d4b692'];
  p.part([{l:[16,2.4,18.6,1.4,20.6,3.4,21,7-b*.3,19.6,8.6-b*.5],w:[7,6,5,4,2]}],['#5a2c34','#9c5a58','#d48e80','#f6bca4'],{r:3});
  for(const[x,o]of[[6.4,0],[13.2,1]])p.part([{l:[x,3.6,x-.6,1.8,x-1.2,.5],w:[9,6,4]}],F,{up:-1.2,r:4});
  p.part([[4.5,4.5,6,7.6+b*.15,10,9.3+b*.25,14.4,8.4+b*.2,17,5.2,16.4,1.8,12,.9,7,1.2]],F,{r:17,tex:fur(1)});
  p.part([{e:[14.3,3.6,13,14+b]}],F,{r:11,tex:fur(4)});p.part([{l:[14.6,1.6,14.4,.5,12.4,.3],w:[8,6,5]}],F,{r:4});claws(p,12.2,.5,-2);
  p.part([{l:[7.4,3,7.2+k,1,6+k*1.2,.4],w:[9,7,5]}],F,{r:4});claws(p,5.8+k*1.2,.5,-2);
  p.part([{e:[6.3,8.6,7,7.5]},],['#5a2c34','#8c5050','#c88478','#eeb09c'],{r:5});
  p.part([[7.6,6.8,5.4,7.8+b*.1,3.2,6.6,.9,4.7,.5,3.9,1.6,3.2,4,2.8,6.6,3.4]],F,{r:10,up:.25,tex:fur(7,.8)});
  p.part([{e:[3.9,8,5.6,6.4]}],['#5a2c34','#9c5a58','#d48e80','#f6bca4'],{r:4});
  const[a,c]=g(.5,4.2);p.ell(a+1,c,2.6,2.2,'#f08c8c');p.p(a,c-1,'#ffffff');p.eye(3.1,5.8,['#ff4030','#ffe0a0'],f.z,4,3);
  {const[m,n]=g(1.4,3.1);p.poly([[m,n],[m+16,n-1],[m+13,n+4+k*4],[m+3,n+3+k*5]],'#3c0c18');p.rect(m+1,n,2,5,'#fff6dc');p.rect(m+4,n,2,4,'#e6d3aa')}
  for(const[d,e]of[[-9,-3],[-10,1],[-8,5]])p.line(a+5,c+1,a+5+d*1.1,c+1+e,'#d4b692')},
bat(p,f){const w=f.b*2.4+f.k*1.5,F=['#1e1428','#3a2642','#5e3e5e','#8a5e7a','#bc8c9a'],M=['#2a0e24','#4e1c38','#7c304a','#a84c58'];
  for(const s of[-1,1]){const X=x=>10+s*x,t=11.6+w,pts=[X(1.2),12.4,X(3.6),14.4+w*.5,X(6),16.4+w,X(10.2),14.6+w*1.2,X(9.6),11.2+w*.7,X(8.2),12.2+w*.5,X(7),8.4+w*.35,X(5.4),10+w*.3,X(3.6),7.2,X(2.2),9.4];
    p.part([{p:pts}],M,{r:5,up:-.3,tex:skin(3,.5)});
    for(const e of[[9.6,11.2+w*.7],[7,8.4+w*.35],[3.6,7.2]]){const A=g(X(6),16.2+w),B=g(X(e[0]),e[1]);p.line(A[0],A[1],B[0],B[1],F[2],2);p.line(A[0]-1,A[1],B[0]-1,B[1],F[3])}
    p.part([{l:[X(1.4),12.2,X(6),16.4+w,X(10.2),14.6+w*1.2],w:[6,4.5,2]}],F,{r:3});{const[a,b]=g(X(6),17+w);p.line(a,b,a+s,b-4,BONE[3],2)}}
  p.part([[8.2,11.6,8.4,8.6,9.4,6.6,10.6,6.6,11.6,8.6,11.8,11.6,10,13]],F,{r:10,tex:fur(2,1.3)});
  for(const s of[-1,1]){const x=10+s*1.1;p.part([{l:[x,7,x+s*.1,5.6],w:[3,2]}],F,{r:2});claws(p,x,5.7,0)}
  for(const s of[-1,1])p.part([{p:[10+s*.6,13.6,10+s*2.4,17.8,10+s*2.7,13]}],['#3a2642','#7c4058','#c0707c'],{r:4});
  p.part([{e:[10,12.9,13,11]}],F,{r:10,tex:fur(5,1)});const[a,b]=g(10,12);p.ell(a,b-1,4,3,F[3]);p.rect(a-2,b-2,1,2,INK);p.rect(a+1,b-2,1,2,INK);
  p.poly([[a-7,b+3],[a+7,b+3],[a+4,b+7+f.k*4],[a-4,b+7+f.k*4]],'#4c0c1c');for(const x of[-5,3]){p.rect(a+x,b+3,2,5,'#fff6dc')}p.eye(8.7,13.8,['#ffd23c','#fff6c0'],f.z,4,3);p.eye(10.7,13.8,['#ffd23c','#fff6c0'],f.z,4,3)},
goblin(p,f){const b=f.b*.18,k=f.k,S=GREENS;
  for(const[x,s]of[[8,-1],[12,1]]){p.part([{l:[x,3.6,x+s*.6,1.8,x+s*.3,.6],w:[11,8,7]}],S,{r:5,up:s<0?0:-.5});p.part([{l:[x+s*.2,.5,x+s*1.8,.35],w:[8,6]}],LEATHER,{r:4})}
  p.part([{l:[8,7.4,6,6+b,5,4.6+b],w:[9,7,6]}],S,{r:4});
  p.part([[7.4,8.2+b,8.4,8.9+b,11.6,8.9+b,12.7,8.2+b,13.4,4.6,12.8,2.6,7.2,2.6,6.7,4.6]],LEATHER.concat('#c48a58'),{r:11,tex:skin(8,.6)});
  {const[a,c]=g(7,4.4);p.rect(a,c,41,4,'#3a1c1c');p.rect(a,c,41,1,'#8c5438');p.rect(a+17,c-1,7,6,GOLD[2]);p.rect(a+19,c+1,3,2,GOLD[0]);p.rect(a+17,c-1,7,1,GOLD[4])}
  p.part([{e:[4.8,4.5+b,5,4.6]}],S,{r:4});
  for(const s of[-1,1])p.part([[10+s*3,13,10+s*7.6,15.6+b,10+s*5.8,12,10+s*3.4,10.4]],S,{r:6,up:-.1});
  for(const s of[-1,1]){const A=g(10+s*3.8,12.2),B=g(10+s*6.6,14.6+b);p.line(A[0],A[1],B[0],B[1],'#8c4448',2)}
  p.part([[6.4,11.8+b,7.6,14.2+b,10,14.9+b,12.4,14.2+b,13.6,11.8+b,12.4,8.9+b,10,7.5+b,7.6,8.9+b]],S,{r:15,tex:skin(2,.45)});
  p.part([[9.3,11.4+b,10.7,11.4+b,11.2,9.6+b,10,8.8+b,9,9.6+b]],S,{r:5,up:.6});
  p.eye(7.7,11.9+b,['#ffdc4a','#4c1808'],f.z,6,4);p.eye(11.2,11.9+b,['#ffdc4a','#4c1808'],f.z,6,4);
  {const A=g(7.5,13+b),B=g(9.4,12.3+b),C=g(12.6,13+b),D=g(10.7,12.3+b);p.line(A[0],A[1],B[0],B[1],S[0],2);p.line(C[0],C[1],D[0],D[1],S[0],2)}
  {const[a,c]=g(10,9+b);p.poly([[a-13,c-3],[a+13,c-3],[a+8,c+2+k*3],[a-8,c+2+k*3]],'#3c0c18');for(const x of[-10,-5,3,8])p.poly([[a+x,c-3],[a+x+4,c-3],[a+x+2,c+1]],'#fff6dc')}
  const hx=15+k*.6,hy=6+b+k*3;p.part([{l:[12.4,7.4+b,14,6.2+b+k,hx,hy],w:[9,7,6]}],S,{r:4});
  {const[a,c]=g(hx,hy);p.part([{p:[hx+.1,hy+.6,hx+1.1,hy+.9,hx+2.6,hy+6.6,hx+1.9,hy+8.2,hx+.5,hy+6]}],STEEL,{r:4});p.line(a+1,c-5,a+10,c-4,GOLD[2],3);p.part([{e:[hx+.1,hy-.1,5,4.6]}],S,{r:4})}},
skel(p,f){bones(p,f,0)},
slime(p,f){const b=f.b,k=f.k,G=['#0e3a34','#16705a','#2aa86a','#6edc7a','#ccffae'],sq=b*.5+k*1.4;
  p.part([[2.6,.4,1.7,2.4,2.9,5.2-sq*.3,5,7.4+sq*.5,7.6,8.9+sq,10.4,9.3+sq,13.2,8.5+sq*.7,15.8,6.4,17.5,4.4-sq*.3,18.4,2.2,17.4,.4,10,-.1]],G,{r:22,up:-.1,edge:'#0a2422'});
  for(const[x,y]of[[1,.5],[19,.6],[.2,1.1]])p.part([{e:[x,y,4,2.6]}],G,{r:3,edge:'#0a2422'});
  /* an old meal, half melted */
  {const c='#7cc08a',[a,d]=g(13,3);p.line(a-4,d-5,a+12,d+2,c,3);p.ell(a-5,d-6,3,3,c);p.ell(a+13,d+3,3,3,c);p.line(a-4,d-6,a+11,d+1,'#b4e8b0')}
  for(let i=0;i<7;i++){const q=(f.t*.4+i/7)%1,[a,d]=g(4.4+i*1.9,1+q*(4.6-Math.abs(i-3)*.7));p.ell(a,d,1+(i%3)*.6,1+(i%3)*.6,G[4])}
  p.eye(7,6+sq*.5,['#ffffff','#14202c'],f.z,9,7);p.eye(11,6+sq*.5,['#ffffff','#14202c'],f.z,9,7);if(!f.z)for(const x of[7,11]){const[a,d]=g(x,6+sq*.5);p.rect(a+3,d+2,4,4,'#14202c');p.rect(a+3,d+2,2,2,'#ffffff')}
  {const[a,d]=g(10,3.6+sq*.3);p.ell(a,d,13,3+k*5,'#08342c');p.ell(a,d+1+k*3,8,1+k*2,'#b8485c');for(const x of[-9,-3,4,9])p.poly([[a+x-2,d-3-k*2],[a+x+2,d-3-k*2],[a+x,d+k*2]],G[4])}
  {const[a,d]=g(6.2,7+sq*.6);for(let i=0;i<10;i++)p.rect(a+i,d-i*.55,2,2,'#f4ffe0');p.rect(a+14,d-7,3,2,'#f4ffe0')}},
orc(p,f){const b=f.b*.2,k=f.k,S=['#1a2420','#33483a','#5a7450','#8ca468','#c4d490'],ax=17+k*.4,ay=9+k*3;
  for(const[x,s]of[[8.2,-1],[12,1]]){p.part([{l:[x,7,x-.2+s*.3,4,x+s*.3,1.2],w:[15,12,11]}],LEATHER.concat('#b87c50'),{r:6,up:s>0?-.4:0});p.part([{l:[x+s*.3,.9,x+s*1.5,.6],w:[12,9]}],IRON,{r:5})}
  p.part([{l:[6.4,14+b,4,10.6+b,4.4,7.4+b],w:[14,12,10]}],S,{r:6,tex:skin(4)});
  p.part([[5.6,15+b,8,15.8+b,12,15.8+b,14.4,15+b,14.4,11,13.2,7,6.9,7,5.7,11]],S,{r:16,tex:skin(3,.5)});
  p.part([[6.6,15.2+b,10,13.2+b,13.4,15.2+b,13.6,10.4,12.8,8.4,7.2,8.4,6.5,10.4]],['#2c1a22','#563034','#84503e','#b47a50','#dcae78'],{r:10});
  {const A=g(7.2,13.4+b),B=g(12.6,8.6);p.line(A[0],A[1],B[0],B[1],IRON[1],4);p.line(A[0],A[1]-1,B[0],B[1]-1,IRON[3]);for(let i=0;i<5;i++){const c=g(7.6+i*1.1,13-i*.95+b);p.rect(c[0],c[1]-1,2,2,IRON[4])}}
  {const[a,c]=g(6.8,8);p.rect(a,c,42,5,IRON[1]);p.rect(a,c,42,1,IRON[3]);p.part([{e:[10,7.5,6,5]}],BONE,{r:4});const[d,e]=g(10,7.6);p.rect(d-3,e-1,2,2,INK);p.rect(d+1,e-1,2,2,INK)}
  for(const s of[-1,1]){p.part([{e:[10+s*4.4,14.8+b,10,7]}],IRON,{r:7});for(const o of[-4,0,4]){const[a,c]=g(10+s*4.4,16+b);p.poly([[a+o-2,c+1],[a+o+2,c+1],[a+o+s,c-5]],BONE[3])}}
  p.part([{e:[4.5,7+b,6,5.6]}],S,{r:5});
  p.part([[7.6,17+b,8.3,19.4+b,11.7,19.4+b,12.4,17+b,11.9,15+b,10,14+b,8.1,15+b]],S,{r:11,tex:skin(6,.4)});for(const s of[-1,1])p.part([{p:[10+s*2.3,17.6+b,10+s*3.7,18.4+b,10+s*2.3,16.3+b]}],S,{r:3});
  p.part([[7.7,18+b,8.6,20+b,11.4,20+b,12.3,18+b,10,18.6+b]],IRON,{r:6});
  p.eye(8.6,17.7+b,['#ff5030','#ffe080'],f.z,4,2);p.eye(10.9,17.7+b,['#ff5030','#ffe080'],f.z,4,2);{const[a,c]=g(10,15.4+b);p.rect(a-7,c-2,15,2+k*3,'#2c0c14');p.poly([[a-7,c],[a-4,c],[a-6,c-7]],'#fff6dc');p.poly([[a+4,c],[a+7,c],[a+6,c-7]],'#fff6dc');p.rect(a-2,c-9,4,3,S[2]);p.p(a-1,c-7,INK);p.p(a+1,c-7,INK)}
  p.part([{l:[ax,ay-4.5,ax+.2,ay+10],w:[5,5]}],HIDE,{r:3});
  p.part([{p:[ax+.1,ay+9.8,ax+1.8,ay+10.6,ax+3.4,ay+9,ax+3.8,ay+6.8,ax+3.2,ay+4.6,ax+1.7,ay+3.6,ax+.1,ay+5.2]}],STEEL,{r:7});{const[a,c]=g(ax+.1,ay+7.5);p.rect(a-5,c-5,9,11,IRON[1]);p.rect(a-5,c-5,9,1,IRON[3])}
  p.part([{l:[13.9,14+b,16.2,11.6+b+k,ax,ay+.4],w:[14,11,10]}],S,{r:6,tex:skin(5)});p.part([{e:[ax,ay,6,5.6]}],S,{r:5})},
zombie(p,f){const b=f.b*.25,k=f.k,S=['#24302e','#44584a','#6e8464','#a0b080','#d2d8a8'],C=['#1c1c2c','#33364a','#525a6c','#7c8890'];
  p.part([{l:[12,8,12,4.4,13.4,.8],w:[12,11,9]}],C,{r:5,up:-.4});p.part([{l:[13.3,.7,14.6,.4],w:[8,6]}],S,{r:4});
  p.part([{l:[8.4,8,7.3,4,7.8,1],w:[13,11,9]}],C,{r:5});p.part([{l:[7.6,.7,6,.4],w:[9,7]}],S,{r:4});for(const x of[6.4,7.6,8.6]){const[a,c]=g(x,2+((x*3)%1));p.poly([[a-3,c],[a+4,c],[a,c+5]],C[1])}
  p.part([[6.8,15+b,13.2,15+b,13.6,11,13,7.6,7,7.6,6.5,11]],['#2a2028','#4c3c3e','#74604e','#a08a64','#c8b482'],{r:12,tex:skin(4,.9)});
  {/* ribs showing through */const[a,c]=g(8.6,11.6+b);p.part([{e:[10.3,10.9+b,12,10]}],['#2c0c16','#4c1420','#6e2028'],{r:6,edge:'#2a1420'});for(let i=0;i<4;i++){p.line(a+1,c-3+i*4,a+20,c-4+i*4,BONE[3],2);p.line(a+1,c-2+i*4,a+20,c-3+i*4,BONE[1])}p.rect(a+10,c-6,3,18,BONE[2])}
  const arm=(x,y,hx,hy)=>{p.part([{l:[x,y,(x+hx)/2,(y+hy)/2-.9,hx,hy],w:[11,9,7]}],S,{r:5,tex:skin(9,.6)});p.part([{e:[hx,hy,6,5]}],S,{r:4});const[a,c]=g(hx,hy);for(const i of[-4,-1,2,5]){p.line(a+i,c+2,a+i-1,c+9,S[3],2);p.p(a+i-1,c+10,'#2c1c20')}};
  arm(12.9,14+b,17.4,12.4+b+k*2);arm(7.1,14+b,3,12.8-b+k*2);
  for(const[x,w]of[[6.6,9],[12.2,9]]){const[a,c]=g(x,15+b);p.poly([[a-2,c-2],[a+w,c-3],[a+w+1,c+8],[a+4,c+6],[a,c+10]],'#74604e');p.rect(a-1,c-2,w,1,'#c8b482')}
  p.part([[7.8,17.6+b,8.2,19.6+b,10.6,20.4+b,12.4,19.2+b,12.2,17+b,11.2,15.4+b,9.2,15.2+b]],S,{r:11,tex:skin(2,.8)});
  {const[a,c]=g(8.6,20+b);for(let i=0;i<9;i++)p.line(a+i*2.4,c,a+i*2.6-2,c+4+(i*5%4),'#2a2420')}
  p.part([{e:[11.2,18.6+b,4,3.4]}],['#1c1018','#2c1820'],{r:3,edge:S[1]});p.shine(...g(11,18.7+b),2,2,f.z?'#2c1820':'#ffe27a');p.eye(8.7,18.4+b,['#f4f0c8','#ffffff'],f.z,4,3);
  {const[a,c]=g(9.9,16.6+b);p.ell(a,c+1,5,2.6+k*3,'#2c0c16');for(const x of[-4,0,3])p.rect(a+x,c-1,2,2,BONE[3]);p.rect(a-2,c+2+k*3,2,2,BONE[2])}},
spider(p,f){const b=f.b*.35,k=f.k*1.2,S=['#150f1e','#2c2238','#4c3a5a','#78608a','#b096b8'],y=9+b-k*.6;
  {const A=g(10,y+2),B=g(10,26);p.line(A[0],A[1],A[0],0,'#8f8aa8');p.line(A[0]+1,A[1],A[0]+1,0,'#4a4660')}
  for(const s of[-1,1])[[2.4,14.6,8.6,7.6-k,.2],[3.8,16.4,7,11.4,.9],[6.8,13.6,8.8,3.4+k,-.3],[6,9.6,6.8,0,-1]].forEach(([a,c,d,e,o],i)=>{const X=v=>10+s*v,w=(i+1)*.18*(s*f.b),L=i<2?[X(3.2),y+.6+o*.6,X(a+3.1),c+b+w,X(d+.6),e+w*.5]:[X(3.2),y-.2+o*.5,X(a),c-1.6+b-w,X(d),e];p.part([{l:L,w:[6,5,2]}],S,{r:3,up:i===3?.5:.2});const q=g(L[2],L[3]);p.ell(q[0],q[1],3,3,S[3]);p.p(q[0]-1,q[1]-1,S[4])});
  p.part([[6.2,y+.6,7.4,y+3.4,10,y+4.6,12.6,y+3.4,13.8,y+.6,12.4,y-2.2,10,y-3,7.6,y-2.2]],S,{r:20,tex:fur(6,1)});
  {const[a,c]=g(10,y+2.2);p.poly([[a-5,c-7],[a+6,c-7],[a+1,c],[a+6,c+7],[a-5,c+7],[a,c]],'#e03c34');p.poly([[a-4,c-7],[a,c-7],[a-1,c-3]],'#ff8c54')}
  p.part([{e:[10,y-3.4,13,11]}],S,{r:9,tex:fur(8,.7)});
  for(const[x,o,r]of[[8.7,-2.6,3],[11.3,-2.6,3],[7.7,-3.6,2],[12.3,-3.6,2],[9.5,-4,2],[10.5,-4,2]]){const[a,c]=g(x,y+o);p.ell(a,c,r+.6,r+.6,INK);if(f.z)p.rect(a-1,c,3,1,S[3]);else{p.shine(a-r+1,c-r+1,r*2-1,r*2-1,'#d8302c');p.shine(a-1,c-1,1,1,'#ffd8b0')}}
  for(const s of[-1,1]){const A=g(10+s*.9,y-5);p.line(A[0],A[1],A[0]+s*2,A[1]+6+k*2,S[3],4);p.line(A[0]+s*2,A[1]+5+k*2,A[0]-s,A[1]+12+k*3,'#f0e4d0',2);p.p(A[0]-s,A[1]+14+k*3,'#8cf06a')}},
ogre(p,f){const b=f.b*.25,k=f.k,S=['#3a2630','#6a4648','#a07258','#d0a070','#f4cf98'],hx=18,hy=5.4+k*6;
  for(const[x,s]of[[7.4,-1],[12.6,1]]){p.part([{l:[x,6,x+s*.1,3.4,x+s*.1,1.4],w:[22,19,16]}],S,{r:9,up:s>0?-.5:0,tex:skin(3)});p.part([{l:[x-.6,.9,x+s*1+.2,.8],w:[15,14]}],S,{r:6});const[a,c]=g(x-1,.4);for(let i=0;i<4;i++)p.rect(a+i*5,c,3,3,'#f4e4c0')}
  p.part([[4.8,15+b,7,16.4+b,13,16.6+b,15.4,15.6+b,16.5,11,16,7,13.4,4.6,6.8,4.6,4.3,7,3.8,11]],S,{r:26,tex:skin(5,.55)});
  p.part([[4.6,7.4,10,6,15.8,7.4,15,4.6,13.6,2.8,11.6,4,10,2.2,8,3.8,6.2,2.8,5.2,4.6]],HIDE,{r:7,tex:fur(3,1.3)});{const A=g(4.4,7.6),B=g(15.9,7.6);p.line(A[0],A[1],g(10,6.4)[0],g(10,6.4)[1],LEATHER[0],5);p.line(g(10,6.4)[0],g(10,6.4)[1],B[0],B[1],LEATHER[0],5);p.line(A[0],A[1]-2,g(10,6.4)[0],g(10,6.4)[1]-2,LEATHER[3]);p.part([{e:[10,6.3,7,6]}],BONE,{r:5});const[d,e]=g(10,6.5);p.rect(d-4,e-1,3,3,INK);p.rect(d+1,e-1,3,3,INK);p.rect(d-1,e+3,2,1,INK)}
  {const[a,c]=g(10,9);p.ell(a,c,2,2.4,S[0]);p.p(a+1,c+2,S[3])}
  for(const s of[-1,1]){const[a,c]=g(10+s*2.8,12.4+b);p.line(a-9,c+4,a+9*1,c+5,S[1],2);p.ell(a+s*2,c,2,1.6,'#a8584c')}
  p.part([{l:[5,14.4+b,2.6,10.4+b,3.2,5.4+b],w:[19,17,14]}],S,{r:8,tex:skin(8)});p.part([{e:[3.3,4.6+b,8,7]}],S,{r:6});{const[a,c]=g(3.3,4+b);for(let i=-5;i<6;i+=4)p.rect(a+i,c+3,1,4,S[0])}
  p.part([[8.3,16.4+b,8.6,18.6+b,10.4,19.4+b,12.4,18.6+b,12.8,16.4+b,11.6,14.5+b,9.4,14.5+b]],S,{r:11,up:.1,tex:skin(4,.4)});for(const s of[-1,1])p.part([{e:[10.5+s*2.5,17+b,3.4,4]}],S,{r:3});
  p.eye(9.2,17.5+b,['#ffe060','#6a1c08'],f.z,4,3);p.eye(11.3,17.5+b,['#ffe060','#6a1c08'],f.z,4,3);{const A=g(9,18.3+b),B=g(12.5,18.3+b);p.line(A[0],A[1],B[0],B[1],S[0],2)}
  p.part([{e:[10.6,16.5+b,4,3.4]}],S,{r:3,up:.4});{const[a,c]=g(10.5,15.5+b);p.rect(a-9,c-1,18,3+k*4,'#3c0c18');for(const x of[-8,-2,4]){p.rect(a+x,c-1,3,2,'#f4e4c0')}p.poly([[a-7,c+2+k*3],[a-4,c+2+k*3],[a-6,c-3]],'#f4e4c0');p.poly([[a+4,c+2+k*3],[a+7,c+2+k*3],[a+6,c-3]],'#f4e4c0')}
  /* a club, studded with nails */
  p.part([{l:[hx-.6,hy-1.6,hx+1,hy+4,hx+2.4,hy+8.8],w:[7,12,19]}],HIDE,{r:8,tex:fur(12,1)});for(const[x,y]of[[1.3,7.4],[3.2,8.6],[1.9,5.6],[2.9,6.6]]){const[a,c]=g(hx+x,hy+y);p.rect(a-1,c-1,3,3,STEEL[3]);p.p(a-1,c-1,'#ffffff');p.p(a+1,c+1,STEEL[0])}
  p.part([{l:[15.3,14.6+b,17.6,11+b+k*2,hx,hy+.6],w:[19,16,13]}],S,{r:8,tex:skin(9)});p.part([{e:[hx,hy,8,7]}],S,{r:6});{const[a,c]=g(hx,hy);for(let i=-5;i<6;i+=4)p.rect(a+i,c-1,1,4,S[0])}},
wraith(p,f){const b=f.b*.35,k=f.k,R=['#0a1020','#17263e','#2c4868','#4e7c9a','#8cc0cc'],w=x=>sin(f.t*2+x)*.35;
  p.part([[7,15.4+b,5,11+b,3.6,6,3+w(1),2.2,5.4,3.6,7+w(2),1,9,3.4,10.6+w(3),.6,12.6,3.2,14.4+w(4),1.2,16,4,17.4+w(5),2.4,16,7,14.8,11+b,13,15.4+b]],R,{r:20,up:-.5,tex:(x,y)=>(noise(x/3,y/17,3)-.5)*2.4});
  /* it thins to nothing below */
  p.each(0,g(0,6)[1]|0,BW,50,(x,y)=>null);for(let y=g(0,6.4)[1]|0;y<BH;y++){const q=(y-g(0,6.4)[1])/36;for(let x=0;x<BW;x++)if(q>BAYER[(y&3)*4+(x&3)]*1.15)p.d[y*BW+x]=0}
  const arm=(s)=>{const X=v=>10+s*v,hy=11.4+b+k*1.4-(s>0?0:1);p.part([{l:[X(3),13.6+b,X(5.6),12.4+b,X(7.4),hy],w:[15,14,11]}],R,{r:6,tex:fur(s+4,1)});for(const i of[-1,0,1,2]){const A=g(X(7.8),hy+i*.35),B=g(X(9.4+(i&1)*.4),hy+.9+i*.75+k*.5);p.line(A[0],A[1],B[0],B[1],'#a8d8d4',2);p.p(B[0],B[1],'#e8fffa')}};arm(-1);arm(1);
  p.part([[6.6,15.6+b,7.2,18.4+b,10,20.6+b,12.8,18.4+b,13.4,15.6+b,12,12.6+b,10,11.8+b,8,12.6+b]],R,{r:12,tex:fur(7,.7)});
  p.part([[7.8,15.6+b,8.4,17.8+b,10,18.9+b,11.6,17.8+b,12.2,15.6+b,11,13.2+b,10,12.7+b,9,13.2+b]],['#04060c','#080c16'],{r:6,edge:R[0]});
  for(const x of[8.6,10.8]){const[a,c]=g(x,16.4+b);if(f.z)p.rect(a,c+1,5,1,'#3c7c88');else{p.shine(a-1,c-1,7,4,'#1c6c80');p.shine(a,c,5,2,'#8cf4f0');p.shine(a+1,c,2,1,'#ffffff')}}
  if(k){const[a,c]=g(10,14.3+b);p.ell(a,c,4,5,'#1c6c80');p.ell(a,c,3,4,'#04060c')}},
troll(p,f){const b=f.b*.3,k=f.k,S=['#15262e','#25484c','#3c7468','#6aa684','#aad8a4'];
  for(const[x,s]of[[8,-1],[12.2,1]]){p.part([{l:[x,7,x+s*.9,3.8,x+s*.7,1],w:[16,12,10]}],S,{r:6,up:s>0?-.5:0,tex:skin(3)});p.part([{l:[x+s*.5,.8,x+s*2.6,.5],w:[12,9]}],S,{r:5});claws(p,x+s*2.3,.9,s*2)}
  p.part([[6.6,16+b,10,17.2+b,13.6,16.2+b,14.4,12.4,13.4,8.4,12.2,5.8,7.8,5.8,6.4,8.6,5.8,12.4]],S,{r:18,tex:(x,y)=>skin(5,.5)(x,y)+(rnd(x>>2,y>>2,3)>.93?-1.2:0)});
  p.part([[6.8,8,13.4,8,13,5.6,12,3.4,10.6,5,9.2,3.2,8,5,7,4]],HIDE,{r:6,tex:fur(6,1.3)});
  for(let i=0;i<3;i++){const A=g(8.4,12.6-i*1.3+b),B=g(12,12.4-i*1.3+b);p.line(A[0],A[1],B[0],B[1]+1,S[1],1)}
  const arm=(x,y,ex,ey,hx,hy,o)=>{p.part([{l:[x,y,ex,ey,hx,hy],w:[14,11,11]}],S,{r:6,tex:skin(o,.7)});p.part([{e:[hx,hy-.4,7,6]}],S,{r:5});claws(p,hx,hy-1.2,0);const q=g(ex,ey);p.ell(q[0],q[1],3,3,S[3])};
  arm(7,15+b,3.9,10.6+b,2.9,3.2+b,7);arm(13.2,15+b,16.4,11+b+k*2,17.2,3.4+b+k*9,8);
  p.part([[7.4,18+b,8.2,19.8+b,10,20.4+b,11.8,19.8+b,12.6,18+b,12,15.8+b,10,14.8+b,8,15.8+b]],S,{r:12,tex:skin(4,.5)});for(const s of[-1,1])p.part([{p:[10+s*2.3,18.4+b,10+s*5,19.4+b,10+s*2.4,16.8+b]}],S,{r:3});
  /* a long nose, and a mat of hair */
  p.part([{l:[7.6,19.4+b,7,16.8+b],w:[5,3]},{l:[12.4,19.4+b,13,16.8+b],w:[5,3]},[7.6,19+b,8.6,21+b,11.4,21+b,12.4,19+b,10,19.8+b]],['#1c1420','#3a2630','#5e3e3c','#8a5e4a'],{r:4,tex:fur(8,1)});
  p.eye(8.7,18.3+b,['#ffb43c','#fff0b0'],f.z,4,3);p.eye(10.7,18.3+b,['#ffb43c','#fff0b0'],f.z,4,3);{const[a,c]=g(10,16+b);p.poly([[a-9,c-1],[a+9,c-1],[a+6,c+3+k*4],[a-6,c+3+k*4]],'#2c0c18');for(const x of[-7,-3,1,5])p.poly([[a+x,c-1],[a+x+3,c-1],[a+x+1,c+3]],'#f4f0c8')}
  p.part([{l:[10,18+b,10,16.9+b,9.8,16.2+b],w:[4,6,7]}],S,{r:4,up:.5})},
mino(p,f){const b=f.b*.22,k=f.k,S=['#2a141c','#542a26','#864a32','#b87646','#e4aa68'];
  for(const[x,s]of[[8,-1],[12,1]]){p.part([{l:[x,7,x-.4+s*.3,3.6,x+s*.2,1.4],w:[18,13,10]}],S,{r:7,up:s>0?-.5:0,tex:fur(3,1)});p.part([{p:[x-1.2+s*.2,1.3,x+1.1+s*.2,1.3,x+1.5+s*.3,0,x-1.5+s*.3,0]}],GREY,{r:3});const[a,c]=g(x+s*.25,1.2);p.rect(a,c,2,6,INK)}
  p.part([[7,8.4,10,7,13.2,8.4,13,5.6,10,4,7.2,5.6]],LEATHER,{r:6});{const[a,c]=g(7,8.2);p.rect(a,c,41,5,GOLD[1]);p.rect(a,c,41,1,GOLD[3]);p.rect(a,c+4,41,1,GOLD[0]);p.part([{e:[10,7.7,6,6]}],GOLD,{r:5})}
  p.part([[5.8,14.8+b,8,15.8+b,12,15.8+b,14.4,14.8+b,14.2,11,12.9,7.8,7.1,7.8,6,11]],S,{r:16,tex:skin(5,.5)});
  {const[a,c]=g(10,12+b);p.line(a,c-12,a,c+14,S[1],2);for(const s of[-1,1]){p.line(a,c,a+s*18,c-1,S[1],2);for(const j of[6,12])p.line(a,c+j,a+s*9,c+j-1,S[1])}}
  const arm=(s,hx,hy)=>{const X=v=>10+s*v;p.part([{l:[X(4),14+b,X(6.6),10.6+b,X(hx),hy+b],w:[16,14,12]}],S,{r:7,tex:skin(s+7)});p.part([{l:[X(hx+.5),hy+1.3+b,X(hx+.2),hy+.6+b],w:[13,13]}],IRON,{r:6});p.part([{e:[X(hx),hy-.6+b,7.5,6.6]}],S,{r:6})};arm(-1,5.3,7.6);arm(1,5.3-k*.3,7.6+k*7);
  for(const s of[-1,1])p.part([{l:[10+s*2,17.8+b,10+s*4.6,18.2+b,10+s*5.4,20.8+b],w:[9,7,2]}],BONE,{r:4});
  for(const s of[-1,1])p.part([{l:[10+s*2,16.8+b,10+s*4.2,16+b],w:[7,4]}],S,{r:3});
  p.part([[7.9,18+b,8.8,19.2+b,11.2,19.2+b,12.1,18+b,12,15.6+b,11.5,13+b,10,12.3+b,8.5,13+b,8,15.6+b]],S,{r:12,tex:fur(9,.7)});
  p.part([[8.6,14.4+b,11.4,14.4+b,11.7,13+b,10.8,12+b,9.2,12+b,8.3,13+b]],['#5a3034','#945c4c','#c89070','#eec09a'],{r:6});
  {const[a,c]=g(10,13.4+b);p.ell(a-5,c,2,2,INK);p.ell(a+5,c,2,2,INK);p.ell(a,c+5,4,4,GOLD[3]);p.ell(a,c+4,2.4,2.6,k?'#3c0c18':'#945c4c');if(k)p.rect(a-7,c+7,15,4,'#3c0c18')}
  p.eye(8.5,17+b,['#ff3c28','#ffe080'],f.z,4,3);p.eye(10.9,17+b,['#ff3c28','#ffe080'],f.z,4,3);{const A=g(8.2,18+b),B=g(9.6,17.3+b),C=g(11.8,18+b),D=g(10.4,17.3+b);p.line(A[0],A[1],B[0],B[1],INK,2);p.line(C[0],C[1],D[0],D[1],INK,2)}},
garg(p,f){const b=f.b*.15,k=f.k,S=['#1f2230','#3a4054','#5f6880','#8f9aae','#ccd6e0'],cr=(x,y)=>(noise(x/4,y/4,11)-.5)*1.2+(rnd(x>>1,y>>1,5)>.94?-1.4:0);
  for(const s of[-1,1]){const X=v=>10+s*v,u=f.b*.3+k*.8;p.part([{p:[X(2.6),12,X(7.8),18.4+u,X(9.8),12.4+u*.6,X(8),13.2+u*.4,X(7.6),8.6+u*.3,X(6),10.2,X(4),7.6]}],S,{r:6,up:-1,tex:cr});for(const e of[[9.8,12.4+u*.6],[7.6,8.6+u*.3],[4,7.6]]){const A=g(X(7.6),18+u),B=g(X(e[0]),e[1]);p.line(A[0],A[1],B[0],B[1],S[0],3);p.line(A[0]-1,A[1],B[0]-1,B[1],S[3])}p.part([{l:[X(2.8),12.4,X(5.4),15.6+u*.5,X(7.9),18.6+u],w:[7,6,3]}],S,{r:3,tex:cr})}
  for(const s of[-1,1]){const X=v=>10+s*v;p.part([{l:[X(2),4.6,X(3.8),3,X(2.6),1],w:[16,13,10]}],S,{r:7,tex:cr,up:s>0?-.4:0});p.part([{l:[X(2.4),.8,X(3.9),.5],w:[10,8]}],S,{r:4,tex:cr});claws(p,X(3.7),.9,s,S[4])}
  p.part([[6.8,12.8+b,10,14+b,13.2,12.8+b,13.9,7.4,12.2,3.6,7.8,3.6,6.1,7.4]],S,{r:16,tex:cr});
  for(let i=0;i<4;i++){const A=g(8,10.4-i*1.5),B=g(12,10.4-i*1.5);p.line(A[0],A[1],B[0],B[1],S[1]);p.line(A[0],A[1]+1,B[0],B[1]+1,S[3])}
  const arm=(s,hy)=>{const X=v=>10+s*v;p.part([{l:[X(3.4),11.6+b,X(5.6),7.6+b,X(4.6),hy],w:[12,10,10]}],S,{r:5,tex:cr});p.part([{e:[X(4.6),hy-.4,6,5]}],S,{r:4,tex:cr});claws(p,X(4.6),hy-1,0,S[4])};arm(-1,4);arm(1,4+k*9);
  for(const s of[-1,1])p.part([{l:[10+s*1.7,16.4+b,10+s*3.2,17.6+b,10+s*3,19.6+b],w:[6,5,2]}],S,{r:3,tex:cr});for(const s of[-1,1])p.part([{p:[10+s*2,15.6+b,10+s*4,16+b,10+s*2,14+b]}],S,{r:3});
  p.part([[7.8,15.2+b,8.6,17+b,11.4,17+b,12.2,15.2+b,11.6,13+b,10,12.2+b,8.4,13+b]],S,{r:10,tex:cr});
  p.eye(8.6,15.6+b,['#ffae2c','#fff2b0'],f.z,4,3);p.eye(10.8,15.6+b,['#ffae2c','#fff2b0'],f.z,4,3);{const[a,c]=g(10,13.7+b);p.poly([[a-8,c-1],[a+8,c-1],[a+5,c+3+k*4],[a-5,c+3+k*4]],'#12141c');p.poly([[a-6,c-1],[a-3,c-1],[a-5,c+4]],S[4]);p.poly([[a+4,c-1],[a+7,c-1],[a+5,c+4]],S[4]);p.rect(a-2,c-6,4,3,S[2]);p.rect(a-2,c-4,1,1,INK);p.rect(a+1,c-4,1,1,INK)}},
dragon(p,f){const b=f.b*.25,k=f.k,S=RED,Y=['#6a3414','#a8641e','#e0a038','#ffdc78'],u=f.b*.7+k*.8;
  for(const s of[-1,1]){const X=v=>10+s*v;p.part([{p:[X(2.6),9.6,X(8.8),17.6+u,X(10.4),12.6+u*.7,X(8.4),12.4+u*.5,X(8.8),8+u*.3,X(6.4),8.6,X(5.4),5]}],['#2c0a24','#561632','#8c2c40','#bc5450'],{r:7,tex:skin(5,.5)});for(const e of[[10.4,12.6+u*.7],[8.8,8+u*.3],[5.4,5]]){const A=g(X(8.6),17.2+u),B=g(X(e[0]),e[1]);p.line(A[0],A[1],B[0],B[1],S[1],3);p.line(A[0]-1,A[1],B[0]-1,B[1],S[3])}p.part([{l:[X(2.8),9.4,X(6),14.6+u*.5,X(8.9),17.8+u],w:[9,7,3]}],S,{r:4,tex:scales})}
  p.part([{l:[14.6,3.4,17.4,1.2,19.6,2.2,20.2,4.8+b],w:[17,12,7,3]}],S,{r:7,tex:scales});p.part([{p:[19.5,4.6+b,20.3,7.4+b,21.2,4.8+b]}],Y,{r:3});
  for(const s of[1,-1]){const X=v=>10+s*v;p.part([{l:[X(3.4),4.4,X(4.8),2.8,X(3.4),1],w:[20,15,12]}],S,{r:8,up:s>0?-.4:0,tex:scales});p.part([{l:[X(3.2),.8,X(1.6),.6],w:[13,10]}],S,{r:5});claws(p,X(1.9),.9,0,'#fff2c0');claws(p,X(3.6),.7,0,'#fff2c0')}
  p.part([[5.2,5.6,6.6,9.6+b,10,11.2+b,13.4,9.6+b,14.8,5.6,13.4,2,6.6,2]],S,{r:20,tex:scales});
  p.part([[7.6,9.4+b,10,10.4+b,12.4,9.4+b,12.8,5,11.6,1.8,8.4,1.8,7.2,5]],Y,{r:13,tex:(x,y)=>y%6===0?-1.3:y%6===1?.6:0});
  const hx=4.6-k*.5,hy=17.4+b-k*2.4;
  p.part([{l:[10,9+b,9.8,13+b,8.6,15.8+b-k,hx+2.2,hy+.2],w:[25,20,16,14]}],S,{r:10,tex:scales});
  for(let i=0;i<6;i++){const q=[[11.6,10.6],[11.5,12.4],[11,14.2],[10,15.9],[8.6,17.3],[7,18]][i],[a,c]=g(q[0],q[1]+b-(i>2?k*(i-2)*.5:0));p.poly([[a-3,c+4],[a+4,c+3],[a+6-i,c-5]],Y[2]);p.line(a+4,c+2,a+6-i,c-5,Y[0])}
  for(const s of[0,1])p.part([{l:[hx+1.6+s*.5,hy+1,hx+3.6+s*.4,hy+2.8,hx+5+s*.3,hy+3.2],w:[6,4,1.5]}],BONE,{r:3});
  {/* jaws */const o=.5+k*2;p.part([[hx+2,hy-.4,hx-1,hy-.9-o*.6,hx-3.2,hy-1-o,hx-2.6,hy-1.9-o,hx+.6,hy-1.8-o*.4,hx+2.6,hy-1.6]],S,{r:5,up:-.4});
    const[a,c]=g(hx-2.6,hy-.9);p.poly([[a,c],[a+30,c-4],[a+30,c+6],[a+2,c+4+o*5]],'#4c0814');p.poly([[a+6,c+3],[a+26,c],[a+24,c+4],[a+7,c+4+o*3]],'#ff8c54');for(let i=0;i<5;i++)p.poly([[a+2+i*5,c-1],[a+6+i*5,c-1],[a+4+i*5,c+4]],'#fff6dc')}
  p.part([[hx+2.8,hy+1,hx+1.4,hy+2,hx-1.2,hy+1,hx-3.4,hy+.4,hx-3.9,hy-.5,hx-2,hy-1,hx+1,hy-.7,hx+2.8,hy-1]],S,{r:8,tex:skin(4,.5)});
  {const[a,c]=g(hx-3.1,hy+.1);p.rect(a,c-1,2,2,INK);p.eye(hx+.1,hy+1.1,['#ffe23c','#1c0c04'],f.z,5,3);const A=g(hx-.4,hy+1.7),B=g(hx+1.4,hy+1.5);p.line(A[0],A[1]+1,B[0],B[1]-1,S[0],2);if(!f.z&&!k)for(let i=0;i<3;i++){const q=(f.t*.5+i/3)%1;p.ell(a-2-q*7,c-4-q*12,1+q*2.4,1+q*2,q<.5?'#8a8494':'#5a5468')}}},
vamp(p,f){const b=f.b*.15,k=f.k,C=['#0c0a18','#1a1630','#2c2450','#483c78'],L=['#3c0818','#7c1428','#b82834','#e8584c'];
  p.part([[6.8,17.2+b,4.6,13.6+b,3.6,7,2.6,.2,10,.5,17.4,.2,16.4,7,15.4,13.6+b,13.2,17.2+b,10,15]],C,{r:12,tex:(x,y)=>(noise(x/3,y/30,2)-.5)*1.5});
  p.part([[8,15.2+b,6.6,9,6,.5,14,.5,13.4,9,12,15.2+b]],L,{r:9,up:-.7,tex:(x,y)=>(noise(x/2.4,y/30,7)-.5)*1.6});
  for(const[x,s]of[[8.9,-1],[11.1,1]]){p.part([{l:[x,7.4,x+s*.2,1.2],w:[11,9]}],['#14121e','#262432','#403e50','#646278'],{r:5});p.part([{l:[x+s*.2,.7,x+s*.8,.4],w:[9,7]}],['#100c14','#2c2834','#6a6474'],{r:3})}
  p.part([[7.8,14.6+b,10,15.2+b,12.2,14.6+b,12.4,10,11.6,7,8.4,7,7.6,10]],['#14121e','#262432','#403e50','#646278'],{r:9});
  p.part([{p:[9,14.8+b,11,14.8+b,10.7,8.8,10,8,9.3,8.8]}],['#8a8494','#d4ccd0','#ffffff'],{r:4});for(let i=0;i<4;i++){const[a,c]=g(10,13.4-i*1.3+b);p.rect(a-1,c,2,2,'#4a4258')}
  p.part([{p:[8.8,15.6+b,11.2,15.6+b,10.6,13.4+b,9.4,13.4+b]}],L,{r:4});{const[a,c]=g(10,14.4+b);p.rect(a-2,c-2,4,4,GOLD[3]);p.p(a-1,c-1,'#ffffff')}
  const arm=(s,hx,hy)=>{const X=v=>10+s*v;p.part([{l:[X(2.4),13.8+b,X(4),10.6+b,X(hx),hy+b],w:[10,9,8]}],['#14121e','#262432','#403e50','#646278'],{r:4});p.part([{e:[X(hx),hy+b,5,4.4]}],PALE,{r:4});const[a,c]=g(X(hx),hy+b);for(const i of[-3,0,3]){p.line(a+i,c,a+i+s*1,c-7,PALE[3],2);p.p(a+i+s,c-8,'#b82834')}};arm(-1,4.9,9.6);arm(1,4.9+k*.8,9.8+k*5);
  for(const s of[-1,1])p.part([{p:[10+s*1.4,15.6+b,10+s*4,18.6+b,10+s*4.4,15.2+b,10+s*2.4,13.8+b]}],L,{r:5,up:-.2});
  p.part([[8.2,17.6+b,8.6,19.4+b,10,20.2+b,11.4,19.4+b,11.8,17.6+b,11.2,15.9+b,10,15+b,8.8,15.9+b]],PALE,{r:10});for(const s of[-1,1])p.part([{p:[10+s*1.7,18.2+b,10+s*2.9,19.3+b,10+s*1.8,17+b]}],PALE,{r:3});
  p.part([{p:[8.2,18.6+b,8.3,19.8+b,9.2,20.7+b,10.8,20.7+b,11.7,19.8+b,11.8,18.6+b,11.2,19.4+b,10,18.5+b,8.8,19.4+b]}],['#0c0a14','#1e1a2a','#3a3448'],{r:4});
  p.eye(8.8,18+b,['#ff2c34','#ffd0b0'],f.z,4,2);p.eye(10.7,18+b,['#ff2c34','#ffd0b0'],f.z,4,2);{const A=g(8.7,18.9+b),B=g(9.6,18.3+b),C=g(11.3,18.9+b),D=g(10.4,18.3+b);p.line(A[0],A[1],B[0],B[1],INK);p.line(C[0],C[1],D[0],D[1],INK);const[a,c]=g(10,16.4+b);p.rect(a-5,c,10,2+k*3,'#7c1428');p.rect(a-4,c+1,2,4,'#ffffff');p.rect(a+2,c+1,2,4,'#ffffff');p.rect(a-1,c-4,2,2,PALE[1])}},
demon(p,f){const b=f.b*.22,k=f.k,S=RED,M=['#1e0618','#3e0c24','#701a30','#a83438'],u=f.b*.5+k*.7;
  for(const s of[-1,1]){const X=v=>10+s*v;p.part([{p:[X(3.4),13.4,X(8.4),19.6+u,X(10.4),13.4+u*.6,X(8.6),13.8+u*.4,X(8.6),9+u*.2,X(6.6),10.6,X(4.4),8]}],M,{r:7,tex:skin(4,.5)});for(const e of[[10.4,13.4+u*.6],[8.6,9+u*.2],[4.4,8]]){const A=g(X(8.2),19.2+u),B=g(X(e[0]),e[1]);p.line(A[0],A[1],B[0],B[1],S[1],3);p.line(A[0]-1,A[1],B[0]-1,B[1],S[3])}p.part([{l:[X(3.4),13.6,X(6.2),17+u*.6,X(8.5),19.8+u],w:[7,6,3]}],S,{r:3})}
  p.part([{l:[12.4,7,15,4,17.2,4.6,17.8,7.4+f.b*.5],w:[9,7,5,3]}],S,{r:4});{const[a,c]=g(17.8,8+f.b*.5);p.poly([[a-6,c+3],[a+6,c+3],[a,c-9]],S[2]);p.line(a-6,c+3,a,c-9,S[4])}
  for(const[x,s]of[[8,-1],[12,1]]){p.part([{l:[x,7,x-.6+s*.4,3.8,x+s*.2,1.4],w:[18,13,10]}],['#22101c','#40202a','#6a3434','#985440'],{r:7,tex:fur(2,1.3)});p.part([{p:[x-1.2+s*.2,1.4,x+1.2+s*.2,1.4,x+1.6+s*.3,0,x-1.6+s*.3,0]}],GREY,{r:3});const[a,c]=g(x+s*.25,1.2);p.rect(a,c,2,6,INK)}
  p.part([[6,14.8+b,8.2,15.7+b,11.8,15.7+b,14,14.8+b,14,11,12.8,7,7.2,7,6,11]],S,{r:15,tex:skin(5,.45)});{const[a,c]=g(10,12+b);p.line(a,c-12,a,c+20,S[1],2);for(const s of[-1,1]){p.line(a,c,a+s*17,c-1,S[1],2);for(const j of[6,12,18])p.line(a,c+j,a+s*9,c+j-1,S[1])}}
  const arm=(s,hx,hy)=>{const X=v=>10+s*v;p.part([{l:[X(3.8),14+b,X(6.6),10+b,X(hx),hy+b],w:[15,13,11]}],S,{r:6,tex:skin(s+6)});p.part([{e:[X(hx),hy-.5+b,7,6]}],S,{r:5});claws(p,X(hx),hy-1.4+b,0,'#1e0618')};arm(-1,6,6);arm(1,6,6.2+k*8);
  for(const s of[-1,1])p.part([{l:[10+s*1.8,18+b,10+s*4.2,18.6+b,10+s*4.8,21.4+b],w:[9,7,2]}],['#1c1420','#3c303c','#6c5c60','#a8988c'],{r:4});for(const s of[-1,1])p.part([{p:[10+s*2,17.2+b,10+s*4,17.4+b,10+s*2,15.8+b]}],S,{r:3});
  p.part([[7.6,17.6+b,8.4,19.3+b,11.6,19.3+b,12.4,17.6+b,11.7,15.3+b,10,13.9+b,8.3,15.3+b]],S,{r:11});
  p.eye(8.4,17.5+b,['#ffe83c','#ffffff'],f.z,5,3);p.eye(10.9,17.5+b,['#ffe83c','#ffffff'],f.z,5,3);{const A=g(8,18.6+b),B=g(9.7,17.6+b),C=g(12,18.6+b),D=g(10.3,17.6+b);p.line(A[0],A[1],B[0],B[1],INK,2);p.line(C[0],C[1],D[0],D[1],INK,2);const[a,c]=g(10,15.6+b);p.poly([[a-8,c-2],[a+8,c-2],[a+5,c+3+k*4],[a-5,c+3+k*4]],'#1e0410');for(const x of[-7,-3,1,5])p.poly([[a+x-1,c-2],[a+x+3,c-2],[a+x+1,c+2]],'#fff6dc');p.shine(a-3,c+1+k*2,6,1+k*2,'#ff9c3c')}},
lich(p,f){const b=f.b*.2,k=f.k,sx=17.5,sy=k*1.6;
  p.part([[9,15.4+b,6,13.4+b,5,8,3.6,0,10,.4,16.4,0,15,8,14,13.4+b,11,15.4+b]],ROBE,{r:16,tex:(x,y)=>(noise(x/3,y/30,3)-.5)*1.9});
  for(const s of[-1,1]){const A=g(10+s*.9,14.6+b),B=g(10+s*1.7,.3);p.line(A[0],A[1],B[0],B[1],GOLD[1],4);p.line(A[0]-1,A[1],B[0]-1,B[1],GOLD[3]);for(let i=0;i<7;i++){const q=g(10+s*(.95+i*.11),13.4-i*2);p.rect(q[0]-1,q[1],2,2,i&1?'#54d6a0':'#e33c4a')}}
  p.part([{p:[9.3,14.6+b,10.7,14.6+b,11.4,.3,8.6,.3]}],['#0a0818','#161030','#241a44'],{r:5});
  {const A=g(6.4,.8),B=g(13.6,.8);p.rect(g(3.9,.9)[0],A[1],83,4,GOLD[1]);p.rect(g(3.9,.9)[0],A[1],83,1,GOLD[3])}
  const hand=(x,y)=>{p.part([{e:[x,y,4.6,4]}],BONE,{r:3});const[a,c]=g(x,y);for(const i of[-3,0,3])p.line(a+i,c,a+i,c+6,BONE[3],2)};
  p.part([{l:[6.6,13+b,4,10.6+b,3.4,8.6+b+k*3],w:[14,15,14]}],ROBE,{r:6,tex:fur(3,.7)});hand(2.9,8+b+k*3);if(!f.z){const[a,c]=g(2.8,10+b+k*3.6),q=f.b;for(const[r,h,v]of[[5,15,'#2c9c6c'],[3.6,11,'#54d6a0'],[2,7,'#c8ffdc']])for(let j=0;j<h;j++){const w=Math.round(r*Math.min(1,1.25*(1-j/h))*(j<2?.7:1));p.shine(a-w+Math.round(sin(j*.6+q)*j*.14),c+4-j,w*2+1,1,v)}}
  p.part([{l:[sx,sy,sx,15.4+sy],w:[5,5]}],HIDE,{r:3});p.part([{l:[sx-1,15.4+sy,sx-1.5,17+sy,sx-.8,18.8+sy],w:[5,4,2]},{l:[sx+1,15.4+sy,sx+1.5,17+sy,sx+.8,18.8+sy],w:[5,4,2]},{l:[sx-1,15.4+sy,sx+1,15.4+sy],w:[5,5]}],GOLD,{r:3});
  {const[a,c]=g(sx,17+sy);p.ell(a,c,5,5.4,INK);for(const[r,v]of[[4.4,'#2c9c6c'],[3.2,'#54d6a0'],[1.8,'#c8ffdc']])p.ell(a-(4.4-r)*.3,c-(4.4-r)*.3,r,r,(col(v)&0xffffff|0xfe000000)>>>0)}
  p.part([{l:[13.4,13+b,16,11+b,16.6,9+sy],w:[14,15,14]}],ROBE,{r:6,tex:fur(4,.7)});hand(sx,8.6+sy);
  p.part([[7.4,15.8+b,10,16.8+b,12.6,15.8+b,13.6,13.8+b,10,12.6+b,6.4,13.8+b]],ROBE,{r:6,up:.5});{const A=g(6.6,14+b),B=g(10,12.9+b),C=g(13.4,14+b);p.line(A[0],A[1],B[0],B[1],GOLD[2],2);p.line(B[0],B[1],C[0],C[1],GOLD[2],2)}
  skull(p,10,17.3+b,1.05,f,'#54f0a0');crown(p,10,19.3+b,27,9)},
king(p,f){const b=f.b*.2,k=f.k,A=['#16161f','#2c2c3a','#4c4d60','#7c8096','#bcc2d0'],C=['#1c0418','#420a26','#781832','#b03440'];
  p.part([[5.6,15+b,3.6,11,1.8,1,5,.3,10,1,15,.3,18.2,1,16.4,11,14.4,15+b]],C,{r:12,tex:(x,y)=>(noise(x/3,y/30,6)-.5)*1.8});
  {const o=g(1.8,1.2);for(let i=0;i<22;i++){const q=g(1.9+i*.76,1+(i%2)*.2);p.rect(q[0],q[1],5,5,'#e9e2da');if(i%2)p.rect(q[0]+2,q[1]+1,2,2,'#1c1420')}}
  for(const[x,s]of[[7.9,-1],[12.1,1]]){p.part([{l:[x,7,x,1.6],w:[15,12]}],A,{r:6,up:s>0?-.4:0});p.part([{e:[x,4.4,8,6.6]}],A,{r:6});p.part([{l:[x,.9,x+s*1.2,.6],w:[13,10]}],A,{r:5})}
  p.part([[5.6,14.8+b,10,15.8+b,14.4,14.8+b,13.9,11,13,6.4,7,6.4,6.1,11]],A,{r:16});
  {/* nothing inside the armour but a cold light */const[a,c]=g(10,11.6+b);p.part([{p:[8,13.8+b,12,13.8+b,12.5,11,11.3,8.4,8.7,8.4,7.5,11]}],['#04060e','#0a1020'],{r:4,edge:A[4]});if(!f.z){p.glow(a-15,c-12,a+16,c+16,(x,y)=>1.1-Math.hypot(x-a,y-c)/13,[1,1,1],[20,120,140])}for(let i=0;i<3;i++){const y=c-5+i*7;p.line(a-13+i*2,y,a+13-i*2,y,A[2],3);p.line(a-13+i*2,y-1,a+13-i*2,y-1,A[4])}}
  {const[a,c]=g(7,7.6);p.rect(a,c,41,5,GOLD[1]);p.rect(a,c,41,1,GOLD[3]);p.part([{e:[10,7.1,6,5.4]}],GOLD,{r:4});const q=g(10,7.2);p.ell(q[0],q[1],2,2,'#54e0e8')}
  for(const s of[-1,1]){p.part([{e:[10+s*5,14.4+b,13,9]}],A,{r:9});for(const o of[-7,0,7]){const[a,c]=g(10+s*5,15.9+b);p.poly([[a+o-3,c+2],[a+o+3,c+2],[a+o+s*2,c-8]],A[3]);p.line(a+o-3,c+2,a+o+s*2,c-8,A[4])}const[a,c]=g(10+s*5,13.4+b);p.line(a-11,c+2,a+11,c+2,GOLD[2],2)}
  const up=k*5,ex=k*2.4;
  p.part([{l:[5,13+b,4.4,10.2+b,8.6+ex,9.4+up+b*.5],w:[14,12,11]}],A,{r:6});p.part([{l:[15,13+b,15.6,10.2+b,11.4+ex,9.4+up+b*.5],w:[14,12,11]}],A,{r:6});
  /* the great sword, point down */
  {const X=10+ex,Y=10.4+up;p.part([{p:[X-.75,Y-.2,X+.75,Y-.2,X+.6,1.6+up,X,.2+up,X-.6,1.6+up]}],['#3c4468','#7c88b0','#c0cce4','#ffffff'],{r:4});const a=g(X,Y-.6),c=g(X,2+up);p.line(a[0],a[1],c[0],c[1],'#54e0e8');p.part([{l:[X-2.2,Y+.2,X+2.2,Y+.2],w:[6,6]}],GOLD,{r:3});p.part([{l:[X,Y+.5,X,Y+2.6],w:[5,5]}],LEATHER,{r:3});p.part([{e:[X,Y+3.1,4,4]}],GOLD,{r:3});for(const s of[-1,1])p.part([{e:[X+s*.6,Y+1.4+(s>0?.5:-.3),6,5]}],A,{r:5})}
  p.part([[7.6,17+b,8,18.6+b,12,18.6+b,12.4,17+b,11.8,14.9+b,10,14.1+b,8.2,14.9+b]],A,{r:9});
  {const[a,c]=g(10,16.8+b);p.rect(a-11,c-2,22,5,'#04060e');p.rect(a-2,c-2,4,14,'#04060e');if(!f.z)for(const x of[-8,4]){p.shine(a+x,c-1,5,3,'#1c8c9c');p.shine(a+x+1,c-1,3,2,'#7cfcf4');p.shine(a+x+1,c-1,1,1,'#ffffff')}p.line(a-12,c-3,a+12,c-3,A[4]);for(const s of[-1,1])for(let i=0;i<3;i++)p.rect(a+s*6-(s<0?1:0),c+5+i*3,2,2,'#04060e')}
  crown(p,10,18.3+b,29,12,1)},
mimic(p,f){const b=f.b*.35,k=f.k,o=2.2+b+k*2.4;
  p.part([{p:[3.4,11.8+o*.5,16.6,11.8+o*.5,17.4,6.4+o,2.6,6.4+o]}],['#2a130f','#54291a','#854627','#b46a37','#dc9a56'],{r:9,tex:fur(4,.8)});{const A=g(2.6,6.9+o);p.rect(A[0],A[1],100,5,IRON[1]);p.rect(A[0],A[1],100,1,IRON[3]);for(const x of[4.6,15]){const q=g(x,11.8+o*.5);p.rect(q[0],q[1]+1,6,A[1]-q[1],IRON[1]);p.rect(q[0],q[1]+1,1,A[1]-q[1],IRON[3])}}
  {const a=g(3.2,6.4+o),c=g(16.8,5.6);p.each(a[0]|0,a[1]|0,c[0]-a[0]|0,c[1]-a[1]|0,(x,y)=>ramp(['#1c0410','#3c0818','#6c1424'],(y-a[1])/(c[1]-a[1])*2,x,y))}
  for(const x of[6.6,11.6]){const q=g(x,8.1+o*.4);p.ell(q[0]+5,q[1],7,5.6,INK);if(f.z)p.rect(q[0],q[1],11,1,'#8c3c34');else{p.ell(q[0]+5,q[1],6,4.6,(col('#ffe060')&0xffffff|0xfe000000)>>>0);p.shine(q[0]+4,q[1]-4,3,9,'#3c0c18');p.shine(q[0]+2,q[1]-3,2,2,'#ffffff')}}
  for(let i=0;i<9;i++){const q=g(3.3+i*1.5,6.5+o);p.poly([[q[0],q[1]-1],[q[0]+9,q[1]-1],[q[0]+4,q[1]+9+(i%2)*3]],'#fff6dc');p.line(q[0]+8,q[1],q[0]+4,q[1]+8+(i%2)*3,'#b69c80')}
  p.part([{l:[10.6,5.6,11.4,4.6,12,2.2,13.4+b*.6,1+k*.5],w:[15,16,13,8]}],['#5a1428','#a02c40','#d85464','#ff9c98'],{r:6});
  p.part([{p:[3.4,0,16.6,0,16.9,6,3.1,6]}],['#2a130f','#54291a','#854627','#b46a37','#dc9a56'],{r:9,tex:fur(8,.8)});p.part([{l:[10.6,6.4,11.3,5.4,12,2.6,13.4+b*.6,1.2+k*.5],w:[15,16,13,8]}],['#5a1428','#a02c40','#d85464','#ff9c98'],{r:6});{const q=g(11.2,5.6);p.line(q[0],q[1],g(12.4,2)[0],g(12.4,2)[1],'#a02c40')}
  {const A=g(3.1,6);p.rect(A[0],A[1],58-(8),4,IRON[1]);p.rect(A[0],A[1],50,1,IRON[3]);p.rect(A[0]+66,A[1],27,4,IRON[1]);p.rect(A[0]+66,A[1],27,1,IRON[3]);for(const x of[4.6,15]){const q=g(x,6);p.rect(q[0],q[1],6,31,IRON[1]);p.rect(q[0],q[1],1,31,IRON[3]);for(const j of[6,15,24])p.rect(q[0]+2,q[1]+j,2,2,IRON[4])}}
  for(let i=0;i<9;i++){if(i===5)continue;const q=g(3.6+i*1.5,6);p.poly([[q[0],q[1]+1],[q[0]+9,q[1]+1],[q[0]+5,q[1]-8-(i%2)*3]],'#fff6dc');p.line(q[0]+8,q[1],q[0]+5,q[1]-7-(i%2)*3,'#b69c80')}}
};
/* a skull facing you. s: size */
function skull(p,x,y,s,f,eye){const[a,c]=g(x,y),q=v=>v*s;p.part([{e:[x,y+.5*s,11*s,10*s]},{p:[x-1.25*s,y-.2*s,x+1.25*s,y-.2*s,x+1.05*s,y-2.5*s,x-1.05*s,y-2.5*s]}],BONE,{r:9*s});
  for(const d of[-1,1]){p.ell(a+d*q(4.6),c-q(1),q(3.6),q(3.5),'#22101a');if(f.z)p.rect(a+d*q(4.6)-2,c,4,1,BONE[1]);else{p.shine(a+d*q(4.6)-1.5,c-q(1)-1,3,3,eye);p.shine(a+d*q(4.6)-.5,c-q(1)-1,1,1,'#ffffff')}}
  p.poly([[a,c+q(1.4)],[a+2.4,c+q(5)],[a-2.4,c+q(5)]],'#22101a');const o=f.k*3;p.rect(a-q(6),c+q(7.4),q(12),1+o,'#22101a');for(let i=-5;i<6;i+=3){p.rect(a+i*s,c+q(6),1,q(6),BONE[1]);p.rect(a+i*s+1,c+q(6),1,q(1.6),BONE[4])}}
/* w: how wide, h: how tall the points are */
function crown(p,x,y,w,h,old){const[a,c]=g(x,y),n=5,x0=a-w/2;const q=new Pic(p.w,p.h);q.rect(x0,c-5,w,6,1);for(let i=0;i<n;i++){const X=x0+w*(i+.5)/n,t=h*(i===2?1.25:i&1?.8:1);q.poly([[X-w/n/2,c-4],[X+w/n/2,c-4],[X,c-4-t]],1)}
  for(let Y=1;Y<p.h-1;Y++)for(let X=1;X<p.w-1;X++){const o=Y*p.w+X;if(q.d[o])p.p(X,Y,!q.d[o-1]||!q.d[o-p.w]?GOLD[4]:!q.d[o+1]||!q.d[o+p.w]?GOLD[1]:old&&rnd(X>>1,Y>>1,4)>.84?GOLD[1]:X<a?GOLD[3]:GOLD[2]);else if(q.d[o-1]||q.d[o+1]||q.d[o-p.w]||q.d[o+p.w])p.p(X,Y,INK)}
  for(const[d,v]of[[-.34,'#54d6a0'],[0,'#e33c4a'],[.34,'#54b0f0']]){p.rect(a+d*w-1.5,c-3,3,3,v);p.p(a+d*w-1.5,c-3,'#ffffff')}for(let i=0;i<n;i++){const X=x0+w*(i+.5)/n,t=h*(i===2?1.25:i&1?.8:1);p.ell(X,c-4-t,1.2,1.2,GOLD[4])}}
/* the skeleton. grand: the one on the title screen, with a crown, a shield and a rag of red */
function bones(p,f,grand){const b=f.b*.22,k=f.k,sw=f.b*.4,B=BONE,bone=(x0,y0,x1,y1,w=5)=>{p.part([{l:[x0,y0,x1,y1],w:[w,w]},{e:[x0,y0,w*.72,w*.6]},{e:[x1,y1,w*.72,w*.6]}],B,{r:3})};
  for(const[x,s]of[[8.3,-1],[11.7,1]]){bone(x,7.4+b*.5,x+s*.6-.4,4);bone(x+s*.6-.4,3.8,x+s*.4,.9);p.part([{l:[x+s*.4,.6,x+s*1.7,.35],w:[6,4]}],B,{r:3})}
  p.part([[7.8,9+b,10,8.4+b,12.2,9+b,12.5,7.6+b,11,6.6+b,10,7.2+b,9,6.6+b,7.5,7.6+b]],B,{r:5});
  p.part([{p:[8.6,8+b,11.4,8+b,11.2,4.4+b,10.5,5.4+b,10,3.6+b,9.4,5+b,8.9,4.2+b]}],grand?RED:['#2c2430','#4c3c42','#74605a','#a08a74'],{r:4});
  p.part([{l:[10,15.4+b,10,8.6+b],w:[5,5]}],B,{r:3});for(let i=0;i<9;i++){const[a,c]=g(10,14.8-i*.72+b);p.rect(a-2,c,5,1,B[1])}
  for(let i=0;i<5;i++){const y=14.2-i*.95+b,w=2.9-Math.abs(i-1)*.25;for(const s of[-1,1]){const q=[];for(let j=0;j<=6;j++){const t=j/6;q.push(10+s*(.3+w*sin(t*PI*.62)),y+.2-t*t*.9)}p.part([{l:q,w:[3.6]}],B,{r:2})}}
  p.part([{l:[6.6,15+b,10,14.7+b,13.4,15+b],w:[5,5,5]}],B,{r:3});for(const s of[-1,1])p.part([{e:[10+s*3.5,15+b,5,4]}],B,{r:4});
  /* the near arm */
  bone(6.5,14.8+b,4.6,11+b);bone(4.6,10.8+b,5.4,7.4+b,4.4);if(grand){const x=4.8,y=8.6+b;p.part([{e:[x,y,19,20]}],STEEL,{r:6});p.part([{e:[x,y,15,16]}],RED,{r:16,edge:'#3a2030'});const[a,c]=g(x,y);p.rect(a-14,c-2,29,5,GOLD[2]);p.rect(a-14,c-2,29,1,GOLD[4]);p.rect(a-2,c-15,5,31,GOLD[2]);p.rect(a-2,c-15,1,31,GOLD[4]);p.part([{e:[x,y,5,5]}],GOLD,{r:4})}
  else{p.part([{e:[5.4,7+b,4.4,4]}],B,{r:3});const[a,c]=g(5.4,6.8+b);for(const i of[-3,0,3])p.line(a+i,c,a+i,c+7,B[3],2)}
  /* the sword arm */
  const hx=16.9+sw*.3+k*.2,hy=12.8+b+sw*.4+k*3;bone(13.5,14.8+b,15.6,10.8+b+k*2);bone(15.6,10.6+b+k*2,hx,hy,4.4);
  p.part([{p:[hx-.45,hy+.8,hx+.45,hy+.9,hx+2.2+sw*.5-k*2,hy+8,hx+1.7+sw*.5-k*2.4,hy+8.8,hx+1+sw*.5-k*2.2,hy+7.8]}],STEEL,{r:3});p.part([{l:[hx-1.2,hy+.7,hx+1.3,hy+.9],w:[4,4]}],GOLD,{r:2});p.part([{l:[hx,hy+.2,hx-.3,hy-1.3],w:[4,4]}],LEATHER,{r:2});p.part([{e:[hx,hy-.1,4.6,4]}],B,{r:3});
  skull(p,10,18+b,1.06,f,'#ff5340');if(grand)crown(p,10,20+b,26,8)}
/* a creature in a pose, painted once and kept. n: 0 to 3 breathing, 4 striking; z: asleep */
const KEPT=new Map();
const kept=(key,make)=>{let v=KEPT.get(key);if(!v){v=make();KEPT.set(key,v)}return v};
/* pictures of things that stand in the dungeon, at four sizes for the distance */
function shrink(p){const o=[p];for(let i=0;i<4;i++){const a=o[i],w=a.w>>1,h=a.h>>1,q=new Pic(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){let r=0,gg=0,b=0,n=0,s=0;for(const k of[0,1,a.w,a.w+1]){const c=a.d[y*2*a.w+x*2+k];if(c){r+=c&255;gg+=c>>8&255;b+=c>>16&255;n++;if(c>>>24===254)s++}}if(n>1)q.d[y*w+x]=((s*2>=n&&s?254:255)<<24|b/n<<16|gg/n<<8|r/n)>>>0}o.push(q)}return o}
const beast=(a,n,z)=>kept(a+n+(z?'z':''),()=>{const p=new Beast(),q=n>3?0:n;MONSTERS[a](p,{b:[0,1,0,-1][q]*(z?.6:1),k:n>3?1:0,z:!!z,t:q*.5});return shrink(p)});

/* ---------- things that stand in the dungeon ----------
   On the same grid, at the size they have in the square you stand on. n: 0 to 3, for water, flames and magic */
const U=x=>10+x*13.88,V=y=>y*12.21,WATER=['#123a5c','#1f6a94','#48a8c8','#9ce4ec','#f0ffff'],MIST=['#2c2458','#4a3c8c','#7c68c0','#b4a0e8','#ece4ff'],slab=(x,y)=>(noise(x/6,y/4,3)-.5)*1.1;
const flame=(p,a,c,s,n)=>{for(const[r,h,v]of[[4,13,'#e8622c'],[3,10,'#ffae3c'],[1.7,6,'#fff6c0']])for(let j=0;j<h*s;j++){const k=j/(h*s),w=Math.max(0,Math.round(r*s*Math.min(1,1.3*(1-k))*(k<.12?.7:1)-.3));p.shine(a-w+Math.round(sin(j*.5+n*1.57)*k*2.2*s),c-j,w*2+1,1,v)}};
const THINGS={
U(p){for(const s of[-1,1])p.part([{l:[U(.21*s),-.2,U(.21*s),26],w:[6,6]}],HIDE,{r:3,tex:fur(s+4,.8)});for(let y=.2;y<2.1;y+=.25){p.part([{l:[U(-.24),V(y),U(.24),V(y)],w:[5,5]}],['#4e2a2a','#7c4a34','#ae7546','#dca868','#f6d8a0'],{r:3});for(const s of[-1,1]){const[a,c]=g(U(.21*s),V(y));p.rect(a-3,c-3,7,1,'#c8b088');p.rect(a-3,c+2,7,1,'#8a7050')}}},
F(p,n){p.part([{p:[U(-.34),0,U(-.3),V(.1),U(.3),V(.1),U(.34),0]}],STONE.slice(1),{r:5,tex:slab});p.part([{p:[U(-.2),V(.08),U(-.14),V(.3),U(.14),V(.3),U(.2),V(.08)]}],STONE.slice(1),{r:8,tex:slab});
  p.part([{p:[U(-.24),V(.2),U(-.47),V(.46),U(.47),V(.46),U(.24),V(.2)]}],STONE.slice(1),{r:11,tex:slab});
  {const[a,c]=g(10,V(.46));p.ell(a,c,45,8,STONE[6]);p.ell(a,c+1,42,6,STONE[1]);p.ell(a,c+1,40,5,(x,y)=>ramp(WATER,2.1+sin(Math.hypot((x-a)/2.1,(y-c)*2.2)*.9-n*1.57)*1.1,x,y));for(let i=0;i<7;i++){const q=g(U(-.27+i*.09),V(.33));p.rect(q[0]-3,q[1]+4,6,2,STONE[2]);p.rect(q[0]-3,q[1]+6,6,1,STONE[5])}}
  p.part([{p:[U(-.07),V(.46),U(-.05),V(.9),U(.05),V(.9),U(.07),V(.46)]}],STONE.slice(1),{r:5,tex:slab});p.part([{p:[U(-.1),V(.84),U(-.17),V(.94),U(.17),V(.94),U(.1),V(.84)]}],STONE.slice(1),{r:5});
  const[a,c]=g(10,V(.95));for(let k=0;k<26;k++){const s=k&1?1:-1,t=((k*.137+n*.25)%1),v=.5+((k*7)%10)/14,x=a+s*t*31*v,y=c-9*(1-(2*t-.55)**2/1)*1+t*t*34-4;if(y<g(0,V(.45))[1]){p.rect(x,y,2,2+(t>.5?1:0),WATER[t<.5?4:3]);p.rect(x-s,y-1,1,2,WATER[3])}}p.ell(a,c-6,3,4,WATER[3]);p.ell(a,c-8,2,4,WATER[4]);
  for(const s of[-1,1]){const q=g(U(s*.3),V(.45));p.rect(q[0]-4,q[1]+((n+s)&1),8,1,WATER[4])}},
T(p){p.part([{p:[U(-.34),0,U(-.34),V(1.5),U(-.2),V(1.62),U(0),V(1.72),U(.2),V(1.62),U(.34),V(1.5),U(.34),0]}],GOLD.slice(0,4),{r:7,tex:slab});
  p.part([{p:[U(-.25),V(.5),U(-.25),V(1.42),U(0),V(1.56),U(.25),V(1.42),U(.25),V(.5)]}],RED.slice(0,4),{r:9,tex:(x,y)=>((x+y)%9===0||(x-y+99)%9===0)?-.9:0});for(let j=0;j<4;j++)for(let i=-1;i<2;i++){const q=g(U(i*.14+(j&1)*.07-.03),V(.75+j*.17));p.rect(q[0],q[1],2,2,GOLD[3])}
  p.part([{e:[10,V(1.68),8,8]}],GOLD,{r:7});{const[a,c]=g(10,V(1.68));p.ell(a,c,4,4,'#a8242c');p.ell(a-1,c-1,2,2,'#ff8c54')}
  p.part([{p:[U(-.32),V(.28),U(-.32),V(.52),U(.32),V(.52),U(.38),V(.4),U(.38),V(.28),U(-.38),V(.28),U(-.38),V(.4)]}],RED.slice(0,4),{r:7});
  for(const s of[-1,1]){p.part([{p:[U(s*.33),0,U(s*.33),V(.82),U(s*.45),V(.82),U(s*.45),0]}],GOLD.slice(0,4),{r:5,tex:slab});p.part([{l:[U(s*.39),V(.86),U(s*.39),V(.84)],w:[17,17]}],GOLD,{r:7});}
  p.part([{p:[U(-.32),0,U(-.32),V(.28),U(.32),V(.28),U(.32),0]}],GOLD.slice(0,4),{r:4,tex:slab});for(let i=-2;i<3;i++){const q=g(U(i*.12),V(.24));p.rect(q[0]-4,q[1],8,13,GOLD[0]);p.rect(q[0]-3,q[1]+1,6,11,GOLD[1])}
  /* dust and a web */
  {const[a,c]=g(U(.33),V(1.45));for(let i=0;i<5;i++){p.line(a,c,a-22+i*3,c+4+i*7,'#b8b0c0')}for(let j=1;j<4;j++)p.path([0,1,2,3,4].map(i=>[a+(-22+i*3)*j/4,c+(4+i*7)*j/4+1]),'#b8b0c0')}},
A(p,n){p.part([{p:[U(-.46),0,U(-.42),V(.1),U(.42),V(.1),U(.46),0]}],STONE.slice(1),{r:5,tex:slab});p.part([{p:[U(-.38),V(.1),U(-.38),V(.58),U(.38),V(.58),U(.38),V(.1)]}],STONE.slice(1),{r:7,tex:slab});
  for(const s of[-1,0,1]){const[a,c]=g(U(s*.24),V(.5));p.rect(a-8,c,16,22,STONE[1]);p.rect(a-7,c+1,15,21,STONE[2]);p.line(a,c+3,a,c+18,GOLD[2],2);p.line(a-4,c+8,a+4,c+8,GOLD[2],2)}
  p.part([{p:[U(-.5),V(.58),U(-.5),V(.74),U(.5),V(.74),U(.5),V(.58)]}],STONE.slice(1),{r:5,tex:slab});
  p.part([{p:[U(-.22),V(.77),U(.22),V(.77),U(.24),V(.36),U(0),V(.3),U(-.24),V(.36)]}],['#5c5468','#a8a0b4','#dcd4dc','#ffffff'],{r:5,tex:(x,y)=>(noise(x/3,y/20,2)-.5)*1.4});{const A=g(U(-.23),V(.42)),B=g(U(.23),V(.42)),[a,c]=g(10,V(.58));p.line(A[0],A[1],B[0],B[1],GOLD[2],2);p.line(a,c-6,a,c+6,RED[2],2);p.line(a-4,c-2,a+4,c-2,RED[2],2)}
  for(const s of[-1,1]){const[a,c]=g(U(s*.36),V(.76));p.ell(a,c-1,7,2,GOLD[2]);p.rect(a-1,c-7,3,6,GOLD[2]);p.part([{e:[U(s*.36),V(.76)+2,7,4]}],GOLD,{r:3})}
  {const[a,c]=g(10,V(.77));p.ell(a,c,8,2,GOLD[1]);p.ell(a,c-1,7,1.4,GOLD[3]);p.rect(a-3,c-17,7,16,'#f0e4c8');p.rect(a-3,c-17,2,16,'#ffffff');p.rect(a+3,c-16,1,15,'#b8a888');p.rect(a-4,c-12,2,5,'#ffffff');p.rect(a,c-20,1,4,INK);flame(p,a,c-19,1.05,n)}},
/* a crystal that turns, for the teleporter */
X(p,n){const top=g(10,V(1.7)),bot=g(10,V(.3)),m=g(10,V(1))[1],w=37,a=top[0];for(let i=0;i<4;i++){const u0=-1+((i+n/4)/2)*1,u1=-1+((i+1+n/4)/2);const x0=a+w*clamp(u0,-1,1),x1=a+w*clamp(u1,-1,1);if(x1<=x0)continue;const sh=2.6-Math.abs((u0+u1)/2+.35)*1.7;for(const[t,d]of[[top,.5],[bot,-.7]])p.poly([[x0,m],[x1,m],t],(x,y)=>(col(ramp(MIST,sh+d+((t[1]<m?m-y:y-m)/60)*.9,x,y))&0xffffff|0xfe000000)>>>0);for(const t of[top,bot])p.line(x1,m,t[0],t[1],(col(MIST[4])&0xffffff|0xfe000000)>>>0)}
  p.line(a-w,m,a+w,m,(col(MIST[4])&0xffffff|0xfe000000)>>>0);for(const s of[-1,1]){p.line(a+s*w,m,top[0],top[1],(col(MIST[3])&0xffffff|0xfe000000)>>>0);p.line(a+s*w,m,bot[0],bot[1],(col(MIST[2])&0xffffff|0xfe000000)>>>0)}
  for(let i=0;i<7;i++){const q=(i*2.4+n*.4),r=44+((i*13)%9),x=a+cos(q)*r,y=m+sin(q)*r*1.05;if((i+n)%4!==0){p.shine(x-1,y,3,1,MIST[4]);p.shine(x,y-1,1,3,MIST[4])}}const s=g(10,V(.3));p.ell(a,FOOT-3,24,3,(x,y)=>(x+y)&1?MIST[1]:null)},
/* a cube of mist */
C(p,n){const c=g(10,V(.9)),x0=c[0]-31,y0=c[1]-31+(n===1?-1:n===3?1:0),s=58,o=15,sh=(k)=>(x,y)=>(col(ramp(['#1c4a5a','#2c7484','#54a8ac','#98d8d0','#e4fff4'],k+(noise(x/8+n*.55,y/7-n*.4,4)-.5)*2.4,x,y))&0xffffff|0xfe000000)>>>0;
  p.poly([[x0,y0+4],[x0+o,y0-o+4],[x0+o+s,y0-o+4],[x0+s,y0+4]],sh(3.1));p.poly([[x0+s,y0+4],[x0+s+o,y0-o+4],[x0+s+o,y0+s-o+4],[x0+s,y0+s+4]],sh(1));p.poly([[x0,y0+4],[x0+s,y0+4],[x0+s,y0+s+4],[x0,y0+s+4]],sh(2));
  const e=(col('#e4fff4')&0xffffff|0xfe000000)>>>0,y=y0+4;p.path([[x0,y],[x0+s,y],[x0+s,y+s],[x0,y+s],[x0,y]],e,2);p.path([[x0,y],[x0+o,y-o],[x0+o+s,y-o],[x0+s,y]],e,2);p.path([[x0+o+s,y-o],[x0+s+o,y+s-o],[x0+s,y+s]],e,2);
  for(let i=0;i<9;i++){const q=i*.7+n*.35,r=47+(i*17)%8;p.shine(c[0]+4+cos(q)*r,c[1]+sin(q)*r*.85,2,2,i&1?'#98d8d0':'#e4fff4')}p.ell(c[0],FOOT-3,30,3,(x,y)=>(x+y)&1?'#1c4a5a':null)},
/* in the rooms: a strongbox (0: open and empty), a barrel, a hoard */
h(p){const I=['#15141f','#34344a','#5c5e7a','#8f94ae','#cdd4e4'];p.part([{p:[U(-.46),0,U(-.46),V(.58),U(.46),V(.58),U(.46),0]}],I,{r:6,tex:(x,y)=>(noise(x/7,y/5,3)-.5)*.9});p.part([{p:[U(-.49),V(.56),U(-.47),V(.76),U(-.38),V(.86),U(.38),V(.86),U(.47),V(.76),U(.49),V(.56)]}],I,{r:8,tex:(x,y)=>(noise(x/7,y/5,5)-.5)*.8});
  for(const u of[-.3,.3]){const[a,c]=g(U(u),V(.84)),h=FOOT-c;p.rect(a-5,c,11,h,INK);p.rect(a-4,c,9,h,GOLD[1]);p.rect(a-4,c,2,h,GOLD[3]);for(let j=4;j<h-3;j+=10){p.rect(a-1,c+j,4,4,GOLD[0]);p.rect(a-1,c+j,2,2,GOLD[4])}}{const[a,c]=g(U(-.49),V(.58)),[b]=g(U(.49),0);p.rect(a,c-1,b-a,4,INK);p.rect(a,c-1,b-a,1,I[4])}
  p.part([{p:[U(-.11),V(.66),U(.11),V(.66),U(.11),V(.34),U(0),V(.26),U(-.11),V(.34)]}],GOLD,{r:5});const[a,c]=g(10,V(.5));p.ell(a,c,2.4,2.4,INK);p.rect(a-1,c,3,7,INK);p.shine(a-8,c-7,2,2,'#ffffff')},
h0(p){const I=['#15141f','#34344a','#5c5e7a','#8f94ae','#cdd4e4'];p.part([{p:[U(-.47),V(.5),U(-.45),V(1.06),U(-.36),V(1.14),U(.36),V(1.14),U(.45),V(1.06),U(.47),V(.5)]}],I.slice(0,4),{r:6,up:-.6});{const A=g(U(-.38),V(1.04)),B=g(U(.38),V(.58));p.rect(A[0],A[1],B[0]-A[0],B[1]-A[1],'#1a1426');p.rect(A[0],A[1],B[0]-A[0],2,'#0a0812')}
  {const A=g(U(-.45),V(.66)),B=g(U(.45),V(.5));p.rect(A[0],A[1],B[0]-A[0],B[1]-A[1],'#07060c')}p.part([{p:[U(-.46),0,U(-.46),V(.56),U(.46),V(.56),U(.46),0]}],I,{r:6,tex:(x,y)=>(noise(x/7,y/5,3)-.5)*.9});
  for(const u of[-.3,.3]){const[a,c]=g(U(u),V(.56)),h=FOOT-c;p.rect(a-5,c,11,h,INK);p.rect(a-4,c,9,h,GOLD[1]);p.rect(a-4,c,2,h,GOLD[3]);for(let j=4;j<h-3;j+=10){p.rect(a-1,c+j,4,4,GOLD[0]);p.rect(a-1,c+j,2,2,GOLD[4])}}},
r(p){const L=['#2a130f','#5a301c','#8c5428','#bc803c','#ecb868'];p.part([{p:[U(-.24),0,U(-.31),V(.18),U(-.34),V(.4),U(-.31),V(.62),U(-.24),V(.8),U(.24),V(.8),U(.31),V(.62),U(.34),V(.4),U(.31),V(.18),U(.24),0]}],L,{r:22,tex:(x,y)=>{const i=(x-88)/(1-Math.abs(y-(FOOT-30))/190);return(((i+200)%11)<1?-1.6:0)+(noise(x/2,y/12,3)-.5)*1.1}});
  for(const[v,w]of[[.16,.3],[.64,.305]]){const[a,c]=g(U(-w),V(v)),[b]=g(U(w),0);for(let x=a;x<b;x++){const k=(x-88)/((b-a)/2),y=c+Math.round((1-k*k)*3);p.rect(x,y-1,1,7,INK);p.rect(x,y,1,5,IRON[k<-.3?3:k>.5?1:2]);p.p(x,y,IRON[k>.6?2:4])}}
  const[a,c]=g(10,V(.8));p.ell(a,c,34,6.5,INK);p.ell(a,c,32.5,5.5,L[3]);p.ell(a,c+1,29,4.2,L[1]);p.each(a-28,c-3,57,8,(x,y)=>Math.hypot((x-a)/28,(y-c-1)/3.8)<1?((x-a+60)%10===0?L[0]:ramp(L,2.2+(noise(x/9,y,4)-.5)*1.4,x,y)):null)},
r0(p){const L=['#2a130f','#5a301c','#8c5428','#bc803c'];for(const[a,b,c,d]of[[-.46,.02,-.12,.1],[.02,.03,.44,.12],[-.3,.08,-.36,.34],[.1,.1,.34,.3],[-.1,.14,.08,.06]])p.part([{l:[U(a),V(b),U(c),V(d)],w:[10,9]}],L,{r:4,tex:(x,y)=>(noise(x/8,y/2,3)-.5)});const[a,c]=g(U(.18),V(.06));for(let t=0;t<40;t++){const q=t/40*2*PI;p.rect(a+cos(q)*26,c+sin(q)*5,3,2,IRON[sin(q)<0?1:3])}for(let i=0;i<16;i++)p.rect(a-52+rnd(i,1)*90,c+3+rnd(i,2)*6,3,1,'#dcc080')},
g(p,n){const H=[U(-.8),0,U(-.62),V(.16),U(-.4),V(.28),U(-.18),V(.5),U(.06),V(.56),U(.28),V(.38),U(.5),V(.2),U(.8),0];p.part([{p:H}],GOLD.slice(0,4),{r:20,tex:(x,y)=>{const r=y>>2,i=(x+(r&1)*4)&7;return i===0||(y&3)===3?-1.3:i<3&&(y&3)===0?1.2:0}});
  for(let i=0;i<34;i++){const t=rnd(i,1)*2-1,h=.54*(1-Math.abs(t))**.8,q=g(U(t*.74),V(h*rnd(i,2)));p.ell(q[0],q[1],4,2.4,GOLD[0]);p.ell(q[0],q[1]-1,3.6,2,GOLD[3]);p.rect(q[0]-2,q[1]-2,3,1,GOLD[4])}
  /* a cup, a crown and stones among it */{const[a,c]=g(U(.02),V(.58));p.poly([[a-9,c-20],[a+9,c-20],[a+6,c-9],[a+2,c-6],[a+2,c],[a-2,c],[a-2,c-6],[a-6,c-9]],INK);p.poly([[a-8,c-19],[a+8,c-19],[a+5,c-10],[a+1,c-7],[a+1,c],[a-1,c],[a-1,c-7],[a-5,c-10]],x=>GOLD[x<a-3?4:x<a+2?3:2]);p.rect(a-5,c-1,11,3,GOLD[2]);p.ell(a,c-19,8,2,GOLD[1])}
  {const[a,c]=g(U(-.42),V(.3));p.poly([[a-11,c+2],[a-13,c-9],[a-6,c-4],[a,c-12],[a+6,c-4],[a+13,c-9],[a+11,c+2]],INK);p.poly([[a-10,c+1],[a-11,c-7],[a-5,c-3],[a,c-10],[a+5,c-3],[a+11,c-7],[a+10,c+1]],x=>GOLD[x<a?4:3]);p.rect(a-1,c-3,3,3,'#e33c4a')}
  for(const[u,v,c]of[[.3,.2,'#54b0f0'],[-.1,.3,'#e33c4a'],[.16,.34,'#54d6a0'],[-.5,.08,'#b06ce8'],[.52,.08,'#e33c4a'],[-.24,.1,'#54d6a0']]){const q=g(U(u),V(v));p.rect(q[0]-1,q[1]-1,7,7,INK);p.rect(q[0],q[1],5,5,c);p.rect(q[0],q[1],2,2,'#ffffff')}
  for(let i=0;i<4;i++)if(i===n||i===(n+2)%4){const q=g(U([-.3,.12,.4,-.05][i]),V([.26,.5,.22,.14][i]));p.shine(q[0]-3,q[1],7,1,'#ffffff');p.shine(q[0],q[1]-3,1,7,'#ffffff')}},
g0(p){for(const[u,v]of[[-.4,.02],[.3,.05],[.1,.01],[-.16,.06]]){const q=g(U(u),V(v));p.ell(q[0],q[1],4,2.4,GOLD[0]);p.ell(q[0],q[1]-1,3.6,2,GOLD[3])}},
chest(p,n){const L=['#2a130f','#54291a','#854627','#b46a37','#dc9a56'],o=n;   // n: open
  if(o){p.part([{p:[3.6,12.4,16.4,12.4,17,6.2,3,6.2]}],L.slice(0,4),{r:6,up:-.9});const a=g(3.6,7.4),c=g(16.4,5);p.rect(a[0],a[1],c[0]-a[0],c[1]-a[1],'#1c0a10');for(let i=0;i<46;i++){const x=a[0]+4+rnd(i,1)*(c[0]-a[0]-10),y=a[1]+4+rnd(i,2)*6;p.ell(x,y,2.6,1.6,GOLD[1]);p.ell(x,y-1,2.2,1.2,GOLD[i%3?3:4])}for(const[x,v]of[[5.6,'#e33c4a'],[12.2,'#54b0f0'],[9.2,'#54d6a0']]){const q=g(x,7);p.rect(q[0],q[1],4,4,v);p.rect(q[0],q[1],2,2,'#ffffff')}p.shine(g(7.4,7.6)[0],g(7.4,7.6)[1],2,2,'#ffffff');p.shine(g(13.6,7.8)[0],g(13.6,7.8)[1],2,2,'#ffffff')}
  p.part([{p:[4,0,16,0,16.2,5.6,3.8,5.6]}],L,{r:7,tex:(x,y)=>(noise(x/12,y/2.4,3)-.5)*1.3+(y%9===0?-1.4:0)});
  if(!o)p.part([{p:[3.6,5.4,4.2,8,5.6,9.6,8,10.3,12,10.3,14.4,9.6,15.8,8,16.4,5.4]}],L,{r:13,tex:(x,y)=>(noise(x/12,y/2.4,5)-.5)*1.2});
  for(const x of[4.6,14.3]){const q=g(x,o?5.6:9.9),h=g(x,0)[1]-q[1];p.rect(q[0],q[1],7,h,IRON[1]);p.rect(q[0],q[1],1,h,IRON[3]);p.rect(q[0]+6,q[1],1,h,IRON[0]);for(let j=5;j<h-2;j+=9){p.rect(q[0]+2,q[1]+j,3,3,IRON[2]);p.p(q[0]+2,q[1]+j,IRON[4])}}
  {const q=g(3.7,5.8);p.rect(q[0],q[1],86,5,IRON[1]);p.rect(q[0],q[1],86,1,IRON[3]);p.rect(q[0],q[1]+4,86,1,IRON[0])}p.part([{p:[9,o?5.8:6.8,11,o?5.8:6.8,11,3.3,10,2.7,9,3.3]}],GOLD,{r:4});{const[a,c]=g(10,4.5);p.ell(a,c,1.6,1.6,INK);p.rect(a,c,1,5,INK)}}
};
const thing=(k,n)=>kept('#'+k+n,()=>{const p=new Beast();THINGS[k](p,n);return shrink(p)});
const LIVELY={F:7,A:7,X:4,C:3.5,g:2.5};   // how many pictures a second they have

/* ---------- putting a picture into the view ----------
   s: its sizes; X: the middle, in dots; z: how deep it stands; ref: the depth at which it is its own size.
   o: {k: light, 0 dark to 1; gone: how far it has melted; tint,[amount]; dy; flat: squashed towards its foot; free: not hidden by walls} */
const SHADE=(()=>{const t=[];for(let z=0;z<ZONES;z++){const k=z/(ZONES-1),a=ease(k*3.2),w=ease((k-.08)/.62),L=[mix(.34,1.04,w)*a,mix(.34,1,w)*a,mix(.56,.94,w)*a].map((m,i)=>{const T=new Uint8Array(256);for(let n=0;n<256;n++)T[n]=Math.min(255,Math.round(n*m+[7,6,15][i]*(1-k)));return T});t.push(L)}return t})();
function stand(out,s,X,z,ref,o={}){const k=ref/z,m=clamp(Math.ceil(Math.log2(1/k)-.02)-(k<.9?1:0),0,4),q=s[m],u=1/(k*(1<<m)),w=Math.round(BW*k),sq=1-(o.flat||0),y1=Math.round(110+77/z+(BH-FOOT)*k)+Math.round(o.dy||0),h=Math.round(BH*k*sq),x0=Math.round(X-w/2),y0=y1-h,d=out.d,two=u>1.12,Z=SHADE[clamp(Math.round((o.k===undefined?1:o.k)*(ZONES-1)),0,ZONES-1)],ti=o.tint,ta=o.amount||0;
  for(let x=Math.max(0,x0);x<Math.min(W,x0+w);x++){if(!o.free&&z>ZB[x]+.02)continue;const a=(x+.5-x0)*u;for(let y=Math.max(0,y0);y<Math.min(H,y1);y++){if(o.gone&&BAYER[(y&3)*4+(x&3)]<o.gone)continue;const b=(y+.5-y0)*u/sq;let c;
    if(two){let r=0,gg=0,l=0,n=0,sh=0;for(let j=0;j<4;j++){const i=Math.min(q.w-1,Math.max(0,floor(a+(j&1?.25:-.25)*u))),v=Math.min(q.h-1,Math.max(0,floor(b+(j&2?.25:-.25)*u))),e=q.d[v*q.w+i];if(e){n++;r+=e&255;gg+=e>>8&255;l+=e>>16&255;if(e>>>24===254)sh++}}if(n<2)continue;c=((sh*2>=n?254:255)<<24|l/n<<16|gg/n<<8|r/n)>>>0}
    else c=q.d[Math.min(q.h-1,floor(b))*q.w+Math.min(q.w-1,floor(a))];
    if(!c)continue;let r=c&255,gg=c>>8&255,l=c>>16&255;if(c>>>24!==254){r=Z[0][r];gg=Z[1][gg];l=Z[2][l]}if(ta){r+=(ti[0]-r)*ta;gg+=(ti[1]-gg)*ta;l+=(ti[2]-l)*ta}d[y*W+x]=(255<<24|l<<16|gg<<8|r)>>>0}}}
/* a soft shadow on the floor */
function shadow(out,X,z,w,gone=0){const k=1.25/z,y=110+77/z;out.ell(X,y-1,w*k,5*k,(a,b,u,v)=>{const r=u*u+v*v;if(a<0||b<0||a>=W||b>=H||z>ZB[a]+.02)return null;if(gone&&BAYER[(b&3)*4+(a&3)]<gone)return null;if(r>.55&&((a+b)&1))return null;const o=b*W+a,c=out.d[o];return(255<<24|(c>>16&255)*.5<<16|(c>>8&255)*.42<<8|(c&255)*.42)>>>0})}
/* a point of the dungeon, as [dots across, depth] */
const seenAt=(cam,x,y)=>{const A=cam.a*PI/2,Dx=sin(A),Dy=-cos(A),c=cam.c===undefined?1.2:cam.c,ex=x-cam.x+c*Dx,ey=y-cam.y+c*Dy,z=ex*Dx+ey*Dy,s=-ex*Dy+ey*Dx;return[160+s/z*224,z]};
/* every feature in sight, the far ones first. Those on the floor and in the ceiling are part of the stone (see hole) */
function features(out,lv,cam,t,skip){const L=[];for(const k in lv.feat){const f=lv.feat[k];if(f==='D'||f==='P'||f===skip)continue;const x=k%N,y=k/N|0,d=(x+.5-cam.x)**2+(y+.5-cam.y)**2;if(d>62)continue;const[X,z]=seenAt(cam,x+.5,y+.5);if(z>.45&&z<8.3&&X>-200&&X<520)L.push([z,X,f,d,k|0])}
  L.sort((a,b)=>b[0]-a[0]);for(const[z,X,f,d,k]of L){const n=LIVELY[f]?floor(t*LIVELY[f]+k)%4:0,gone=z<1.02?clamp((1.02-z)/.3):0;if(f!=='U')shadow(out,X,z,f==='K'?56:42,gone);stand(out,f==='K'?beast('king',floor(t*1.6)%4):thing(f,n),X,z,f==='K'?1.25:1.2,{k:clamp(lit(d)/(ZONES-1)*1.25+.16),gone})}
  return L.some(q=>LIVELY[q[2]]||q[2]==='K')}

/* ---------- the other screens ---------- */
/* a passage for the title and for making a delver: openings where the line drawing has them, a door at the far end */
const HALL=(()=>{const lv={wn:new Uint8Array(N*N).fill(1),ww:new Uint8Array(N*N).fill(1),feat:{}};for(let i=0;i<6;i++){const y=12-i;if(i)lv.wn[(y+1)*N+10]=0;for(const s of[-1,1])if((i+(s>0?1:0))%3===1){lv.ww[y*N+(s>0?11:10)]=0;lv.ww[y*N+(s>0?12:9)]=0}}lv.wn[7*N+10]=2;return lv})();
const NOOK=(()=>{const lv={wn:new Uint8Array(N*N).fill(1),ww:new Uint8Array(N*N).fill(1),feat:{}};lv.wn[12*N+10]=0;return lv})();
/* a torch in its bracket */
function torch(p,x,y,n){p.rect(x-4,y+8,9,3,IRON[1]);p.rect(x-4,y+8,9,1,IRON[3]);p.part?0:0;p.poly([[x-3,y],[x+4,y],[x+2,y+20],[x-1,y+20]],'#54291a');p.line(x-2,y,x,y+18,'#b46a37');p.rect(x-5,y-2,11,4,IRON[1]);p.rect(x-5,y-2,11,1,IRON[4]);p.rect(x-3,y+6,7,3,IRON[2]);flameOn(p,x,y-2,1.7,n)}
function flameOn(p,a,c,s,n){for(const[r,h,v]of[[4,13,'#e8622c'],[3,10,'#ffae3c'],[1.7,6,'#fff6c0']])for(let j=0;j<h*s;j++){const k=j/(h*s),w=Math.max(0,Math.round(r*s*Math.min(1,1.3*(1-k))*(k<.12?.7:1)-.3));p.rect(a-w+Math.round(sin(j*.35+n*1.57)*k*2*s),c-j,w*2+1,1,v)}}
const GRAND=n=>kept('grand'+n,()=>{const p=new Beast();bones(p,{b:[0,1,0,-1][n],k:0,z:false,t:0},1);return shrink(p)});
function title(p,t){
  const bg=kept('title',()=>{const q=new Pic();q.d.fill(col(NIGHT));hall(q,HALL,{x:10.5,y:12.5,a:0},null,[[10.06,11.9,.62],[10.94,11.9,.62],[10.5,8,.16]]);return q});p.d.set(bg.d);const n=floor(t*8);
  torch(p,64,88,n%4);torch(p,256,88,(n+2)%4);for(let i=0;i<8;i++){const q=(t*.3+rnd(i,1))%1;if(t)p.rect((i&1?64:256)+sin(t*1.6+i)*6,76-q*44,q<.5?2:1,q<.5?2:1,q<.5?'#ffc94d':'#bd5a2a')}
  p.ell(160,171,62,7,(x,y,u,v)=>u*u+v*v<.5||((x+y)&1)?'#1a0e14':null);ZB.fill(99);stand(p,GRAND(floor(t*2)%4),160,1.17,1.17)}
function create(p,t){const bg=kept('create',()=>{const q=new Pic();q.d.fill(col(NIGHT));hall(q,NOOK,{x:10.5,y:12.5,a:0},null,[[10.5,11.8,.5]]);return q});p.d.set(bg.d);ZB.fill(99);
  p.ell(160,174,58,6,(x,y,u,v)=>u*u+v*v<.5||((x+y)&1)?'#1a0e14':null);stand(p,thing('chest',0),160,1.2,1.2);
  p.glow(70,90,250,190,(x,y)=>.55-Math.hypot((x-160)/90,(y-146)/52)*.55,[1.3,1.15,1],[26,14,2])}
function stars(p,y1,cs){p.each(0,0,W,y1,(x,y)=>ramp(cs,y/y1*(cs.length-1)+(noise(x/40,y/9,3)-.5)*.35,x,y));for(let i=0;i<70;i++){const x=rnd(i,1)*W,y=rnd(i,2)*y1*.75;p.p(x,y,rnd(i,3)>.6?'#ffffff':'#9a92c8');if(rnd(i,4)>.93){p.p(x-1,y,'#9a92c8');p.p(x+1,y,'#9a92c8');p.p(x,y-1,'#9a92c8');p.p(x,y+1,'#9a92c8')}}}
function moon(p,x,y,r){p.ell(x,y,r*1.7,r*1.7,(a,b,u,v)=>(1-Math.hypot(u,v))*.9>BAYER[(b&3)*4+(a&3)]?'#4a4484':null);p.ell(x,y,r,r,'#f4ecd0');p.ell(x-r*.25,y-r*.2,r*.25,r*.22,'#d4c8b0');p.ell(x+r*.35,y+r*.3,r*.3,r*.24,'#d4c8b0');p.ell(x+r*.1,y-r*.55,r*.13,r*.1,'#d4c8b0')}
const DUSK=['#0c0a24','#171238','#2a1e54','#4a2f6c'];
/* the Inn above the dungeon mouth. The building stands where the line drawing has it: two windows, a door, a chimney on the right */
function inn(p,t){
  const bg=kept('inn',()=>{const q=new Pic();stars(q,150,DUSK);moon(q,44,40,15);
    for(const[y0,a,c]of[[120,16,'#1c1640'],[138,10,'#151030']])q.each(0,80,W,90,(x,y)=>y>y0-noise(x/38,a)*a*2.2-noise(x/9,a+3)*4?c:null);
    /* pines */for(let i=0;i<15;i++){const x=i<8?i*11+4:236+(i-8)*13,b=176-rnd(i,4)*6,h=34+rnd(i,3)*26;for(let j=0;j<h;j++){const w=(j%9)/9*6+j/h*8;q.rect(x-w/1.6,b-h+j,w*1.25,1,j%9>6?'#0c1a24':'#14303a')}}
    /* ground and a path */q.each(0,172,W,48,(x,y)=>{const e=172+noise(x/30,2)*4;if(y<e)return null;const pw=14+(y-172)*.95,px=160+sin((y-172)/17)*7;return Math.abs(x-px)<pw?ramp(['#3c2a34','#6a4c48','#9a7458','#c49a6c'],1.5+(noise(x/5,y/2.2,4)-.5)*2.4-Math.abs(x-px)/pw*.9+.5,x,y):ramp(['#0c1a20','#14302c','#21483a','#34643e'],1.4+(noise(x/7,y/2.5,7)-.5)*2.4,x,y)});
    /* walls: plaster between timbers, on a stone foot */const wall=(x,y)=>ramp(['#4e3640','#8a6a5c','#c8a480','#ecd0a0'],1.9+(noise(x/8,y/8,2)-.5)*1.1-(y<126?.9:0),x,y);
    q.each(88,112,144,68,wall);q.poly([[88,114],[232,114],[160,62]],wall);q.each(86,166,148,14,(x,y)=>{const r=floor((y-166)/5),i=(x+r*7)%15;return i===14||(y-166)%5===4?STONE[0]:STONE[2+floor(rnd(floor((x+r*7)/15),r)*2)+((y-166)%5===0?1:0)]});
    const beam=(a,b,c,d,w=5)=>{q.line(a,b,c,d,'#24121a',w+2);q.line(a,b,c,d,'#54301f',w);q.line(a-1,b-1,c-1,d-1,'#8a5430',1)};
    beam(89,114,89,166);beam(231,114,231,166);beam(88,113,232,113,6);beam(134,114,134,166);beam(186,114,186,166);beam(160,70,160,112);beam(122,92,198,92);beam(104,166,90,140,3);beam(216,166,230,140,3);
    /* chimney */q.each(196,42,20,44,(x,y)=>{const r=floor((y-42)/6),i=(x+r*5)%10;return i===9||(y-42)%6===5?'#2a1a24':['#6a4450','#85565a','#a06c64'][floor(rnd(floor((x+r*5)/10),r,3)*3)]});q.rect(193,38,26,6,'#3a2430');q.rect(193,38,26,2,'#a06c64');
    /* roof */for(const s of[-1,1])for(let r=0;r<11;r++){const k=r/11,y=56+k*62,x0=160+s*(k*86);for(let i=0;i<=(1-0)*12;i++){const X=160+s*(i*7.4+(r&1)*3.7)*1;const lim=(k+.1)*88;if(Math.abs(X-160)>lim||Math.abs(X-160)<lim-19)continue;q.rect(X-3.5,y,7,8,'#2a101c');q.rect(X-3.5,y,6,7,['#7a2c34','#94383a','#ac4a40'][floor(rnd(i,r,s+3)*3)]);q.rect(X-3.5,y+6,6,1,'#4a1824')}}
    /* windows, lit */for(const x of[112,208]){q.rect(x-15,126,30,26,'#24121a');q.rect(x-13,128,26,22,'#8a5430');q.each(x-11,130,22,18,(a,b)=>ramp(['#c8642c','#f0a03c','#ffd75e','#fff2b0'],2.5-Math.hypot((a-x)/9,(b-141)/9)*1.6,a,b));q.rect(x-1,130,2,18,'#54301f');q.rect(x-11,138,22,2,'#54301f');q.rect(x-16,151,32,4,'#54301f');q.rect(x-16,151,32,1,'#b47a48');for(let i=-13;i<14;i+=4)q.ell(x+i,150,2,1.6,i%8?'#c23a44':'#4a7a3c')}
    /* door */q.rect(144,128,32,52,'#24121a');q.each(147,132,26,48,(x,y)=>{const i=(x-147)%6;return i===5?WOOD[0]:ramp(WOOD,2.1+(noise(x/2,y/12,3)-.5)*1.6,x,y)});q.poly([[147,133],[173,133],[168,128],[152,128]],WOOD[2]);q.rect(147,140,26,3,IRON[1]);q.rect(147,166,26,3,IRON[1]);q.ell(168,156,2,2,GOLD[3]);q.rect(140,178,40,4,STONE[4]);q.rect(140,178,40,1,STONE[6]);q.rect(140,181,40,1,STONE[1]);
    /* a lantern over the door, and the sign */q.rect(157,117,6,2,IRON[1]);q.rect(155,119,10,8,'#ffd75e');q.rect(155,119,10,1,IRON[2]);q.rect(155,126,10,1,IRON[2]);q.rect(159,119,1,8,IRON[1]);
    q.rect(234,122,26,3,'#54301f');q.rect(240,125,1,4,IRON[2]);q.rect(256,125,1,4,IRON[2]);q.rect(236,129,25,19,'#24121a');q.rect(237,130,23,17,'#8a5430');q.rect(237,130,23,1,'#dca868');/* a mug */q.rect(243,134,8,10,GOLD[3]);q.rect(243,134,2,10,GOLD[4]);q.rect(251,136,3,1,GOLD[3]);q.rect(253,137,1,4,GOLD[3]);q.rect(251,141,3,1,GOLD[3]);q.rect(242,132,10,3,'#ffffff');
    /* the dungeon mouth */q.ell(284,196,31,13,STONE[1]);q.ell(284,195,29,11,(x,y)=>{const i=floor((Math.atan2((y-195)*2.4,x-284)+PI)*3.2);return STONE[3+floor(rnd(i,2)*2)]});q.ell(284,196,22,8,NIGHT);for(let i=0;i<3;i++)q.rect(284-17+i*3,191+i*3,34-i*6,2,[STONE[4],STONE[3],STONE[2]][i]);
    q.glow(70,100,250,210,(x,y)=>Math.max(.62-Math.hypot((x-160)/44,(y-150)/46)*.6,.34-Math.hypot((x-112)/28,(y-142)/26)*.34,.34-Math.hypot((x-208)/28,(y-142)/26)*.34),[1.35,1.1,.9],[46,20,2]);return q});
  p.d.set(bg.d);
  /* smoke, and a flicker behind the glass */
  for(let i=0;i<7;i++){const q=(t*.11+i/7)%1,x=206+sin(q*5+i)*5+q*26,y=36-q*40,r=2+q*7;p.ell(x,y,r,r*.8,(a,b)=>(1-q)*.75>BAYER[(b&3)*4+(a&3)]?(b<y?'#8a80b0':'#5c5488'):null)}
  if(t)for(const[i,x]of[[0,112],[1,208]]){const q=noise(t*1.6,i*9);if(q>.5)p.glow(x-10,130,x+11,148,()=>(q-.5)*.8,[1.1,1.1,1],[20,16,4])}}
/* the end of a delver */
function grave(p,t){
  const bg=kept('grave',()=>{const q=new Pic();stars(q,160,['#070c1c','#0e1a30','#1a3048','#34566a']);moon(q,248,46,20);
    q.each(0,110,W,70,(x,y)=>y>136-noise(x/42,6)*26-noise(x/8,9)*3?'#0c1c2c':null);
    /* a bare tree */const br=(x,y,a,l,w,n)=>{const X=x+cos(a)*l,Y=y+sin(a)*l;q.line(x,y,X,Y,'#050c16',w);if(w>2)q.line(x+w/2-1,y,X+w/2-1,Y,'#1c3244');if(n)for(const d of[-.5,.42])br(X,Y,a+d*(1+rnd(n,l)*.4),l*.7,Math.max(1,w-2),n-1)};br(52,180,-1.5,38,9,5);
    for(const[x,h]of[[108,18],[226,22],[288,15],[20,14]]){q.rect(x-7,172-h,14,h+6,'#14283a');q.ell(x,172-h,7,6,'#14283a');q.rect(x-7,172-h,1,h,'#34566a')}
    q.each(0,166,W,54,(x,y)=>{const e=170+noise(x/24,3)*6;return y<e?null:ramp(['#081418','#10282a','#1c4038','#346048'],1.3+(noise(x/6,y/2.3,7)-.5)*2.2+(y-e<2?1:0)-(y-170)*.012,x,y)});
    /* the mound and the stone. It stands where the line drawing has it */q.ell(160,190,62,13,(x,y)=>ramp(['#1c1418','#3a2824','#5c4232','#7c5c42'],2-(y-184)*.13+(noise(x/4,y/2.4,5)-.5)*2,x,y));
    const s=new Beast(),S=['#1c2434','#3a465c','#64728a','#94a2b4','#ccd8de'];s.part([[4.7,0,4.7,6,4.7,12.6,6.8,15.6,10,16.9,13.2,15.6,15.3,12.6,15.3,6,15.3,0,10,-.4]],STONE.slice(1,3),{r:5});s.part([{p:[5,0,5,12.4,5.6,13.8,7,15.1,8.4,15.8,10,16.1,11.6,15.8,13,15.1,14.4,13.8,15,12.4,15,0]}],S,{r:7,tex:(x,y)=>(noise(x/6,y/5,3)-.5)*.6+(rnd(x>>1,y>>1,8)>.95?-.8:0)});
    const[a,c]=g(10,10);s.rect(a-3,c-16,7,36,S[0]);s.rect(a-15,c-6,31,7,S[0]);s.rect(a-1,c-14,4,33,S[1]);s.rect(a-13,c-4,28,4,S[1]);s.line(a+4,c-16,a+4,c+19,S[4]);s.line(a+4,c+1,a+15,c+1,S[4]);s.line(a+17,c-24,a+12,c-14,S[0]);s.line(a+12,c-14,a+18,c-6,S[0]);s.line(a+18,c-6,a+15,c+2,S[0]);s.line(a+18,c-24,a+13,c-14,S[4]);
    for(let i=0;i<4;i++){const[x,y]=g(6.4,2.6-i*.0);s.rect(x+i*13,y+(i%2),9,2,S[1])}
    q.put(s,null,160-88,54);
    for(let i=0;i<46;i++){const x=rnd(i,1)*W,y=178+rnd(i,2)*36,h=4+rnd(i,3)*6;if(Math.abs(x-160)<34&&y<190)continue;for(const d of[-1,0,1])q.line(x+d*2,y,x+d*3.4,y-h+Math.abs(d)*2,d?'#1c4038':'#4c8458')}
    /* what was left behind */q.line(212,198,240,186,'#c0cce4',3);q.line(212,197,240,185,'#ffffff');q.line(213,191,219,201,GOLD[2],3);q.line(206,200,212,198,'#714230',3);q.ell(205,201,2,2,GOLD[3]);
    q.glow(190,10,320,110,(x,y)=>.3-Math.hypot((x-248)/80,(y-46)/64)*.3,[1.2,1.25,1.3],[8,14,22]);return q});
  p.d.set(bg.d);
  for(let b=0;b<3;b++)p.each(0,160+b*16,W,12,(x,y)=>{const q=noise((x+t*(5+b*3)+b*90)/34,(y+b*40)/7,b+2),k=(q-.52)*1.9*(1-Math.abs((y-166-b*16)/7));return k>BAYER[(y&3)*4+(x&3)]?(b?'#5c8494':'#3c6074'):null})}

/* ---------- the map ----------
   Ink on old paper, square for square as in the line drawing: a gap in a wall is a door, letters mark what you found, the arrow is you. */
const PAPER=['#a87f54','#c9a171','#dfbf8d','#edd4a6','#f8e6c2'],MAPX=60,MAPY=10,CS=10;
const LETTER={U:['11..11','11..11','11..11','11..11','11..11','111111','.1111.'],D:['11111.','11..11','11..11','11..11','11..11','11..11','11111.'],F:['111111','111111','11....','1111..','1111..','11....','11....'],T:['111111','111111','..11..','..11..','..11..','..11..','..11..'],A:['.1111.','111111','11..11','11..11','111111','11..11','11..11'],P:['11111.','111111','11..11','111111','11111.','11....','11....'],X:['11..11','11..11','.1111.','..11..','.1111.','11..11','11..11'],C:['.11111','111111','11....','11....','11....','111111','.11111'],K:['11..11','11.11.','1111..','111...','1111..','11.11.','11..11'],h:['......','111111','1....1','111111','1.11.1','111111','......'],g:['..11..','.11111','11....','.1111.','....11','11111.','..11..'],r:['......','.1111.','111111','1....1','111111','.1111.','......']},TINT={U:'#1c6a2c',D:'#0c4a8c',F:'#0c6c8c',T:'#a04808',A:'#8c1c6c',P:'#a81818',X:'#5c28a8',C:'#0c6c60',K:'#a81818',h:'#3c3c58',g:'#b47408',r:'#7c4a24'};
function map(p,m){const bg=kept('paper',()=>{const q=new Pic();q.each(0,0,W,H,(x,y)=>{const i=(x+floor(y/18)*23)%46;return i===45||y%18===17?'#1c0e10':ramp(['#2c1616','#42221c','#5a3222'],1+(noise(x/14,y/2.6,2)-.5)*1.6,x,y)});
    const edge=(x,y)=>{const a=Math.min(x-44+noise(y/5,1)*5,276-x+noise(y/6,2)*5,y-3+noise(x/6,3)*3,217-y+noise(x/5,4)*3);return a};
    q.each(0,0,W,H,(x,y)=>{const a=edge(x-3,y-4);return a>0&&edge(x,y)<=0?'#140a0c':null});q.each(0,0,W,H,(x,y)=>{const a=edge(x,y);if(a<=0)return null;return ramp(PAPER,clamp(a/5,0,1)*1.6+1.5+(noise(x/26,y/22,5)-.5)*1.7+(noise(x/3,y/3,6)-.5)*.5,x,y)});return q});p.d.set(bg.d);
  const lv=m.lv,s=m.seen,INKY='#2a1420';
  for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(s[y*N+x]){const X=MAPX+x*CS,Y=MAPY+y*CS;p.each(X,Y,CS+1,CS+1,(a,b)=>((a+b)&1)&&rnd(a,b)>.35?'#fff6dc':'#f4e0b4')}
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){if(!s[y*N+x])continue;const X=MAPX+x*CS,Y=MAPY+y*CS,seg=(e,ax,ay,dx,dy)=>{if(!e)return;const l=CS;if(e===1)p.rect(ax,ay,dx?l+2:2,dy?l+2:2,INKY);else{for(const[o,w]of[[0,3],[l-1,3]])p.rect(ax+dx*o,ay+dy*o,dx?w:2,dy?w:2,INKY);for(const o of[3,l-2])p.rect(ax+dx*o-(dy?1:0),ay+dy*o-(dx?1:0),dx?1:4,dy?1:4,'#b4501c')}};
    seg(edgeN(lv,x,y),X,Y,1,0);seg(edgeN(lv,x,y+1),X,Y+CS,1,0);seg(edgeW(lv,x,y),X,Y,0,1);seg(edgeW(lv,x+1,y),X+CS,Y,0,1)}
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){if(!s[y*N+x])continue;const X=MAPX+x*CS,Y=MAPY+y*CS,f=lv.feat[y*N+x],q=m.here;for(let i=0;lv.pan&&i<4;i++){const w=lv.pan[(y*N+x)*4+i];if(w&&!w.off)p.rect(i===1?X+CS-3:X+3-(i===3?0:0),i===2?Y+CS-3:Y+3,i%2?2:CS-4,i%2?CS-4:2,'#8c4a1c')}
    if(q&&q.x===x&&q.y===y)continue;if(f&&LETTER[f])p.spr(X+3,Y+3,LETTER[f],{1:TINT[f]})}
  if(m.here){const q=m.here,X=MAPX+q.x*CS+6,Y=MAPY+q.y*CS+6,R=[['...1...','..111..','.11111.','1111111','..111..','..111..','..111..'],['...1...','...11..','111111.','1111111','111111.','...11..','...1...']],A=q.dir%2?R[1]:R[0];
    p.each(X-4,Y-4,CS-2,CS-2,()=>'#ffe48c');const G=q.dir===2?A.slice().reverse():A;p.spr(X-3,Y-3,G,{1:'#d81c1c'},q.dir===3)}}

/* ---------- spells ----------
   Each lasts as long as its line-drawn twin (see FX in index.html) and strikes the same spot. p: 0 to 1 through it */
const TX=160,TY=124,star=(o,x,y,s,a,b)=>{x=Math.round(x);y=Math.round(y);o.rect(x-s,y,s*2+1,1,b);o.rect(x,y-s,1,s*2+1,b);if(s>1){const k=s>>1;o.rect(x-k,y-k>>0,k*2+1,1,b);o.rect(x-k,y,k*2+1,1,a);o.rect(x,y-k,1,k*2+1,a)}o.p(x,y,'#ffffff')};
const light=(o,x,y,r,k,c,add)=>o.glow(x-r,y-r,x+r,y+r,(a,b)=>k*(1-Math.hypot(a-x,b-y)/r)*1.5,c,add);
const tongue=(o,x,y,w,h,sd,cs)=>{for(let j=0;j<h;j++){const k=j/h,r=w*Math.pow(1-k,.75)*(k<.12?.8:1);const X=x+sin(j*.11+sd*3)*k*w*.5+sin(sd*5)*k*4;for(let i=-r;i<=r;i++){const q=Math.abs(i)/(r+.5),v=(1-q*q)*(1-k*.75)*cs.length*1.02+(BAYER[(y-j&3)*4+(X+i&3)]-.5)*.7;o.p(X+i,y-j,cs[clamp(floor(v),1,cs.length-1)])}}};
const FIRE=['#8c2418','#d84a20','#ff8c2e','#ffc94d','#fff6c0'],BLACK=['#0c0616','#2a0f4a','#5a1f8c','#a04ce0','#f0c8ff'],bolt=(o,pts,c)=>{o.path(pts,c[0],5);o.path(pts,c[1],3);o.path(pts,c[2],1)};
const SPELL={
DART(o,p){const q=Math.min(1,p/.75),y1=219+(TY-219)*ease(q),x0=TX,s=.35+q*.65;light(o,TX,y1,46,.9,[1.1,1.25,1.7],[10,24,70]);
  for(let i=0;i<16;i++){const k=i/16,y=mix(y1,219,k*.55),w=(1-k)*3*(1.3-q*.5);o.rect(x0-w+sin(i*1.9+p*40)*k*5,y,w*2+1,4,['#ffffff','#bfe8ff','#6ab4ff','#3a6ad8'][Math.min(3,i>>2)])}
  if(p<.78){const z=10*(1.5-q);o.poly([[TX,y1-z*1.6],[TX+z*.6,y1],[TX,y1+z],[TX-z*.6,y1]],'#6ab4ff');o.poly([[TX,y1-z*1.1],[TX+z*.3,y1],[TX,y1+z*.6],[TX-z*.3,y1]],'#ffffff')}
  if(p>.75){const r=(p-.75)*190;for(let a=0;a<10;a++){const t=a*PI/5;o.line(TX+cos(t)*r*.5,TY+sin(t)*r*.5,TX+cos(t)*r,TY+sin(t)*r,a&1?'#6ab4ff':'#ffffff',3)}star(o,TX,TY,Math.round(18*(1-p)*4),'#ffffff','#bfe8ff')}},
BLAZE(o,p){const f=floor(p*16),g0=ease(p/.25),out=p>.72?(p-.72)/.28:0;light(o,TX,TY+10,190,.75*g0*(1-out),[1.6,1.2,.9],[90,34,0]);
  for(let i=0;i<26;i++){const k=rnd(i,1),x=TX+(k-.5)*(70+p*190),b=175+rnd(i,2)*30-Math.abs(k-.5)*20,h=(46+rnd(i,f,3)*62)*g0*(1-out*.9)*(1.25-Math.abs(k-.5));if(h>4)tongue(o,x,b,13+rnd(i,4)*9,h,i+f*.5,FIRE)}
  for(let i=0;i<34;i++){const q=(rnd(i,5)+p*1.3)%1,x=TX+(rnd(i,6)-.5)*260+sin(q*9+i)*6,y=190-q*180;if(q<.9)o.rect(x,y,q<.5?3:2,q<.5?3:2,q<.4?'#fff6c0':q<.7?'#ffae3c':'#d84a20')}},
MEND(o,p){const e=sin(p*PI);light(o,TX,150,170,.42*e,[1.05,1.45,1.1],[14,54,20]);for(let i=0;i<16;i++){const x=24+(i*61)%276,y=214-p*195+((i*43)%70),s=3+i%4;if(y>-8&&p<.94)star(o,x+sin(p*7+i)*4,y,s+2,i%3?'#b8ffb0':'#fff6c0',i%3?'#4cc858':'#ffd75e')}
  for(let k=0;k<2;k++){const y=205-((p+k*.5)%1)*150;for(let a=0;a<44;a++){const t=a/44*2*PI;if(sin(t)>-.3||1)o.rect(TX+cos(t)*104*(1-p*.15),y+sin(t)*13,2,2,sin(t)>0?'#8cf08c':'#3c9c58')}}},
SLUMBER(o,p){const e=Math.min(1,p*3)*Math.min(1,(1-p)*4);o.glow(0,0,W,H,()=>.5*e,[.6,.62,.95],[4,4,34]);for(let i=0;i<3;i++){const q=p-i*.18;if(q<=0)continue;const s=Math.round(8+q*16),x=Math.round(TX+20+q*58+i*4+sin(q*9)*4),y=Math.round(TY-26-q*80),c=['#ffffff','#c8c0ff','#8c84e0'];for(const[dx,dy,v]of[[2,2,'#241a4c'],[0,0,c[i]]]){o.rect(x+dx,y+dy,s,3,v);o.line(x+s-2+dx,y+dy+1,x+1+dx,y+s+dy,v,3);o.rect(x+dx,y+s-1+dy,s,3,v)}}
  for(let i=0;i<18;i++){const q=(rnd(i,3)+p*.6)%1;o.p(TX+(rnd(i,1)-.5)*180,40+q*130,'#c8c0ff')}},
BLINK(o,p){const was=o.d.slice(),k=p*p;for(let y=0;y<H;y+=4)for(let x=0;x<W;x+=4){const n=rnd(x>>2,y>>2,floor(p*14));if(n<p*.85){const dx=Math.round((rnd(x>>2,y>>2,3)-.5)*60*k),c=was[clamp(y+2,0,H-1)*W+clamp(x+dx,0,W-1)];o.rect(x,y,4,4,n<p*.3?(n<p*.1?'#ece4ff':'#7c68c0'):dim(c|0,floor(ZONES*(1-p*.6))-1))}}
  const r=(1-p)*142;for(const[d,c]of[[0,'#ece4ff'],[4,'#7c68c0'],[8,'#3c2c80']])o.path([[TX,110-r-d],[TX+r+d,110],[TX,110+r+d],[TX-r-d,110],[TX,110-r-d]],c,3)},
TURN(o,p){const e=sin(Math.min(1,p*1.15)*PI);light(o,TX,69,210,.85*e,[1.3,1.25,1],[80,66,26]);const r=p*172;for(let a=0;a<16;a++){const t=a*PI/8+.1,c=cos(t),s=sin(t),w=.05;o.poly([[TX+c*r*.3,69+s*r*.3],[TX+cos(t-w)*r,69+sin(t-w)*r],[TX+cos(t+w)*r,69+sin(t+w)*r]],a&1?'#ffe9a0':'#fff8dc')}
  for(const[d,c]of[[3,'#c8862a'],[0,'#fff8dc']]){o.rect(TX-4-d,40-d,9+d*2,58+d*2,c);o.rect(TX-16-d,54-d,33+d*2,9+d*2,c)}},
WARD(o,p){const e=Math.min(1,(1-p)*3);light(o,TX,110,170,.35*e,[1.05,1.15,1.5],[6,20,50]);for(const[q,c,w]of[[1,'#7cc4ff',3],[.8,'#dcf2ff',2]]){const rx=(46+p*108)*q,ry=(34+p*71)*q,P=[];for(let a=0;a<=6;a++)P.push([TX+cos(a*PI/3)*rx,110+sin(a*PI/3)*ry]);o.path(P,'#1c3c80',w+3);o.path(P,c,w);for(const[x,y]of P)star(o,x,y,4,'#ffffff','#bfe8ff')}
  for(let a=0;a<6;a++){const x=TX+cos(a*PI/3)*(46+p*108),y=110+sin(a*PI/3)*(34+p*71);o.line(TX+(x-TX)*.8,110+(y-110)*.8,x,y,'#4c8ce0',2)}},
STORM(o,p){const f=floor(p*11),e=p>.82?(1-p)/.18:1;o.glow(0,0,W,H,()=>(f%4===1?.34:.16)*e,[1.1,1.15,1.6],[20,26,74]);for(let i=0;i<9;i++){const x=(i*41+p*40)%340-10;o.ell(x,8+rnd(i,2)*6,30,11,(a,b,u,v)=>(1-u*u-v*v)*1.3>BAYER[(b&3)*4+(a&3)]?(v<0?'#5c5c8c':'#34345c'):null)}
  if(e>.3)for(let b=0;b<3;b++){let x=46+rnd(b,f,1)*228,y=8;const P=[[x,y]];for(let i=1;i<=7;i++){x=i<7?x+(TX-x)/(8-i)+(rnd(b,f,i+9)-.5)*34:TX;y=8+(TY-8)*i/7;P.push([x,y]);if(i===3||i===5){const s=rnd(b,f,i)>.5?1:-1;bolt(o,[[x,y],[x+s*14,y+12],[x+s*20,y+30]],['#3a4cc0','#7c9cff','#dce8ff'])}}bolt(o,P,b===f%3?['#4c68e8','#bcd0ff','#ffffff']:['#2c3aa0','#6a88f0','#dce8ff'])}
  light(o,TX,TY,60,.8*e,[1.3,1.35,1.7],[50,60,110]);star(o,TX,TY,12+(f&1)*6,'#ffffff','#bcd0ff')},
DOOM(o,p){const k=ease(p),r=(1-p)*164+5;o.glow(0,0,W,H,(x,y)=>clamp((Math.hypot((x-TX)/1.3,y-TY)-r)/60+.35)*.95*Math.min(1,p*4),[.24,.16,.32],[8,0,14]);for(const[d,c,w]of[[6,'#3c0c54',5],[0,'#a83cd8',4],[-4,'#ffb0ff',1]]){const P=[];for(let a=0;a<=24;a++){const t=a*PI/12+p*2;P.push([TX+cos(t)*Math.max(2,r+d)*1.3,TY+sin(t)*Math.max(2,r+d)*(1+((a&1)?.05:-.03))])}o.path(P,c,w)}
  for(let i=0;i<14;i++){const t=i*.45+p*5,q=(rnd(i,1)+p*1.4)%1,R=r*(1-q*.7);o.rect(TX+cos(t)*R*1.3,TY+sin(t)*R,3,3,q<.5?'#a83cd8':'#ffb0ff')}if(p>.85){const s=(p-.85)*6.6;light(o,TX,TY,90,s,[1.2,.9,1.4],[70,10,90])}}
};
SPELL.RETURN=SPELL.BLINK;SPELL.RESTORE=SPELL.MEND;
/* gold light when you gain a level */
function cheer(o,p){const e=(1-p)*.9;o.glow(0,0,W,H,(x,y)=>e*.32*(y/H),[1.2,1.1,.9],[40,26,0]);for(let i=0;i<4;i++){const r=(p*1.5+i/4)%1,w=r*160,h=r*110,k=(1-p)*(1-r*.3);const c=i&1?'#ffd75e':'#fff6b0';for(let a=-w;a<=w;a+=4)if(rnd(a|0,i,2)<k*1.3)for(const y of[110-h,110+h])o.rect(TX+a,y-1,3,3,c);for(let a=-h;a<=h;a+=4)if(rnd(a|0,i,5)<k*1.3)for(const x of[TX-w,TX+w])o.rect(x-1,110+a,3,3,c)}
  for(let i=0;i<20;i++){const q=(rnd(i,1)+p*1.1)%1;if(p<.92)star(o,rnd(i,2)*W,212-q*200,2+i%3,'#fff6b0','#ffd75e')}}

/* ---------- from one state to the next ----------
   The game changes at once; the picture catches up. A step or a turn glides, and quick presses make it hurry so that it never falls far behind.
   s: {mode, lv, depth, x, y, dir, mon: {id, a, hp, sleep}, was: {id, hp}, map: {lv, seen, here}, deed: {n, k}}. was: the last monster, also once it is gone.
   deed counts what the monster or the player did last, as far as it can be seen: 'hit','miss','fire','black','open'. */
const STEP=.34,TURN_=.3,DIR=[[0,-1],[1,0],[0,1],[-1,0]],gateId=(x,y,d)=>d===0?y*N+x:d===2?(y+1)*N+x:d===3?400+y*N+x:400+y*N+x+1,gateOf=(lv,x,y,d)=>d===0?edgeN(lv,x,y):d===2?edgeN(lv,x,y+1):d===3?edgeW(lv,x,y):edgeW(lv,x+1,y);
const BLOWS={hit:.42,miss:.42,fire:.55,black:.55};   // how long each takes
const inHall=m=>m==='explore'||m==='combat'||m==='chest';
class Stage{
  constructor(){this.out=new Pic();this.bg=new Pic();this.zb=new Float32Array(W);this.now=-9;this.scene='';this.legs=[];this.ghosts=[];this.deed=0}
  get busy(){return!!(this.legs.length||this.fade||this.ghosts.length||this.chest&&(this.chest.off||this.now<this.chest.t0+.3)||this.mon&&(this.now<this.mon.t0+this.mon.came||this.mon.acts.length))}
  /* be at s, with nothing on its way */
  set(s){this.scene=s.map?'map':inHall(s.mode)?'hall':s.mode;this.legs=[];this.ghosts=[];this.fade=null;this.chest=s.mode==='chest'&&this.scene==='hall'?{t0:-9,x:s.x+.5+DIR[s.dir][0]*.5,y:s.y+.5+DIR[s.dir][1]*.5}:null;this.at={lv:s.lv,depth:s.depth,x:s.x,y:s.y,dir:s.dir};this.mon=null;if(s.mon&&this.scene==='hall'){this.meet(s.mon,-9);this.mon.came=0}this.deed=s.deed?s.deed.n:0;this.s=s;this.seen(s);this.bgKey=''}
  seen(s){this.revOf=s.lv;this.rev=s.lv?s.lv.rev:0}
  meet(m,t0){const way=m.a==='spider'?'drop':'walk';this.mon={id:m.id,a:m.a,hp:m.hp,z:m.sleep>0,t0,came:way==='drop'?.7:m.a==='king'?.02:.6,way,acts:[],ref:m}}
  /* everything up to now is on its way to s */
  sync(s,t){
    const was=this.s;if(!was||t-this.now>1.5)return this.set(s);
    const scene=s.map?'map':inHall(s.mode)?'hall':s.mode,a=this.at;this.s=s;
    if(scene!==this.scene){const quick=scene==='map'||this.scene==='map';
      /* the map closes on the spot you left, or on a monster */
      if(this.scene==='map'&&scene==='hall'&&a&&a.lv===s.lv&&a.x===s.x&&a.y===s.y){const d=this.deed;this.melt(t,.16);this.scene=scene;this.at.dir=s.dir;this.deed=s.deed?s.deed.n:d;this.crowd(s,t);return}
      this.melt(t,quick?.16:scene==='dead'?.9:.45,scene==='dead'&&this.mon?.35:0);const mon=this.mon;this.set2(s,scene);this.seen(s);if(scene==='hall'&&s.mon)this.meet(s.mon,t+.3);return}
    if(scene!=='hall'){return}
    /* something was opened, emptied or found: the new picture fades in over the old */
    if(s.lv&&s.lv===this.revOf&&s.lv.rev!==this.rev&&!this.legs.length)this.melt(t,.35);this.seen(s);
    const end=this.legs.length?this.legs[this.legs.length-1].to:a;let wait=0;
    if(end.lv!==s.lv||end.x!==s.x||end.y!==s.y||end.dir!==s.dir){
      const to={lv:s.lv,depth:s.depth,x:s.x,y:s.y,dir:s.dir},dx=s.x-end.x,dy=s.y-end.y,same=end.lv===s.lv,f=DIR[end.dir],one=Math.abs(dx)+Math.abs(dy)===1&&(dx*f[0]+dy*f[1])!==0&&end.dir===s.dir;
      if(same&&one)this.legs.push({k:'step',from:end,to,back:dx*f[0]+dy*f[1]<0,p:0});
      else if(same&&!dx&&!dy&&(s.dir-end.dir+4)%4!==2)this.legs.push({k:'turn',from:end,to,by:(s.dir-end.dir+4)%4===1?1:-1,p:0});
      else{const dz=s.depth-end.depth;if(one&&dz===1){/* onto a square that gives way */const mid=Object.assign({},end,{x:s.x,y:s.y});this.legs.push({k:'step',from:end,to:mid,back:dx*f[0]+dy*f[1]<0,p:0})}
        this.legs.push({k:'cut',to,way:dz===1?1:dz===-1?-1:0})}
      if(this.legs.length>7){this.melt(t,.2);this.at=to;this.legs=[]}
      if(this.chest&&!this.chest.off)this.chest.off=t}
    this.crowd(s,t)}
  set2(s,scene){const o=this.fade,d=s.deed?s.deed.n:0;this.scene=scene;this.legs=[];this.ghosts=[];this.chest=null;this.mon=null;this.at={lv:s.lv,depth:s.depth,x:s.x,y:s.y,dir:s.dir};this.deed=d;this.bgKey='';this.fade=o}
  /* who is here, and what they have just done */
  crowd(s,t){if(s.was&&this.mon&&s.was.id===this.mon.id)this.mon.ref=s.was;const late=t+this.legs.reduce((n,l)=>n+(l.k==='cut'?.3:.2),0),m=this.mon,d=s.deed||{n:0};
    let next=m&&m.acts.length?Math.max(t,m.acts[m.acts.length-1].t1-.08):Math.max(t,m?m.t0+m.came*.7:t);
    const add=(k,l)=>{m.acts.push({k,t0:next,t1:next+l});next+=l-.06},now=s.mon&&m&&s.mon.id===m.id;
    if(m&&(now?s.mon.hp:m.ref.hp)<m.hp){add('hurt',.3);m.hp=now?s.mon.hp:m.ref.hp}
    const fresh=d.n!==this.deed;if(fresh&&m&&(now||!s.mon)&&BLOWS[d.k])add(d.k,BLOWS[d.k]);
    if(this.chest&&!this.chest.off&&s.mode!=='chest'){const o=d.n!==this.deed&&d.k==='open';this.chest.off=t;this.chest.open=o}
    this.deed=d.n;
    if(m&&now){m.z=s.mon.sleep>0;m.hp=s.mon.hp;m.ref=s.mon}
    if(m&&!now){const die=m.ref.hp<=0;m.end=Math.max(next,t);m.die=die;if(die||m.a!=='king')this.ghosts.push(m);this.mon=null}
    if(s.mon&&!now)this.meet(s.mon,Math.max(late,this.ghosts.length?t+.3:t,this.chest&&this.chest.open?t+.45:t));
    if(s.mon&&!now&&fresh&&BLOWS[d.k]){const q=this.mon,e=q.t0+q.came;q.acts.push({k:d.k,t0:e,t1:e+BLOWS[d.k]})}
    if(s.mode==='chest'&&!this.chest)this.chest={t0:Math.max(late,this.ghosts.length?this.ghosts[this.ghosts.length-1].end+.3:t),x:s.x+.5+DIR[s.dir][0]*.5,y:s.y+.5+DIR[s.dir][1]*.5};
  }
  melt(t,d,wait=0,way=0){this.fade={from:this.out.d.slice(),t0:t+wait,d,way}}
  /* walk on by dt seconds */
  run(t,dt){let left=dt;for(let i=0;i<12&&this.legs.length&&left>0;i++){const l=this.legs[0];
      if(l.k==='cut'){if(this.fade&&!this.fade.way&&t<this.fade.t0+this.fade.d*.3)return;this.melt(t,l.way?.5:.4,0,l.way);this.at=l.to;this.legs.shift();this.bgKey='';if(this.mon&&this.mon.t0<t+.2)this.mon.t0=t+.2;return}
      const n=this.legs.length,len=(l.k==='step'?STEP:TURN_)/(1+(n-1)*1.3),need=(1-l.p)*len;if(left<need){l.p+=left/len;return}left-=need;this.at=l.to;this.legs.shift()}}
  camera(){const a=this.at,l=this.legs[0];if(!l||l.k==='cut')return{cam:{x:a.x+.5,y:a.y+.5,a:a.dir},lv:a.lv,still:true};
    /* a run of steps keeps its pace; a single one starts and ends gently */
    const more=this.legs[1]&&this.legs[1].k===l.k,q=more?l.p:1-(1-l.p)*(1-l.p),from=l.from;
    if(l.k==='turn')return{cam:{x:from.x+.5,y:from.y+.5,a:from.dir+l.by*ease(l.p),c:1.2-.85*sin(Math.min(1,ease(l.p))*PI)},lv:from.lv};
    const x=mix(from.x,l.to.x,q)+.5,y=mix(from.y,l.to.y,q)+.5,d=from.dir,ax=l.back?l.to.x:from.x,ay=l.back?l.to.y:from.y,k=l.back?1-q:q;let gate=null;
    if(gateOf(from.lv,ax,ay,d)===2)gate={id:gateId(ax,ay,d),open:ease(k/.55),gone:clamp((k-.5)/.42),x:ax+.5+DIR[d][0]*.5,y:ay+.5+DIR[d][1]*.5};
    return{cam:{x,y,a:d},lv:from.lv,gate}}
  /* the picture at t seconds. fx: a spell on top, {n, p}; ring: 0 to 1, a new level */
  frame(s,t,fx,ring){
    if(t<this.now)this.now=t;if(s!==this.s)this.sync(s,t);const dt=Math.min(.12,Math.max(0,t-this.now));this.now=t;this.run(t,dt);this.lively=false;
    const o=this.out,S=this.scene;
    if(S==='hall'){if(this.at.lv)this.hall(o,t);else o.d.fill(col(NIGHT))}else{if(S==='title')title(o,t);else if(S==='create')create(o,t);else if(S==='inn')inn(o,t);else if(S==='dead')grave(o,t);else if(S==='map')map(o,this.s.map);this.lively=S!=='map'&&S!=='create'}
    if(fx&&SPELL[fx.n])SPELL[fx.n](o,fx.p);if(ring!==undefined&&ring<1)cheer(o,ring);
    const f=this.fade;if(f){const k=(t-f.t0)/f.d;if(k>=1)this.fade=null;else this.blend(o,f,clamp(k))}
    return o.d}
  blend(o,f,k){const a=f.from,d=o.d;if(f.way){/* up or down a floor: the old view slides away into the dark and the new one follows */
      const w=f.way,h1=Math.round(ease(Math.min(1,k*2))*H*.5),h2=Math.round((1-ease(Math.max(0,k*2-1)))*H*.4),z=k<.5?ease(1-k*2):ease(k*2-1),L=SHADE[clamp(Math.round(z*(ZONES-1)),0,ZONES-1)],src=k<.5?a:d.slice(),sh=k<.5?h1*w:-h2*w;
      for(let y=0;y<H;y++){const v=y+sh;for(let x=0;x<W;x++){if(v<0||v>=H){d[y*W+x]=col(NIGHT);continue}const c=src[v*W+x];d[y*W+x]=(255<<24|L[2][c>>16&255]<<16|L[1][c>>8&255]<<8|L[0][c&255])>>>0}}return}
    const m=ease(k)*256|0,n=256-m;for(let i=0;i<d.length;i++){const p=a[i],q=d[i];d[i]=(0xff000000|((p&0xff00ff)*n+(q&0xff00ff)*m>>>8&0xff00ff)|((p>>>8&255)*n+(q>>>8&255)*m>>>8)<<8)>>>0}}
  hall(o,t){const{cam,lv,gate,still}=this.camera(),key=still?[lv.id||(lv.id=++IDS),lv.rev||0,cam.x,cam.y,cam.a].join():'';
    if(still&&key===this.bgKey){o.d.set(this.bg.d);ZB.set(this.zb)}else{o.d.fill(col(NIGHT));hall(o,lv,cam,gate);if(still){this.bg.d.set(o.d);this.zb.set(ZB);this.bgKey=key}else this.bgKey=''}
    const boss=this.mon&&this.mon.a==='king'&&t>=this.mon.t0||this.ghosts.some(q=>q.a==='king');
    if(features(o,lv,cam,t,boss?'K':''))this.lively=true;
    const c=this.chest;if(c){let gone=0,open=c.open?1:0;if(t<c.t0+.25)gone=1-clamp((t-c.t0)/.25);if(c.off){const e=c.off+(open?.55:0);gone=Math.max(gone,clamp((t-e)/.25));if(t>e+.25)this.chest=null}
      if(gone<1){const[X,z]=seenAt(cam,c.x,c.y);if(z>.7){shadow(o,X,z,46,gone);stand(o,thing('chest',open),X,z,1.25,{k:1,gone})}}}
    for(const q of this.ghosts)this.actor(o,q,t,lv,cam);this.ghosts=this.ghosts.filter(q=>t<q.end+.55);
    if(this.mon)this.actor(o,this.mon,t,lv,cam)}
  actor(o,m,t,lv,cam){if(t<m.t0)return;
    while(m.acts.length&&t>=m.acts[0].t1)m.acts.shift();
    const a=m.acts[0]&&t>=m.acts[0].t0?m.acts[0]:null,k=a?(t-a.t0)/(a.t1-a.t0):0,q=ease(m.came?(t-m.t0)/m.came:1);let z=1.25,X=160,dy=0,n=floor(t*(m.z?1.2:2.2))%4,gone=0,lightK=1,flat=0,tint,amount=0;
    if(m.a==='bat')n=floor(t*9)%4;
    if(q<1){if(m.way==='drop'){dy=-(1-q)*130;lightK=.4+.6*q}else{const shut=m.a==='mimic'||gateOf(this.at.lv,this.at.x,this.at.y,this.at.dir);z=mix(shut?1.66:3.1,1.25,q);lightK=mix(.12,1,q);gone=shut?clamp(.9-q*1.6):clamp(.7-q*2)}}
    if(a){if(a.k==='hurt'){X+=Math.round(sin(k*PI*5)*(1-k)*6);tint=[255,110,70];amount=(1-k)*.5}
      else{const up=k<.3?ease(k/.3):0,s=k>=.3?sin((k-.3)/.7*PI):0;n=4;if(a.k==='hit'||a.k==='miss'){z=1.25+up*.1-s*(a.k==='hit'?.3:.2);if(k<.16||k>.9)n=0;if(a.k==='miss')X+=Math.round(s*22)}}}
    if(m.end!==undefined&&t>m.end){const e=(t-m.end)/.5;if(m.die){gone=clamp(e*1.15);flat=ease(e)*.35;tint=[90,20,30];amount=clamp(e*1.5)*.6}else{z=1.25+ease(e)*1.5;lightK=1-ease(e)*.9;gone=clamp(e*1.3-.2)}if(e>=1)return}
    shadow(o,X,z,m.a==='bat'||m.a==='spider'?34:54,Math.max(gone,q<1&&m.way==='drop'?1-q:0));
    if(m.a==='spider'&&gone<.5){const c='#8f8aa8',y=Math.round(110+77/z-(FOOT)*1.25/z+dy)+2;for(let j=Math.max(0,Math.round(110-77/z));j<y;j++)o.p(X,j,c)}
    stand(o,beast(m.a,n,m.z),X,z,1.25,{k:lightK,gone,flat,tint,amount,dy,free:true});
    if(a&&(a.k==='fire'||a.k==='black')&&k>.25){/* it comes at you, growing */const p=(k-.25)/.75,cs=a.k==='fire'?FIRE:BLACK,y=mix(84,150,ease(p)),x=m.a==='dragon'?mix(126,160,p):160,r=6+ease(p)*60;if(a.k==='fire')light(o,x,y,r*2.4,.7*(1-p*.5),[1.5,1.1,.9],[80,30,0]);for(let i=0;i<9;i++){const w=i*.7+p*6,R=r*(.35+rnd(i,2)*.5);if(p>.7&&rnd(i,7)<(p-.7)*3)continue;tongue(o,x+cos(w)*R*.8,y+sin(w)*R*.6+r*.3,r*.36,r*(.8+rnd(i,floor(p*9))*.5),i+p*9,cs)}}
    this.lively=true}
}
let IDS=0;
/* one state, standing still */
function still(s){const q=new Stage();q.set(s);q.now=0;return q.frame(s,0)}

/* ---------- the home page's clip: a recorded game ----------
   CLIP holds states saved from the game as it was played, in order: a mage's first steps and a guarded room, a secret door further down, and a dragon on level 9. cast: the spell that led
   to a state; up: a level gained. FLOORS are the walls of the levels, three squares to a letter, and what stands where. */
const FLOORS={1:{wn:'nnnnnnmnjanbmakmaabbhqealaaapbejdaadkknjekmjaaakbjmepjkjbbjddmmjqajdddmafjnbnabdakjbndamadnkesbvdmaaansdkjaejankekdjdaeadmmjaajddanaja',ww:'psjababjdebeddbanjadmdmebmejnmjhancabbjembjalakqbwkadfjqakbkmkebjmkkdmcbkejdjddokeedujeamjaddelbdjdjmanbaebaeejmddmbkbkbmjkpdanjjastba',feat:{29:'P',57:'X',64:'P',73:'A',76:'D',85:'X',86:'U',102:'h',117:'h',149:'D',177:'F',203:'g',207:'g',210:'U',222:'P',231:'T',233:'h',246:'h',307:'C',318:'h',322:'U',324:'F',326:'D',330:'r',351:'r',371:'h'},pan:{247:'B',248:'B',407:'B',456:'B',459:'B',468:'B',469:'B',857:'S',930:'S',934:'S',980:'M',1063:'W',1117:'W',1197:'M',1270:'W',1278:'M'},odd:[743,745],rooms:[['library',[61,62,63,81,82,83,101,102,103]],['crypt',[192,193,194,212,213,214,232,233,234]],['store',[330,331,332,350,351,352,370,371,372]],['library',[114,115,116,117,134,135,136,137]],['armory',[277,278,279,297,298,299,317,318,319]],['armory',[245,246,265,266]],['vault',[187,207]],['vault',[183,184,203,204]]]},
 6:{wn:'nnnnnnnlaabaahkmfjwjasbanmjnnjdmfmajnaxmamekddmnmaadkanjbabbbbnnakjbdjjbbnkjnmbjajdmjmjammmjabakabdmabkbndjjmbradajdabkaaemqjajjtjaeva',ww:'jdajkatbanbdbnwckaadkddnaebdkkadjndbabmbkapeojbjajtkbdkbbemkoeaandbfjjdedechadmendjbbkkeadjldmdaejfbjabbdkkkanbdjndamddknmkjmdkbdgddcj',feat:{2:'P',5:'P',11:'h',69:'U',119:'g',120:'D',137:'X',161:'A',168:'h',180:'D',197:'C',213:'D',230:'F',231:'P',245:'h',257:'T',330:'h',349:'r',351:'r',357:'X',366:'g',373:'U',374:'F'},pan:{39:'W',40:'W',44:'M',56:'S',64:'S',146:'S',176:'S',179:'S',516:'B',517:'B',591:'B',678:'B',900:'B',982:'B'},odd:[318,1475],rooms:[['library',[224,225,244,245]],['store',[329,330,331,349,350,351]],['library',[127,128,129,147,148,149,167,168,169]],['crypt',[14,15,16,17,34,35,36,37]],['armory',[9,10,11,29,30,31]],['crypt',[44,45,46,64,65,66]],['vault',[366,367]],['vault',[99,119]]]},
 9:{wn:'nnnnnnmdaadeebaaoankaemksaakjevepaalsdjaebamdmbsoanbkadaekbdqetmmednbaeejaekkemmafnedaddjbkabbdabkkabjnjjkjjjeamehmaajecabkejjjambbdkj',ww:'kdcandbjjdjjbeeapnjdkjdjnakmbmmjkeabdmdkjdkjmdeednajadmkjabdjdefhbkddbjlddjdcdedmbjjdkemnbamdddmgabvkpmbjwebemkdpmdkmbtnjjdbbjtbbajjaa',feat:{4:'h',15:'g',57:'h',97:'D',103:'T',108:'P',120:'F',122:'F',123:'D',138:'U',159:'P',197:'D',198:'P',233:'C',248:'r',267:'r',284:'X',287:'h',292:'X',309:'A',317:'g',328:'U',381:'h'},pan:{16:'M',19:'W',99:'W',182:'W',224:'B',228:'B',299:'B',306:'B',563:'B',583:'W',1369:'S',1522:'S',1529:'S'},odd:[136,1194],rooms:[['library',[54,55,56,57,74,75,76,77]],['store',[246,247,248,266,267,268,286,287,288]],['library',[140,141,160,161]],['armory',[4,5,6,7,24,25,26,27,44,45,46,47]],['crypt',[340,341,342,360,361,362,380,381,382]],['armory',[145,146,165,166]],['vault',[14,15]],['vault',[317,318]]]}};
const CLIP=[
  {mode:'inn',depth:1,x:10,y:10,dir:0,deed:{n:0,k:''}},
  {mode:'explore',depth:1,x:10,y:10,dir:0,deed:{n:0,k:''}},
  {mode:'explore',depth:1,x:10,y:10,dir:1,deed:{n:0,k:''}},
  {mode:'explore',depth:1,x:11,y:10,dir:1,deed:{n:0,k:''}},
  {mode:'combat',depth:1,x:12,y:10,dir:1,mon:{id:11,a:'goblin',hp:2,sleep:0},was:{id:11,hp:2},deed:{n:0,k:''}},
  {mode:'explore',depth:1,x:12,y:10,dir:1,was:{id:11,hp:-4},deed:{n:0,k:''},cast:'DART'},
  {mode:'explore',depth:1,x:13,y:10,dir:1,was:{id:11,hp:-4},deed:{n:0,k:''}},
  {mode:'explore',depth:1,x:13,y:10,dir:2,was:{id:11,hp:-4},deed:{n:0,k:''}},
  {mode:'explore',depth:1,x:13,y:11,dir:2,was:{id:11,hp:-4},deed:{n:0,k:''}},
  {mode:'explore',depth:1,x:13,y:11,dir:2,was:{id:11,hp:-4},deed:{n:0,k:''},now:{feat:{233:'h0'}}},
  {mode:'explore',depth:6,x:19,y:1,dir:2,deed:{n:100,k:''}},
  {mode:'explore',depth:6,x:19,y:2,dir:2,deed:{n:100,k:''}},
  {mode:'explore',depth:6,x:19,y:3,dir:2,deed:{n:100,k:''}},
  {mode:'explore',depth:6,x:19,y:3,dir:2,deed:{n:100,k:''},now:{odd:318,wn:99}},
  {mode:'explore',depth:6,x:19,y:4,dir:2,deed:{n:100,k:''}},
  {mode:'explore',depth:6,x:19,y:5,dir:2,deed:{n:100,k:''}},
  {mode:'explore',depth:6,x:19,y:5,dir:2,deed:{n:100,k:''},now:{feat:{119:'g0'}}},
  {mode:'explore',depth:9,x:10,y:10,dir:0,deed:{n:200,k:''}},
  {mode:'explore',depth:9,x:10,y:9,dir:0,deed:{n:200,k:''}},
  {mode:'explore',depth:9,x:10,y:9,dir:1,deed:{n:200,k:''}},
  {mode:'explore',depth:9,x:11,y:9,dir:1,deed:{n:200,k:''}},
  {mode:'combat',depth:9,x:12,y:9,dir:1,mon:{id:31,a:'dragon',hp:77,sleep:0},was:{id:31,hp:77},deed:{n:200,k:''}},
  {mode:'combat',depth:9,x:12,y:9,dir:1,mon:{id:31,a:'dragon',hp:47,sleep:0},was:{id:31,hp:47},deed:{n:201,k:'fire'},cast:'BLAZE'},
  {mode:'combat',depth:9,x:12,y:9,dir:1,mon:{id:31,a:'dragon',hp:15,sleep:0},was:{id:31,hp:15},deed:{n:202,k:'hit'},cast:'STORM'},
  {mode:'explore',depth:9,x:12,y:9,dir:1,was:{id:31,hp:-10},deed:{n:202,k:'hit'},cast:'BLAZE',up:1}];
/* each state has its level as it was at that moment: now is what had just been opened, emptied or found */
const LEVEL={};for(const k in FLOORS){const F=FLOORS[k],un=s=>{const o=[];for(const ch of s){const v='abcdefghijklmnopqrstuvwxyzA'.indexOf(ch);o.push(v/9|0,(v/3|0)%3,v%3)}return Uint8Array.from(o.slice(0,N*N))},room=new Uint8Array(N*N),pan={},odd={};F.rooms.forEach((r,i)=>r[1].forEach(c=>{room[c]=i+1}));for(const q in F.pan)pan[q]={k:F.pan[q]};for(const q of F.odd)odd[q]=0;
  LEVEL[k]={wn:un(F.wn),ww:un(F.ww),feat:F.feat,pan,odd,room,rooms:F.rooms.map(r=>({kind:r[0]})),rev:0}}
{const at={};for(const c of CLIP){const p=at[c.depth]||Object.assign({},LEVEL[c.depth]),n=c.now;let q=p;if(n){q=Object.assign({},p,{rev:p.rev+1});if(n.feat)q.feat=Object.assign({},p.feat,n.feat);if(n.off){q.pan=Object.assign({},p.pan);for(const k of n.off)q.pan[k]={k:p.pan[k].k,off:1}}if(n.odd!==undefined){q.odd=Object.assign({},p.odd);delete q.odd[n.odd]}for(const a of['wn','ww'])if(n[a]!==undefined){q[a]=p[a].slice();q[a][n[a]]=2}}c.set=at[c.depth]=q}}
const CASTS={DART:.38,BLAZE:.8,STORM:.7};
for(const c of CLIP){c.lv=LEVEL[c.depth];c.n=c.mode==='inn'?'THE INN':'DEPTH '+c.depth}
/* how long each is shown: a step, or a moment to look */
const SPANS=CLIP.map((c,i)=>{const b=CLIP[i+1];return c.cast?CASTS[c.cast]+(c.up?2.6:c.mode==='combat'?1.25:1.5):c.mode==='inn'?1.7:c.mode==='combat'?1.9:c.deed.k==='open'||c.now?1.3:b&&b.depth!==c.depth?1.4:!i||CLIP[i-1].mode!=='explore'||CLIP[i-1].depth!==c.depth?1.1:.5}),ALL=SPANS.reduce((a,b)=>a+b,0),REEL=new Stage();let reelT=1e9;
function clip(t){let r=t%ALL,i=0;while(i<CLIP.length-1&&r>=SPANS[i])r-=SPANS[i++];if(t<reelT||!REEL.s){Object.assign(CLIP[i].lv,CLIP[i].set);REEL.set(CLIP[i])}reelT=t;const c=CLIP[i],d=c.cast?CASTS[c.cast]:0,T=t+1;
  const q=r<d?CLIP[i-1]:c;Object.assign(q.lv,q.set);return r<d?REEL.frame(q,T,{n:c.cast,p:r/d}):REEL.frame(c,T,null,c.up?(r-d)/1.4:undefined)}

return{W,H,Stage,still,paint:s=>still(s),clip,CLIP,at:()=>REEL.s.n,length:ALL};
})();
