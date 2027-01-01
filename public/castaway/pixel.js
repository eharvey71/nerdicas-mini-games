"use strict";
/* Castaway's pixel art: every place on the island, painted from the state of the game.
   The game draws with it, and so does the card on the home page, so the card always shows the game as it is.
   Places are 320 by 230 and use the same coordinates as the line drawings in index.html.
   CastawayArt.paint(s, t)  s: the game's state, t: seconds (0 keeps everything still). Returns the picture, one Uint32 a pixel.
   CastawayArt.map(s, pos, dist, t)  the island from above, 320 by 240.
   CastawayArt.Stage  turns a run of states into moving pictures: the figure walks, the rest fades in.
   CastawayArt.clip(t)  a recorded game for the home page, t seconds in.
   Anything that never moves is painted once and kept (see base). */
const CastawayArt=(()=>{
const W=320,H=230;
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16);
const rnd=(a,b=0,c=0)=>{let n=Math.imul(a|0,374761393)+Math.imul(b|0,668265263)+Math.imul(c|0,2147385882);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296};
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,mix=(a,b,k)=>a+(b-a)*k,sin=Math.sin,cos=Math.cos,PI=Math.PI;
const noise=(x,y,s=0)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return mix(mix(rnd(i,j,s),rnd(i+1,j,s),u),mix(rnd(i,j+1,s),rnd(i+1,j+1,s),u),v)};
/* pick from a list of colours by a fractional step, dithering between neighbours */
const ramp=(cs,v,x,y)=>{v=clamp(v,0,cs.length-1);const i=Math.floor(v);return cs[v-i>BAYER[(y&3)*4+(x&3)]?i+1:i]};

/* ---------- light ----------
   Colours are written as they look at midday. The weather and the hour change them all in one place. */
const GRADES={};let GR;
function grade(key,m,grey){GR=GRADES[key]||(GRADES[key]={m,grey,c:new Map()})}
const plain=()=>grade('plain',[1,1,1],0);plain();
function col(c){let v=GR.c.get(c);if(v===undefined){let r=parseInt(c.slice(1,3),16),g=parseInt(c.slice(3,5),16),b=parseInt(c.slice(5,7),16);const l=r*.3+g*.59+b*.11,k=GR.grey,q=(x,i)=>Math.min(255,Math.round((x+(l-x)*k)*GR.m[i]));v=(255<<24|q(b,2)<<16|q(g,1)<<8|q(r,0))>>>0;GR.c.set(c,v)}return v}
const WX={clear:[[1,1,1],0],hot:[[1.07,1.01,.88],0],rain:[[.76,.82,.9],.28],storm:[[.6,.66,.8],.38]},HOUR=[[1,1,1],[1.06,.93,.8],[1,.75,.69]];
function daylight(wx,hour){const a=WX[wx]||WX.clear,h=wx==='rain'||wx==='storm'?HOUR[hour].map(v=>mix(v,mix(1,.8,hour/2),.6)):HOUR[hour];grade(wx+hour,a[0].map((v,i)=>v*h[i]),a[1])}
/* the hour, from the actions left today: day, late, then dusk once the day is spent */
const hourOf=s=>s.title?2:s.over?1:s.acts===undefined?0:s.acts<1?2:s.acts<3?1:0;

/* ---------- the painter ---------- */
class Pic{
  constructor(w=W,h=H){this.w=w;this.h=h;this.d=new Uint32Array(w*h)}
  p(x,y,c){if(!c)return;x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=this.w||y>=this.h)return;this.d[y*this.w+x]=col(c)}
  rect(x,y,w,h,c){x=Math.round(x);y=Math.round(y);for(let j=0;j<h;j++)for(let i=0;i<w;i++)this.p(x+i,y+j,c)}
  each(x,y,w,h,f){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){const c=f(i,j);if(c)this.p(i,j,c)}}
  poly(pts,c){let y0=1e9,y1=-1e9;for(const q of pts){y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1])}y0=Math.max(0,Math.ceil(y0-.5));y1=Math.min(this.h-1,Math.floor(y1+.5));
    for(let y=y0;y<=y1;y++){const xs=[];for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];if((a[1]<=y)!==(b[1]<=y))xs.push(a[0]+(y-a[1])/(b[1]-a[1])*(b[0]-a[0]))}
      xs.sort((a,b)=>a-b);for(let k=0;k+1<xs.length;k+=2)for(let x=Math.round(xs[k]);x<Math.round(xs[k+1]);x++)this.p(x,y,typeof c==='function'?c(x,y):c)}}
  ell(cx,cy,rx,ry,c){for(let y=Math.floor(cy-ry);y<=cy+ry;y++)for(let x=Math.floor(cx-rx);x<=cx+rx;x++){const u=(x-cx)/(rx+.3),v=(y-cy)/(ry+.3);if(u*u+v*v<=1)this.p(x,y,typeof c==='function'?c(x,y,u,v):c)}}
  line(x0,y0,x1,y1,c,w=1){const n=Math.max(1,Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0))));for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n,y=y0+(y1-y0)*i/n;if(w===1)this.p(x,y,c);else this.rect(x-(w-1)/2,y-(w-1)/2,w,w,c)}}
  spr(x,y,rows,pal,flip){rows.forEach((r,j)=>{for(let i=0;i<r.length;i++){const c=pal[r[flip?r.length-1-i:i]];if(c)this.p(x+i,y+j,c)}})}
  /* lay another picture on top, with a dark edge so it stands off what is behind */
  put(s,edge,x0=0,y0=0,x1=this.w,y1=this.h){const a=s.d,w=this.w,h=this.h,e=edge&&col(edge);x0=Math.max(0,Math.floor(x0));y0=Math.max(0,Math.floor(y0));x1=Math.min(w,Math.ceil(x1));y1=Math.min(h,Math.ceil(y1));
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const o=y*w+x;if(a[o])this.d[o]=a[o];else if(e&&((x>0&&a[o-1])||(x<w-1&&a[o+1])||(y>0&&a[o-w])||(y<h-1&&a[o+w])))this.d[o]=e}}
  /* warm light on what is already painted: k(x,y) from 0 to 1 */
  glow(x0,y0,x1,y1,k){for(let y=Math.max(0,y0|0);y<Math.min(this.h,y1);y++)for(let x=Math.max(0,x0|0);x<Math.min(this.w,x1);x++){const v=Math.floor(clamp(k(x,y))*6+BAYER[(y&3)*4+(x&3)])/6;if(v<=0)continue;const o=y*this.w+x,c=this.d[o],r=c&255,g=c>>8&255,b=c>>16&255;this.d[o]=(255<<24|Math.min(255,b+b*v*.1+8*v)<<16|Math.min(255,g+g*v*.45+22*v)<<8|Math.min(255,r+r*v*.85+52*v))>>>0}}
}
const INK='#2a1428';

/* ---------- sky and sea ---------- */
const SKY={clear:[['#2a68c0','#3f86d6','#66abe8','#98cdf2','#cdeaf2'],['#3a62ac','#6f8cc4','#b9a8bc','#f0bf98','#ffdf9c'],['#1c1d4e','#3b2a6e','#7a3a84','#c8527e','#f5846a','#ffbd6e','#ffe6a0']],
  hot:[['#3c86cc','#6fb2dc','#aad6da','#e6ecc6','#fff0b4'],['#4a78b4','#9aa6b8','#ecc08c','#ffd47c'],['#2a1f4e','#5a2f6e','#a8406e','#ea6650','#ffa24e','#ffd980']],
  rain:[['#4b586e','#5f6d84','#7a889c','#96a3b0'],['#4a5268','#6a6c80','#8f8a94','#aca29e'],['#2c2c48','#45405e','#665a72','#8a7480']],
  storm:[['#1b2036','#262e46','#37415a','#515c72'],['#1b1e34','#292c46','#3e4058','#5a5468'],['#141630','#211f40','#342e50','#4c4058']]};
function cloud(p,x,y,w,cs,sd){const n=Math.round(w/5);for(let pass=0;pass<2;pass++)for(let i=0;i<n;i++){const k=(i+.5)/n,r=(3+rnd(i,sd,1)*4)*(sin(k*PI)*.9+.45),cx=x+(k-.5)*w,cy=y-r*.35;if(!pass)p.ell(cx,cy+1.5,r*1.25,r*.85,cs[0]);else p.ell(cx+.7,cy-.6,r*1.02,r*.62,(a,b,u,v)=>v>.3?cs[1]:cs[2])}
  p.each(Math.round(x-w/2-4),Math.round(y+3),Math.round(w+8),6,(a,b)=>null)}
/* hz: the horizon, sx and sy: the midday sun */
function sky(p,s,hz,sx,sy,hour){const wx=s.wx||'clear';plain();const cs=SKY[wx][hour];p.each(0,0,W,hz+2,(x,y)=>ramp(cs,y/hz*(cs.length-1)+(noise(x/40,y/9,3)-.5)*.5,x,y));
  if(wx==='clear'||wx==='hot'){const low=hour===2,X=s.title?224:low?sx*.75+40:sx,R=low?27:wx==='hot'?17:13,Y=low?hz-20:hour?Math.min(hz-24,sy+16):sy,c=low?'#fff3c4':hour?'#fff0b0':'#fffbe0';
    /* a stepped halo, wider on a hot day */
    for(const[k,cc]of wx==='hot'?[[2.1,cs[cs.length-2]],[1.55,cs[cs.length-1]]]:[[1.55,low?'#ffbd6e':cs[cs.length-1]]])p.ell(X,Y,R*k,R*k,(x,y,u,v)=>y<hz&&(1-Math.sqrt(u*u+v*v))*1.5>BAYER[(y&3)*4+(x&3)]?cc:null);
    p.ell(X,Y,R,R,(x,y)=>y>=hz||(low&&y>Y&&(y-Math.round(Y))%5===0)?null:c);return [X,Y,R]}
  return null}
function moods(p,s,t,hz,hour,sun){const wx=s.wx||'clear';plain();
  if(wx==='clear'||wx==='hot'){const cs=hour===2?['#7a3a84','#d8607c','#ffb48c']:hour?['#c49aa8','#f4cdb0','#fff0d0']:['#a9cbe6','#e4f2fa','#ffffff'];
    if(wx==='hot'){if(sun&&hour<2)for(let k=0;k<12;k++){const a=k*PI/6+t/14,r=sun[2]+7;for(let i=0;i<7;i++){const x=sun[0]+cos(a)*(r+i),y=sun[1]+sin(a)*(r+i);if(y<hz)p.rect(x,y,i<4?2:1,i<4?2:1,'#fff2a8')}}return}
    for(const[x,y,w,v]of[[60,28,54,1.3],[196,20,40,1],[136,50,30,.8]])if(y<hz-16)cloud(p,((x+t*v+60)%440)-60,y,w,cs,x)}
  else{const st=wx==='storm',cs=st?['#141828','#242b40','#3a4258']:['#4a5468','#6c788c','#8e9aaa'];if(hour===2)cs[0]=st?'#12122a':'#3a3850';
    for(let r=0;r<3;r++)for(let i=0;i<7;i++){const x=((i*64+r*31+t*(st?5:2)*(1+r*.3))%440)-60;cloud(p,x,26-r*10+rnd(i,r)*5,70,cs,i+r*9)}
    /* far lightning: the cloud brightens and dims slowly, it never flashes */
    if(st&&t){const q=(t%7)/7,a=q<.34?sin(q/.34*PI):0;if(a>.05){p.each(112,10,76,34,(x,y)=>{const u=(x-150)/38,v=(y-26)/17;return(1-u*u-v*v)*a*.8>BAYER[(y&3)*4+(x&3)]?'#6d7896':null});if(a>.55){const B=[[150,36],[145,48],[151,49],[142,66]];for(let i=0;i<3;i++)p.line(B[i][0],B[i][1],B[i+1][0],B[i+1][1],'#c4cfe6')}}}}}
/* rain falls across everything; in: where it may be painted */
function rain(p,s,t,ok){if(s.wx!=='rain'&&s.wx!=='storm')return;plain();const st=s.wx==='storm',n=st?120:80,sl=st?.62:.2;for(let k=0;k<n;k++){const sp=170+rnd(k,4)*90,y=(rnd(k,2)*260+t*sp)%260-20,x=((rnd(k,1)*420-y*sl)%420+420)%420-40,l=st?9:7;for(let i=0;i<l;i++){const a=x-i*sl,b=y+i;if(!ok||ok(a,b))p.p(a,b,i<l*.6?'#8fa6c4':'#c6d6e8')}}}
const SEA=[['#a8dcee','#4fa6dc','#2a7cc4','#2788bc','#3cb0bc','#7cd6c4'],['#f6dcb0','#86a4c0','#4a78b0','#3a78a8','#4a9aa4','#90c4ac'],['#f08a7a','#a85490','#5a4494','#33408c','#2c5490','#4a7c98']];
/* the sea from the horizon y0 down to where the land covers it */
function sea(p,s,t,y0,y1,hour,sun){const wx=s.wx||'clear',rough=wx==='storm'?1:wx==='rain'?.4:0,cs=SEA[hour];if(rough)daylight(wx,hour);else plain();const gl=sun&&hour?sun[0]:-999,L=cs.length-1;
  for(let y=y0;y<y1;y++){const d=(y-y0)/(y1-y0),a=2.6+d*7,ph=sin(y*1.7+t*.9)*2.2+y*2.1+t*(1.1+rough),pw=6+d*26;for(let x=0;x<W;x++){const w=sin(x/a+ph)+rough*sin(x/17+y*.3-t*1.6)*.35;
    if(gl>-900&&Math.abs(x-gl)<pw&&w>.1){p.p(x,y,w>.66?'#fff3c4':'#ffb46c');continue}
    p.p(x,y,rough&&w>1.12-rough*.1?'#dfeaf0':ramp(cs,d*L*.92+.35-(w>.84?1.5:w>.5?.45:0),x,y))}}
  plain()}
/* a ship under sail, standing on the horizon. q: size */
function ship(p,x,y,q,hour){plain();const s=new Pic(),P=(a,c)=>s.poly(a.map(v=>[x+v[0]*q,y+v[1]*q]),c),hull=hour===2?'#3a1f48':'#4a2c34',sl=hour===2?['#ffe6c8','#e8a890']:['#ffffff','#c8ccd8'];
  P([[-16,-5],[17,-6],[13,1],[-12,1]],hull);P([[-16,-5],[17,-6],[16,-4],[-15,-3]],'#8c5038');
  for(const[m,h]of[[-8,24],[1,30],[9,23]]){s.line(x+m*q,y-5*q,x+m*q,y-h*q,hull);P([[m-4.4,-h+3],[m+3.6,-h+2],[m+4.6,-h/2-2],[m-4.4,-h/2-1]],sl[0]);P([[m-5,-h/2],[m+4,-h/2-1],[m+5,-7],[m-5,-7]],(a,b)=>a>x+(m+1.6)*q?sl[1]:sl[0])}
  P([[13,-8],[22,-9],[12,-22]],sl[0]);s.rect(x+1*q,y-(31.5)*q,Math.max(2,4*q),Math.max(1,2*q),'#e04a50');p.put(s,hour===2?'#5a2450':'#2c3a5c',x-26*q,y-36*q,x+28*q,y+4)}

/* ---------- things that grow ---------- */
const GREEN=['#0f2c30','#185040','#2a7a48','#4ba650','#8ccc58','#d2ec80'],DEEP=['#08181e','#0e2a2c','#164238','#245e40','#3c8448','#68ac50'],BARK=['#2e1a26','#54303a','#80503e','#b07c50','#dcb47c'],SAND=['#a87850','#cf9f68','#e8c284','#f6dca4','#fff0c8'],STONE=['#1c1a2c','#35344a','#55566e','#7c7f96','#a8acbc','#d4d6dc'];
function leaf(p,x,y,a,l,w,cs){const c=cos(a),s=sin(a);for(let i=0;i<=l;i+=.7){const k=i/l,hw=sin(Math.pow(k,.75)*PI)*w;for(let j=-hw;j<=hw;j+=.7)p.p(x+c*i-s*j,y+s*i+c*j,Math.abs(j)<.5?cs[2]:j*(c>=0?1:-1)<0?cs[1]:cs[0])}}
/* a fan of leaves rising from one spot */
function bush(p,x,y,r,cs,sd,t=0){for(let pass=0;pass<3;pass++)for(let i=0;i<9;i++){const k=(i+.5)/9,a=-PI*.03-PI*.94*k+(rnd(i,sd,pass)-.5)*.3+sin(t*.9+sd+i)*.02,l=r*(1-pass*.24)*(.72+rnd(i,sd,pass+5)*.38);leaf(p,x+(k-.5)*-r*.5,y,a,l,1.3+r*.07,[cs[pass],cs[pass+1],cs[Math.min(cs.length-1,pass+2)]])}}
function grass(p,x,y,h,cs,sd,t=0){for(let i=0;i<7;i++){const a=(i-3)*.9+(rnd(i,sd)-.5),l=h*(.6+rnd(i,sd,2)*.5);for(let j=0;j<l;j++){const k=j/l;p.p(x+(i-3)*1.3+a*k*k*3+sin(t*1.1+sd+i)*k*.8,y-j,k>.6?cs[2]:k>.25?cs[1]:cs[0])}}}
/* x,y: the foot; h: height; lean: how far the top is off to the side */
function palm(p,x,y,h,lean,sd,t,nuts,len=30){const sw=sin(t*.9+sd)*1.5;let X=x,Y=y;
  for(let i=0;i<=h;i++){const k=i/h,w=Math.round(6.4-k*2.8+(i<5?(5-i)*.5:0)),r=i%6;X=x+lean*(k*.35+k*k*.65)+sw*k*k;Y=y-i;for(let j=0;j<w;j++)p.p(X-w/2+j,Y+(j===0||j===w-1?0:0),r===0?BARK[j<w*.6?0:1]:BARK[clamp(Math.round((j+.6)/w*3.6+(r===5?.9:0)),1,4)])}
  p.poly([[X-4,Y-1],[X+4,Y-1],[X+3,Y+5],[X-3,Y+5]],BARK[1]);
  const F=[[-2.75,.86,20],[-.32,.9,20],[-1.95,.76,6],[-1.2,.78,6],[2.75,.62,20],[.36,.62,19],[-2.4,.96,13],[-.72,.98,13],[-1.57,.62,2],[-2.95,1,25],[-.15,1,25]];
  F.forEach(([a,ll,dr],n)=>{const l=len*ll*(.94+rnd(n,sd)*.14),lit=cos(a)>-.1,cs=n<6?[GREEN[0],GREEN[1],GREEN[2],GREEN[3]]:lit?[GREEN[1],GREEN[2],GREEN[3],GREEN[5]]:[GREEN[1],GREEN[2],GREEN[3],GREEN[4]],g=cos(a)<0?-1:1,sq=len/30;
    for(let i=0;i<=l;i++){const k=i/l,fx=X+cos(a)*i*(1-k*.12)+sw*k*.9,fy=Y+sin(a)*i*.86+dr*sq*k*k*1.15,w=sin(Math.min(1,k*.96+.1)*PI)*(7.2*sq)+1;
      for(let j=0;j<w;j++){if(j>w*.42&&(i%4===3))continue;p.p(fx+g*j*.42,fy+j*.92,j<1?cs[3]:(i%4===0||j>w*.72)?cs[0]:j<w*.45?cs[2]:cs[1])}
      if(k<.8)for(let j=1;j<w*.3;j++)p.p(fx+g*j*.5,fy-j,i%4===3?null:cs[2])}});
  if(nuts)for(const[a,b]of[[-4,4],[3,5],[-1,7]]){p.ell(X+a,Y+b,2.6,2.8,BARK[1]);p.ell(X+a+.5,Y+b-.4,1.7,1.9,'#a8683c');p.p(X+a+1,Y+b-2,'#f0c080')}}
const shade=(p,x,y,rx,ry)=>p.ell(x,y,rx,ry,(a,b,u,v)=>{const r=u*u+v*v;return r<.5||((a+b)&1)?'#9a6a50':null});
/* a boulder: pts round it, lit from the upper right */
function rock(p,pts,sd,lo=0,wet=0){const xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);p.poly(pts,(x,y)=>{const u=(x-x0)/(x1-x0),v=(y-y0)/(y1-y0),n=noise(x/5,y/4,sd),f=noise(x/13+y/19,y/11-x/23,sd+3);return ramp(STONE,lo+3.5-v*2.5+(u-.5)*1.1+(f-.5)*2.6+(n-.5)*.9-(wet&&v>.7?1:0),x,y)})}
function sand(p,x0,y0,w,h,top,o={}){p.each(x0,y0,w,h,(x,y)=>{const e=top(x);if(y<e)return;return ramp(SAND,2.5-(y-e)*(o.fall||.006)+(noise(x/15,y/3.4,6)-.5)*1.7+(noise(x/50,y/20,8)-.5)*1.2+(rnd(x,y,3)>.985?1.2:rnd(x,y,4)>.985?-1.2:0),x,y)})}

/* ---------- the castaway ----------
   x,y are the hips; feet are 10 below, the top of the head 24 above. Every action has two poses; standing is still. */
const MAN={h:'#4a2a30',H:'#7c4a3c',S:'#ffd0a0',s:'#e8a474',d:'#b06a54',e:'#2a1428',b:'#6a3c34',m:'#8c4a40'};
const HEAD=['..hhhhh..','.hhhHHHh.','hhhhHHHHh','hhhsSSSSh','hhdsSeSe.','.hdsSSSSs','.bbsssss.','.bbbbmbb.','..bbbbb..'];
const FACE={front:['..hhhhh..','.hhHHHhh.','hhHHHHHhh','hhSSSSShh','hSeSSSeSh','.SSSsSSs.','.bSSSSsb.','.bbbmbbb.','..bbbbb..'],back:['..hhhhh..','.hhHHHhh.','hhHHHHHhh','hhHHHHhhh','hhHHhhhhh','hhhhhhhhh','.hhhhhhh.','..hhhhh..','...sss...']};
/* face: 'front', 'back', or nothing for a side view, which looks right unless flip is set */
function man(p,x,y,pose,t,flip,go,wade,face){
  const q=new Pic(70,70),f=t?Math.floor(t*(pose==='rest'?.6:1.7))%2:0,X=35,Y=42;
  const limb=(x0,y0,x1,y1,c,w=3)=>{q.line(X+x0,Y+y0,X+x1,Y+y1,c[1],w);q.line(X+x0+1,Y+y0,X+x1+1,Y+y1,c[0])},SK=['#ffd0a0','#e8a474'],FAR=['#d08c68','#a86450'],BL=['#5a86c8','#3a5c9c'],BF=['#3a5c9c','#26386c'];
  const head=(a,b,r)=>q.spr(X+a-4,Y+b,r||HEAD,MAN);
  const shirt=(a,b,lean=0,h=12)=>{for(let j=0;j<h;j++)for(let i=-4;i<=4;i++){if(j===h-1&&(i&1))continue;if(j===0&&Math.abs(i)>3)continue;q.p(X+a+i+lean*(1-j/h),Y+b+j,i<-2?'#a898ac':i<0?'#d8ccc8':(i===1&&j>3)?'#e4dad0':'#fffaf0')}q.p(X+a+1+lean,Y+b,'#e8a474');q.p(X+a+2+lean,Y+b,'#e8a474')};
  const legs=(a=0,b=0)=>{limb(-2+0,-3,-3+a,3,BF,4);limb(-3+a,3,-3+a,9,FAR);limb(2,-3,3+b,3,BL,4);limb(3+b,3,3+b,9,SK);q.rect(X-4+a,Y+10,4,1,'#8c4a40');q.rect(X+2+b,Y+10,5,1,'#b06a54')};
  const crouch=()=>{limb(-4,3,3,1,BF,4);limb(3,2,0,9,FAR);limb(-4,4,4,3,BL,4);limb(5,4,3,9,SK);q.rect(X-1,Y+10,4,1,'#8c4a40');q.rect(X+2,Y+10,5,1,'#b06a54')};
  const wd=['#e6b06a','#bb7c40','#85502c'];
  /* walking. go: {ph: steps taken so far, step: length of a step, ux, uy: which way}. A foot on the ground moves back exactly as fast as the body
     moves on, so it stays put. gait gives how far ahead each foot is, how high it is lifted, and how low the hips have to come to reach */
  const gait=()=>{const foot=u=>{u-=Math.floor(u);const r=go.step;if(u<.5)return[r/2-r*u*2,0];const k=(u-.5)*2;return[-r/2+r*(k*k*(3-2*k)),-sin(k*PI)*3.2]},u=go.ph/2,A=foot(u),B=foot(u+.5),m=Math.max(Math.abs(A[0]),Math.abs(B[0]))*Math.abs(go.ux);return{A,B,u,up:-Math.round(Math.max(0,12-Math.sqrt(169-m*m)))}};
  if(face==='front'||face==='back'){const bk=face==='back',w=pose==='walk'?gait():{A:[0,0],B:[0,0],u:.25,up:0},up=w.up,sg=pose==='walk'?Math.sign(go.uy):1,vx=pose==='walk'?go.ux:0;
    const leg=(hx,f)=>{const fx=hx+f[0]*vx,fy=9+f[0]*sg*.9+f[1],ky=(-3-up+fy)/2;const c=hx<0?[['#4a72b0','#3a5c9c'],['#e8a474','#c88460']]:[BL,SK];limb(hx,-3-up,(hx+fx)/2,ky,c[0],4);limb((hx+fx)/2,ky,fx,fy,c[1]);q.rect(X+Math.round(fx)-2,Y+Math.round(fy)+1,5,1,bk?'#a86450':'#b06a54')};
    /* the foot further down the picture is nearer, and covers the other */
    const L=()=>leg(-3,w.B),R=()=>leg(3,w.A);if(w.A[0]*sg>w.B[0]*sg){L();R()}else{R();L()}
    const body=()=>{for(let j=0;j<12;j++)for(let i=-5;i<=5;i++){if(j===11&&(i&1)||j===0&&Math.abs(i)>3||j>6&&Math.abs(i)>4)continue;q.p(X+i,Y-15-up+j,i<-3?'#a898ac':i<-1?'#d8ccc8':i>3?'#e4dad0':bk&&i===0&&j>2?'#e4dad0':'#fffaf0')}if(!bk){q.rect(X-1,Y-15-up,3,1,'#e8a474');q.p(X,Y-14-up,'#e8a474')}};
    const k=pose==='walk'?sin(w.u*2*PI+PI/2):0,arm=(sx,d,c)=>{const o=sx<0?-1:1,l=d*sg;limb(sx,-12-up,sx+o*1.4,-7-up+l*.8,c);limb(sx+o*1.4,-7-up+l*.8,sx+o*(1.2-Math.abs(d)*.4),-2-up+l*2,c)},AL=['#e8a474','#b06a54'];
    const hd=()=>head(0,-24-up,FACE[face]);
    if(pose==='fish'){/* casting into the surf, seen from behind */const a=f?2:0;q.line(X-3,Y-9,X-17,Y-31+a,'#85502c',2);q.line(X-3,Y-10,X-17,Y-32+a,'#e6b06a');q.line(X-18,Y-31+a,X-19,Y-7+a,'#ffffff');q.rect(X-20,Y-7+a,3,2,'#f0565a');body();limb(-5,-12,-5,-8,AL);limb(5,-12,1,-8,SK);hd()}
    else if(pose==='wave'){body();arm(-5,0,AL);hd();limb(5,-12,9,-17,SK);limb(9,-17,f?12:8,-25,SK);q.rect(X+(f?11:7),Y-28,4,3,'#ffd0a0')}
    else if(pose==='look'){body();arm(-5,0,AL);hd();limb(5,-12,10,-15,SK);limb(10,-15,5,-20,SK)}
    else{body();arm(-5,k,AL);arm(5,-k,SK);hd()}}
  else if(pose==='rest'){/* lying on a mat of leaves, breathing */
    for(let i=-20;i<20;i++){q.rect(X+i,Y+8,1,3,i%3?'#4b8a4c':'#2a6244');q.p(X+i,Y+8,'#8ccc58')}
    const up=f?1:0;q.rect(X-18,Y+5,4,3,'#e8a474');q.rect(X-18,Y+4,2,3,'#ffd0a0');q.rect(X-14,Y+3,8,4,'#3a5c9c');q.rect(X-14,Y+3,8,2,'#5a86c8');q.rect(X-6,Y+2-up,13,6+up,'#d8ccc8');q.rect(X-6,Y+2-up,13,3,'#fffaf0');q.rect(X-1,Y+4-up,8,2,'#e8a474');
    q.spr(X+7,Y-1,['..hhhh..','.hHHHhh.','sSSSHhh.','sSeSshhh','SSSSsdhh','bbsssdh.','.bbbbbh.','..bbbb..'],MAN)}
  else if(pose==='fish'){limb(-4,-12,5,-8,FAR);legs(-2,1);shirt(0,-15);head(1,-24);limb(4,-12,9,-9-f,SK);const a=f?2:0;q.line(X+5,Y-6,X+26,Y-27+a,'#85502c',2);q.line(X+5,Y-7,X+26,Y-28+a,'#e6b06a');q.line(X+27,Y-27+a,X+28,Y+2+a,'#ffffff');q.rect(X+27,Y+2+a,3,2,'#f0565a');q.p(X+28,Y+1+a,'#ffffff')}
  else if(pose==='wood'){legs(f?-2:1,f?1:-1);shirt(0,-15);head(0,-24);for(const[j,a]of[[-11,-1],[-8,1],[-5,0]]){q.rect(X-13+a,Y+j,27,3,wd[1]);q.rect(X-13+a,Y+j,27,1,wd[0]);q.rect(X-13+a,Y+j+2,27,1,wd[2]);q.rect(X+13+a,Y+j,2,3,'#ffe0a8');q.p(X-6+a,Y+j+1,wd[2]);q.p(X+4+a,Y+j+1,wd[2])}limb(-4,-12,-5,-4,FAR);limb(4,-12,5,-4,SK)}
  else if(pose==='build'){limb(-4,-12,3,-5,FAR);legs(-2,2);shirt(0,-15,1);head(2,-24);if(f){limb(5,-12,11,-7,SK);q.line(X+11,Y-7,X+17,Y-4,wd[1],2);q.rect(X+15,Y-6,5,7,'#7c7f96');q.rect(X+15,Y-6,5,2,'#d4d6dc')}else{limb(5,-12,10,-18,SK);q.line(X+10,Y-18,X+12,Y-26,wd[1],2);q.rect(X+9,Y-31,8,5,'#7c7f96');q.rect(X+9,Y-31,8,2,'#d4d6dc')}}
  else if(pose==='fire'){limb(0,-5,9,2+f,FAR);crouch();for(let j=0;j<11;j++)for(let i=-4;i<=4;i++)q.p(X-3+i+(11-j)*.55,Y-8+j,i<-2?'#a898ac':i<0?'#d8ccc8':'#fffaf0');head(5,-17);limb(5,-5,11,3-f,SK);q.line(X+12,Y-4,X+14,Y+9,wd[1],2)}
  else if(pose==='water'){limb(0,-5,8,f?-5:5,FAR);crouch();for(let j=0;j<11;j++)for(let i=-4;i<=4;i++)q.p(X-3+i+(11-j)*.55,Y-8+j,i<-2?'#a898ac':i<0?'#d8ccc8':'#fffaf0');head(5,-17);if(f){limb(5,-5,11,-8,SK);q.rect(X+10,Y-12,5,3,'#7cd6f0');q.rect(X+9,Y-9,6,2,'#ffd0a0')}else{limb(5,-5,11,6,SK);q.rect(X+9,Y+7,7,2,'#7cd6f0')}}
  else if(pose==='forage'){legs(-1,1);shirt(0,-15);head(0,-24);if(f){limb(4,-12,11,-16,SK);limb(11,-16,14,-23,SK);q.ell(X+15,Y-25,2.6,2.6,'#85502c');q.p(X+16,Y-27,'#f0c080')}else{limb(4,-12,10,-8,SK);q.ell(X+11,Y-5,2.6,2.6,'#85502c');q.p(X+12,Y-7,'#f0c080')}limb(-4,-12,-7,-5,FAR);q.rect(X-12,Y-4,9,6,'#bb7c40');q.rect(X-12,Y-4,9,2,'#e6b06a');for(let i=0;i<4;i++)q.p(X-11+i*2,Y-1,'#85502c')}
  else if(pose==='walk'){const{A,B,u,up}=gait(),uy=go.uy;
    const leg=(hx,f,top,low,sh)=>{const x1=f[0]*Math.abs(go.ux),y1=9+f[1]+f[0]*uy,y0=-3-up,d=Math.min(12.9,Math.hypot(x1-hx,y1-y0)),b=Math.sqrt(Math.max(0,6.5*6.5-d*d/4)),mx=(hx+x1)/2,my=(y0+y1)/2,nx=(y1-y0)/(d||1),ny=-(x1-hx)/(d||1),kx=mx+nx*b,ky=my+ny*b;limb(hx,y0,kx,ky,top,4);limb(kx,ky,x1,y1,low);q.rect(X+Math.round(x1)-1,Y+Math.round(y1)+1,5,1,sh)};
    const sw=sin(u*2*PI+PI/2)*.8,arm=(k,c,sx)=>{const ex=sx+k*4,ey=-7-up;limb(sx,-12-up,ex,ey,c);limb(ex,ey,ex+k*2+1,-3-up-Math.max(0,k)*1.5,c)};
    arm(sw,FAR,-1);leg(-1,B,BF,FAR,'#8c4a40');leg(1,A,BL,SK,'#b06a54');shirt(0,-15-up);head(0,-24-up);arm(-sw,SK,2)}
  else if(pose==='sit'){q.rect(X-5,Y+4,12,4,'#3a5c9c');q.rect(X-5,Y+4,12,2,'#5a86c8');limb(7,5,9,9,SK);shirt(-1,-8);head(0,-17);limb(3,-5,7,3,SK)}
  else{limb(-4,-12,-6,-3,FAR);legs();shirt(0,-15);head(0,-24);limb(4,-12,6,-3,SK)}
  /* shadow, dark edge, figure */
  if(pose!=='rest'&&!wade)p.ell(x+(flip?-1:1),y+11,9,2,(a,b,u,v)=>u*u+v*v<.45||((a+b)&1)?'#5a3440':null);
  const e=col(INK),d=q.d,at=(i,j)=>i>=0&&j>=0&&i<70&&j<70&&d[j*70+i];
  const end=wade?Y+5:70;for(let j=0;j<end;j++)for(let i=0;i<70;i++){const k=d[j*70+i],px=Math.round(x+(flip?X-i:i-X)),py=Math.round(y+j-Y);if(px<0||py<0||px>=p.w||py>=p.h)continue;if(k)p.d[py*p.w+px]=k;else if(at(i-1,j)||at(i+1,j)||at(i,j-1)||at(i,j+1))p.d[py*p.w+px]=e}}

/* ---------- fire ---------- */
const sticks=(p,x,y)=>{for(const[a,b]of[[-11,2],[-7,4],[0,5],[7,4],[11,2],[-9,-1],[9,-1]])p.ell(x+a,y+b,2.6,1.9,(i,j,u,v)=>v<-.1?STONE[4]:STONE[2]);p.line(x-8,y+2,x+6,y-4,BARK[1],3);p.line(x-8,y+1,x+6,y-5,BARK[3]);p.line(x+8,y+2,x-6,y-4,BARK[1],3);p.line(x+8,y+1,x-6,y-5,BARK[2])};
/* n: size, 1 to 5. Each size is wider and taller than the last */
function flames(p,x,y,n,t){plain();const w=3.5+n*1.5,h=8+n*5.4,k=Math.floor(t*8);for(let i=-Math.ceil(w);i<=w;i++){const u=i/w,top=h*(1-u*u)*(.62+noise(i/2.3+k*.9,k*.37,n)*.6);for(let j=0;j<top;j++){const r=j/top,a=Math.abs(u);p.p(x+i+sin(j/5+t*3)*(j/h)*1.6,y-j,r+a*.9<.5?'#fffbe0':r+a*.7<.82?'#ffc44c':r<.9?'#ff7a30':'#e0403a')}}
  for(let i=0;i<n*2;i++){const q=(t*.5+rnd(i,9))%1;if(t)p.p(x+sin(q*5+i*2)*(4+q*7),y-h*.7-q*26,q<.5?'#ffc44c':'#e0603a')}}
function smoke(p,x,y,n,t,wind){plain();const c='#d8d0d0';for(let i=0;i<n*3;i++){const q=(t*.11+i/(n*3))%1,r=2+q*(4+n);p.ell(x+sin(q*6+t*.5)*3+q*q*wind,y-q*(30+n*16),r,r*.75,(a,b,u,v)=>BAYER[(b&3)*4+(a&3)]<(.85-q*.8)*(1.15-(u*u+v*v)*.5)?c:null)}}

/* ---------- the camp, and what is built there ---------- */
const TH=['#4a2a2c','#7c4a34','#b47a44','#dcaa5c','#f8d68c'];
function shelter(p,n,tarp){if(!n)return;shade(p,148,214,38,4);const pole=(a,b,c,d)=>{p.line(a,b,c,d,BARK[1],3);p.line(a+1,b-1,c+1,d-1,BARK[3])};
  /* stage 1: the frame. 2: thatch half way up. 3: closed to the top */
  if(n<3){pole(116,213,148,164);pole(180,213,146,164);pole(162,208,147,168);pole(130,208,147,168);if(n>1){pole(124,200,173,200);}}
  const th=(y0,y1)=>p.each(106,y0,84,y1-y0,(x,y)=>{const k=(y-162)/52,a=148-34*k-3,b=148+34*k+3,in_=k>.3&&Math.abs(x-149)<(k-.3)*22;if(x<a||x>b)return;if(in_)return n>2?(x<149?'#2a1620':'#3c2028'):null;const row=Math.floor((y+Math.abs(x-148)*.25)/6),r=(y+Math.abs(x-148)*.25)%6;return ramp(TH,(x<148?1.5:2.8)+(noise(x/1.4,y/5,4)-.5)*2.2-(r>4.6?1.5:0)+(r<1.2?.7:0)+rnd(row,2)*.3,x,y)});
  if(n===2)th(190,214);
  if(n>2){th(160,215);p.line(120,212,149,160,BARK[1],2);p.line(178,212,147,160,BARK[2],2);p.line(144,157,152,166,BARK[3],2);if(tarp){p.poly([[149,160],[158,172],[175,202],[168,206],[150,172]],(x,y)=>ramp(['#2c5a7c','#4488a8','#7cc0cc'],1.2+((x-y)%9<2?.9:0)+(noise(x/6,y/6,7)-.5),x,y));p.line(150,162,174,203,'#a8e0e0')}}}
function rack(p){shade(p,98,223,13,2);for(const x of[87,108]){p.line(x,223,x,198,BARK[1],3);p.line(x+1,223,x+1,198,BARK[3])}p.line(84,201,112,201,BARK[1],3);p.line(84,200,112,200,BARK[4]);for(let i=0;i<3;i++){const x=92+i*6;p.p(x,203,'#fff0c8');p.ell(x,208,1.8,4,(a,b,u)=>u<0?'#b85048':'#f08868');p.poly([[x-2,214],[x+3,214],[x+.5,210]],'#f08868');p.p(x,206,INK)}}
function still(p,dx=0,dy=0){const q=p;p={rect:(x,y,...a)=>q.rect(x+dx,y+dy,...a),line:(a,b,c,d,...e)=>q.line(a+dx,b+dy,c+dx,d+dy,...e),ell:(x,y,...a)=>q.ell(x+dx,y+dy,...a)};shade(p,199,225,11,2);p.rect(192,213,14,9,'#55566e');p.rect(192,213,14,2,'#d4d6dc');p.rect(192,215,3,7,'#35344a');p.rect(202,215,3,7,'#a8acbc');p.rect(194,214,10,2,'#5cc8e8');p.line(190,211,207,207,GREEN[2],2);p.line(190,210,207,206,GREEN[4]);p.rect(208,217,5,5,'#8c5038');p.rect(208,217,5,1,'#7cd6f0');p.line(206,212,210,216,'#7cd6f0')}
/* stages 1 to 3 lay and lash the logs, 4 steps the mast, 5 hoists the sail. big: pulled up on the sand, or small and afloat */
function raft(p,n,t,x=0,y=0){if(!n)return;const logs=[2,3,5,5,5][n-1];shade(p,x+276+logs*2,y+197+logs*5,32,3);
  if(n<3)for(let i=logs;i<5;i++)for(let a=248+i*2;a<304+i*2;a+=5)p.rect(x+a,y+196+i*5,2,1,'#9a6a50');
  for(let i=0;i<logs;i++){const a=x+246+i*2,b=y+195+i*5;p.rect(a,b,56,5,BARK[2]);p.rect(a,b,56,1,BARK[4]);p.rect(a,b+1,56,1,BARK[3]);p.rect(a,b+4,56,1,BARK[1]);for(let k=0;k<4;k++)p.rect(a+6+k*14+(i*5)%9,b+2,4,1,BARK[1]);p.ell(a+56,b+2,2,2,'#ffe0a8');p.p(a+56,b+2,BARK[3])}
  if(n>1)for(const a of n>2?[256,292]:[256]){const m=logs-1;p.line(x+a,y+194,x+a+m*2+1,y+195+m*5+4,'#fff0c8',2);p.line(x+a+2,y+195,x+a+m*2+3,y+195+m*5+4,'#b08c68')}
  if(n>3){p.rect(x+276,y+146,3,56,BARK[2]);p.rect(x+278,y+146,1,56,BARK[4]);p.rect(x+273,y+200,9,4,BARK[1]);if(n<5)p.line(x+279,y+150,x+296,y+198,'#d8c0a0')}
  if(n>4){const b=sin(t*1.5)*2;p.poly([[x+280,y+148],[x+281,y+190],[x+304+b,y+187],[x+297+b*.7,y+166]],(i,j)=>i>x+293+b*.6?'#ffffff':i<x+284?'#c8b4b4':'#f4e4d0');p.line(x+281,y+190,x+304+b,y+187,BARK[1],2);p.line(x+284,y+170,x+297+b*.6,y+168,'#d8c0b8')}}
function afloat(p,x,y,t){/* the raft under way, with you aboard */const b=sin(t*1.3)*1.2;plain();const q=new Pic();q.rect(x-15,y+b,30,3,BARK[2]);q.rect(x-15,y+b,30,1,BARK[4]);q.rect(x-15,y+3+b,30,1,BARK[1]);q.rect(x+1,y-30+b,2,30,BARK[3]);q.poly([[x+3,y-29+b],[x+17,y-6+b],[x+3,y-5+b]],'#fff4e0');q.rect(x-9,y-12+b,5,8,'#fffaf0');q.rect(x-9,y-4+b,5,4,'#3a5c9c');q.rect(x-9,y-17+b,5,5,'#ffd0a0');q.rect(x-9,y-18+b,5,2,'#4a2a30');q.line(x-4,y-10+b,x-1,y-16+b,'#ffd0a0',2);p.put(q,INK,x-20,y-34,x+22,y+8);for(let i=-20;i<20;i++)if(sin(i+t*2)>.1)p.p(x+i,y+5+b,'#ffffff')}
const HILLS=(p,hour)=>{for(const[a,cs]of[[[[196,97],[212,90],[226,84],[238,86],[250,78],[266,74],[284,80],[300,72],[320,66],[320,97]],['#5c86a8','#7ba4b8']],[[[236,97],[250,90],[268,88],[286,91],[304,84],[320,82],[320,98]],['#2c6450','#4b8a5c']]])p.poly(a,(x,y)=>ramp(cs,(noise(x/5,y/3,2)-.4)*2+(x%7<2?.2:0),x,y))};
const shoreC=x=>131+sin(x/38+.4)*5-sin(x/90)*3;

/* ---------- the places ----------
   Each gives: still(p), painted once for each weather, hour and state of things; then live(p,t), painted over it every time. */
const PLACE={
camp:{key:s=>[s.b.shelter,s.b.raft>4?4:s.b.raft,s.b.rack,s.b.still,s.has.tarp?1:0,s.over||'',s.title?1:0].join(),hz:96,sun:[268,34],
  base(p,s,hour){HILLS(p,hour);
    sand(p,0,120,W,110,shoreC,{fall:.004});p.each(0,120,W,24,(x,y)=>{const e=shoreC(x);return y>=e&&y<e+6?ramp(['#8c6450','#b08860'],(y-e)/5,x,y):null});
    /* the edge of the green behind the beach, and small things on the sand */
    for(const[x,y]of[[118,168],[232,176],[206,160],[284,178],[60,188],[170,184]])p.each(x,y,5,2,(a,b)=>((a+b)&1)?SAND[1]:SAND[0]);
    for(const[x,y,c]of[[132,158,'#ffffff'],[226,166,'#f0a0a0'],[176,148,'#ffffff'],[74,160,'#f4d0b0']]){p.rect(x,y,3,2,c);p.p(x+1,y+1,SAND[0])}
    /* a hollow in the rock that holds rain */
    rock(p,[[70,186],[74,176],[86,172],[100,173],[108,180],[106,188],[88,191]],4,.6);p.ell(89,180,11,3.6,'#35506c');p.ell(90,180.5,10,2.8,'#58b0d0');p.rect(84,179,6,1,'#c4f0f4');
    shade(p,44,209,24,3);shade(p,14,220,22,3);
    if(s.over!=='raft')raft(p,Math.min(4,s.b.raft),0);shelter(p,s.b.shelter,s.has.tarp);if(s.b.rack)rack(p);if(s.b.still)still(p,-128,-4);shade(p,218,216,15,3);sticks(p,218,213)},
  live(p,s,t,hour,sun){/* foam along the shore */const k=sin(t*.8)*2;daylight(s.wx,hour);for(let x=0;x<W;x++){const e=shoreC(x)+k+sin(x/11+t*.7)*1.3;p.p(x,e,'#ffffff');p.p(x,e+1,'#ffffff');if((x+Math.floor(e))&1)p.p(x,e-1,'#d4f0ec');if(x%3)p.p(x,e-5+sin(x/7-t)*1.2,'#b8e8e4')}
    if(s.over==='raft')afloat(p,150+(t*2)%60,118,t);
    /* whoever stands further up the beach goes behind the trees, the shelter and the raft */
    const a=ACTOR,far=!a.gone&&a.y<190,up=s.over!=='raft';if(far)who(p,s,t,hour);
    daylight(s.wx,hour);palm(p,46,208,s.title?112:88,s.title?20:14,1,t,1,s.title?36:30);palm(p,15,220,s.title?88:70,-7,2.4,t,1,s.title?33:28);
    if(far&&Math.abs(a.x-148)<48)shelter(p,s.b.shelter,s.has.tarp);
    if(up&&(s.b.raft>=5||far&&a.x>230))raft(p,s.b.raft,t);
    if(s.fire>0){const f=s.fire;smoke(p,218,206-f*4,f,t,s.wx==='storm'?-34:22);if(!far)who(p,s,t,hour);flames(p,218,212,f,t);const r=24+f*11,g=(hour===2?.62:s.wx==='storm'||s.wx==='rain'?.45:hour?.28:.14);p.glow(218-r,206-r*.7,218+r,206+r*.6,(x,y)=>{const u=(x-218)/r,v=(y-207)/(r*.62);return(1-Math.sqrt(u*u+v*v))*g*1.5*(y>150?1:0)})}
    else{if(far&&a.x>200&&a.x<236&&a.y>176)sticks(p,218,213);if(!far)who(p,s,t,hour)}
    /* on the way to the palms he passes behind the rack and the still */
    if(!a.gone&&a.x<125&&a.y<218&&up){daylight(s.wx,hour);if(s.b.rack)rack(p);if(s.b.still)still(p,-128,-4)}}},

palms:{key:()=>'',hz:74,sun:[60,34],
  base(p,s,hour){const top=x=>x<160?100-sin(x/160*PI/2)*12:88+(x-160)/160*16;
    p.each(0,76,W,30,(x,y)=>{const e=top(x)-5-noise(x/9,1,5)*9;return y>e&&y<top(x)+3?ramp(DEEP,2.2+(noise(x/3,y/3,7)-.5)*3-(y-e)*.05,x,y):null});
    sand(p,0,84,W,146,x=>top(x)+2,{fall:.002});
    /* grass comes and goes under the trees */
    p.each(0,96,W,134,(x,y)=>{const n=noise(x/24,y/9,12)*.75+noise(x/6,y/3,13)*.25;return y>top(x)+8&&n>.56?ramp(GREEN.slice(1),1.1+(n-.56)*6+(rnd(x,y)>.86?1:0),x,y):null});
    for(let i=0;i<46;i++){const x=rnd(i,1)*W,y=112+rnd(i,2)*112;if(y>top(x)+8)grass(p,x,y,5+y/40,[GREEN[1],GREEN[3],GREEN[4]],i)}
    for(const[x,y]of[[40,197],[96,215],[150,191],[212,217],[268,199],[304,222]])shade(p,x-7,y+1,18,3);
    for(const[x,y]of[[70,216],[128,208],[182,222],[240,212],[22,222]]){p.ell(x,y+4,6,1.5,'#9a6a50');p.ell(x,y,5,4,(a,b,u,v)=>ramp(['#54301f','#85502c','#bb7c40','#e6b06a'],1.5-v*1.3+u*.8,a,b));p.p(x+1,y-2,'#f8dca0');p.p(x-2,y,'#3a2018');p.p(x-2,y+2,'#3a2018')}},
  live(p,s,t,hour){daylight(s.wx,hour);palm(p,150,190,92,-8,3,t,1,26);palm(p,40,196,104,10,1,t,1,29);palm(p,268,198,108,8,5,t,1,29);who(p,s,t,hour);daylight(s.wx,hour);palm(p,96,214,136,-10,2,t,1,34);palm(p,212,216,142,12,4,t,1,34);palm(p,308,222,84,4,6,t,1,30)}},

jungle:{key:()=>'',hz:0,
  base(p,s,hour){daylight(s.wx,hour);
    /* depth: pale and misty at the back, dark in front */
    p.each(0,0,W,H,(x,y)=>ramp(['#1c4a44','#2c6a54','#4c9064','#86b87c','#c4dca0'],3.1-Math.abs(x-206)/70-y/120+(noise(x/12,y/16,2)-.5)*1.8,x,y));
    for(let i=0;i<9;i++){const x=12+i*37+rnd(i,3)*14,w=5+rnd(i,4)*5;p.each(Math.round(x),0,Math.round(w),190,(a,b)=>ramp(['#1e4844','#2f6250','#4a8060'],1+(a-x)/w*1.2+(noise(a/2,b/9,i)-.5),a,b))}
    /* shafts of light */
    if(s.wx==='clear'||s.wx==='hot')p.each(120,0,190,190,(x,y)=>{const k=(x+y*.42-210)/16,f=Math.abs(k-Math.round(k/2)*2);return f<.42&&k>-4&&k<6&&BAYER[(y&3)*4+(x&3)]<.34-y/760?'#e8f4b0':null});
    for(let i=0;i<22;i++)bush(p,rnd(i,5)*W,150+rnd(i,6)*26,24+rnd(i,7)*14,DEEP,i+40);
    /* the floor */
    p.each(0,168,W,62,(x,y)=>{const e=174+noise(x/15,2,4)*8;if(y<e)return;const n=noise(x/9,y/3,9);return n>.6?ramp(DEEP,2.4+n*1.6,x,y):ramp(['#241620','#3c2628','#5a3c30','#7c5a3c'],2.1-(y-e)*.018+(n-.5)*2.4,x,y)});
    /* the big trees, where the lines have them */
    for(const[x,w]of[[22,13],[70,10],[112,12],[176,11],[230,10],[286,14]]){const b=188+rnd(x,1)*10;p.each(x-20,0,42,Math.round(b)+6,(a,y)=>{const fl=y>b-16?(y-b+16)**2/26:0,u=(a-x-(x%3)*2*y/230)/(w/2+fl);if(Math.abs(u)>1)return;const n=noise(a/1.6,y/12,x);return n>.68&&u<.2&&y>40?ramp(DEEP,2.6+n*1.5,a,y):ramp(BARK,1.9+u*1.5+(n-.5)*1.8,a,y)})}
    /* a fallen trunk */
    p.ell(158,207,46,4,'#1e141c');p.poly([[118,192],[197,184],[197,201],[118,209]],(x,y)=>{const k=(y-(192-(x-118)*.1))/17;return k<.28&&noise(x/5,y/3,3)>.42?ramp(GREEN,2.6+rnd(x,y)*1.6,x,y):ramp(BARK,3.1-k*3+(noise(x/7,y/1.6,6)-.5)*1.6,x,y)});p.ell(197,192.5,4.5,8.5,(x,y,u,v)=>{const r=Math.sqrt(u*u+v*v);return r>.85?BARK[1]:Math.floor(r*5)%2?'#c89058':'#f0c48c'});
    for(const[x,y]of[[136,189],[142,187],[170,184]]){p.rect(x-1,y-4,2,4,'#f4e4d0');p.ell(x,y-5,3,1.8,'#f08058');p.p(x+1,y-6,'#ffd0a8')}},
  live(p,s,t,hour){daylight(s.wx,hour);
    for(const[x,y,l]of[[30,40,104],[112,20,128],[184,40,92],[282,30,118],[70,60,80]])for(let i=0;i<l;i++){const k=i/l,a=x+sin(k*5+x)*5*k+sin(t*.7+x)*3*k*k;p.rect(a,y+i,2,1,i%7<1?GREEN[4]:GREEN[2]);if(i%14===6)leaf(p,a+1,y+i,.7,8,2.2,[GREEN[1],GREEN[3],GREEN[4]]);if(i%14===13)leaf(p,a,y+i,2.4,8,2.2,[GREEN[1],GREEN[2],GREEN[3]])}
    who(p,s,t,hour);daylight(s.wx,hour);
    /* the roof of leaves, and ferns in front */
    for(let r=0;r<3;r++)for(let i=0;i<15;i++){const x=i*23+r*9-8+rnd(i,r)*8,a=PI*.5+(rnd(i,r,3)-.5)*1.9+sin(t*.6+i+r)*.03,y=-10+r*3;leaf(p,x,y,a,30-r*5+rnd(i,r,4)*16+(i%5===0?8:0),5.4-r*.7,[DEEP[r],DEEP[r+1],DEEP[r+2]])}
    for(const[x,y,r]of[[8,236,40],[58,240,30],[100,238,24],[150,240,26],[268,238,28],[314,238,42]])bush(p,x,y,r,GREEN,x,t)}},

stream:{key:()=>'',hz:70,sun:[268,26],
  base(p,s,hour){/* far peaks, then the cliff the water comes over */
    for(const[a,cs]of[[[[0,84],[0,62],[30,50],[60,40],[86,54],[110,46],[140,60],[200,58],[236,40],[262,30],[292,46],[320,44],[320,84]],['#5a7ca0','#7c9cb8','#a8c4d0']]])p.poly(a,(x,y)=>ramp(cs,1.2+(noise(x/9+y/12,y/7,4)-.5)*3,x,y));
    p.each(0,54,W,110,(x,y)=>{const e=x<118||x>198?66+noise(x/18,3,2)*16-(x<118?Math.max(0,(118-x))*.02:0):60+noise(x/9,1,3)*4;if(y<e)return;const n=noise(x/9,y/15,11),c=noise(x/4,y/26,12);return ramp(STONE,3.3-(y-e)*.014+(n-.5)*2.2+(c-.5)*2-(Math.abs(x-158)<46?.5:0),x,y)});
    for(let i=0;i<34;i++){const x=rnd(i,1)*W;if(Math.abs(x-158)<44)continue;const y=72+rnd(i,2)*78;bush(p,x,y+8,13+rnd(i,3)*9,DEEP,i)}
    for(const x of[104,112,206,214])bush(p,x,70,15,GREEN,x);
    /* the bank */
    p.each(0,146,W,84,(x,y)=>{const e=150+noise(x/14,4,6)*8;if(y<e)return;const n=noise(x/11,y/4,8);return ramp(GREEN.slice(1),1.7+(n-.5)*2.6-(y-e)*.008+(rnd(x,y)>.93?1:0),x,y)});
    const wet=(x,y)=>{const u=(x-160)/82,v=(y-178)/27;return u*u+v*v<1||(y>190&&Math.abs(x-(150-(y-190)*.5+sin(y/9)*5))<30+(y-190)*.3)};
    p.each(60,146,200,84,(x,y)=>wet(x,y)?null:wet(x+3,y)||wet(x-3,y)||wet(x,y-3)||wet(x,y+3)?ramp(['#5a4434','#8c6c4c','#c0a070'],1+noise(x/3,y/2,5)*1.4-.3,x,y):null);
    for(const[a,sd]of[[[[88,164],[96,152],[112,150],[120,160],[114,168],[96,170]],3],[[[196,160],[204,150],[222,150],[232,160],[226,170],[204,168]],5],[[[222,206],[230,196],[246,196],[252,208],[240,214],[226,213]],7],[[[70,196],[80,186],[94,188],[98,200],[84,206]],8]])rock(p,a,sd,.5,1);
    for(const[x,y,r]of[[24,176,30],[300,176,30],[292,222,34],[22,228,36],[276,162,20]])bush(p,x,y,r,GREEN,x);
    for(const[x,y]of[[270,218],[262,224],[52,216],[44,202]]){p.line(x,y,x,y-7,GREEN[2]);p.ell(x,y-8,2,2,'#f8a0b8');p.p(x,y-8,'#ffe070')}},
  live(p,s,t,hour){daylight(s.wx,hour);const WA=['#2a6c9c','#3a94c0','#6cc4dc','#b4ecf0','#ffffff'];
    /* the fall: streaks that run down */
    p.each(128,58,64,106,(x,y)=>{const k=(y-58)/106,cx=160,hw=24+k*5+noise(y/6,1,2)*3;if(Math.abs(x-cx)>hw)return;const v=noise(x/2.1,(y-t*62)/17,3),e=Math.abs(x-cx)/hw;if(e>.8&&v<.45)return;return ramp(WA,.7+v*3.6-(e>.7?.5:0)-k*.3,x,y)});
    const wet=(x,y)=>{const u=(x-160)/79,v=(y-178)/25;return u*u+v*v<1?1:(y>190&&Math.abs(x-(150-(y-190)*.5+sin(y/9)*5))<27+(y-190)*.3)?2:0};
    p.each(70,152,176,78,(x,y)=>{const q=wet(x,y);if(!q)return;const d=Math.hypot((x-160),(y-162)*2.7),r=sin(d/5-t*3)*clamp(1-d/95),w=sin(x/7+y*1.9+t*1.2+sin(y*.7)*2);return ramp(WA,q===2&&y>204?1.1+w*.6+(sin(x/3+y*.8-t*5)>.86?1.6:0):1.1+r*1.1+(w>.8?.9:0)+clamp(1-d/34)*3.2,x,y)});
    for(let i=0;i<30;i++){const q=(t*.7+rnd(i,2))%1,a=(rnd(i,3)-.5)*66;p.ell(160+a*(1+q*.3),163-q*13*(1-Math.abs(a)/60),2.2*(1-q)+.6,1.4*(1-q)+.5,q<.6?'#ffffff':'#d4f4f4')}
    const a=ACTOR,wade=(x,y)=>wet(x,y+7)||wet(x,y+9);who(p,s,t,hour,wade(a.x,a.y));
    if(!a.gone&&wade(a.x,a.y)){daylight(s.wx,hour);for(let i=-11;i<=11;i++)if(sin(i*1.3+t*9)>-.4)p.p(a.x+i,a.y+5+Math.abs(i)*.12,Math.abs(i)<8?'#ffffff':'#b4ecf0')}
    daylight(s.wx,hour);if(a.x>240)bush(p,292,222,34,GREEN,292);if(a.x<70)bush(p,22,228,36,GREEN,22)}},

rocks:{key:s=>s.haul.length,hz:84,sun:[56,32],
  base(p,s,hour){},
  live(p,s,t,hour){daylight(s.wx,hour);const st=s.wx==='storm';p.put(keep(`wreck${s.haul.length}${s.wx}${hour}`,q=>{wreck(q,s.haul.length)}),'#2a2038',130,10,310,110);
    /* white water on the reef */
    for(let i=0;i<(st?60:34);i++){const a=rnd(i,1)*166+140,q=(t*.45+rnd(i,2))%1,h=st?15:6;p.ell(a,97-sin(q*PI)*h*rnd(i,4),1+rnd(i,3)*2.4*(1-q*.5),1+rnd(i,5)*(1-q),q<.7?'#ffffff':'#c4e4ec')}
    p.put(keep(`shelf${s.wx}${hour}`,shelf),null,0,118);
    daylight(s.wx,hour);
    for(const[x,y,rx,ry]of POOLS){p.ell(x,y,rx,ry,(a,b,u,v)=>{const w=sin(a/5+b*2+t*1.1);return v<-.62?'#1c4c6c':ramp(['#2a78a0','#3ca4bc','#74d0cc','#d4f8f0'],1.1+v*.8+(w>.78?1.3:0)+(hour===2?-.2:0),a,b)});
      const q=(t*.22+x*.13)%1;if(rx>22&&t&&q<.5)p.ell(x-rx*.3,y,2+q*14,1+q*4,(a,b,u,v)=>u*u+v*v>.62?'#d4f8f0':null)}
    /* fish in the pools */
    for(const[x,y,k]of[[108,209,0],[250,201,2],[62,165,4]]){const a=x+sin(t*.5+k)*9,g=cos(t*.5+k)<0?-1:1;p.rect(a-2,y,5,2,'#f8a050');p.p(a-3*g,y-1,'#f8a050');p.p(a-3*g,y+2,'#f8a050');p.p(a+2*g,y,INK)}
    /* waves washing over the front of the shelf */
    for(let x=0;x<W;x++){const e=shelfTop(x)+2,k=sin(x/21-t*.9)*2+sin(x/6+t)*.8;p.p(x,e+k-2,'#ffffff');if(x&1)p.p(x,e+k-3,'#d4f0ec');p.p(x,e+k-1,'#e8f8f4')}
    who(p,s,t,hour)}},

hill:{key:s=>[s.b.beacon].join(),hz:112,sun:[250,36],
  base(p,s,hour){/* far below: surf, beach, treetops */
    p.each(0,130,W,100,(x,y)=>{const e=146+sin(x/46)*6+sin(x/17)*2;if(y<e-3)return;if(y<e)return'#ffffff';if(y<e+6)return ramp(SAND,2.6+rnd(x,y)*.8,x,y);const n=noise(x/5,y/3.4,3),c=noise(x/2,y/2,4);return ramp(DEEP,1.5+n*2.6+(c-.5)*1.2-(y-e)*.012,x,y)});
    for(let i=0;i<26;i++){const x=rnd(i,1)*W,y=158+rnd(i,2)*26;for(let k=0;k<7;k++){const a=-PI*k/6;p.line(x,y,x+cos(a)*6,y+sin(a)*3+2,k<3?GREEN[4]:GREEN[2])}}
    /* the top of the hill */
    const top=x=>158+((x-166)/166)**2*58+noise(x/9,1,8)*3;
    p.each(0,150,W,80,(x,y)=>{const e=top(x);if(y<e)return;const n=noise(x/15,y/5,9),g=noise(x/3,y/2,10);if(n>.66&&y>e+5)return ramp(['#8c6a48','#b8905c','#dcb87c'],1+(g-.5)*2,x,y);return ramp(GREEN.slice(1),2.5-(y-e)*.018+(n-.5)*1.8+(g-.5)*1.3+(x-166)*.003,x,y)});
    for(let i=0;i<52;i++){const x=rnd(i,4)*W,y=top(x)+4+rnd(i,5)*52;if(y<H)grass(p,x,y,5+rnd(i,6)*4,[GREEN[1],GREEN[3],GREEN[5]],i)}
    rock(p,[[40,214],[46,198],[62,192],[80,198],[86,212],[66,218]],6,.6);rock(p,[[256,216],[262,204],[276,200],[290,208],[292,218],[272,222]],9,.6);rock(p,[[84,218],[90,210],[102,210],[106,218]],2,.6);
    /* a look-out pole */
    shade(p,121,193,8,2);p.rect(119,150,3,43,BARK[2]);p.rect(121,150,1,43,BARK[4]);for(const[a,b]of[[-4,0],[0,2],[4,0]])p.ell(120+a,193+b,3,2,STONE[3]);
    if(s.b.beacon){shade(p,202,208,30,4);for(let k=0;k<5;k++){const w=46-k*5;for(let i=0;i<(k&1?3:1);i++)if(k&1)p.ell(190+i*11,203-k*7,4,3.6,(a,b,u,v)=>u*u+v*v>.55?BARK[1]:BARK[4]);else{p.rect(200-w/2,200-k*7,w,6,BARK[2]);p.rect(200-w/2,200-k*7,w,2,BARK[3]);p.rect(200-w/2,205-k*7,w,1,BARK[0])}}for(let i=0;i<9;i++)leaf(p,200+(i-4)*4.4,176+Math.abs(i-4)*2,-PI/2+(i-4)*.33,15,3,[GREEN[1],GREEN[3],GREEN[4]])}},
  live(p,s,t,hour){daylight(s.wx,hour);/* the pennant */const w=s.wx==='storm'?2:1;for(let i=0;i<22;i++){const y=152+sin(i/3.4-t*2.4*w)*1.6*(i/22),h=10*(1-i/23);for(let j=0;j<h;j++)p.p(122+i,y+j+i*.22,j<2?'#ffffff':j>h-2?'#c8b4b8':'#f4e8e0')}
    if(s.b.beacon&&s.fire>0){smoke(p,200,158,2,t,22);flames(p,200,170,2,t)}
    who(p,s,t,hour)}},

cave:{key:()=>'',hz:132,sun:[190,86],
  live(p,s,t,hour){const M=keep('mouth',q=>{q.each(0,0,W,H,(x,y)=>mouth(x,y)?'#ffffff':null)}),wall=keep(`cave${s.wx}${hour}`,q=>cave(q,s,hour));
    /* outside: the far trees, then rain, then the rock in front of it all */
    daylight(s.wx,hour);p.each(50,142,220,88,(x,y)=>{const e=150+sin(x/30)*3;if(y<e)return;if(y<e+2)return'#ffffff';return ramp(SAND,2.6-(y-e)*.02+(noise(x/9,y/3,2)-.5)*1.4,x,y)});
    const a=ACTOR,out=a.y<198;if(out)who(p,s,t,hour);daylight(s.wx,hour);palm(p,98,178,54,8,2,t,1,24);palm(p,236,182,62,-10,4,t,1,25);bush(p,78,196,26,GREEN,3,t);bush(p,252,200,28,GREEN,5,t);
    rain(p,s,t,(x,y)=>M.d[Math.round(y)*W+Math.round(x)]);
    p.put(wall);
    /* bats: two asleep, one that shifts about */
    plain();for(const[x,y]of[[108,36],[226,40]]){p.poly([[x-4,y],[x+5,y],[x+4,y+7],[x+1,y+11],[x-2,y+7]],'#6a4a68');p.rect(x,y,1,9,'#4a3450');p.rect(x-1,y+9,3,2,'#8c6488')}
    {const x=40+sin(t*.5)*16,y=64+cos(t*.8)*6,f=t&&Math.floor(t*4)%2?-3:2;p.rect(x-1,y-1,3,4,'#6a4a68');p.line(x-1,y,x-7,y+f,'#6a4a68',2);p.line(x+1,y,x+7,y+f,'#6a4a68',2)}
if(!out&&!a.gone){grade('inside',[.82,.78,.9],.1);man(p,a.x,a.y,a.pose,t,a.flip,a.go,false,a.face)}plain()}}
};
/* ---------- where things are done, and the ways between ----------
   Spots are where the hips go. An action without a spot of its own is done at 'stand'. L and R lead off the picture.
   ways: pairs of spots with clear ground between them. left: spots where the figure looks left. */
const ROAM={
  camp:{at:{stand:[190,204],fire:[196,207],build:[236,204],behind:[217,177],mid:[198,168],wood:[32,213],grove:[62,201],gap:[62,163],fish:[254,124],top:[150,148],water:[113,178],rest:[147,210],hut:[191,205],yard:[117,188],L:[-18,160],R:[338,166]},left:['water','hut','yard','wood'],
    ways:'stand-fire stand-behind fire-behind behind-build stand-mid fire-mid mid-fish mid-top top-water top-L mid-R fish-R stand-rest fire-rest stand-hut water-yard wood-grove grove-yard grove-rest grove-gap gap-L gap-top'},
  palms:{at:{L:[-18,209],wood:[124,209],stand:[178,208],forage:[246,208],R:[338,209]},left:['wood'],ways:'L-wood wood-stand stand-forage forage-R'},
  jungle:{at:{L:[-18,209],water:[92,209],wood:[168,210],stand:[222,206],forage:[262,207],R:[338,208]},left:['water'],ways:'L-water water-wood wood-stand stand-forage forage-R'},
  stream:{at:{L:[-18,208],ford:[92,212],bank:[206,213],water:[256,194],stand:[276,199],R:[338,203]},left:['water'],ways:'L-ford ford-bank bank-water bank-stand water-stand stand-R'},
  rocks:{at:{L:[-18,176],west:[146,177],stand:[170,187],fish:[196,188],east:[208,174],R:[338,174]},left:[],ways:'L-west west-stand stand-fish stand-east fish-east east-R'},
  hill:{at:{L:[-18,230],low:[72,216],stand:[150,202],build:[168,204],front:[196,211],east:[250,215],R:[338,232]},left:[],ways:'L-low low-stand stand-build build-front front-east east-R'},
  cave:{at:{L:[40,176],R:[292,176],door:[165,188],stand:[160,206],rest:[46,204]},left:[],ways:'L-door R-door door-stand stand-rest'}};
const DOES=['wood','fish','water','fire','rest','build','forage'],spotOf=s=>s.over==='raft'?'build':s.over==='ship'?'stand':s.pose==='build'&&s.at==='camp'?s.site||(s.b.raft||!s.b.shelter?'build':'hut'):DOES.includes(s.pose)&&ROAM[s.at].at[s.pose]?s.pose:'stand';
const poseOf=s=>s.title||s.over==='ship'?'wave':DOES.includes(s.pose)?s.pose:s.at==='hill'?'look':'stand';
/* standing, he looks at the player; at the sea or a ship, he is seen from behind; the rest is done side on */
const faceOf=s=>{const q=poseOf(s);return q==='stand'||q==='wave'&&s.title?'front':q==='look'||q==='wave'||q==='fish'&&s.at==='camp'?'back':''};
/* the figure as it is once every move is over */
const placed=s=>{const M=ROAM[s.at]||ROAM.camp,k=spotOf(s),q=s.title?[188,203]:M.at[k];return{x:q[0],y:q[1],flip:M.left.includes(k),pose:poseOf(s),face:faceOf(s),near:[k],gone:s.over==='raft'}};
/* the shortest way from where the figure is (near: the one or two spots it is at or between) to another spot */
function route(at,a,to){const M=ROAM[at],w=M.ways.split(' ').map(x=>x.split('-')),D={},from={},open=new Set(Object.keys(M.at)),len=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
  for(const k of open)D[k]=a.near.includes(k)?len([a.x,a.y],M.at[k]):1e9;
  while(open.size){let b=null;for(const k of open)if(b===null||D[k]<D[b])b=k;open.delete(b);if(b===to)break;for(const[p,q]of w){const o=p===b?q:q===b?p:null;if(o&&D[b]+len(M.at[b],M.at[o])<D[o]){D[o]=D[b]+len(M.at[b],M.at[o]);from[o]=b}}}
  const ks=[to];while(from[ks[0]])ks.unshift(from[ks[0]]);return{keys:ks,pts:[[a.x,a.y]].concat(ks.map(k=>M.at[k]))}}
let ACTOR={x:0,y:0,gone:true};
function who(p,s,t,hour,wade){const a=ACTOR;if(a.gone)return;daylight(s.wx,hour);GR=GRADES[s.wx+hour];
  /* kept a little brighter than the ground, so the figure is easy to find in any weather */
  grade('man'+s.wx+hour,GR.m.map(v=>Math.min(1.05,v*.5+.5)),GR.grey*.4);man(p,a.x,a.y,a.pose,t,a.flip,a.go,wade,a.face);daylight(s.wx,hour)}

/* the tide rocks */
const shelfTop=x=>132+sin(x/23)*6+sin(x/9+1)*3-noise(x/14,2,3)*8,POOLS=[[64,166,25,7],[158,158,28,7],[262,164,24,7],[110,210,36,10],[246,201,36,10]];
function shelf(p){daylight.apply(null,LAST);p.each(0,118,W,112,(x,y)=>{const e=shelfTop(x);if(y<e)return;const n=noise(x/11,y/6,4),c=noise(x/26+y/40,y/9,7),d=(y-e)/100;let v=3.3-d*.8+(c-.5)*2.8+(n-.5)*1.4;const k=Math.floor((y-e)/22+c);if(((y-e)/22+c)%1<.1)v-=1.4;return n>.7&&c>.5?ramp(['#2c4a3c','#4c7a4c','#84a860'],v-1.2,x,y):ramp(STONE,v,x,y)});
  for(const[x,y,rx,ry]of POOLS){p.ell(x,y+1,rx+3,ry+3,(a,b,u,v)=>v>.3?STONE[4]:STONE[1])}
  for(const[x,y,c]of[[136,178,'#f07060'],[178,221,'#f8a050'],[30,196,'#f07060'],[290,188,'#c870a0']])for(let k=0;k<5;k++){const a=k*PI*.4-.3;p.line(x,y,x+cos(a)*5,y+sin(a)*3.4,c,2);p.p(x,y,'#ffe0c0')}
  for(const[x,y]of[[20,150],[186,150],[300,150],[150,196]])for(let i=0;i<6;i++){const a=x+rnd(i,x)*16,b=y+rnd(i,y)*7;p.ell(a,b,2,1.6,STONE[1]);p.p(a,b-1,STONE[5])}
  p.spr(168,166,['r...r.r...r','rr.r...r.rr','.rrrrrrrrr.','..rRRrrrr..','.r.rrrrr.r.','r..r...r..r'],{r:'#e05048',R:'#ffa080'})}
/* the wreck. n: hauls left in her. Each one you take leaves less: crates, sail, then the masts */
function wreck(p,n){daylight.apply(null,LAST);const A=n?BARK:STONE.map((c,i)=>STONE[Math.max(0,i-1)]);
  rock(p,[[140,98],[150,88],[166,84],[184,90],[190,98]],3,.2);rock(p,[[252,98],[262,86],[282,84],[296,92],[304,98]],8,.2);
  /* masts lean with the hull */
  if(n>0){p.line(212,70,203,16,BARK[1],4);p.line(213,70,204,16,BARK[3]);p.line(192,32,220,27,BARK[2],2)}
  if(n>1){p.line(240,66,236,30,BARK[1],3);p.line(241,66,237,30,BARK[3])}
  if(n>2){p.poly([[194,33],[219,29],[222,52],[215,48],[210,56],[204,50],[197,55]],(x,y)=>ramp(['#a89ca0','#d8ccc0','#fff6e4'],1.4+sin(x/3+y/7)*.8,x,y));p.line(206,24,240,62,'#8c7c70')}
  if(n>3)p.line(186,64,164,46,BARK[2],3);
  /* hull, heeled over, with a hole in her side */
  p.poly([[178,62],[190,67],[250,62],[274,52],[268,76],[256,98],[196,100],[182,84]],(x,y)=>{const r=(y-62+(x-178)*.08)/6.2,k=r%1;return ramp(A,2.7-r*.34+(k<.18?-1.3:0)+(noise(x/8,y/2,5)-.5)*1.3+(x-226)*.006,x,y)});
  p.line(178,62,190,67,A[4],2);p.line(190,67,250,62,A[4],2);p.line(250,62,274,52,A[4],2);
  p.poly([[206,76],[216,72],[232,75],[236,88],[224,94],[210,90]],'#1c1024');for(const x of[213,221,229])p.line(x,73,x-1,92,A[2],2);
  /* what is still worth the swim: one thing in sight for every haul */
  for(let i=0;i<n;i++){const x=[222,246,196,234][i],y=[56,53,58,55][i];if(i&1){p.rect(x,y,8,9,'#a8683c');p.rect(x,y,8,2,'#f0c080');p.rect(x,y+3,8,1,'#4a2a2c');p.rect(x,y+6,8,1,'#4a2a2c');p.rect(x+6,y+2,2,7,'#d89450')}else{p.rect(x,y,10,9,'#d89450');p.rect(x,y,10,1,'#ffe0a8');p.rect(x,y,1,9,'#ffe0a8');p.line(x+1,y+8,x+8,y+1,'#85502c');p.rect(x+9,y,1,9,'#85502c')}}}
/* the cave, seen from inside */
const mouth=(x,y)=>{const k=clamp((230-y)/180),hw=(96-k*10)*Math.sqrt(Math.max(0,1-Math.pow(clamp((168-y)/118),2.3))),c=165+noise(y/13,2,5)*6-3;return y>50&&Math.abs(x-c)<hw+noise(y/5,x<c?1:9,6)*5-2&&y<204-noise(x/11,3,7)*6};
function cave(p,s,hour){daylight.apply(null,LAST);const g=GR.m;grade('cave'+s.wx+hour,[g[0]*.86,g[1]*.84,g[2]*.98],GR.grey);const C=['#0e0c1a','#1c182c','#302a42','#4a4058','#6c5e70','#988898','#d0c0b8'];
  p.each(0,0,W,H,(x,y)=>{if(mouth(x,y))return;const dx=Math.max(0,Math.abs(x-165)-86),n=noise(x/15,y/11,3),c=noise(x/5,y/5,4),rim=mouth(x+(x<165?4:-4),y)||mouth(x,y+4)||mouth(x,y-3);
    if(y>196){const d=Math.abs(x-165)/150;return ramp(C,4.5-d*3.2-(y-196)*.03+(n-.5)*1.5+(c-.5)*.9,x,y)}
    return ramp(C,(rim?4.3:2.5)-dx*.016-(y<50?(50-y)*.014:0)+(n-.5)*2.2+(c-.5)*1.2,x,y)});
  for(const[x,l]of[[16,26],[34,46],[58,66],[84,30],[262,34],[284,58],[304,34],[128,20],[206,22]])for(let j=0;j<l;j++){const w=Math.max(.5,(1-j/l)*(5+l*.06));for(let i=-w;i<=w;i++)p.p(x+i,j,ramp(C,2.6+i/w*1.5+(noise(x+i,j/5,6)-.5)-(j<8?1:0),Math.round(x+i),j))}
  for(const[x,h]of[[18,26],[300,34],[282,18]])for(let j=0;j<h;j++){const w=(j/h)*7+1;for(let i=-w;i<=w;i++)p.p(x+i,206-h+j,ramp(C,2.8+i/w*1.4,Math.round(x+i),j))}
  /* a bed of palm leaves */
  p.ell(46,217,32,5,C[0]);for(let i=0;i<22;i++)leaf(p,16+rnd(i,2)*44,211+rnd(i,3)*6,(rnd(i,4)-.5)*.6+(i&1?0:PI),20,2.4,[GREEN[1],i%3?GREEN[3]:TH[2],i%3?GREEN[4]:TH[3]])}

/* ---------- putting a picture together ---------- */
const KEPT=new Map();let LAST=['clear',0];
function keep(key,f){let s=KEPT.get(key);if(s){KEPT.delete(key);KEPT.set(key,s);return s}s=new Pic();const g=GR;f(s);GR=g;KEPT.set(key,s);if(KEPT.size>24)KEPT.delete(KEPT.keys().next().value);return s}
/* actor: where the figure is just now; left out, it is where the state puts it */
function paint(s,t=0,actor){
  ACTOR=actor||placed(s);
  const P=PLACE[s.at]||PLACE.camp,hour=hourOf(s),wx=s.wx||'clear',out=new Pic();LAST=[wx,hour];let sun=null;
  if(P.hz){const z=keep(`sky${s.at}${wx}${hour}${s.title?1:0}`,q=>{q.sun=sky(q,s,P.hz,P.sun[0],P.sun[1],hour)});out.d.set(z.d);sun=z.sun;moods(out,s,t,P.hz,hour,sun);
    const y1={camp:140,palms:112,stream:0,rocks:150,hill:158,cave:158}[s.at]||140;if(s.at!=='stream')sea(out,s,t,P.hz,y1,hour,sun);
    /* ships stand on the horizon, behind the land. On the hill a small one shows a day ahead */
    if(s.at==='camp'||s.at==='hill'){const h=s.at==='hill';if(s.title)ship(out,106+(t*1.5)%70,P.hz+2,.95,hour);else if(s.over==='ship')ship(out,150,P.hz+14,1.7,hour);else if(s.ship)ship(out,h?64+(t*2)%190:70+(t*2.4)%110,P.hz+(h?2:1),h?1.15:.9,hour);else if(h&&s.tom===1)ship(out,30,P.hz+1,.5,hour)}}
  if(P.base){daylight(wx,hour);out.put(keep(`${s.at}|${wx}|${hour}|${P.key(s)}`,q=>{daylight(wx,hour);P.base(q,s,hour)}))}
  P.live(out,s,t,hour,sun);if(s.at!=='cave')rain(out,s,t);plain();return out.d}

/* ---------- moving from one state to the next ----------
   The game changes at once; the picture catches up. A stage is given the state of the game every frame, notices what has changed, and
   walks the figure there and fades in the rest. A new change while it is still busy is taken up from where the figure is.
   frame(s, t, id, dir)  id: changes when another game is loaded; dir(from, to): 1 if that place lies to the right, -1 to the left. */
const mixed=(a,b,k)=>{const n=Math.round(k*256),m=256-n,o=new Uint32Array(a.length);for(let i=0;i<a.length;i++){const x=a[i],y=b[i];o[i]=x===y?x:(255<<24|((x>>>16&255)*m+(y>>>16&255)*n>>8)<<16|((x>>>8&255)*m+(y>>>8&255)*n>>8)<<8|((x&255)*m+(y&255)*n>>8))>>>0}return o};
const dusky=(d,k)=>{const r=Math.round(256*k),g=Math.round(256*Math.min(1,k*1.06)),b=Math.round(256*Math.min(1,k*1.5));for(let i=0;i<d.length;i++){const x=d[i];d[i]=(255<<24|((x>>>16&255)*b>>8)<<16|((x>>>8&255)*g>>8)<<8|(x&255)*r>>8)>>>0}return d};
const ease=k=>{k=clamp(k);return k*k*(3-2*k)};
const look=s=>({at:s.at,wx:s.wx||'clear',acts:[5,2,0][hourOf(s)],fire:s.fire,ship:s.ship?1:0,tom:s.tom===1?1:0,b:Object.assign({},s.b),has:{tarp:s.has.tarp?1:0},haul:(s.haul||[]).slice(),over:s.over||null,pose:s.pose,title:!!s.title});
/* a night: down, dark, and up again into the morning, in seconds */
const DOWN=.6,DARK=.35,UP=.7;
class Stage{
  constructor(){this.now=-9}
  /* no way there: simply be at s */
  set(s,id){this.id=id;this.key=JSON.stringify(look(s))+s.day;this.day=s.day;this.v=this.n=look(s);this.a=placed(this.v);this.todo=[];this.fade=this.night=this.dusk=null;this.out=false}
  get busy(){return!!(this.todo.length||this.fade||this.night)}
  frame(s,t,id,dir){
    if(t<this.now||t-this.now>.7||this.id===undefined)this.set(s,id);
    const dt=t-this.now;this.now=t;const key=JSON.stringify(look(s))+s.day;
    if(key!==this.key||id!==this.id)this.change(s,t,id,dir);
    this.run(t,Math.min(dt,.1));
    let d;const f=this.fade;
    if(f){const k=(t-f.t0)/f.d;if(k>=1)this.fade=null;else d=mixed(paint(f.from,t,f.a||this.a),paint(this.v,t,this.a),ease(k))}
    if(!d)d=paint(this.v,t,this.a);
    if(this.night){const p=t-this.night,k=p<DOWN?1-.8*ease(p/DOWN):p<DOWN+DARK?.2:.2+.8*ease((p-DOWN-DARK)/UP);if(p>=DOWN+DARK+UP)this.night=null;else dusky(d,k)}
    return d}
  show(v,t,d,a){this.fade={from:this.v,t0:t,d,a};this.v=v}
  change(s,t,id,dir){const n=look(s),was=this.n,same=id===this.id,slept=s.day!==this.day;
    /* building: at the thing that is being built */
    if(n.pose==='build'&&n.at==='camp'&&was.at==='camp')n.site=n.b.shelter>was.b.shelter?'hut':n.b.rack>was.b.rack||n.b.still>was.b.still?'yard':n.b.raft>was.b.raft?'build':was.pose==='build'?was.site:undefined;
   this.key=JSON.stringify(look(s))+s.day;this.n=n;this.id=id;this.day=s.day;
    if(!same||n.title!==was.title){const a=Object.assign({},this.a);this.todo=[];this.night=this.dusk=null;this.out=false;this.show(n,t,.45,a);this.a=placed(n);return}
    if(n.at!==was.at){const side=(dir?dir(was.at,n.at):1)>0?1:-1;if(this.night)this.wake(t);
      const leave=this.out||this.v.at!==was.at?[]:this.walk(side>0?'R':'L',true);
      this.out=true;this.todo=leave.concat({f:T=>{const a=Object.assign({},this.a);this.out=false;this.show(n,T,.28,a);const k=side>0?'L':'R',q=ROAM[n.at].at[k];this.a={x:q[0],y:q[1],flip:side<0,pose:'stand',face:'',near:[k]};this.todo=this.walk(spotOf(this.n),true).concat(this.act(this.n))}});return}
    if(slept){/* the figure lies down in the dark and is up again in the morning */
      if(this.night&&t-this.night<DOWN)return;
      this.night=this.night?t-DOWN*(1-clamp((t-this.night-DOWN-DARK)/UP)):t;
      this.dusk=()=>{this.v=this.n;this.fade=null;this.out=false;this.bed();this.todo=[{d:DARK+.3},{pose:'sit',d:.35}].concat({f:()=>{this.todo=this.walk(spotOf(this.n)).concat(this.act(this.n))}})};return}
    if(this.night)this.wake(t);
    if(this.out){this.todo=this.todo.slice(-1);return}   /* still leaving the last place: skip to the arrival, and take up the new action there */
    this.todo=this.walk(spotOf(n),n.at!==this.v.at).concat(this.act(n))}
  /* a tap in the night: it is morning at once, without a jump in the light */
  wake(t){const p=t-this.night;this.dusk=null;if(p<DOWN){this.v=Object.assign({},this.n,{at:this.v.at});this.bed();this.a.pose='sit';this.night=t-DOWN-DARK-UP*(1-p/DOWN)}else if(p<DOWN+DARK)this.night=t-DOWN-DARK;this.todo=[]}
  bed(){const M=ROAM[this.v.at].at,k=M.rest?'rest':'stand';this.a={x:M[k][0],y:M[k][1],flip:false,pose:'rest',face:'',near:[k],gone:this.v.over==='raft'}}
  walk(to,far){const a=this.a,R=route(this.v.at,a,to),seg=[];let len=0;for(let i=1;i<R.pts.length;i++){const l=Math.hypot(R.pts[i][0]-R.pts[i-1][0],R.pts[i][1]-R.pts[i-1][1]);seg.push(l);len+=l}
    if(len<2)return[{f:()=>{const q=ROAM[this.v.at].at[to];this.a=Object.assign({},this.a,{x:q[0],y:q[1],near:[to]})}}];/* an easy walk: about 60 to 100 of the picture's 320 a second in a place, a little brisker when leaving or arriving */
    const v=far?clamp(len/1.7,85,118):clamp(len/1.1,58,100);
    return(a.pose==='rest'||a.pose==='sit'?[{pose:'sit',d:.18}]:[]).concat({R,seg,len,v,go:{ph:a.go&&a.go.ph||0,stride:clamp(v*.15,10.5,16)},d0:0})}
  /* what is done on arrival: take up the pose, then let what it made appear */
  act(n){const p=poseOf(n),o=[];if(p==='rest')o.push({pose:'sit',d:.25});o.push({pose:p,d:p==='build'?.35:0,turn:spotOf(n)});o.push({f:T=>{const m=this.n,bare=v=>JSON.stringify(Object.assign({},v,{pose:0,site:0}));if(bare(m)!==bare(this.v))this.show(m,T,m.over?.9:.5,m.over==='raft'?Object.assign({},this.a):null);else this.v=m;if(m.over==='raft')this.a=Object.assign({},this.a,{gone:true})}});return o}
  run(t,dt){if(this.dusk&&t-this.night>=DOWN){const f=this.dusk;this.dusk=null;f()}
    for(let n=0;n<12&&this.todo.length;n++){const q=this.todo[0];
      if(q.f){this.todo.shift();q.f(t);continue}
      if(q.R){const a=this.a;q.d0+=q.v*dt;dt=0;let d=Math.min(q.d0,q.len),i=0;while(i<q.seg.length-1&&d>q.seg[i]){d-=q.seg[i];i++}
        const A=q.R.pts[i],B=q.R.pts[i+1],k=q.seg[i]?d/q.seg[i]:1,l=q.seg[i]||1,ux=(B[0]-A[0])/l,uy=(B[1]-A[1])/l,steep=Math.abs(uy)>Math.abs(ux)*1.1,g=q.go;
        /* up the picture is seen from behind, down from the front, and across from the side. A few paces are too short to turn for */
        if(l>9||!g.set){g.set=1;g.face=steep?uy<0?'back':'front':'';if(Math.abs(ux)>.1)g.flip=ux<0;g.step=g.stride*(steep?.66:1)}else if(!g.face&&Math.abs(ux)>.5)g.flip=ux<0;
        g.ux=ux;g.uy=uy;g.ph+=(Math.min(q.d0,q.len)-(q.dl||0))/g.step;q.dl=Math.min(q.d0,q.len);
        this.a={x:mix(A[0],B[0],k),y:mix(A[1],B[1],k),flip:!!g.flip,face:g.face,pose:'walk',go:g,near:i?[q.R.keys[i-1],q.R.keys[i]]:a.near};
        if(q.d0<q.len)return;const E=q.R.pts[q.R.pts.length-1];this.a.x=E[0];this.a.y=E[1];this.a.near=[q.R.keys[q.R.keys.length-1]];this.a.pose='stand';this.a.face=this.a.face||'front';this.a.go=null;this.todo.shift();continue}
      if(q.pose){this.a=Object.assign({},this.a,{pose:q.pose,go:null,face:q.turn?faceOf(this.n):''});if(q.turn)this.a.flip=ROAM[this.v.at].left.includes(q.turn)}
      if(q.t0===undefined)q.t0=t;if(t-q.t0<q.d)return;this.todo.shift()}}
}

/* ---------- the island from above ----------
   pos: where the game puts each place. An unknown place is under cloud. Names and numbers are written by the game. */
const COAST=(()=>{const B=[[40,214],[-20,150,10,40,110,26],[190,6,320,30,300,130],[296,190,250,232,160,230],[110,232,70,232,40,214]],o=[];let a=B[0];for(const b of B.slice(1)){for(let i=0;i<24;i++){const k=i/24,m=1-k;o.push([m*m*m*a[0]+3*m*m*k*b[0]+3*m*k*k*b[2]+k*k*k*b[4],m*m*m*a[1]+3*m*m*k*b[1]+3*m*k*k*b[3]+k*k*k*b[5]])}a=[b[4],b[5]]}return o})();
const MH=240,ICON={
  camp(p,x,y){p.poly([[x-13,y+9],[x,y-10],[x+13,y+9]],(a,b)=>ramp(TH,a<x?1.6+(b%4<1?-1:0):3+(b%4<1?-1:0),a,b));p.poly([[x-4,y+9],[x,y-1],[x+5,y+9]],'#2a1620')},
  palms(p,x,y){for(const[a,b,h]of[[-9,8,13],[8,9,15],[0,11,20]])palm(p,x+a,y+b,h,2,a,0,0,10)},
  jungle(p,x,y){for(let i=0;i<9;i++){const a=x+(i%3-1)*9+(i%2)*3,b=y-4+Math.floor(i/3)*7;p.ell(a,b,7,6,(i_,j,u,v)=>ramp(DEEP.slice(1),2-v*1.6+u*.6,i_,j))}},
  stream(p,x,y){rock(p,[[x-14,y+6],[x-10,y-9],[x+10,y-10],[x+14,y+6]],3,.3);p.rect(x-4,y-9,8,16,'#6cc4dc');p.rect(x-2,y-9,2,16,'#ffffff');p.rect(x+2,y-7,1,13,'#b4ecf0');p.ell(x,y+8,13,4,'#3a94c0');p.ell(x,y+7,7,2,'#d4f4f4')},
  rocks(p,x,y){p.ell(x,y+7,16,5,'#4fa6dc');for(const[a,b,w]of[[-8,2,8],[8,3,7],[0,-3,9]])rock(p,[[x+a-w,y+b+6],[x+a-w*.7,y+b-3],[x+a,y+b-8],[x+a+w*.8,y+b-2],[x+a+w,y+b+6]],a+9,.5);for(let i=-14;i<14;i+=3)p.rect(x+i,y+9+(i&1),2,1,'#ffffff')},
  hill(p,x,y){p.poly([[x-17,y+10],[x-8,y-5],[x,y-11],[x+8,y-5],[x+17,y+10]],(a,b)=>ramp(GREEN.slice(1),2.6+(a-x)*.06-(b-y)*.07+(noise(a/3,b/3,2)-.5)*2,a,b));p.rect(x,y-20,1,10,'#54303a');p.poly([[x+1,y-20],[x+8,y-17],[x+1,y-14]],'#ffffff')},
  cave(p,x,y){rock(p,[[x-16,y+9],[x-12,y-6],[x-2,y-12],[x+10,y-8],[x+16,y+9]],5,.3);p.ell(x,y+5,7,8,(a,b)=>b<y+10?'#120c1c':null);p.p(x-2,y+3,'#ffd070');p.p(x+1,y+3,'#ffd070')}};
function map(s,pos){plain();const p=new Pic(W,MH),q=new Pic(W,MH);q.poly(COAST,'#ffffff');const land=(x,y)=>x>=0&&y>=0&&x<W&&y<MH&&q.d[Math.round(y)*W+Math.round(x)];
  p.each(0,0,W,MH,(x,y)=>ramp(SEA[0].slice(1),1+noise(x/34,y/26,3)*1.6-(sin(x/5+sin(y/3)*2)>.93&&rnd(x>>3,y)>.5?1.4:0),x,y));
  const D=new Float32Array(W*MH);for(let y=0;y<MH;y++)for(let x=0;x<W;x++){let d=99;for(const[a,b]of COAST){const m=(a-x)**2+(b-y)**2;if(m<d*d)d=Math.sqrt(m)}D[y*W+x]=land(x,y)?d:-d}
  p.each(0,0,W,MH,(x,y)=>{const d=D[y*W+x]+(noise(x/8,y/8,5)-.5)*5;if(d<-9)return;if(d<-2)return ramp(['#3cb0bc','#7cd6c4'],(d+9)/7,x,y);if(d<1)return'#ffffff';if(d<13)return ramp(SAND,2.2+(noise(x/5,y/4,6)-.5)*2+(rnd(x,y)>.96?1:0),x,y);const n=noise(x/16,y/13,7),c=noise(x/4,y/3.4,8);return ramp(GREEN.slice(1),.9+n*2.2+(c-.5)*1.7-(d<17?.8:0),x,y)});
  for(let i=0;i<150;i++){const x=rnd(i,1)*W,y=rnd(i,2)*MH,o=Math.round(y)*W+Math.round(x);if(D[o]>20&&rnd(i,3)>.3){p.ell(x,y+2,4,2,GREEN[0]);p.ell(x,y,3.4,3,(a,b,u,v)=>ramp(GREEN.slice(1),1.8-v*1.5+u*.5,a,b))}}
  /* trails: sand where you have walked, dashes where a way leads on */
  for(const k in s.par){if(!s.found[s.par[k]])continue;const a=pos[s.par[k]],b=pos[k],n=Math.hypot(b[0]-a[0],b[1]-a[1]),m=s.found[k];for(let i=0;i<=n;i++){if(!m&&i%9>4)continue;const x=mix(a[0],b[0],i/n)+sin(i/n*PI*2)*3,y=mix(a[1],b[1],i/n);p.rect(x-2,y-1,5,4,'#3c2a30')}for(let i=0;i<=n;i++){if(!m&&i%9>4)continue;const x=mix(a[0],b[0],i/n)+sin(i/n*PI*2)*3,y=mix(a[1],b[1],i/n);p.rect(x-1,y,3,2,m?'#ffe4a0':'#c8b8d8')}}
  for(const k in pos){const[x,y]=pos[k];if(s.found[k]){const o=new Pic(W,MH);ICON[k](o,x,y);p.put(o,'#1a1020',x-26,y-32,x+26,y+18)}else if(s.found[s.par[k]]){p.ell(x,y+2,17,9,'#8c84a8');for(const[a,b,r]of[[-9,1,8],[9,1,8],[0,-3,10]])p.ell(x+a,y+b,r,r*.75,(i,j,u,v)=>v<-.1?'#e4def4':'#b8b0d0')}}
  return p.d}

/* ---------- the home page's clip: a recorded game ----------
   CLIP holds states saved from a real run of the game, in the order they were played. The figure walks from one to the next, as in the game. d: which way (1 right, -1 left) */
const CLIP=[
  {"at":"camp","wx":"clear","acts":7,"fire":0,"tom":-1,"b":{"shelter":0,"raft":0,"rack":0,"still":0,"beacon":0},"has":{"flint":1},"pose":"stand","haul":["rope","knife","pot","tarp"],"day":1,"n":"BEACH CAMP"},
  {"at":"stream","wx":"clear","acts":5,"fire":0,"tom":-1,"b":{"shelter":0,"raft":0,"rack":0,"still":0,"beacon":0},"has":{"flint":1},"pose":"water","haul":["rope","knife","pot","tarp"],"day":2,"n":"STREAM","d":-1},
  {"at":"cave","wx":"storm","acts":0,"fire":0,"tom":-1,"b":{"shelter":0,"raft":0,"rack":0,"still":0,"beacon":0},"has":{"flint":1},"pose":"rest","haul":["rope","knife","pot","tarp"],"day":8,"n":"CAVE","d":1},
  {"at":"rocks","wx":"clear","acts":3,"fire":0,"tom":-1,"b":{"shelter":0,"raft":0,"rack":0,"still":0,"beacon":0},"has":{"flint":1},"pose":"fish","haul":["knife","pot","tarp"],"day":10,"n":"TIDE ROCKS","d":-1},
  {"at":"jungle","wx":"clear","acts":5,"fire":0,"tom":-1,"b":{"shelter":0,"raft":0,"rack":0,"still":0,"beacon":0},"has":{"flint":1,"knife":1,"pot":1,"tarp":1},"pose":"wood","haul":[],"day":13,"n":"JUNGLE","d":1},
  {"at":"camp","wx":"clear","acts":1,"fire":2,"tom":-1,"b":{"shelter":2,"raft":0,"rack":0,"still":0,"beacon":0},"has":{"flint":1,"knife":1,"pot":1,"tarp":1},"pose":"build","haul":[],"day":13,"n":"BEACH CAMP","d":-1},
  {"at":"hill","wx":"rain","acts":4,"fire":1,"tom":1,"b":{"shelter":3,"raft":1,"rack":0,"still":0,"beacon":0},"has":{"flint":1,"knife":1,"pot":1,"tarp":1},"pose":"stand","haul":[],"day":16,"n":"HILLTOP","d":1},
  {"at":"palms","wx":"clear","acts":5,"fire":1,"ship":1,"tom":-1,"b":{"shelter":3,"raft":2,"rack":0,"still":0,"beacon":0},"has":{"flint":1,"knife":1,"pot":1,"tarp":1},"pose":"forage","haul":[],"day":17,"n":"PALM GROVE","d":-1},
  {"at":"camp","wx":"clear","acts":0,"fire":2,"ship":1,"tom":-1,"b":{"shelter":3,"raft":3,"rack":0,"still":0,"beacon":0},"has":{"flint":1,"knife":1,"pot":1,"tarp":1},"pose":"build","haul":[],"day":17,"n":"BEACH CAMP","d":-1},
  {"at":"camp","wx":"clear","acts":0,"fire":5,"ship":1,"tom":-1,"b":{"shelter":3,"raft":3,"rack":0,"still":0,"beacon":0},"has":{"flint":1,"knife":1,"pot":1,"tarp":1},"pose":"fire","haul":[],"day":17,"n":"BEACH CAMP"},
  {"at":"camp","wx":"clear","acts":0,"fire":5,"tom":-1,"b":{"shelter":3,"raft":3,"rack":0,"still":0,"beacon":0},"has":{"flint":1,"knife":1,"pot":1,"tarp":1},"pose":"fire","haul":[],"day":17,"over":"ship","n":"BEACH CAMP"}];
/* how long each is shown: time to walk there, and a moment to look */
const SPAN=CLIP.map((c,i)=>i&&CLIP[i-1].at!==c.at?4.6:i?2.9:1.1),ALL=SPAN.reduce((a,b)=>a+b,0),REEL=new Stage();
const shot=t=>{const loop=Math.floor(t/ALL);let r=t-loop*ALL,i=0;while(i<CLIP.length-1&&r>=SPAN[i])r-=SPAN[i++];return[CLIP[i],loop,i]};
function clip(t){const[s,loop,i]=shot(t);return REEL.frame(s,t,loop,()=>CLIP[i].d||1)}

return{W,H,MH,paint,map,clip,CLIP,Stage,at:()=>CLIP.find(c=>c.at===REEL.v.at).n,length:ALL};
})();
