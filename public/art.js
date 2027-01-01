"use strict";
/* The home page's pictures, in pixel art. Loaded by index.html.
   Every picture is painted into a 160 by 110 grid with hard edges, filled surfaces and dithered light.
   PIXEL[slug](p, t): p is the painter below, t is seconds since the picture started moving (0 when still).
   To add one: add a function named after the game's folder. Put parts that never move inside keep('a-name-of-its-own', p => { ... }),
   which paints them once. With t at 0 it must look right as a still. */
{
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16);
const hex=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
const HEX={};const rgb=c=>typeof c==='string'?(HEX[c]||(HEX[c]=hex(c))):c;
const rnd=(a,b=0,c=0)=>{let n=Math.imul(a|0,374761393)+Math.imul(b|0,668265263)+Math.imul(c|0,2147483647-98765);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296};
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,mix=(a,b,k)=>a+(b-a)*k;
const noise=(x,y,s=0)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return mix(mix(rnd(i,j,s),rnd(i+1,j,s),u),mix(rnd(i,j+1,s),rnd(i+1,j+1,s),u),v)};
class Px{
  constructor(w=160,h=110){this.w=w;this.h=h;this.d=new Uint8ClampedArray(w*h*4)}
  p(x,y,c){if(!c)return;x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=this.w||y>=this.h)return;const o=(y*this.w+x)*4,q=rgb(c);this.d[o]=q[0];this.d[o+1]=q[1];this.d[o+2]=q[2];this.d[o+3]=255}
  get(x,y){const o=(y*this.w+x)*4;return[this.d[o],this.d[o+1],this.d[o+2],this.d[o+3]]}
  rect(x,y,w,h,c){for(let j=0;j<h;j++)for(let i=0;i<w;i++)this.p(x+i,y+j,c)}
  /* run f(x,y) over a box; f gives a colour or nothing */
  each(x,y,w,h,f){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){const c=f(i,j);if(c)this.p(i,j,c)}}
  poly(pts,c){const ys=pts.map(q=>q[1]),y0=Math.ceil(Math.min(...ys)-.5),y1=Math.floor(Math.max(...ys)+.5);
    for(let y=y0;y<=y1;y++){const xs=[];for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];if((a[1]<=y)!==(b[1]<=y))xs.push(a[0]+(y-a[1])/(b[1]-a[1])*(b[0]-a[0]))}
      xs.sort((a,b)=>a-b);for(let k=0;k+1<xs.length;k+=2)for(let x=Math.round(xs[k]);x<Math.round(xs[k+1]);x++)this.p(x,y,typeof c==='function'?c(x,y):c)}}
  ell(cx,cy,rx,ry,c){for(let y=Math.floor(cy-ry);y<=cy+ry;y++)for(let x=Math.floor(cx-rx);x<=cx+rx;x++){const u=(x-cx)/(rx+.3),v=(y-cy)/(ry+.3);if(u*u+v*v<=1)this.p(x,y,typeof c==='function'?c(x,y,u,v):c)}}
  line(x0,y0,x1,y1,c,w=1){const n=Math.max(1,Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0))));for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n,y=y0+(y1-y0)*i/n;if(w===1)this.p(x,y,c);else this.rect(Math.round(x-(w-1)/2),Math.round(y-(w-1)/2),w,w,c)}}
  /* vertical dithered gradient through a list of colours */
  grad(x,y,w,h,cs){this.each(x,y,w,h,(i,j)=>ramp(cs,(j-y)/(h-1)*(cs.length-1),i,j))}
  /* rows of characters, one letter a colour; space and . are see-through */
  spr(x,y,rows,pal,flip){rows.forEach((r,j)=>{for(let i=0;i<r.length;i++){const c=pal[r[flip?r.length-1-i:i]];if(c)this.p(x+i,y+j,c)}})}
  /* paste another painting on top, moved by dx, dy, with a dark edge so it stands off what is behind.
     Something textured that moves is best painted once in keep() and moved with this, or its texture swims */
  put(s,edge,dx=0,dy=0){const a=s.d,w=this.w,h=this.h,on=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&a[(y*w+x)*4+3];
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(on(x,y))this.p(x+dx,y+dy,s.get(x,y));else if(edge&&(on(x-1,y)||on(x+1,y)||on(x,y-1)||on(x,y+1)))this.p(x+dx,y+dy,edge)}}
  /* lay a finished layer on top; see-through where nothing was painted */
  blit(s){const a=s.d,d=this.d;for(let o=3;o<a.length;o+=4)if(a[o]){d[o-3]=a[o-3];d[o-2]=a[o-2];d[o-1]=a[o-1];d[o]=255}}
  /* change light: f gives a multiplier and an optional tint; it is stepped and dithered */
  lit(f){for(let y=0;y<this.h;y++)for(let x=0;x<this.w;x++){const o=(y*this.w+x)*4,r=f(x,y),m=Math.floor(clamp(r[0],0,2)*5+BAYER[(y&3)*4+(x&3)])/5,k=r[1];for(let i=0;i<3;i++)this.d[o+i]=this.d[o+i]*m*(k?k[i]:1)}}
}
/* parts that never move are painted once and kept */
const KEPT={};const keep=(key,f)=>{if(!KEPT[key]){const s=new Px();KEPT[key]=f(s)||s}return KEPT[key]};
/* pick from a list of colours by a fractional step, dithering between neighbours */
const ramp=(cs,v,x,y)=>{v=clamp(v,0,cs.length-1);const i=Math.floor(v);return cs[Math.min(cs.length-1,i+(v-i>BAYER[(Math.floor(y)&3)*4+(Math.floor(x)&3)]?1:0))]};

const PIXEL={
hollowdeep(p,t){
  const COLD=['#07060f','#120f22','#201b38','#322c52','#4b456e','#6d678c'],WARM=['#0d070c','#26121a','#4c2424','#82442a','#bd7434','#ecb257','#ffe39a'];
  const cx=80,cy=50,fl=1+(t?Math.sin(t*11)*.05+Math.sin(t*7.3)*.05:0);
  const T=[[-1,-.3,1.75],[1,-.3,1.75]];
  /* stone pattern, torchlight and distance are worked out once for every pixel; each frame only lets the torches flicker */
  const H=keep('hollowdeep',()=>{const H={v:new Float32Array(160*110),l:new Float32Array(160*110),c:new Float32Array(160*110)};
  const shade=(X,Y,Z,face,x,y)=>{
    let a,b;if(face==='w'){a=Z*1.25;b=(Y+1)*2.5}else if(face==='f'){a=X*1.6+9;b=Z*1.6}else{a=X*1.25+9;b=(Y+1)*2.5}
    const row=Math.floor(b),off=face==='f'?0:(row&1)*.5,col=Math.floor(a+off),fa=a+off-col,fb=b-row,e=.055*Math.max(.7,Z*.55);
    let v=.62+rnd(col,row,face==='f'?7:3)*.38+(noise(a*9,b*9,2)-.5)*.3;
    if(fa<e||fb<e*1.3)v*=.34;else if(fb<e*3.2||fa<e*2.1)v*=1.24;else if(fb>1-e*2)v*=.72;
    let l=.0;for(const q of T){const dx=X-q[0]*.9,dy=Y-q[1],dz=Z-q[2];l+=1/(1+(dx*dx+dy*dy*1.1+dz*dz)*2.1)}
    const o=y*160+x;H.v[o]=v;H.l[o]=l;H.c[o]=.33/(.55+Z*.34)};
  for(let y=0;y<110;y++)for(let x=0;x<160;x++)((x,y)=>{
    const u=(x-cx+.01)/60,v=(y-cy+.01)/48,m=Math.max(Math.abs(u),Math.abs(v));
    if(m<.17)return;
    if(Math.abs(u)>Math.abs(v)){const z=1/Math.abs(u),s=Math.sign(u);
      if(z>2.3&&z<3.2){/* a side passage */const zz=3.2,Y=v*zz;if(Math.abs(Y)<1)return shade(u*zz,Y,zz+.4,'e',x,y);const zf=1/Math.abs(v);return shade(u*zf,Math.sign(v),zf,'f',x,y)}
      return shade(s,v*z,z,'w',x,y)}
    const z=1/Math.abs(v);if(v<0)return shade(u*z,-1,z+.5,'f',x,y);return shade(u*z,1,z,'f',x,y)})(x,y);return H});
  p.each(0,0,160,110,(x,y)=>{const o=y*160+x,v=H.v[o],q=H.l[o],l=q*(1+(fl-1)*clamp(q*1.6-.7));return q*v>.24?ramp(WARM,l*v*5.6-.1,x,y):ramp(COLD,(H.c[o]+l*.5)*v*5.6,x,y)});
  /* the way down at the far end */
  p.rect(70,42,20,17,'#07060f');for(let i=0;i<5;i++)p.rect(71+i,58-i*2,18-i*2,1,['#4b456e','#322c52','#201b38','#201b38','#120f22'][i]);
  /* torches */
  for(const s of[-1,1]){const x=cx+s*36,y=40;p.rect(x-1,y,3,9,'#5a3320');p.rect(x-1,y,1,9,'#9a5c30');p.rect(x-2,y-1,5,2,'#8f8699');p.p(x-2,y-1,'#d8cfd0');
    const f=Math.floor(t*9+s),F=[['..o..','..o..','.oyo.','.oyo.','oywyo','oywyo','.ywy.'],['.o...','..o..','..yo.','.oyo.','.ywyo','oywyo','.ywy.'],['...o.','.o...','.oy..','.oyo.','oywy.','oywyo','.ywy.']][((f%3)+3)%3];
    p.spr(x-2,y-8,F,{o:'#ff7a2e',y:'#ffc94d',w:'#fff6cf'})}
  /* shadow under the skeleton */
  p.ell(80,97,24,5,(x,y)=>((x+y)&1)?'#0d070c':'#26121a');
  const s=new Px(),B=['#fff4d6','#e3cfa6','#a98e74','#6a5050'],bob=t?Math.round(Math.sin(t*3)*1):0,sw=t?Math.sin(t*2.4):.15;
  const bone=(x0,y0,x1,y1)=>{s.line(x0,y0,x1,y1,B[1],3);s.line(x0-1,y0,x1-1,y1,B[0]);s.line(x0+1,y0+1,x1+1,y1+1,B[2]);for(const[a,b]of[[x0,y0],[x1,y1]]){s.rect(a-2,b-1,4,3,B[1]);s.p(a-2,b-1,B[0]);s.p(a+1,b+1,B[2])}};
  const Y=bob;
  /* legs */
  bone(74,70+Y,71,82);bone(71,83,72,95);bone(85,70+Y,89,82);bone(89,83,88,95);s.rect(67,95,8,3,B[1]);s.rect(67,97,8,1,B[2]);s.rect(86,95,8,3,B[1]);s.rect(86,97,8,1,B[2]);
  /* hips */
  s.poly([[71,65+Y],[89,65+Y],[87,72+Y],[82,70+Y],[80,73+Y],[77,70+Y],[73,72+Y]],B[1]);s.rect(72,65+Y,15,1,B[0]);s.rect(77,68+Y,1,2,B[3]);s.rect(82,68+Y,1,2,B[3]);
  /* a rag of a tabard */
  s.poly([[75,69+Y],[86,69+Y],[85,81+Y],[82,77+Y],[80,83+Y],[77,78+Y]],'#8c2436');s.rect(75,69+Y,11,2,'#c23a44');s.line(83,72+Y,84,79+Y,'#5a1428');
  /* spine and ribs */
  s.rect(79,38+Y,3,28,B[1]);s.rect(79,38+Y,1,28,B[0]);s.rect(77,39+Y,7,1,B[2]);for(let i=0;i<12;i++)s.p(81,43+i*2+Y,B[3]);
  for(let i=0;i<5;i++){const w=11-Math.abs(i-1)*1.3,y=46+i*3.4+Y;for(let k=-1;k<2;k+=2)for(let a=2;a<w;a++){const yy=y+Math.round((a/w)**2*3);s.p(80+k*a,yy,k<0?B[0]:B[1]);s.p(80+k*a,yy+1,k<0?B[1]:B[2])}}
  s.line(69,43+Y,91,43+Y,B[1],2);s.line(69,42+Y,90,42+Y,B[0]);
  /* shield arm */
  bone(68,44+Y,62,55+Y);bone(62,56+Y,66,64+Y);
  s.ell(61,61+Y,10,11,(x,y,u,v)=>{const r=u*u+v*v,l=-u-v;return r>.74?(l>.1?'#e8dcc8':'#857c92'):r>.62?'#3a2c38':Math.abs(u)<.14||Math.abs(v)<.12?(l>-.1?'#e9b94e':'#9a6a2c'):l>.35?'#b8404a':l>-.5?'#8c2436':'#5a1428'});s.ell(61,61+Y,2,2,'#fff0b0');s.p(62,62+Y,'#9a6a2c');
  /* sword arm */
  const hx=99+sw*3,hy=49-sw*7+Y;bone(92,44+Y,99,55+Y-sw*2);bone(99,55+Y-sw*2,hx,hy);
  const ax=hx+4+sw*6,ay=hy-28;s.line(hx,hy,ax,ay,'#c9d2e6',3);s.line(hx-1,hy,ax-1,ay,'#ffffff');s.line(hx+1,hy,ax+1,ay,'#7c84a6');s.p(ax,ay-2,'#ffffff');s.line(hx-5,hy-3,hx+5,hy-4,'#e9b94e',2);s.line(hx-1,hy,hx-2,hy+5,'#82442a',2);s.rect(hx-3,hy+5,3,2,'#e9b94e');
  /* skull and a dull crown */
  const K=['...bbbbbbbbb...','..bwwwwwbbbbs..','.bwwwwwwbbbbbs.','.bwwwwwbbbbbbs.','bwwwwwbbbbbbbss','bwddddbbddddbss','bbdrrdbbdrrdbss','bbdrrdbbdrrdbss','.bddddbbdddds..','.sbbbbddbbbss..','..sbbbddbbss...','..sbdbdbdbds...','..swdwdwdwds...','...sssssssss...','...bdbdbdbd....','....bbbbbbs....'];
  s.spr(73,23+Y,K,{b:B[1],w:B[0],s:B[2],d:'#2a1620',r:t&&Math.sin(t*5)>-.2?'#ff5340':'#c2282c'});
  s.spr(74,18+Y,['y..y...y..y..','yo.yo.yyo.yo.','yyyyoyyyoyyoo','oyroyygyyoroo','ooooooooooooo'],{y:'#ffd75e',o:'#c08428',r:'#e33c4a',g:'#54d6a0'});
  p.put(s,'#0d070c');
  /* torch glow in the air */
  for(let i=0;i<8;i++){const q=(t*.35+rnd(i,1))%1,x=cx+(i&1?36:-36)+Math.sin(t*2+i)*4;if(t)p.p(x,34-q*26,q<.5?'#ffc94d':'#bd5a2a')}
},

regolith(p,t){
  const G=['#0b0c16','#1d1f30','#353950','#565b74','#81859a','#b0b2be','#dcdbdc','#fbf7ec'];
  const stars=[];for(let i=0;i<90;i++)stars.push([rnd(i,1)*160,rnd(i,2)*80,rnd(i,3),i]);
  p.blit(keep('regolith',p=>{
  /* sky, dust lane, stars */
  p.each(0,0,160,110,(x,y)=>{const n=noise(x/26+y/40,y/17-x/50,5)*.7+noise(x/9,y/9,6)*.3,d=1-Math.abs(y-x*-.35-52)/46;return ramp(['#05060f','#0a0d20','#141838','#241f4c','#3b2a5e'],clamp(d)*n*5.2+y/110,x,y)});
  for(const[x,y,b]of stars){p.p(x,y,b>.86?'#ffffff':b>.5?'#a9b4de':'#5a6296');if(b>.95){p.p(x-1,y,'#7f8cc4');p.p(x+1,y,'#7f8cc4');p.p(x,y-1,'#7f8cc4');p.p(x,y+1,'#7f8cc4')}}
  /* the Earth */
  {const X=122,Y=29,R=20;p.ell(X,Y,R,R,(x,y,u,v)=>{const z=Math.sqrt(Math.max(0,1-u*u-v*v)),l=clamp(-u*.62-v*.5+z*.45),a=u/(z+.6)*2.2,n=noise(a*2.1+4,v*3.4+2,8)*.65+noise(a*6,v*8,9)*.35,c=noise(a*2.5+v*3,v*7+a,11);
      const sea=['#050a22','#0b2260','#1749a8','#2f7fdc','#7cc4f4'],land=['#08140f','#1c4a2c','#3c8040','#7fae52','#d8cf86'],cl=['#151a34','#5d6c9c','#aab8d8','#e8f0fa','#ffffff'];
      return ramp(c>.6||Math.abs(v)>.88?cl:n>.55?land:sea,l*5.1-.2,x,y)});
   for(let a=2.5;a<5.3;a+=.03)p.p(X+Math.cos(a)*(R+1),Y+Math.sin(a)*(R+1),'#58a8ee')}
  /* mountains: three ranges, lit from the upper right */
  const range=(base,amp,f,sd,lo,hi)=>{const h=x=>base-(noise(x/f,sd,sd)*.66+noise(x/f*2.7,sd+5,sd)*.26+noise(x/f*7,1,sd)*.08)*amp;
    for(let x=0;x<160;x++){const y0=Math.round(h(x));for(let y=y0;y<110;y++){const dp=y-y0,sl=(h(x+2.5+dp*.25)-h(x-2.5+dp*.25))/5,v=lo+(hi-lo)*clamp(.5+sl*1.15+(noise(x/3.5,y/3.5,sd)-.5)*.55-dp*.006);p.p(x,y,ramp(G,v,x,y))}p.p(x,y0,G[Math.min(7,Math.round(hi+.6))])}};
  range(72,26,23,31,.6,3.2);range(83,23,31,44,1,4.6);
  /* the plain, with craters */
  p.each(0,82,160,28,(x,y)=>{const e=82+Math.sin(x/21)*1.6+Math.sin(x/7)*.6;if(y<e)return;return ramp(G,4.9-(y-e)*.055+(noise(x/8,y/2.6,21)-.5)*1.7,x,y)});
  for(const[x,y,rx,ry]of[[24,97,14,4],[134,93,11,3],[112,104,16,4],[52,90,6,2],[150,106,8,2.5],[6,88,6,1.6]]){p.ell(x,y,rx,ry,(a,b,u,v)=>{const r=u*u+v*v;return r>.72?(v<-.1?G[3]:G[7]):ramp(G,1.1+v*1.7-u*.9+.7,a,b)});}
  for(let i=0;i<46;i++){const x=rnd(i,9)*160,y=87+rnd(i,10)*22;p.p(x,y,G[6]);p.p(x-1,y,G[2])}
  /* the pad */
  p.poly([[58,98],[102,98],[108,104],[52,104]],(x,y)=>((x+y*2)>>3)&1?'#3a3f58':'#2b2f46');p.rect(52,104,56,2,'#151828');p.poly([[72,100],[88,100],[90,102],[70,102]],'#ffb43a');
  }));
  if(t)for(const[x,y,b,i]of stars)if(b>.75&&Math.sin(t*3+i)>.5&&y<50&&Math.hypot(x-122,y-29)>24)p.p(x,y,'#141838');
  for(const[x,y]of[[54,102],[106,102],[60,98],[100,98]]){const on=!t||Math.floor(t*3)%2===0;p.rect(x-1,y-1,2,2,on?'#ff5a4c':'#7a2030');if(on)p.p(x-1,y-1,'#ffd0b0')}
  /* the lander comes down, sits, and goes up again. It is painted once around 80,60 and then moved */
  const c=t%9,ease=q=>q*q*(3-2*q),down=c<3.6?ease(c/3.6):c<5.4?1:1-ease((c-5.4)/3.6),burn=c<3.5||c>5.2,dy=Math.round(-6+down*27),x=80,y=60+dy,near=clamp(down*1.5-.5);
  p.ell(x,101,20+near*7,1.5+near,(a,b)=>((a+b)&1)||near>.6?'#0d0f1c':null);
  if(burn){const f=t?Math.floor(t*18)%3:1,L=Math.min(13+f*3,101-y-15);for(let i=0;i<L;i++){const w=Math.max(0,4.6*(1-i/(13+f*3))+((i+f)%2?.6:0));for(let k=-Math.floor(w);k<=w;k++)p.p(x+k,y+15+i,Math.abs(k)<w*.35&&i<9?'#ffffff':Math.abs(k)<w*.7?'#ffdf6b':i>8?'#e0483a':'#ff9a3c')}
    if(near>.1)for(let i=0;i<34;i++){const q=(rnd(i,3)+t*1.6)%1,s=i&1?1:-1;if(rnd(i,6)<near)p.p(x+s*(9+q*44),101-rnd(i,4)*10*q,q<.5?G[6]:G[4])}}
  p.put(keep('regolith-lander',s=>{const X=80,Y=60,GR=['#2c3046','#565b74','#8d93aa','#c0c5d6','#eef0f6','#ffffff'],AU=['#3c1c0e','#6e3a14','#a8691e','#dc9a30','#ffcf5e','#fff2b8'];
    const P=(pts,c)=>s.poly(pts.map(q=>[X+q[0],Y+q[1]]),c),R=(x,y,w,h,c)=>s.rect(X+x,Y+y,w,h,c),L=(a,b,c,d,k,w)=>s.line(X+a,Y+b,X+c,Y+d,k,w);
    /* far legs, then the two near ones with their struts and wide feet */
    for(const k of[-1,1]){L(k*9,8,k*13,15,GR[1],2);R(k*13-3,16,6,2,GR[1])}
    for(const k of[-1,1]){L(k*14,8,k*23,13,GR[1]);L(k*12,9,k*23,15,GR[2]);L(k*16,-3,k*25,18,k<0?GR[4]:GR[3],2);R(k*25-5,19,11,1,GR[5]);R(k*25-5,20,11,1,GR[2]);R(k*25-3,21,7,1,GR[1])}
    /* engine bell */
    P([[-4,9],[4,9],[8,15],[-8,15]],(a,b)=>ramp(GR,2.4-(a-X)*.22,a,b));R(-7,14,14,1,GR[1]);
    /* lower stage: three sides of an eight-sided box in gold foil */
    P([[-15,-5],[15,-5],[18,-1],[18,6],[15,9],[-15,9],[-18,6],[-18,-1]],(a,b)=>{const u=a-X,v=b-Y,side=u<-8?2.5:u<8?3.6:1.5;return ramp(AU,side+(noise(u/3.1+40,v/2.3+40,4)-.5)*1.9-v*.05,a,b)});
    R(-8,-4,1,13,AU[1]);R(8,-4,1,13,AU[0]);R(-15,-5,30,1,AU[5]);R(-15,8,30,1,AU[0]);R(-4,-1,8,6,AU[1]);R(-3,0,7,5,AU[2]);
    /* upper stage: a white cabin with one slanted window and a hatch, tanks on both sides */
    s.ell(X-13,Y-11,4,5,(a,b,u,v)=>ramp(GR,2.8-u-v*1.3,a,b));s.ell(X+13,Y-10,4,4,(a,b,u,v)=>ramp(GR,1.8-u-v*1.3,a,b));
    P([[-8,-21],[6,-21],[12,-15],[12,-6],[-12,-6],[-12,-15]],(a,b)=>ramp(GR,(a>=X+5?2:3.9)-(b-Y+14)*.07,a,b));R(5,-20,1,14,GR[1]);R(-12,-6,24,1,GR[1]);R(-8,-21,14,1,GR[5]);
    P([[-9,-18],[-1,-18],[-1,-11]],'#0e1a40');L(-7,-18,-3,-15,'#6cc6ff');L(-3,-18,-2,-17,'#d8f2ff');
    R(-3,-9,7,3,GR[2]);R(7,-13,3,1,GR[3]);R(7,-11,3,1,GR[3]);R(7,-18,2,2,'#e0483a');
    /* docking ring, dish, small thrusters */
    R(-4,-23,8,2,GR[2]);R(-4,-23,8,1,GR[4]);L(8,-20,12,-24,GR[3]);P([[9,-28],[17,-24],[14,-22],[9,-25]],GR[4]);L(12,-26,10,-29,GR[5]);
    R(-19,-13,3,1,GR[4]);R(-18,-15,1,5,GR[3]);R(17,-12,3,1,GR[4]);R(18,-14,1,5,GR[3])}),'#05060f',0,dy);
},

marchlands(p,t){
  const COL=[['#8e2636','#c8404a','#ec6f62','#ffa98c'],['#1d6a50','#35996a','#63c284','#a8e6a0'],['#9a5c16','#d6902a','#f6c04c','#ffe694'],['#4c3a8c','#7459bc','#a184e0','#d2bafa']];
  const S=[[36,24,0],[70,18,1],[106,20,2],[30,47,3],[62,42,0],[94,43,3],[128,42,1],[42,70,2],[76,66,1],[108,68,0],[134,66,2],[62,88,3],[96,88,2]];
  /* the island is worked out once: who owns each square, where the surf is, and the painted land */
  const M=keep('marchlands',L=>{
    /* each pixel belongs to the nearest capital, with a wobble so that borders look drawn by rivers */
    const own=new Int8Array(160*110).fill(-1),surf=new Uint8Array(160*110),deep=new Float32Array(160*110),top=new Uint8Array(160*110);
    for(let y=4;y<98;y++)for(let x=6;x<156;x++){const wx=x+(noise(x/7,y/6,1)-.5)*11,wy=y+(noise(x/7,y/6,2)-.5)*9;const ex=(wx-83)/66,ey=(wy-52)/43,c=ex*ex+ey*ey+(noise(x/15,y/12,7)-.5)*.62+(noise(x/5,y/5,8)-.5)*.14;if(c>.93)continue;let b=1e9,n=0;S.forEach((q,i)=>{const d=(wx-q[0])**2+((wy-q[1])*1.25)**2;if(d<b){b=d;n=i}});own[y*160+x]=n}
    const at=(x,y)=>x<0||y<0||x>159||y>109?-1:own[y*160+x];
    L.each(0,0,160,110,(x,y)=>{deep[y*160+x]=noise(x/12,y/6,3)*.5;if(at(x,y)>=0)return;for(let k=1;k<=5;k++)if(at(x,y-k)>=0)return k<2?'#6b4a34':k<4?'#472f2a':'#2a1c26';if(at(x,y-7)>=0||at(x-2,y-5)>=0||at(x+2,y-5)>=0||at(x,y+2)>=0||at(x-2,y)>=0||at(x+2,y)>=0)surf[y*160+x]=1});
    L.each(0,0,160,110,(x,y)=>{const o=at(x,y);if(o<0)return;const q=COL[S[o][2]];const R=at(x+1,y),D=at(x,y+1),U=at(x,y-1),W=at(x-1,y);
      if((R>=0&&R!==o)||(D>=0&&D!==o))return q[0];if(U!==o||W!==o)return q[3];top[y*160+x]=1;return ramp(q,1.75+(noise(x/6,y/4,4)-.5)*1.5,x,y)});
    return{L,own,surf,deep,top}});
  p.each(0,0,160,110,(x,y)=>{const o=y*160+x;if(M.own[o]>=0)return;if(M.surf[o])return Math.sin(x*.9+y+t*2.5)>-.2?'#a6dcf0':'#4d9ad0';const w=Math.sin(x/5+Math.sin(y/6+t*.8)*2.4+y*1.3+t*1.2);return ramp(['#0a1c4a','#103070','#184a96','#2a6cb8'],y/110*1.9+.3+(w>.93?1.1:0)+M.deep[o],x,y)});
  p.blit(M.L);
  const sel=t&&Math.sin(t*8)>0?[4,5,8,9,6][Math.floor(t/1.6)%5]:-1;
  if(sel>=0)p.each(0,0,160,110,(x,y)=>{const o=y*160+x;if(M.own[o]===sel&&M.top[o])return COL[S[sel][2]][3]});
  /* hills, woods, towns */
  const tree=(x,y)=>{p.rect(x,y,1,2,'#3a2420');p.ell(x,y-3,2,3,(a,b,u)=>u>.2?'#0f4438':u<-.3?'#4fae6c':'#237454')};
  const hill=(x,y)=>{p.poly([[x-6,y+1],[x,y-8],[x+7,y+1]],(a,b)=>a>x+(b-y+8)*.25?'#4e4660':'#a79cae');p.poly([[x-2,y-5],[x,y-8],[x+2,y-5],[x+1,y-4],[x,y-5],[x-1,y-4]],'#fff8f0')};
  const town=(x,y)=>{p.rect(x-3,y-3,6,4,'#f4e2c0');p.rect(x+1,y-3,2,4,'#b89a80');p.poly([[x-4,y-3],[x,y-7],[x+4,y-3]],'#b8483c');p.p(x-1,y-1,'#3a2420');p.p(x-1,y,'#3a2420')};
  for(const[x,y]of[[92,20],[99,23],[57,28],[120,54],[126,57],[50,60],[84,82]])hill(x,y);
  for(const[x,y]of[[34,42],[38,45],[148,36],[78,31],[83,33],[140,52],[144,55],[92,58],[97,60],[54,96],[59,98],[110,84],[115,81],[38,82],[34,79]])tree(x,y);
  for(const[x,y]of[[120,30],[40,36],[88,71],[64,80]])town(x,y);
  /* armies: blocks with a lit top, a front and a side */
  const cube=(x,y,c,z=0)=>{const q=COL[c];x=Math.round(x);y=Math.round(y-z);p.each(x-3,y+4+z,10,3,(a,b)=>((a+b)&1)?'#1a1420':null);p.rect(x-1,y-5,8,10,'#1a1420');p.rect(x,y,5,4,q[1]);p.rect(x+5,y-1,1,4,q[0]);p.rect(x,y-4,6,4,q[3]);p.rect(x,y-4,6,1,'#fff8ec');p.rect(x,y,1,4,q[2])};
  const A=[[44,27,0,2],[70,17,1,3],[108,15,2,1],[33,57,3,2],[62,44,0,4],[92,45,3,3],[128,43,1,2],[42,70,2,2],[74,63,1,1],[108,68,0,3],[136,67,2,1],[70,91,3,2],[97,90,2,2]];
  const mv=t?(t%3.2)/3.2:0;
  for(const[x,y,c,n]of A)for(let i=0;i<n;i++){const row=i>1?1:0;cube(x-7+(i%2)*9+row*3,y-2+row*6,c,t&&Math.floor(t*4+x)%9===i?2:0)}
  if(t){const k=clamp(mv*1.6),z=Math.sin(k*Math.PI)*12;cube(mix(70,90,k),mix(48,46,k),0,z);if(mv>.62&&mv<.9){const r=(mv-.62)*50;for(let a=0;a<14;a++)p.p(96+Math.cos(a*.45)*r,46+Math.sin(a*.45)*r*.7,a&1?'#fff4c0':'#ff8a3c')}}
},

skerry(p,t){ /* Lumenor */
  /* a 10 by 7 view of 16 pixel squares, as in the game */
  const M=['~~~~~~~~~~','~.^^MM^ff~','~s..T.M.ff','~sf....B.~','~~ff.H.o.s','~~s..C..s~','~~~~ss~~~~'];
  const at=(c,r)=>c<0||r<0||r>6||c>9?'~':M[r][c],X=c=>c*16,Y=r=>r*16-1;
  const F=keep('lumenor-coast',()=>({v:new Float32Array(160*110),n:new Float32Array(160*110)}));
  const sea=(x,y)=>{const w=Math.sin(x/4.2+Math.sin(y/5+t)*1.7+y*.9+t*1.8);return ramp(['#0b1f52','#123a86','#1d5cb4','#3f92d8','#a4e0f2'],1+F.n[y*160+x]*.9+(w>.9?1.6:0),x,y)};
  const land=(x,y)=>{const n=noise(x/5,y/5,3);return rnd(x,y,4)>.965?'#b9e06a':ramp(['#1f6a3a','#2f8a44','#4dab4e','#7cc956'],1.1+n*1.3,x,y)};
  /* ground with a rounded coast: blend the map so that corners are soft */
  const is=(x,y)=>{const c=x/16-.5,r=(y+1)/16-.5,i=Math.floor(c),j=Math.floor(r),f=c-i,g=r-j,q=(a,b)=>at(a,b)==='~'?0:1;return mix(mix(q(i,j),q(i+1,j),f),mix(q(i,j+1),q(i+1,j+1),f),g)+(noise(x/4,y/4,9)-.5)*.32};
  const LAND=keep('lumenor',p=>{
  p.each(0,0,160,110,(x,y)=>{const v=is(x,y);F.v[y*160+x]=v;F.n[y*160+x]=noise(x/14,y/9,2);if(v<.47)return;if(v<.66)return ramp(['#b98a4c','#e0b86c','#f6dc98'],1.2+(noise(x/3,y/3,5)-.5)*2,x,y);return land(x,y)});
  const shadow=(x,y,rx,ry)=>p.ell(x,y,rx,ry,(a,b)=>((a+b)&1)?'#14432e':null);
  const tree=(x,y,s=0)=>{shadow(x+2,y+6,6,2);p.rect(x-1,y+2,3,5,'#5a3626');p.rect(x-1,y+2,1,5,'#8a5a38');for(const[a,b,r]of[[0,-3,6],[-3,0,4],[4,0,4]])p.ell(x+a,y+b,r,r-1,(i,j,u,v)=>ramp(['#0c3a30','#17604a','#2b8c52','#6cc060'],1.6-u*1.1-v*1.5+(rnd(i>>1,j>>1,s)-.5)*1.1,i,j))};
  const mount=(x,y,h=15)=>{shadow(x+3,y+7,9,2);p.poly([[x-9,y+7],[x-3,y-h+10],[x,y-h+6],[x+3,y-h+9],[x+10,y+7]],(a,b)=>{const m=x+(b-(y-h+6))*.18+Math.sin(b*1.1)*1.2,sn=b<y-h+12+Math.sin(a*1.6)*1.6;return a<m?(sn?'#ffffff':ramp(['#7c7894','#a8a2b8','#d2c8d0'],1+(noise(a/2,b/2,6)-.5)*2,a,b)):(sn?'#a9bce6':ramp(['#332f4e','#4c4768','#6a6486'],1+(noise(a/2,b/2,7)-.5)*2,a,b))})};
  const house=(x,y,c)=>{p.rect(x-4,y-1,9,6,'#f2dfb8');p.rect(x+2,y-1,3,6,'#b99c7c');p.poly([[x-6,y-1],[x-1,y-7],[x+3,y-7],[x+7,y-1]],c[0]);p.poly([[x-6,y-1],[x-1,y-7],[x,y-7],[x-3,y-1]],c[1]);p.rect(x-2,y+1,3,4,'#5a3626');p.rect(x+3,y+1,1,2,'#ffe27a')};
  for(let r=0;r<7;r++)for(let c=0;c<10;c++){const k=at(c,r),x=X(c)+8,y=Y(r)+8;
    if(k==='f'){tree(x-4,y-3,c);tree(x+4,y+1,r+9)}
    else if(k==='M')mount(x,y,17);else if(k==='^'){mount(x-3,y-1,11);mount(x+4,y+1,10)}
    else if(k==='T'){shadow(x+1,y+6,10,2);house(x+4,y-2,['#9a3c34','#d8604a']);house(x-4,y+1,['#2f5f9c','#5a92cc'])}
    else if(k==='C'){p.ell(x,y+1,9,8,(a,b,u,v)=>b>y+6?null:ramp(['#3a3550','#5c5674','#8b849c','#bdb4bd'],1.7-u*1.2-v*1.2+(noise(a/2,b/2,8)-.5)*1.4,a,b));p.ell(x,y+3,4,5,(a,b)=>b>y+6?null:'#0a0714');p.p(x-2,y+2,'#ff5340');p.p(x+1,y+2,'#ff5340')}}
  shadow(X(7)+10,Y(3)+15,9,2);
  });
  p.each(0,0,160,110,(x,y)=>{const v=F.v[y*160+x];if(v<.4)return sea(x,y);if(v<.47)return Math.sin(x*.7+y*.8+t*2)>-.5?'#d8f6f4':'#7cc8e6'});
  p.blit(LAND);
  /* the beacon */
  {const x=X(7)+8,y=Y(3)+8;
   p.poly([[x-5,y+7],[x-3,y-12],[x+4,y-12],[x+6,y+7]],(a,b)=>Math.floor((b-y+40)/5)%2?(a<x-1?'#ffffff':a<x+2?'#e4dce4':'#9a94b0'):(a<x-1?'#f0685a':a<x+2?'#c83c44':'#7e2038'));
   p.rect(x-5,y-14,11,2,'#4c4768');p.rect(x-3,y-20,7,6,'#ffd75e');p.rect(x-1,y-20,3,6,'#ffffff');p.poly([[x-5,y-20],[x,y-25],[x+1,y-25],[x+6,y-20]],'#c83c44');p.rect(x-1,y+2,3,5,'#3a2420');
   p.each(0,0,160,110,(a,b)=>{const dx=a-x-.5,dy=b-(y-17),d=Math.hypot(dx,dy*1.1),an=Math.atan2(dy,dx),s=Math.abs(Math.sin(an*4+t*.9));if(d<7||d>46)return;const v=(1-d/46)*(s>.7?.75:.22),q=p.get(a,b),m=Math.floor(v*5+BAYER[(b&3)*4+(a&3)])/5*.75;return m?[mix(q[0],255,m),mix(q[1],236,m),mix(q[2],150,m)]:null})}
  const you=['.....hhhh.....s','....hhhhhh....s','....hffffh....s','....fdffdf....s','....ffffff....s','.....ffff.....s','..bbbrrrrbb...s','.bbBbrrrrbBb..s','.bb.brryrb.bb.s','.ff.bryyrb..fgg','....brrrrb....g','....bBBBBb.....','....bb..bb.....','....bb..bb.....','...kkk..kkk....'],orc=['....gggggg....','...gGggggGg...','..gggggggggg..','..gryggyrgg...','...gggggggg...','...gwggggwg...','.hh.gggggg.hh.','.ggmmmmmmmmgg.','ggg.mMMMMm.ggg','gg..mmmmmm..gg','gg..mMMMMm..gg','....mmmmmm....','....gg..gg....','....gg..gg....','...kkk..kkk...'];
  const step=t?Math.round(Math.sin(t*5)):0;
  {const s=new Px();s.spr(X(5)+1,Y(4)+1,you,{h:'#6a3c1e',f:'#f8cfa0',d:'#2a1620',b:'#2f6fd0',B:'#1b458e',r:'#4f9bf0',y:'#ffd75e',s:'#f2f6ff',g:'#d8942c',k:'#3a2420'});
   s.spr(X(7)+1+(t?Math.round(Math.sin(t*1.5)*2):0),Y(4)+1+step*.5,orc,{g:'#7cb23c',G:'#a6d85a',r:'#ff3c30',y:'#ffe14d',w:'#fff8e0',m:'#7a3a5c',M:'#b0567c',h:'#8d93aa',k:'#3a2420'});p.put(s,'#140d1c')}
  /* fog, held back by the light */
  p.each(0,0,160,110,(x,y)=>{const dx=(x-104)/88,dy=(y-44)/58,d=dx*dx+dy*dy,v=(d-.72)*1.5+(noise(x/13+t*.25,y/8-t*.1,14)-.5)*.9;if(v<=0)return;return BAYER[(y&3)*4+(x&3)]<v*.95?(v>.7?'#1b1838':noise(x/7+t*.3,y/5,15)>.55?'#57548c':'#332f5e'):null});
},

farlane(p,t){
  p.blit(keep('farlane-sky',p=>p.each(0,0,160,110,(x,y)=>{const n=noise(x/30,y/22,3)*.6+noise(x/12,y/10,4)*.28+noise(x/5,y/5,5)*.12,d=clamp(1.15-Math.hypot((x-30)/95,(y-20)/62));return ramp(['#05040f','#0e0a26','#221244','#48195c','#82286a','#c44a6c','#f08a70'],n*d*8.6-1.1,x,y)})));
  for(let i=0;i<120;i++){const x=(rnd(i,1)*170-(t*(1+rnd(i,5)*5))%170+170)%170,y=rnd(i,2)*110,b=rnd(i,3);p.p(x,y,b>.85?'#ffffff':b>.5?'#b8a8e0':'#6a5a98')}
  /* ringed giant */
  p.blit(keep('farlane-planet',p=>{const X=38,Y=78,R=34,ring=(front)=>{for(let a=0;a<6.283;a+=.006)for(let r=42;r<62;r+=.7){const q=Math.sin(a)*r*.2,xx=X+Math.cos(a)*r+q*.9,yy=Y+q*1.25-Math.cos(a)*r*.22;if((Math.sin(a)>0)!==front)continue;const g=noise(r*.55,1,6);if(g<.3)continue;const sh=!front&&Math.cos(a)>.15&&Math.cos(a)<.75;p.p(xx,yy,sh?'#2a1838':ramp(['#5a3a5c','#a8746c','#e8b888','#fff0c8'],g*3.4-.3,Math.round(xx),Math.round(yy)))}};
   ring(false);
   p.ell(X,Y,R,R,(x,y,u,v)=>{const z=Math.sqrt(Math.max(0,1-u*u-v*v)),l=clamp(-u*.5-v*.62+z*.5),b=v*7+u*1.1+noise(u*3,v*9,7)*1.6,w=Math.sin(b*1.9)*.5+.5;return ramp(w>.55?['#1c0c28','#5c2440','#b4583e','#f09a50','#ffd88c']:['#180a26','#45204a','#8c3c50','#d0705a','#f8b47c'],l*4.9-.15,x,y)});ring(true)}));
  /* the station: a slowly turning wheel with a lit dock */
  {const X=112,Y=42,a0=t*.22,s=new Px(),M=['#141830','#2b3252','#4c5880','#7f8db4','#bac6de','#f2f7ff'];
   for(let k=0;k<4;k++){const a=a0+k*Math.PI/2;s.line(X+Math.cos(a)*10,Y+Math.sin(a)*10,X+Math.cos(a)*30,Y+Math.sin(a)*30,M[2],5);s.line(X+Math.cos(a)*10-1,Y+Math.sin(a)*10-1,X+Math.cos(a)*30-1,Y+Math.sin(a)*30-1,M[4],2)}
   s.each(X-38,Y-38,77,77,(x,y)=>{const dx=x-X,dy=y-Y,r=Math.hypot(dx,dy),a=Math.atan2(dy,dx)-a0,oct=r*Math.cos(((a%(Math.PI/4))+Math.PI*2)%(Math.PI/4)-Math.PI/8);if(oct<26||oct>36)return;const seg=Math.floor((a+20)/(Math.PI/4)),n=[Math.cos(a0+(seg+.5)*Math.PI/4),Math.sin(a0+(seg+.5)*Math.PI/4)],l=-n[0]*.6-n[1]*.75;
     const u=(oct-26)/10,e=u<.13?-1.6:u>.86?1.3:u>.42&&u<.5?-1.2:0,wi=Math.floor((a+20)*17),win=u>.55&&u<.78&&wi%2===0&&rnd(wi,3)>.25;if(win)return rnd(wi,Math.floor(t*.7))>.18?'#ffdf7a':'#ff9a4c';
     return ramp(M,2.5+l*1.5+e+(rnd(seg,Math.floor(u*3),2)-.5)*.7,x,y)});
   s.ell(X,Y,14,14,(x,y,u,v)=>ramp(M,2.7-u*1.3-v*1.7,x,y));s.ell(X,Y,11,11,M[1]);
   s.poly([[X-9,Y-5],[X+9,Y-5],[X+9,Y+5],[X-9,Y+5]],'#0a0f22');s.rect(X-7,Y-3,14,7,'#1d6fb0');s.rect(X-5,Y-2,10,5,'#58d0f4');s.rect(X-2,Y-1,4,3,'#ffffff');
   const on=!t||Math.floor(t*3)%2;for(const k of[-1,1]){s.rect(X+k*11-1,Y-1,2,3,on?'#5cf29a':'#1c6a4c');}
   p.put(s,'#05040f')}
  /* your ship, seen from behind, lining up */
  {const k=t?(t*.11)%1:.3,sc=1,x=Math.round(mix(128,113,k)+Math.sin(t*1.1)*2),y=Math.round(mix(92,78,k)+Math.cos(t*.9)*2),s=new Px();
   s.poly([[x-22,y+7],[x-4,y-5],[x+4,y-5],[x+22,y+7],[x+6,y+6],[x-6,y+6]],(a,b)=>a<x-3?ramp(['#8c2c34','#c8444a','#f07a64'],1.5+(x-a)*.02-(b-y)*.14,a,b):a>x+3?'#8c2c34':'#c8444a');
   s.poly([[x-5,y+6],[x-7,y-2],[x-2,y-10],[x+2,y-10],[x+7,y-2],[x+5,y+6]],(a,b)=>ramp(['#4c5880','#7f8db4','#bac6de','#f2f7ff'],2-(a-x)*.24-(b-y)*.07,a,b));
   s.poly([[x-2,y-8],[x+2,y-8],[x+3,y-3],[x-3,y-3]],'#163a6a');s.line(x-1,y-7,x-2,y-4,'#7fdcff');
   s.rect(x-22,y+4,2,7,'#bac6de');s.rect(x+21,y+4,2,7,'#7f8db4');
   for(const q of[-8,8]){s.rect(x+q-3,y+1,6,7,'#2b3252');s.rect(x+q-3,y+1,2,7,'#7f8db4')}
   p.put(s,'#05040f');for(const q of[-8,8]){const L=7+(t?Math.floor(t*17+q)%3*2:1);p.ell(x+q,y+7,2,1.6,'#ffffff');for(let i=0;i<L;i++){const w=2.4*(1-i/L);for(let a=-w;a<=w;a++)p.p(x+q+a,y+9+i,i<2?'#ffffff':i<L*.5?'#7fe6ff':'#2f86e0')}}}
  /* a raider slipping in behind */
  if(t){const k=(t*.16)%1,x=170-k*200,y=16+k*14;p.poly([[x,y],[x+13,y-4],[x+10,y],[x+13,y+4]],'#c8e06a');p.poly([[x,y],[x+13,y+4],[x+10,y]],'#5c7a2c');p.rect(x+12,y-1,5,2,'#ffb04c');if(k>.35&&k<.5)p.line(x-4,y+1,x-40,y+12,Math.floor(t*12)%2?'#ff5a4c':'#ffd0a0')}
},

castaway(p,t){
  /* dusk */
  p.grad(0,0,160,62,['#1c1d4e','#3b2a6e','#7a3a84','#c8527e','#f5846a','#ffbd6e','#ffe6a0']);
  p.ell(112,50,15,15,(x,y)=>y>=62?null:y>50&&(y-50)%4===0?null:'#fff3c4');
  for(const[x,y,w,c]of[[28,20,26,0],[60,31,34,1],[134,24,22,0],[18,42,20,1],[96,14,16,0]])for(let j=0;j<5;j++){const o=Math.round((t*1.2)%200),ww=w*(1-Math.abs(j-3)*.24);p.each(Math.round(x-ww/2)+(o>0?Math.round(t*1.5)%40:0),y+j,Math.round(ww),1,(a,b)=>rnd(a>>1,b,x)>.86?null:j<2?(c?'#ffb48c':'#d8688e'):(c?'#d8607c':'#84407e'))}
  /* sea with the sun's path */
  p.each(0,62,160,26,(x,y)=>{const d=(y-62)/26,w=Math.sin(x/(2.5+d*5)+Math.sin(y*1.7+t*1.3)*2.5+y*2.1+t*1.7),pth=Math.abs(x-112)<7+d*16;if(pth&&w>-.15)return w>.55?'#fff3c4':'#ffb46c';return ramp(['#f08a7a','#a85490','#5a4494','#2c3c86','#1e4a86'],d*3.6+.5-(w>.86?1.3:0),x,y)});
  /* a ship on the horizon */
  {const x=Math.round(t?30+(t*5)%110:52);p.poly([[x-10,61],[x+10,61],[x+7,65],[x-7,65]],'#3a1f48');p.rect(x-1,44,1,17,'#3a1f48');p.poly([[x-2,46],[x-2,59],[x-10,59]],'#ffe6c8');p.poly([[x+1,45],[x+1,59],[x+9,59],[x+6,51]],'#ffc8a0');p.rect(x-1,43,4,1,'#e04a50')}
  /* headland */
  p.poly([[160,46],[150,48],[144,54],[136,58],[130,62],[130,64],[160,64]],(x,y)=>ramp(['#2a1a48','#4a2a5e','#7a3e6c'],1.6-(x-130)*.04+(noise(x/3,y/3,2)-.5),x,y));
  /* beach: wet edge, foam, sand with ripples */
  const shore=x=>85+Math.sin(x/19+.6)*3-x*.02+(t?Math.sin(t*1.1+x/40)*1.2:0);
  p.each(0,78,160,32,(x,y)=>{const e=shore(x);if(y<e)return;if(y<e+1.5)return'#fff2dc';if(y<e+4)return'#b86a5c';return ramp(['#8c4c50','#c87e58','#eaae6c','#ffd796'],2.1-(y-e)*.045+(noise(x/9,y/2.4,6)-.5)*1.5+(rnd(x,y,3)>.97?1:0)-(x<60?.35:0),x,y)});
  const sh=(x,y,rx,ry)=>p.ell(x,y,rx,ry,(a,b)=>((a+b)&1)||Math.abs(a-x)<rx*.6?'#7a3e4c':null);
  /* palms */
  const palm=(x,y,h,lean,sd)=>{sh(x-14,y+1,18,2);const sway=t?Math.sin(t*1.2+sd)*1.6:0;let X=x,Y=y;for(let i=0;i<=h;i++){const k=i/h;X=x+lean*k*k+sway*k*k;Y=y-i;const w=4.4-k*2;p.rect(X-w/2,Y,Math.round(w),1,'#5a2f3c');p.rect(X+w/2-1.5,Y,1,1,i%4<2?'#c87e58':'#8c4c50');if(i%4===0)p.rect(X-w/2,Y,Math.round(w),1,'#3a1f38')}
    for(const[a,l,dr]of[[-2.95,24,15],[-2.45,23,8],[-1.9,17,3],[-1.15,18,3],[-.6,24,9],[-.1,25,16],[2.7,15,15],[.5,15,15]]){const lit=Math.cos(a)>0;for(let i=0;i<=l;i++){const k=i/l,fx=X+Math.cos(a)*i+sway*k*1.4,fy=Y+Math.sin(a)*i*.8+dr*k*k*1.25,w=Math.sin(Math.min(1,k*1.15+.12)*Math.PI)*4.2;for(let j=0;j<w;j++)p.p(fx,fy+j,(i+j)%3===0&&j>1?'#1c2c3c':j<1?(lit?'#f0b45c':'#5a9a64'):lit?'#3f8a58':'#1f5a50')}}
    p.ell(X-2,Y+3,2,2,'#6a3430');p.ell(X+2,Y+4,2,2,'#8c4c38');p.p(X+2,Y+3,'#e8a060')};
  palm(30,100,58,13,1);palm(13,108,46,-5,2.4);
  /* lean-to */
  sh(70,105,22,2);p.poly([[52,104],[69,79],[75,79],[90,104]],'#4a2434');p.poly([[46,104],[66,76],[72,77],[62,104]],(x,y)=>ramp(['#6a3430','#a85c3c','#d8924c','#f6c46c'],1.7+((x+y*2)%5-2)*.42+(noise(x/2,y/3,4)-.5)*1.4,x,y));p.poly([[72,77],[76,77],[94,104],[89,104]],'#8c4c38');p.line(66,76,77,74,'#e8a060',2);p.rect(70,96,9,8,'#2a1428');
  /* raft pulled up on the sand */
  sh(138,103,20,3);for(let i=0;i<5;i++){p.rect(121+i*2,92+i*2,32,2,i&1?'#a8683c':'#d08c4c');p.rect(121+i*2,93+i*2,32,1,'#6a3a30');p.p(153+i*2,92+i*2,'#ffd796')}p.line(127,91,135,102,'#ffe6b4',1);p.line(147,91,155,102,'#ffe6b4',1);
  p.rect(139,66,2,28,'#6a3a30');p.rect(140,66,1,28,'#d08c4c');{const b=t?Math.sin(t*2.2)*2:0;p.poly([[142,67],[142,88],[156+b,86],[152+b*.6,76]],(x,y)=>x>148+b*.5?'#fff0d4':'#e8c8b4')}
  /* fire */
  {const x=104,y=101;sh(x,y+3,10,2);p.line(x-7,y+3,x+5,y-1,'#6a3430',2);p.line(x+7,y+3,x-5,y-1,'#8c4c38',2);const f=t?Math.floor(t*10)%3:0,F=[['.....o.....','....oo..o..','..o.oyo.o..','..ooyyoo...','.ooyyyyoo..','.oyywwyyo..','.oyywwwyo..','..oywwyo...'],['......o....','...o.oo....','...oooyo...','..ooyyyo.o.','.ooyyyyoo..','.oyywwyyoo.','.oywwwwyo..','..oywwyo...'],['...o.......','...oo..o...','..ooy.oo...','.o.oyyyoo..','..oyyyyyo..','.ooyywwyo..','.oywwwwyo..','..oywwyo...']][f];p.spr(x-5,y-8,F,{o:'#ff6a34',y:'#ffc44c',w:'#fffbe0'});
   for(let i=0;i<14;i++){const q=((t?t*.16:0)+i/14)%1,w=2+q*5;p.ell(x+Math.sin(q*7+i+t)*3+q*10,y-12-q*58,w,w*.7,(a,b)=>BAYER[(b&3)*4+(a&3)]<.34*(1-q)?'#e8b8b0':null)}}
  /* you, waving */
  {const s=new Px(),x=85,y=84,w=t?Math.round(Math.sin(t*7)*2):0;
   s.rect(x-2,y-7,5,5,'#e8a070');s.rect(x+1,y-7,2,5,'#ffcb94');s.rect(x-3,y-9,6,3,'#4a2430');s.p(x+2,y-5,'#3a1428');s.rect(x-2,y-3,4,2,'#4a2430');
   s.rect(x-3,y-1,7,9,'#f4ece0');s.rect(x-3,y-1,2,9,'#b89cac');s.rect(x-3,y+8,7,5,'#3c5a94');s.rect(x-3,y+8,2,5,'#26386c');s.rect(x-3,y+13,2,7,'#b87058');s.rect(x+2,y+13,2,7,'#f0ac7c');
   s.line(x+4,y,x+8,y-7-w,'#ffcb94',2);s.line(x-4,y,x-7,y+6,'#b87058',2);p.put(s,'#2a1428');p.each(x-3,y+20,8,2,(a,b)=>'#7a3e4c')}
}
};
/* ---- shared by several pictures ---- */
const STONE=['#14101f','#2a2438','#453d55','#655c74','#8d849a','#bdb5c0','#ece6e4'],WOOD=['#2a1420','#54301f','#85502c','#bb7c40','#e6b06a'];
/* a slanted board: tiles are diamonds, tw and th are half a tile wide and high */
const iso=(ox,oy,tw,th)=>{const P=(x,y,z=0)=>[ox+(x-y)*tw,oy+(x+y)*th-z];
  return{P,tile:(p,x,y,c,w=1,d=1,z=0)=>p.poly([P(x,y,z),P(x+w,y,z),P(x+w,y+d,z),P(x,y+d,z)],c),
  box:(p,x,y,w,d,h,top,left,right,z=0)=>{p.poly([P(x,y+d,z+h),P(x+w,y+d,z+h),P(x+w,y+d,z),P(x,y+d,z)],left);p.poly([P(x+w,y,z+h),P(x+w,y+d,z+h),P(x+w,y+d,z),P(x+w,y,z)],right);p.poly([P(x,y,z+h),P(x+w,y,z+h),P(x+w,y+d,z+h),P(x,y+d,z+h)],top)}}};
const soft=(p,x,y,rx,ry,c='#0d0914')=>p.ell(x,y,rx,ry,(a,b)=>((a+b)&1)?c:null);
/* a round glow that lightens what is under it */
const glow=(p,x,y,r,c,s=.7)=>{const q=rgb(c);p.each(Math.max(0,Math.floor(x-r)),Math.max(0,Math.floor(y-r)),Math.ceil(r*2)+1,Math.ceil(r*2)+1,(a,b)=>{if(a>=p.w||b>=p.h)return;const d=Math.hypot(a-x,b-y)/r;if(d>=1)return;const m=Math.floor((1-d)*(1-d)*s*6+BAYER[(b&3)*4+(a&3)])/6;if(!m)return;const o=p.get(a,b);return[mix(o[0],q[0],m),mix(o[1],q[1],m),mix(o[2],q[2],m)]})};
const flame=(p,x,y,t,k=0)=>{const f=((Math.floor(t*9+k)%3)+3)%3;p.spr(x-2,y-7,[['..o..','..o..','.oyo.','.oyo.','oywyo','oywyo','.ywy.'],['.o...','..o..','..yo.','.oyo.','.ywyo','oywyo','.ywy.'],['...o.','.o...','.oy..','.oyo.','oywy.','oywyo','.ywy.']][f],{o:'#ff7a2e',y:'#ffc94d',w:'#fff6cf'})};
/* a small person, 12 wide and 17 high, standing on x,y. Letters: h hair or helmet, f face, d eyes, b body, B body in shade, a arms, l legs, k boots */
const MAN=['....hhhh....','...hhhhhh...','...hffffh...','...fdffdf...','....ffff....','...bbbbbB...','..abbbbbBa..','.aabbbbbBaa.','.a.bbbbbB.a.','.f.bbbbbB.f.','...bbbbBB...','...llllll...','...ll..ll...','...ll..ll...','...ll..ll...','..kkk..kkk..'],MAN2=[...MAN.slice(0,12),'...lll.ll...','..ll....ll..','..ll....kkk.','.kkk........'];
const man=(p,x,y,c,o={})=>{const s=new Px();s.spr(Math.round(x)-6,Math.round(y)-16,o.step?MAN2:MAN,{d:'#2a1620',k:'#2a1620',...c},o.flip);o.add?.(s,Math.round(x),Math.round(y));p.put(s,o.edge||'#0d0914')};

Object.assign(PIXEL,{
cryptward(p,t){
  const I=iso(80,24,11,5.5),{P}=I,N=6;
  p.blit(keep('cryptward',p=>{
    p.each(0,0,160,110,(x,y)=>ramp(['#08060f','#120d20','#1d1530'],1.9-Math.hypot((x-80)/60,(y-58)/42)*1.2+(noise(x/9,y/6,3)-.5)*.6,x,y));
    /* the slab under the board */
    I.box(p,0,0,N,N,9,'#2a2438',(x,y)=>ramp(STONE,1.5+(noise(x/5,y/3,2)-.5)*1.6,x,y),(x,y)=>ramp(STONE,.7+(noise(x/5,y/3,2)-.5)*1.2,x,y),-9);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const v=rnd(x,y,7);I.tile(p,x,y,'#2a2438');I.tile(p,x+.05,y+.05,(a,b)=>ramp(STONE,2.5+v*1+(noise(a/3,b/2,x+y*9)-.5)*1.3,a,b),.88,.88)}
    /* a red rug */
    I.tile(p,1.5,2.1,'#5a1428',3,2);I.tile(p,1.65,2.25,'#9c2a38',2.7,1.7);I.tile(p,1.85,2.45,'#c8484a',2.3,1.3);I.tile(p,2.5,2.8,'#e9b94e',1,.6);
    /* two brick walls behind */
    for(const s of[0,1]){const A=s?P(0,0):P(0,N),B=s?P(N,0):P(0,0),lo=Math.min(A[0],B[0]),hi=Math.max(A[0],B[0]);
      for(let x=Math.round(lo);x<hi;x++){const k=(x-A[0])/(B[0]-A[0]),yb=Math.round(mix(A[1],B[1],k));for(let j=0;j<21;j++){const u=k*18+((j/4|0)&1)*.5,e=(u%1)<.1||j%4===0;p.p(x,yb-1-j,j>18?STONE[s?5:4]:e?STONE[s?1:0]:ramp(STONE,(s?3.3:2.3)+(rnd(Math.floor(u),j/4|0,s)-.5)*1.3,x,yb-j))}}}
    /* an arched door, a banner, a shelf */
    {const q=P(3.7,0);for(let i=0;i<13;i++){const x=q[0]-3+i,y0=q[1]+(-3+i)*.5-1,h=15-Math.round(Math.abs(i-6)**2*.11);for(let j=0;j<h;j++)p.p(x,y0-j,i===0||i===12||j>h-2?STONE[5]:(i%4===1?WOOD[1]:WOOD[2]))}p.p(q[0]+6,q[1]-4,'#ffd75e')}
    {const q=P(0,2.6);for(let i=0;i<9;i++)for(let j=0;j<12-(i%4===0?2:0);j++)p.p(q[0]-4+i,q[1]-17-(-4+i)*.5+j,i<2||i>6?'#e9b94e':'#2f5f9c')}
    for(const[x,y]of[[1.5,0],[0,4.6]]){const q=P(x,y);p.rect(q[0]-1,q[1]-13,2,6,WOOD[2])}
    /* chest and table */
    soft(p,...P(5.1,1.2),8,4);I.box(p,4.7,.6,.9,.9,5,WOOD[3],WOOD[2],WOOD[1]);I.box(p,4.7,.6,.9,.9,3,WOOD[4],WOOD[3],WOOD[2],5);{const q=P(5.15,1.5);p.rect(q[0]-1,q[1]-6,3,3,'#ffd75e')}
    I.box(p,.5,4.3,1.2,.9,6,WOOD[3],WOOD[2],WOOD[1]);{const q=P(1.1,4.7,6);p.rect(q[0]-3,q[1]-4,2,4,'#54d6a0');p.rect(q[0]+1,q[1]-2,4,2,'#f2dfb8')}
  }));
  for(const[x,y,k]of[[1.5,0,0],[0,4.6,1]]){const q=P(x,y);glow(p,q[0],q[1]-15,24+(t?Math.sin(t*9+k)*1.5:0),'#ffb04c',.55);flame(p,q[0],q[1]-12,t,k)}
  /* a hero walks up, they clash, he walks back: one loop every six seconds */
  const c=t%6,k=t?(c<2?c/2:c<3.2?1:c<5.2?1-(c-3.2)/2:0):.45,hx=mix(1.6,3.5,k),hy=mix(4.9,2.9,k),h=P(hx,hy),m=P(4.5,2.5),hit=t&&c>2&&c<3.2,sw=hit?Math.sin(c*16):.2;
  const foe=!(t&&c>3&&c<5.6);if(foe)soft(p,m[0],m[1],8,3);soft(p,h[0],h[1],8,3);
  if(foe)man(p,m[0],m[1]+(t?Math.round(Math.sin(t*5)*.6):0),{h:'#7cb23c',f:'#8fca4a',d:'#ff3c30',b:'#7a3a5c',B:'#54264a',a:'#7cb23c',l:'#54301f'},{add:(s,x,y)=>{s.rect(x-5,y-14,2,2,'#a6d85a');s.rect(x+3,y-14,2,2,'#a6d85a');s.line(x-8,y-5,x-10-(hit?2:0),y-15,WOOD[2],2);s.rect(x-12,y-18,4,5,STONE[4])}});
  man(p,h[0],h[1],{h:'#c8703a',f:'#f8cfa0',b:'#4f7ac0',B:'#2c4a86',a:'#f0b888',l:'#6a4428'},{step:t&&!hit&&k>0&&k<1&&Math.floor(t*6)%2,add:(s,x,y)=>{s.line(x+6,y-7,x+9+sw*4,y-18+Math.abs(sw)*3,'#dfe8f8',2);s.line(x+4,y-8,x+8,y-7,'#e9b94e');s.ell(x-6,y-7,3,4,(a,b,u)=>u<-.2?'#e9b94e':'#b8404a')}});
  if(hit&&Math.floor(c*8)%2)for(let a=0;a<8;a++){const r=4+(a&1)*4;p.line(m[0]-7+Math.cos(a*.785)*2,m[1]-12+Math.sin(a*.785)*2,m[0]-7+Math.cos(a*.785)*r,m[1]-12+Math.sin(a*.785)*r,a&1?'#ffd75e':'#ffffff')}
  /* dice with a skull and a shield */
  const die=(x,y,f)=>{p.rect(x-1,y-1,17,17,'#0d0914');p.rect(x,y,15,15,'#cfc0b4');p.rect(x,y,15,13,'#fff8ec');p.rect(x,y,1,13,'#ffffff');if(f)p.spr(x+3,y+2,['..ddddd..','.ddddddd.','.d..d..d.','.d..d..d.','.ddd.ddd.','..ddddd..','..d.d.d..'],{d:'#8c2436'});else p.spr(x+3,y+2,['bbbbBBBBB','bbbbBBBBB','bbbbBBBBB','bbbbBBBBB','.bbbBBBB.','..bbBBB..','...bBB...','....B....'],{b:'#4f9bf0',B:'#2f5f9c'})};
  const r=t?Math.floor(t/3):0,sp=t&&t%3<.6;die(6,88-(sp?Math.round(Math.abs(Math.sin(t*14))*5):0),sp?Math.floor(t*14)%2:r%2===0);die(25,90-(sp?Math.round(Math.abs(Math.cos(t*14))*5):0),sp?Math.floor(t*14+1)%2:r%3===1);
},

longshot(p,t){
  const hy=x=>82-27*Math.exp(-((x-84)**2)/(2*24*24))-5*Math.sin(x/21)-2*Math.sin(x/6);
  p.blit(keep('longshot',p=>{
    p.grad(0,0,160,92,['#2f6fc0','#4f9ade','#86c6ee','#c8e8f2','#fbeec0']);
    /* far hills, woods, then the ridge in layers of earth */
    for(const[b,a,f,sd,cs]of[[70,18,24,3,['#5f86b4','#86a8c8','#a8c4d4']],[80,16,15,5,['#3c6e74','#5a9080','#86b48c']]])for(let x=0;x<160;x++){const y0=Math.round(b-noise(x/f,sd,sd)*a-noise(x/5,sd,1)*3);for(let y=y0;y<110;y++)p.p(x,y,ramp(cs,1.5-(y-y0)*.06+(noise(x/4,y/4,sd)-.5),x,y))}
    for(let x=0;x<160;x++){const y0=Math.round(hy(x)),sl=(hy(x+3)-hy(x-3))/6;for(let y=y0;y<110;y++){const d=y-y0,b=d+noise(x/11,y/9,8)*7;p.p(x,y,d<2?(sl>.15?'#a6d85a':'#7cc04a'):d<5+noise(x/2,1,4)*3?ramp(['#2f7a3c','#4da044'],.5+sl*2,x,y):ramp(Math.floor(b/9)%2?['#5a2f2a','#8c4f34','#b87642']:['#6e3a2c','#a8683c','#dc9a58'],1+sl*1.2+(noise(x/3,y/2,6)-.5)*1.6,x,y))}}
    for(const[x,s]of[[58,1],[66,.8],[104,1],[112,.85],[119,.7]]){const y=Math.round(hy(x));p.rect(x,y-3,2,5,'#54301f');for(let k=0;k<3;k++)p.poly([[x-5*s+k,y-3-k*4],[x+1,y-11-k*4*s],[x+7*s-k,y-3-k*4]],(a)=>a>x+1?'#1f5c40':'#3f9a58')}
  }));
  /* clouds show the wind */
  for(const[x0,y,s]of[[30,16,1],[104,9,.8],[138,26,.65]]){const x=(x0+t*7)%200-20;for(const[a,b,r]of[[-12,2,6],[-3,-2,8],[8,0,7],[16,3,5]])p.ell(x+a*s,y+b*s,r*s*1.2,r*s*.8,(i,j,u,v)=>v>.25?'#b4d4ea':v>-.3?'#e6f2f6':'#ffffff')}
  const tank=(x,d,c)=>{const y=Math.round(hy(x));const s=new Px(),L=c?['#7e2038','#c83c44','#f0786a']:['#1b458e','#2f7fd0','#86c6f4'];
    s.line(x+d*3,y-10,x+d*13,y-18,'#3a3550',3);s.line(x+d*3,y-11,x+d*13,y-19,'#8b849c');s.ell(x,y-9,6,4,(a,b,u,v)=>v<-.3?L[2]:u*d<-.3?L[0]:L[1]);s.poly([[x-10,y-8],[x+10,y-8],[x+12,y-3],[x-12,y-3]],(a,b)=>b<y-6?L[2]:L[1]);
    s.ell(x,y-2,12,3,'#2a2438');for(let i=-9;i<=9;i+=4.5)s.ell(x+i,y-2,1.5,1.5,'#8b849c');p.put(s,'#140d1c')};
  tank(22,1,0);tank(139,-1,1);
  /* the shell, its trail, and the hit */
  const c=t?(t%3.4)/2.3:.56,at=k=>[35+k*102,hy(22)-20-100*k*(1-k)*1.5+k*8],q=Math.min(1,c);
  for(let k=0;k<q;k+=.022){const a=at(k),o=q-k;if(rnd(k*1000,1)<1-o*.7)p.ell(a[0],a[1],o*2,o*2,(i,j)=>BAYER[(j&3)*4+(i&3)]<.75-o?'#ffffff':null)}
  if(c<1){const a=at(q);p.rect(a[0]-2,a[1]-2,4,4,'#2a1620');p.rect(a[0]-2,a[1]-2,2,2,'#ffb04c')}
  else if(t){const r=(c-1)*34,b=at(1);for(const[k,w]of[['#7a3a34',1],['#ff6a34',.82],['#ffc44c',.58],['#fffbe0',.3]])p.ell(b[0],b[1],r*w,r*w*.9,(i,j)=>noise(i/3,j/3,9)>c*.9-.75?k:null);for(let i=0;i<12;i++)p.rect(b[0]+Math.cos(i*.52+3.4)*r*1.5,b[1]-Math.abs(Math.sin(i*.9))*r*1.4+r*r*.03,2,2,'#5a2f2a')}
  if(t&&t%3.4<.16)p.ell(36,hy(22)-20,5,4,'#fff6cf');
  /* a flag on the ridge flies with the wind */
  {const y=Math.round(hy(85));p.rect(85,y-19,2,20,'#3a2420');p.rect(85,y-19,1,20,'#bb7c40');for(let i=0;i<14;i++){const b=Math.round(Math.sin(i*.55-t*6)*(1+i*.1));p.rect(87+i,y-19+b,1,7,i%5<1?'#ffd24a':b>0?'#c8303a':'#f0685a')}}
},

funrunner(p,t){
  const Z=t*3.4,bx=t?Math.sin(t*.7)*20:14,by=t?Math.cos(t*.5)*6:-4,A=t?Math.sin(t*1.6)*.75:.25;
  const W=[['#0c0a2a','#1b1a5c','#2f37a0','#4f6ae0','#8fb4ff'],['#1c0730','#46105c','#861c84','#d23c9c','#ff94c0']];
  p.each(0,0,160,110,(x,y)=>{
    /* the tube bends: the far centre is pushed aside, the near one is not */
    let lo=.3,hi=11;for(let i=0;i<9;i++){const z=(lo+hi)/2,k=Math.min(1,z/9);Math.hypot(x-80-bx*k,(y-53-by*k)*1.15)*z<46?lo=z:hi=z}
    const z=(lo+hi)/2,k=Math.min(1,z/9),dx=x-80-bx*k,dy=(y-53-by*k)*1.15;if(z>3.6)return ramp(['#1b1a5c','#1a0a34','#5c1470','#c8409c','#ffb0c8','#fff0c0','#ffffff'],(z-3.6)*.95,x,y);
    const a=(Math.atan2(dy,dx)/Math.PI*6+12.5)%12,s=Math.floor(a),fa=a-s,d=z*1.7+Z,n=Math.floor(d),fd=d-n,far=clamp(1.15-z/6),ring=fd<.05+z*.014,seam=fa<.04||fa>.96;
    /* lights along the seams, boost pads, plain panels */
    const pad=rnd(s,n,5)>.93&&(s>1&&s<5);
    if(pad&&!ring&&!seam){const v=Math.abs(fa-.5)*1.6,u=(fd+v+t*3)%.5;return u<.25?'#ffe14d':'#ff8a2e'}
    if(ring)return ramp(['#0c1434','#165a90','#2fb4e4','#8cf4ff'],far*2.9,x,y);
    const C=W[s%2];if(seam)return C[far>.5?3:1];
    return ramp(C,far*(1.9+rnd(s,n,1)*.5)+(fa<.16?.8:fa>.86?-.8:0)+(fd>.9?-.7:0),x,y)});
  /* speed streaks */
  for(let i=0;i<16;i++){const a=rnd(i,1)*6.283,k=((t*1.7+rnd(i,2))%1)**2,r=10+k*84;if(t||i<9)p.line(80+bx*(1-k)+Math.cos(a)*r,53+by*(1-k)+Math.sin(a)*r*.87,80+bx*(1-k)+Math.cos(a)*(r+3+k*16),53+by*(1-k)+Math.sin(a)*(r+3+k*16)*.87,k>.3?'#ffffff':'#8fb4ff')}
  /* a star to catch */
  {const k=t?((t*.55)%1)**2:.22,x=80+bx*(1-k)-30*k*1.6,y=53+by*(1-k)+26*k*1.7,r=2+k*13;p.poly(Array.from({length:10},(_,i)=>{const q=i&1?r*.45:r,a=i*Math.PI/5-1.571+t*2;return[x+Math.cos(a)*q,y+Math.sin(a)*q]}),(a,b)=>b<y?'#fff6b0':'#ffc42e')}
  /* the sled */
  {const s=new Px(),x=Math.round(80-Math.sin(A)*44),y=Math.round(88-(1-Math.cos(A))*26),b=Math.round(A*7);
    s.poly([[x-21,y+5+b],[x-4,y-6],[x+4,y-6],[x+21,y+5-b],[x+17,y+9-b],[x-17,y+9+b]],(a,c)=>a<x-3?ramp(['#c83c44','#f0685a','#ffb08c'],1.3-(c-y)*.15,a,c):a>x+3?'#8c2436':'#c83c44');
    s.poly([[x-6,y+8],[x-7,y-3],[x-2,y-12],[x+2,y-12],[x+7,y-3],[x+6,y+8]],(a,c)=>ramp(['#5a6296','#9aa8d0','#dfe6fa','#ffffff'],2-(a-x)*.24-(c-y)*.06,a,c));s.poly([[x-2,y-10],[x+2,y-10],[x+4,y-3],[x-4,y-3]],'#12203c');s.line(x-1,y-9,x-2,y-5,'#7fdcff');
    s.rect(x-23,y+1+b,3,9,'#dfe6fa');s.rect(x+21,y+1-b,3,9,'#9aa8d0');p.put(s,'#0c0a1c');
    for(const q of[-9,0,9]){const L=5+(t?(Math.floor(t*19+q)%3+3)%3*2:2);p.ell(x+q,y+8-q*A*.7,2.4,2,'#ffffff');for(let i=0;i<L;i++)p.rect(x+q-Math.round(2*(1-i/L)),y+10-q*A*.7+i,1+2*Math.round(2*(1-i/L)),1,i<2?'#fff6cf':i<L*.6?'#ffc42e':'#ff6a34')}}
},

underdeck(p,t){
  const cx=80,cy=48,H=keep('underdeck',()=>{const H={v:new Float32Array(17600),k:new Uint8Array(17600)};
    for(let y=0;y<110;y++)for(let x=0;x<160;x++){const u=(x-cx+.01)/62,v=(y-cy+.01)/50,o=y*160+x,m=Math.max(Math.abs(u),Math.abs(v));if(m<.27){H.k[o]=9;continue}
      if(Math.abs(u)>=Math.abs(v)){const z=1/Math.abs(u),Y=v*z,a=z*1.1,f=a%1,e=.05;let g=.7+rnd(Math.floor(a),Y>.1?1:0,4)*.25,k=0;
        if(f<e||Math.abs(Y-.1)<.025*z)g=.25;else if(f<e*2)g=1.2;if(Y>.84)g*=.5;if(Y<-.62&&Y>-.74)k=1;if(Y>.16&&Y<.28&&f>.2&&f<.8)k=2;if(Math.abs(f-.12)<.02&&Math.abs(Math.abs(Y+.35)-.3)<.03)g=1.5;
        H.v[o]=g*clamp(1.5-z*.3,.2,1.4);H.k[o]=k}
      else{const z=1/Math.abs(v),X=u*z,a=z*1.6,f=a%1,b=(X*1.5+6)%1,fl=v>0;let g=fl?.55:.42;if(f<.07||b<.05)g*=.35;else if(fl&&((Math.floor(f*8)+Math.floor(b*8))&1))g*=1.28;let k=0;if(!fl&&Math.abs(X)<.26&&f>.15&&f<.75)k=3;
        H.v[o]=g*clamp(1.6-z*.3,.2,1.5);H.k[o]=k}}return H});
  const S=['#05080e','#0e1822','#1a2c3a','#2c4858','#48707e','#7ca4a8','#c4dcd6'],blink=t?Math.sin(t*6)>0:1,fk=t&&Math.sin(t*23)*Math.sin(t*7)>.72?.5:1;
  p.each(0,0,160,110,(x,y)=>{const o=y*160+x,k=H.k[o],v=H.v[o];if(k===9)return;if(k===1)return ramp(['#5a1420','#c8303a','#ff8a6a'],v*(blink?2.2:.9),x,y);if(k===2)return((x+y)>>2)&1?ramp(['#4a3410','#c88a1c','#ffd24a'],v*2,x,y):'#14161c';if(k===3)return ramp(['#48707e','#a8e6e0','#ffffff'],v*3*fk,x,y);return ramp(S,v*4.3,x,y)});
  /* the lift door at the far end */
  p.rect(63,35,34,27,S[2]);p.rect(65,37,30,25,S[4]);p.rect(65,37,30,1,S[6]);p.rect(79,37,2,25,S[1]);for(const x of[68,84]){p.rect(x,41,8,7,S[3]);p.rect(x,41,8,1,S[2]);p.rect(x+1,51,6,7,S[3])}p.rect(72,32,16,4,'#14161c');p.rect(73,33,14,2,blink?'#5cf29a':'#1c6a4c');
  /* a guard: armoured, red visor, rifle */
  {const s=new Px(),x=Math.round(100+(t?Math.sin(t*1.1)*8:0)),y=92+(t?Math.round(Math.abs(Math.sin(t*5))*-1.4):0),G=['#2a3240','#46566a','#6e8496','#a8bcc4','#e4eeec'],w=t?Math.round(Math.sin(t*5)*2):0;
    s.poly([[x-8,y-22],[x-1,y-22],[x-2,y-2],[x-8-w,y-2]],(a)=>a<x-5?G[3]:G[2]);s.poly([[x+1,y-22],[x+8,y-22],[x+9+w,y-2],[x+3,y-2]],(a)=>a<x+4?G[2]:G[1]);s.rect(x-10-w,y-3,9,4,G[0]);s.rect(x+2+w,y-3,9,4,G[0]);s.rect(x-8,y-13,6,3,G[4]);s.rect(x+2,y-13,6,3,G[3]);
    s.poly([[x-10,y-42],[x+10,y-42],[x+8,y-21],[x-8,y-21]],(a,b)=>ramp(G,2.6-(a-x)*.13-(b-y+32)*.06,a-x,b-y));s.rect(x-5,y-38,10,7,G[1]);s.rect(x-4,y-37,8,1,G[3]);s.rect(x-3,y-34,2,2,'#5cf29a');s.rect(x+1,y-34,2,2,'#ffb43a');s.rect(x-8,y-24,16,2,G[0]);
    s.ell(x-12,y-39,5,5,(a,b,u,v)=>ramp(G,2.8-u-v*1.4,a-x,b-y));s.ell(x+12,y-39,5,5,(a,b,u,v)=>ramp(G,1.8-u-v*1.4,a-x,b-y));
    s.ell(x,y-50,7,8,(a,b,u,v)=>ramp(G,2.5-u*1.2-v*1.3,a-x,b-y));s.rect(x-6,y-53,13,5,'#14161c');s.rect(x-5,y-52,11,3,'#c8282c');s.rect(x-5,y-52,4,1,'#ffb09a');s.rect(x+(t?Math.round(Math.sin(t*3)*3):1),y-51,3,1,'#fff0d0');s.rect(x-3,y-45,7,2,G[0]);
    s.line(x-13,y-35,x-9,y-27,G[3],4);s.line(x+13,y-35,x+6,y-28,G[1],4);s.line(x-22,y-25,x+9,y-29,'#14161c',5);s.line(x-22,y-27,x+6,y-31,G[2],1);s.rect(x-3,y-27,4,7,'#14161c');p.put(s,'#05080e');
    if(t&&(t%1.7)<.12){p.ell(x-25,y-25,6,5,'#ffc44c');p.ell(x-25,y-25,3,3,'#ffffff')}}
  /* the keycard, turning */
  {const w=t?Math.round(Math.abs(Math.cos(t*2.4))*6):6,x=40,y=70+(t?Math.round(Math.sin(t*3)*2):0);glow(p,x,y,16,'#ffe14d',.55);p.rect(x-w-1,y-6,w*2+2,11,'#3a2a10');p.rect(x-w,y-5,w*2,9,'#ffd24a');p.rect(x-w,y-5,w*2,2,'#fff6b0');if(w>3)p.rect(x-w+1,y,3,3,'#c8303a')}
  /* your gun */
  {const k=t&&t%1.3<.14?4:0,x=72,y=86+k;const g=new Px();/* two gloved hands round the grip, the slide between them */
    g.ell(x-9,y+19,11,9,(a,b,u,v)=>ramp(S,2.6-u-v*1.2,a,b));g.ell(x+12,y+20,11,9,(a,b,u,v)=>ramp(S,2.2-u-v*1.2,a,b));for(let i=0;i<3;i++){g.rect(x-15+i,y+15+i*4,9,1,S[1]);g.rect(x+10-i,y+16+i*4,9,1,S[1])}
    g.poly([[x-7,y+26],[x-6,y+2],[x+9,y+2],[x+10,y+26]],(a,b)=>ramp(['#0c1016','#1e2630','#3a4654','#66788a'],2.4-(a-x+6)*.13,a,b));g.rect(x-6,y+1,15,2,'#8ca0b0');g.rect(x-6,y-2,4,4,'#1e2630');g.rect(x+5,y-2,4,4,'#1e2630');g.rect(x-5,y-1,1,1,'#5cf29a');g.rect(x+7,y-1,1,1,'#5cf29a');g.rect(x+1,y-4,2,5,'#ffb43a');for(let i=0;i<4;i++)g.rect(x-5+i*4,y+8,2,10,'#0c1016');p.put(g,'#05080e');if(k){p.ell(x+2,y-13,8,9,'#ffc44c');p.ell(x+2,y-13,4,6,'#ffffff')}}
},

stoppress(p,t){
  p.blit(keep('stoppress',p=>{
    /* panelled wall and boards */
    p.each(0,0,160,78,(x,y)=>y>52?ramp(WOOD,1.6+(x%14<1?-1.2:x%14<2?.9:0)+(y===53?1.6:0)+(noise(x/8,y/3,3)-.5)*.6,x,y):ramp(['#1c3a3c','#2c5a54','#447c6a'],1.1+(x%20<10?.25:0)-Math.abs(x-52)/120+(noise(x/10,y/10,2)-.5)*.3,x,y));
    p.each(0,78,160,32,(x,y)=>{const d=y-78,u=(x-80)/(1+d*.035)+80,b=Math.floor((u+200)/13);return ramp(WOOD,1.9+rnd(b,Math.floor((d+b*7)/22),6)*.9-((u+200)%13<1?1.4:0)+(noise(x/2+b*9,y/5,4)-.5)*.5-d*.012,x,y)});
    /* window on the city at night */
    p.rect(12,8,50,38,WOOD[3]);p.rect(12,8,50,2,WOOD[4]);p.rect(15,11,44,32,'#16204c');p.grad(15,11,44,32,['#101a44','#2a3474','#6a4a8c','#c86a84']);p.ell(49,19,4,4,'#fff0c8');
    for(const[x,w,h]of[[15,8,16],[22,7,23],[28,9,13],[36,6,20],[41,8,12],[48,11,18]]){const c=x%3?'#0e1230':'#171c44';p.rect(x,43-h,w,h,c);for(let j=0;j<h-3;j+=3)for(let i=1;i<w-1;i+=2)if(rnd(x+i,j,5)>.55)p.p(x+i,45-h+j,'#ffd24a')}
    p.rect(36,11,2,32,WOOD[3]);p.rect(15,26,44,2,WOOD[3]);p.rect(10,45,54,3,WOOD[4]);p.rect(10,47,54,1,WOOD[1]);
    /* front pages on the wall */
    for(const[x,y]of[[70,12],[88,16]]){p.rect(x+1,y+1,14,19,'#12282a');p.rect(x,y,14,19,'#f2ead0');p.rect(x+1,y+2,12,3,'#2a2438');p.rect(x+1,y+7,5,5,'#8d849a');for(let j=0;j<5;j++)p.rect(x+(j<3?7:1),y+7+j*2+(j>2?1:0),j<3?6:12,1,'#8d849a')}
    /* the editor's door */
    p.rect(116,10,34,68,WOOD[1]);p.rect(118,12,30,66,WOOD[3]);p.rect(118,12,1,66,WOOD[4]);p.rect(122,16,22,26,'#ffdf8a');p.each(122,16,22,26,(x,y)=>ramp(['#e8a84c','#ffd98a','#fff4cc'],2-Math.hypot(x-133,y-26)/9,x,y));
    p.spr(123,20,['###.##..#.###.###.##.','#...#.#.#..#..#.#.#.#','##..#.#.#..#..#.#.##.','#...#.#.#..#..#.#.#.#','###.##..#..#..###.#.#'],{'#':'#54301f'});p.ell(133,36,4,5,(x,y,u,v)=>v>.2?null:'#b07a3c');p.rect(127,37,13,5,'#b07a3c');p.rect(129,31,9,1,'#b07a3c');
    p.rect(122,47,22,26,WOOD[2]);p.rect(123,48,20,24,WOOD[3]);p.rect(144,45,2,4,'#ffd75e');
    /* desk */
    soft(p,70,104,46,5);p.rect(30,74,70,5,WOOD[4]);p.rect(30,78,70,2,WOOD[1]);p.rect(32,80,66,23,(WOOD[2]));p.rect(34,82,22,19,WOOD[3]);p.rect(74,82,22,19,WOOD[3]);for(const x of[34,74])for(const y of[82,89,96]){p.rect(x,y,22,5,WOOD[3]);p.rect(x,y+5,22,1,WOOD[1]);p.rect(x+9,y+2,4,1,'#ffd75e')}p.rect(57,82,16,21,WOOD[0]);
    /* typewriter, telephone, papers */
    p.rect(52,57,15,11,'#fff8e4');p.rect(54,60,11,1,'#8d849a');p.rect(54,62,9,1,'#8d849a');p.rect(54,64,10,1,'#8d849a');p.rect(47,65,25,4,'#3a3550');p.rect(46,66,2,2,'#bdb5c0');p.rect(71,66,2,2,'#bdb5c0');p.poly([[48,68],[71,68],[74,75],[45,75]],'#2f7a6c');p.rect(48,69,23,1,'#5cb89c');for(let j=0;j<2;j++)for(let i=0;i<9;i++)p.p(49+i*2.4,71+j*2,'#f2ead0');
    p.rect(80,70,13,5,'#1c1830');p.rect(78,66,17,3,'#1c1830');p.rect(78,68,4,3,'#1c1830');p.rect(91,68,4,3,'#1c1830');p.rect(79,66,15,1,'#6d678c');p.ell(86,72,2,2,'#bdb5c0');p.rect(33,72,11,2,'#f2ead0');p.rect(34,70,11,2,'#fff8e4');
    /* lamp on a cord */
    p.rect(84,0,1,6,'#14101f');
  }));
  glow(p,68,64,48,'#ffdc8a',.5);p.poly([[78,6],[91,6],[96,13],[73,13]],'#2f8a5c');p.rect(78,6,13,1,'#86d8a0');p.rect(78,13,13,2,'#fff6cf');
  /* typing */
  if(t){const k=Math.floor(t*6)%9;p.rect(53,67,Math.max(1,k+2),1,'#3a3550');p.p(49+k*2.4,71,'#ffd75e')}
  /* the reporter */
  {const s=new Px(),x=Math.round(t?104-Math.abs(((t*.22)%2)-1)*6:104),y=104,C=['#6a4a2c','#a87c48','#d8ac6c','#f2d09a'],w=t&&Math.floor(t*3)%2;
    s.rect(x-6,y-17,5,16,'#2c3a5c');s.rect(x+1,y-17,5,16,'#1c2744');s.rect(x-8,y-2,7,3,'#2a1420');s.rect(x+1,y-2,7,3,'#2a1420');
    s.poly([[x-8,y-43],[x+8,y-43],[x+10,y-12],[x-10,y-12]],(a,b)=>ramp(C,2.4-(a-x)*.14-(b-y+28)*.02,a,b));s.rect(x-1,y-42,1,30,C[0]);s.rect(x-9,y-28,19,2,C[0]);s.poly([[x-5,y-44],[x+4,y-44],[x,y-34]],'#fff8e4');s.rect(x-1,y-42,2,8,'#c83c44');
    s.line(x+9,y-40,x+12,y-26,C[1],4);s.line(x-9,y-40,x-13,y-30+w,C[2],4);s.rect(x-17,y-34+w,7,9,'#fff8e4');s.rect(x-16,y-32+w,5,1,'#8d849a');s.rect(x-16,y-30+w,5,1,'#8d849a');
    s.ell(x-1,y-50,6,7,(a,b,u)=>u>.3?'#d89a6c':'#f8cfa0');s.rect(x-5,y-51,2,2,'#2a1620');s.rect(x-9,y-49,2,3,'#f8cfa0');s.rect(x-6,y-46,5,1,'#b8684c');
    s.rect(x-11,y-56,21,2,C[0]);s.poly([[x-7,y-56],[x-6,y-63],[x+5,y-63],[x+7,y-56]],C[2]);s.rect(x-7,y-58,14,2,'#54301f');p.put(s,'#140d14')}
  /* a cursor looks the room over */
  if(t){const Q=[[38,26],[60,70],[132,28],[86,70]],i=Math.floor(t*.8),f=clamp(((t*.8)%1)*1.8),a=Q[i%4],b=Q[(i+1)%4],x=mix(a[0],b[0],f),y=mix(a[1],b[1],f);for(const[u,v,w,h]of[[-8,-1,5,2],[3,-1,5,2],[-1,-8,2,5],[-1,3,2,5]]){p.rect(x+u-1,y+v-1,w+2,h+2,'#140d14');p.rect(x+u,y+v,w,h,'#ffffff')}}
},

dusthaven(p,t){
  const I=iso(80,32,15,7.5),{P}=I,D=['#3a1624','#6e2c2c','#a84c34','#d87c48','#f4b070'],W=['#5c5470','#9a94a8','#d4d0d4','#ffffff'];
  p.blit(keep('dusthaven',p=>{
    p.grad(0,0,160,40,['#7a3448','#b8584c','#e89058','#ffcf86']);p.ell(126,13,7,7,'#fff0c0');p.ell(20,10,3,3,'#e8a070');
    for(const[b,a,f,sd,c]of[[36,18,20,4,['#8c4048','#b85c50','#d87c5c']],[42,13,12,8,['#5c2434','#8c3a38','#b85840']]])for(let x=0;x<160;x++){let n=noise(x/f,sd,sd);n=Math.floor(n*5)/5*.8+n*.2;const y0=Math.round(b-n*a);for(let y=y0;y<60;y++)p.p(x,y,ramp(c,1.4-(y-y0)*.05+((y-y0)%4===0?-.5:0)+(noise(x/3,y/2,sd)-.5),x,y))}
    p.each(0,36,160,74,(x,y)=>{if(y<37+noise(x/9,2,6)*4)return;return ramp(D,2.7-(y-36)*.012+(noise(x/12,y/4,9)-.5)*1.7+(Math.sin(x/9+y/2.2+noise(x/20,y/9,3)*6)>.8?.6:0),x,y)});
    /* levelled plots */
    for(let y=0;y<5;y++)for(let x=0;x<5;x++)if(!(x+y<1||(x===4&&y===0)||(x===0&&y===4))){I.tile(p,x,y,D[1]);I.tile(p,x+.06,y+.06,(a,b)=>ramp(D,2.9+(rnd(x,y)-.5)*.5+(noise(a/3,b/2,2)-.5)*.9,a,b),.9,.9)}
    for(const[x,y,r]of[[14,94,7],[146,90,6],[24,62,4],[150,60,4],[132,104,5]]){p.ell(x,y,r,r*.4,(a,b,u,v)=>v<0?D[1]:D[2]);p.ell(x,y+1,r*.7,r*.22,D[0])}
    /* tubes */
    const tube=(a,b,c,d)=>{const q=P(a+.5,b+.5,3),r=P(c+.5,d+.5,3);p.line(q[0],q[1]+4,r[0],r[1]+4,D[0],3);p.line(q[0],q[1],r[0],r[1],W[1],4);p.line(q[0],q[1]-1,r[0],r[1]-1,W[3],1)};
    tube(1,2,2,2);tube(2,2,3,2);tube(2,2,2,4);tube(2,1,2,2);tube(3,2,4,2);tube(2,2,3,1);
    const dome=(x,y,r,c,glass)=>{const q=P(x+.5,y+.5);soft(p,q[0]+4,q[1]+2,r+4,r*.5,D[0]);p.ell(q[0],q[1],r,r*.5,W[0]);p.rect(q[0]-r,q[1]-3,r*2+1,3,W[1]);p.ell(q[0],q[1]-3,r,r*.9,(a,b,u,v)=>b>q[1]-2?null:glass?ramp(c,1.7-u*1.2-v*1.4,a,b):ramp(W,1.8-u*1.2-v*1.3,a,b));if(glass){p.ell(q[0]-r*.35,q[1]-r*.62,1.6,1.2,'#ffffff')}p.rect(q[0]-3,q[1]-4,6,5,W[0]);p.rect(q[0]-2,q[1]-3,4,4,'#3a3550')};
    /* solar panels */
    for(const[x,y]of[[3,0],[4,1],[3,1]]){const q=P(x+.5,y+.5);soft(p,q[0]+3,q[1]+3,11,4,D[0]);p.rect(q[0]-1,q[1]-5,2,7,W[0]);I.tile(p,x+.1,y+.1,W[2],.8,.8,8);I.tile(p,x+.16,y+.16,(a,b)=>((a-q[0])>>2&1)^((b>>1)&1)?'#1b458e':'#2f7fd0',.68,.68,8)}
    dome(2,1,10,0);dome(1,1,7,0);dome(2,2,15,['#1c5a6c','#3fa0b0','#8fe0e0','#e8ffff'],1);
    {const q=P(2.5,2.5);p.ell(q[0]-4,q[1]-7,3,3,'#4da044');p.ell(q[0]+4,q[1]-6,4,3,'#2f8a44');p.ell(q[0],q[1]-9,2,2,'#7cc956')}
    dome(1,2,9,0);
    /* water tower and drill */
    {const q=P(4.5,2.7);soft(p,q[0]+4,q[1]+2,10,4,D[0]);for(const k of[-5,0,5])p.rect(q[0]+k,q[1]-9,2,10-Math.abs(k)*.4,W[0]);p.rect(q[0]-7,q[1]-20,15,11,(W[2]));p.each(q[0]-7,q[1]-20,15,11,(a,b)=>ramp(['#1b6a8c','#3fa8c8','#a4e6f0'],2-(a-q[0]+7)*.14,a,b));p.ell(q[0],q[1]-20,7.5,2.5,'#d8f6f8')}
    {const q=P(2.5,4.5);soft(p,q[0]+3,q[1]+2,9,4,D[0]);I.box(p,2.1,4.1,.8,.8,6,'#ffc44c','#d8902c','#9a5c16');}
  }));
  /* drill turning, lights, rover, dust */
  {const q=P(2.5,4.5,6),k=t?Math.round(Math.sin(t*6)*2):0;p.poly([[q[0]-5,q[1]],[q[0]-1,q[1]-19],[q[0]+1,q[1]-19],[q[0]+5,q[1]]],(a,b)=>(b-a)%5===0||Math.abs(Math.abs(a-q[0])-(b-q[1]+19)*.24)<1.3?'#5c5470':null);p.rect(q[0]-1,q[1]-16+k,2,14,'#d4d0d4');p.rect(q[0]-2,q[1]-20,4,2,'#ff5a4c')}
  const on=!t||Math.floor(t*2)%2;{const q=P(2.5,1.5);p.rect(q[0],q[1]-15,1,5,'#d4d0d4');p.rect(q[0]-1,q[1]-17,2,2,on?'#ff5a4c':'#7a2030')}
  {const k=t?(t*.14)%1:.35,q=[mix(6,70,k),mix(80,104,k)];soft(p,q[0]+1,q[1]+2,9,3,D[0]);p.rect(q[0]-7,q[1]-5,14,5,'#d4d0d4');p.rect(q[0]-7,q[1]-5,14,1,'#ffffff');p.rect(q[0]+1,q[1]-9,6,5,'#9a94a8');p.rect(q[0]+3,q[1]-8,4,3,'#3fa8c8');for(const x of[-5,0,5])p.ell(q[0]+x,q[1]+1,2,2,'#2a1420');if(t)for(let i=0;i<8;i++){const z=(t*1.3+i/8)%1;soft(p,q[0]-8-z*16,q[1]-z*5,1+z*3,1+z*2,'#f4b070')}}
  p.each(0,0,160,110,(x,y)=>{const n=noise((x-t*46)/24,y/7+Math.sin(x/30)*1.2,12),e=Math.max(0,(x-118)/60,(26-x)/90);return BAYER[(y&3)*4+(x&3)]<(n-.6)*1.3+e*.45*n?'#f0a868':null});
},

grimhold(p,t){
  const R=[[0,14,66,26],[58,14,44,26],[94,14,66,26],[10,48,60,24],[86,48,64,24],[40,80,84,26]];
  p.blit(keep('grimhold',p=>{
    p.each(0,0,160,110,(x,y)=>{const r=Math.floor(y/5),a=(x+(r&1)*5)/10,f=a%1;return f<.1||y%5===0?'#0a0812':ramp(['#120e1e','#221b33','#382e4c','#54476a'],1.1+(rnd(Math.floor(a),r,2)-.5)*1.5-y*.004,x,y)});
    /* grass and the gate above */
    p.grad(0,0,160,9,['#1c2450','#4a3c7c','#a85c84']);for(let x=0;x<160;x++){const h=8+Math.round(noise(x/4,1,3)*2);for(let y=6;y<13;y++)p.p(x,y,y<h?(y<8?'#a85c84':'#4da044'):y<h+2?'#4da044':y<h+3?'#2f6a34':'#54301f')}
    const room=(x,y,w,h)=>{for(let j=0;j<h;j++)for(let i=0;i<w;i++){const r=Math.floor(j/6),f=(i+(r&1)*6)%12;p.p(x+i,y+j,f<1||j%6===0?'#1c1630':ramp(['#241c3a','#3a2f54','#54466e'],1+(rnd(Math.floor((i+(r&1)*6)/12)+x,r,y)-.5)+(j/h-.5)*.9,x+i,y+j))}p.rect(x,y+h-3,w,3,'#6d6084');p.rect(x,y+h-3,w,1,'#a294b4')};
    for(const r of R)room(...r);
    /* shafts with ladders between floors */
    for(const[x,y,h]of[[14,38,12],[136,38,12],[61,70,12],[90,70,12]]){p.rect(x,y,10,h,'#2a2244');p.rect(x+1,y-16,2,h+16,'#bb7c40');p.rect(x+7,y-16,2,h+16,'#85502c');for(let j=-14;j<h;j+=4)p.rect(x+1,y+j,8,1,'#e6b06a')}
    /* spikes */
    for(let i=0;i<5;i++){const x=34+i*6;p.poly([[x-3,69],[x,58],[x+3,69]],(a)=>a<x?'#ece6f4':'#8d849a')}p.rect(30,69,32,2,'#3a3550');
    /* the hoard */
    for(let i=0;i<150;i++){const a=rnd(i,1)*2-1,q=Math.sqrt(1-a*a),x=82+a*22,y=102-rnd(i,2)*q*13;p.rect(x,y,2,1,['#fff0a0','#ffd24a','#e0982c','#a8641c'][Math.floor(rnd(i,3)*4)])}p.each(60,90,46,14,(x,y)=>{const d=((x-82)/22)**2+((y-103)/12)**2;return d<1&&p.get(x,y)[0]<120?ramp(['#8c5018','#d8902c','#ffd24a'],1.6-d+(rnd(x,y)-.5),x,y):null});
    p.rect(66,89,3,5,'#ffd24a');p.rect(64,86,7,4,'#ffe98a');p.rect(65,94,5,1,'#e0982c');p.rect(95,93,4,4,'#e33c4a');p.p(95,93,'#ffb0a8');p.rect(76,91,3,3,'#54d6a0');
  }));
  /* wall torches */
  for(const[x,y,k]of[[70,26,0],[90,26,1],[20,58,2],[142,58,1],[46,92,0],[118,92,2]]){p.rect(x,y,2,5,'#85502c');glow(p,x,y-3,17+(t?Math.sin(t*9+k*2)*1.5:0),'#ffb04c',.55);flame(p,x+1,y+1,t,k)}
  /* fire vent */
  {const f=t?Math.abs(Math.sin(t*2.2)):.8;p.rect(104,67,14,2,'#2a1420');for(let i=0;i<3;i++){const h=Math.round((6+((i*5+Math.floor(t*12))%4)*2)*f);for(let j=0;j<h;j++)p.rect(106+i*4-(j<h*.5?1:0),66-j,j<h*.5?3:1,1,j<h*.3?'#fff6cf':j<h*.65?'#ffc44c':'#ff6a34')}}
  /* heroes file in along the top */
  const step=t?Math.floor(t*5)%2:0,go=t?(t*5)%46:0;
  [[{h:'#aeb4c8',f:'#f8cfa0',b:'#4f7ac0',B:'#2c4a86',a:'#8d93aa',l:'#3a3550'},1],[{h:'#6a3cb0',f:'#f8cfa0',b:'#8a5cd0',B:'#5c3a94',a:'#8a5cd0',l:'#5c3a94'},2],[{h:'#c8703a',f:'#f0b888',b:'#4da044',B:'#2f6a34',a:'#4da044',l:'#54301f'},3]].forEach(([c,k],i)=>{const x=88-i*17-go+28;if(x<5||x>156)return;man(p,x,37,c,{step:(step+i)%2,flip:1,add:(s,x,y)=>{if(k===1){s.line(x-6,y-7,x-9,y-17,'#dfe8f8',2);s.ell(x+5,y-7,3,4,'#e9b94e')}else if(k===2){s.line(x-7,y-1,x-7,y-17,'#85502c');s.rect(x-9,y-20,4,4,'#7fe6ff')}else{s.line(x-8,y-12,x-8,y-3,'#bb7c40')}}})});
  /* a skeleton waits, and an ogre by the gold */
  {const s=new Px(),x=20-(t?Math.round(Math.sin(t*1.3)*2):0),y=69;s.spr(x-5,y-16,['..wwwww...','.wwwwwww..','.wd.wd.w..','..wwwww...','...w.w....','.wwwwwww..','.w.www.w..','.w..w..w..','.w.www.w..','....w.....','...www....','..w...w...','..w...w...','..w...w...','.ww..ww...'],{w:'#f4ead0',d:'#c8282c'});s.line(x+4,y-7,x+9,y-15,'#c9d2e6',2);p.put(s,'#0d0914')}
  {const s=new Px(),x=127+(t?Math.round(Math.sin(t)*2):0),y=69,b=t?Math.round(Math.sin(t*2)):0;s.poly([[x-9,y-20+b],[x+7,y-20+b],[x+9,y-7],[x-10,y-7]],(a,c)=>ramp(['#4a6a2c','#6e9a3c','#a0c85a'],1.6-(a-x)*.12,a,c));s.rect(x-8,y-8,7,8,'#6e9a3c');s.rect(x+1,y-8,7,8,'#4a6a2c');s.rect(x-9,y-10,18,4,'#85502c');s.ell(x-2,y-24+b,5,5,(a,c,u)=>u>.3?'#6e9a3c':'#a0c85a');s.rect(x-5,y-25+b,2,2,'#ff3c30');s.rect(x-6,y-22+b,1,2,'#fff8e0');s.line(x-10,y-17,x-15,y-10+b,'#a0c85a',4);s.line(x-16,y-8+b,x-19,y-22+b,'#85502c',3);s.ell(x-20,y-25+b,4,5,'#bb7c40');p.put(s,'#0d0914')}
},

beaconfall(p,t){
  const flash=t&&(t%4.3<.1||(t%4.3>.2&&t%4.3<.28));
  p.blit(keep('beaconfall'+(flash?'!':''),p=>{const S=flash?['#3a4880','#6878b0','#a0b0dc','#d8e4fa']:['#080c1e','#121a38','#202c54','#36467c'];
    p.each(0,0,160,74,(x,y)=>{const n=noise(x/24,y/8,3)*.6+noise(x/10,y/5,5)*.3+noise(x/4,y/3,7)*.1;return ramp(S,n*3.6-.4+(y>54?(y-54)*.05:0),x,y)})}));
  /* the beam, sweeping */
  const LX=112,LY=23,a=t?t*.9:2.78;for(const o of[0,Math.PI]){const c=Math.cos(a+o),w=.5+Math.abs(c)*.5,len=130*Math.abs(c)+14,dy=Math.sin(a+o)*9;
    p.each(0,0,160,76,(x,y)=>{const d=(x-LX)*Math.sign(c);if(d<2||d>len)return;const m=LY+dy*d/len+d*.1,h=2+d*.13;const v=(1-Math.abs(y-m)/h)*(1-d/len*.75)*w;if(v<=0)return;const q=p.get(x,y),k=Math.floor(v*6+BAYER[(y&3)*4+(x&3)])/6*.85;return k?[mix(q[0],255,k),mix(q[1],238,k),mix(q[2],170,k)]:null})}
  /* sea in heavy swells */
  p.each(0,66,160,44,(x,y)=>{const d=(y-66)/44,w=Math.sin(x/(6+d*14)+t*(.8+d*.5)+Math.sin(y/3)*1.6+y*.5),e=67+Math.sin(x/9+t)*1.2;if(y<e)return;return ramp(['#060c1c','#0c1c3a','#163658','#2a5c80','#7cb4c4','#e0f4f0'],1.1+w*.75+(w>.86?2.1:0)+(noise(x/9+t*.3,y/3,4)-.5)*1.1-d*.4,x,y)});
  /* the ship */
  {const k=t?(t*.04)%1:.25,x=Math.round(10+k*46),y=Math.round(69+Math.sin(t*1.3)*1.6),s=new Px();s.poly([[x-13,y-5],[x+13,y-5],[x+9,y+2],[x-10,y+2]],(a,b)=>b<y-3?'#c8484a':'#6a2434');s.rect(x-8,y-10,11,5,'#dcd4d8');s.rect(x-5,y-14,6,4,'#a8a0b4');for(let i=0;i<4;i++)s.rect(x-7+i*3,y-8,1,2,'#ffd24a');s.rect(x+6,y-17,1,12,'#a8a0b4');p.put(s,'#060a16');p.rect(x+5,y-19,3,2,!t||Math.floor(t*2)%2?'#ff5a4c':'#5a1a24');p.rect(x-13,y+2,24,1,'#7cb4c4')}
  p.blit(keep('beacon-rock',p=>{const G=['#0c0f1c','#1c2234','#323a50','#525c74','#828ca0','#b8c0cc'];
    const top=x=>{const d=Math.abs(x-116);return 62+Math.max(0,d-16)**1.35*.62-noise(x/5,2,7)*7+(x<82?6:0)};
    for(let x=66;x<160;x++){const y0=Math.round(top(x)),sl=(top(x+2)-top(x-2))/4;for(let y=y0;y<98-Math.round(noise(x/4,1,9)*3)+Math.max(0,(x-116)*.05);y++){const d=y-y0;p.p(x,y,d<2&&x>88?'#3c7048':ramp(G,2.2+sl*1.1+(noise(x/5,y/4,3)-.5)*2.6-d*.02,x,y))}}
    /* steps, keeper's house, tower */
    for(let i=0;i<9;i++)p.rect(84+i*2.2,88-i*3,7,1,'#b8c0cc');
    p.rect(127,54,20,11,'#c8c0c8');p.rect(139,54,8,11,'#8a8298');p.poly([[124,54],[130,46],[144,46],[150,54]],'#8c2c3c');p.poly([[124,54],[130,46],[133,46],[128,54]],'#c8484a');p.rect(131,57,4,4,'#ffd24a');p.rect(141,57,3,4,'#ffd24a');p.rect(140,41,3,6,'#525c74');
    p.poly([[103,64],[107,30],[118,30],[122,64]],(x,y)=>{const u=(x-112.5)/(6+(y-30)*.11),b=Math.floor((y-30)/8.5)%2;return ramp(b?['#3c0c1c','#8c2436','#d8484a','#ff8a74']:['#4a4864','#8c88a4','#dcd8e0','#ffffff'],2.3-u*1.5+(noise(x/2,y/2,3)-.5)*.4,x,y)});
    p.rect(110,57,5,7,'#1c1426');p.rect(111,44,2,4,'#ffd24a');p.rect(103,28,19,2,'#2a2c40');p.rect(103,27,19,1,'#8a8ca4');
    for(let i=0;i<6;i++)p.rect(104+i*3.4,24,1,4,'#525c74');p.rect(107,18,11,10,'#ffe48a');p.poly([[105,18],[110,12],[115,12],[120,18]],'#8c2c3c');p.poly([[105,18],[110,12],[112,12],[109,18]],'#d8484a');p.rect(112,8,1,5,'#8a8ca4')}));
  glow(p,112,23,20,'#fff0b0',.9);p.rect(110,19,5,8,'#ffffff');for(const x of[108,116])p.rect(x,18,1,10,'#525c74');
  /* spray and rain */
  for(let i=0;i<22;i++){const q=t?(t*.7+rnd(i,5))%1:rnd(i,5),x=72+rnd(i,6)*80;p.rect(x+(q-.5)*6,96-Math.sin(q*Math.PI)*(5+rnd(i,7)*9),q<.6?2:1,1,'#e0f4f0')}
  for(let i=0;i<46;i++){const y=(rnd(i,1)*120+t*150)%120-6,x=((rnd(i,2)*190-t*40-y*.25)%190+190)%190;p.line(x,y,x-1.5,y+5,i%3?'#4c6090':'#8ca4cc')}
}
});
Object.assign(PIXEL,{
lastwatch(p,t){
  const I=iso(80,20,12,6),{P}=I,G=['#101c24','#1e3038','#30484c','#486460','#6c8878'],K=['#20242e','#3c4452','#5c6878','#8c98a4','#c8ced0'];
  const sees=t?.5+.5*Math.sin(t*2.2):.6;
  p.blit(keep('lastwatch',p=>{
    p.each(0,0,160,110,(x,y)=>ramp(['#06080f','#0c1220','#141c30'],noise(x/14,y/10,3)*2,x,y));
    for(let y=0;y<7;y++)for(let x=0;x<7;x++){const road=x===3||x===4,v=rnd(x,y,6);I.tile(p,x,y,(a,b)=>road?ramp(K,1+(noise(a/2,b/2,2)-.5)*.9,a,b):ramp(G,1.9+(v-.5)*.5+(noise(a/3,b/2,5)-.5)*1.3,a,b),1.03,1.03);if(road&&x===3&&y%2===0)I.tile(p,3.93,y+.2,'#d8b04c',.14,.6)}
    for(let i=0;i<50;i++){const q=P(rnd(i,1)*3,rnd(i,2)*7);p.p(q[0],q[1],G[4]);p.p(q[0],q[1]-1,G[3])}
  }));
  /* what the squad can see */
  const ov=[[4.6,5.4],[6.8,.6],[3.2,-.2]].map(q=>P(...q));p.poly(ov,(x,y)=>{if(y<20)return null;const q=p.get(x,y);return BAYER[(y&3)*4+(x&3)]<.22+sees*.2?[mix(q[0],110,.45),mix(q[1],230,.45),mix(q[2],255,.45)]:null});
  p.blit(keep('lastwatch-walls',p=>{
    /* a house with a broken wall, a wall in front, crates and a wreck */
    const win=(x,y,z,s)=>{const q=P(x,y,z);for(let i=0;i<5;i++)p.rect(q[0]+i,q[1]-6+(s?-i:i)*.5,1,6,i===2?K[1]:'#ffcf6a')};
    const brick=(c)=>(x,y)=>ramp(c,1.4+((y%4===0||(x+(y>>2)*3)%7===0)?-.9:0)+(noise(x/3,y/3,8)-.5)*.8,x,y),A=['#2c1c26','#5c343a','#8c5048','#bc7c60'],B=['#1e141e','#3c2430','#5c343a','#8c5048'];
    I.box(p,0,0,3,1.6,18,(x,y)=>ramp(['#3a3044','#544860','#746884'],1+(y%3===0?-.7:0)+(noise(x/4,y/3,2)-.5),x,y),brick(A),brick(B));I.box(p,0,0,3,1.6,2,'#8c7c98','#544860','#3a3044',18);I.box(p,.25,.25,2.5,1.1,1,'#3a3044','#241c30','#241c30',18);
    win(.35,1.6,11,0);win(1.3,1.6,11,0);win(3,1.1,12,1);{const q=P(2.5,1.6);for(let i=0;i<5;i++)p.rect(q[0]-2+i,q[1]-9+(i-2)*.5,1,10,'#241420')}
    soft(p,...P(6.1,3.2),10,4,'#06080f');I.box(p,5.2,2.6,1.5,.9,5,'#6c8878','#486460','#30484c');I.box(p,5.45,2.7,.9,.7,5,'#8caa94','#1c2c3a','#121c28',5);
    for(const[x,y,z]of[[5.3,4.7,0],[6,4.7,0],[5.6,4.75,7]])I.box(p,x,y,.66,.66,7,WOOD[3],WOOD[2],WOOD[1],z);
    for(const[x,w]of[[.4,1.1],[1.9,1.1]])I.box(p,x,4.2,w,.35,7,K[4],K[2],K[1]);
    /* the lost ship, glowing, beyond the road */
    const q=P(5.9,.9);soft(p,q[0],q[1]+4,15,5,'#06080f');p.ell(q[0],q[1],15,6,K[1]);p.ell(q[0],q[1]-2,15,5.4,(a,b,u,v)=>ramp(K,2.6-u*1.2-v*1.4,a,b));p.ell(q[0]-1,q[1]-5,7,5,(a,b,u,v)=>b>q[1]-3?null:ramp(['#0e5c4c','#22b488','#8cffd0'],1.3-u-v,a,b));for(let i=-2;i<3;i++)p.rect(q[0]+i*5-1,q[1]+1-Math.abs(i)*.7,2,2,'#8cffd0')
  }));
  {const q=P(5.9,.9);glow(p,q[0],q[1],24,'#5cffc0',.34+(t?Math.sin(t*3)*.1:0))}
  /* four soldiers, two hostiles */
  const S={h:'#3f6a8c',f:'#e8b48c',b:'#4f86b0',B:'#2c5478',a:'#3f6a8c',l:'#26384c'},gun=d=>(s,x,y)=>{s.line(x-2,y-8,x+d*9,y-9,'#14181f',2);s.rect(x-4,y-16,8,3,'#6a9cc0')};
  const fire=t&&t%1.9<.5,mv=t?clamp((t%4)/2.4):0;
  for(const[x,y,d,m]of[[.9,4.9,1,0],[2.4,4.9,1,0],[mix(2.9,3.9,mv),6.6,1,1],[4.6,5.6,1,0]]){const q=P(x,y);soft(p,q[0],q[1],6,2.4,'#06080f');man(p,q[0],q[1]+1,S,{edge:'#06080f',add:gun(d),step:m&&mv>0&&mv<1&&Math.floor(t*6)%2})}
  const dead=t&&t%7.6>5.4;
  for(const[x,y]of[[4.4,1.2],[6.3,2.3]]){if(x<5&&dead)continue;const q=P(x,y),b=t?Math.round(Math.sin(t*3+x)*.7):0;soft(p,q[0],q[1],6,2.4,'#06080f');const s=new Px();s.spr(q[0]-6,q[1]-16+b,['...gggggg...','..gGggggGg..','..gddggddg..','..gddggddg..','...gggggg...','....gggg....','...gmmmmg...','.gggmMMmggg.','.g..mmmm..g.','gg..mMMm..gg','g...mmmm...g','....gggg....','....g..g....','...gg..gg...','...g....g...','..gg....gg..'].map(r=>r),{g:'#7cd89c',G:'#d0ffd8',d:'#180c28',m:'#6a3c8c',M:'#a868d0'});p.put(s,'#06080f')}
  /* a shot across the road */
  if(fire||!t){const a=P(4.6,5.6),b=P(4.4,1.2);p.line(a[0]+10,a[1]-9,b[0],b[1]-8,'#ffe48a');p.line(a[0]+10,a[1]-8,b[0],b[1]-7,'#ff9a3c');p.ell(a[0]+10,a[1]-9,3,3,'#fff6cf');glow(p,a[0]+10,a[1]-9,11,'#ffc44c',.7);p.ell(b[0],b[1]-8,2,2,'#ffffff')}
},

farhaven(p,t){
  p.blit(keep('farhaven',p=>{
    p.each(0,0,160,110,(x,y)=>{const n=noise(x/32+y/60,y/20-x/70,23)*.6+noise(x/12,y/10,24)*.28+noise(x/5,y/5,25)*.12,d=clamp(1.1-Math.abs(y-20-x*.28)/52);return ramp(['#04060f','#081226','#0c2644','#12485e','#1f7c80','#6cc0a4'],n*d*7.6-1.3,x,y)});
    /* the new world */
    const X=133,Y=30,R=23;p.ell(X,Y,R+2,R+2,(x,y,u,v)=>u*u+v*v>.84&&-u-v>-.3?'#3c9cb8':null);
    p.ell(X,Y,R,R,(x,y,u,v)=>{const z=Math.sqrt(Math.max(0,1-u*u-v*v)),l=clamp(-u*.6-v*.35+z*.5),n=noise(u*3/(z+.5)+4,v*4+2,31)*.65+noise(u*8,v*9,32)*.35,c=noise(u*3+v*2,v*9,33);return ramp(c>.64?['#14203a','#6a86a8','#c4dce8','#ffffff','#ffffff']:n>.5?['#08180f','#1f5a34','#4c9a48','#a0cc60','#ecec9c']:['#060e2a','#0f3c70','#1c7ca8','#54c0d4','#b4f4ec'],l*5-.1,x,y)});
    p.ell(104,12,4,4,(x,y,u,v)=>ramp(['#2a2c40','#7c8098','#d4d4dc'],1.4-u-v,x,y));
  }));
  for(let i=0;i<110;i++){const s=1+rnd(i,5)*9,x=((rnd(i,1)*168-t*s)%168+168)%168,y=rnd(i,2)*110,b=rnd(i,3);if(Math.hypot(x-133,y-30)<25)continue;p.p(x,y,b>.86?'#ffffff':b>.5?'#a8d0d8':'#4a7488');if(b>.95&&t)p.p(x+1,y,'#7ca8b4')}
  /* the ark: engines, drum of sleepers, bridge */
  {const s=new Px(),y=68+(t?Math.round(Math.sin(t*.8)*1.5):0),M=['#1a2036','#343e5c','#5a6888','#8c9cb8','#c8d4e4','#ffffff'],sh=(a,b,h)=>ramp(M,3.5-(b-y)/h*2.1+(noise(a/2,b/2,5)-.5)*.5,a,b);
    /* spine */
    s.poly([[18,y-4],[136,y-4],[136,y+4],[18,y+4]],(a,b)=>a%6<1?M[1]:sh(a,b,4));
    /* engine block and bells */
    s.poly([[18,y-15],[34,y-12],[34,y+12],[18,y+15]],(a,b)=>a%5<1?M[1]:sh(a,b,13));for(const k of[-10,0,10])s.poly([[18,y+k-3],[18,y+k+3],[11,y+k+5],[11,y+k-5]],(a,b)=>ramp(M,2.4-(b-y-k)*.35,a,b));
    /* radiators */
    for(const k of[-1,1])s.poly([[38,y+k*5],[50,y+k*5],[46,y+k*24],[36,y+k*24]],(a,b)=>a%3<1?'#5c1c2c':k<0?'#e0685a':'#a83c40');
    /* the turning drum with rows of sleeping berths */
    s.poly([[56,y-19],[104,y-19],[107,y-15],[107,y+15],[104,y+19],[56,y+19],[53,y+15],[53,y-15]],(a,b)=>sh(a,b,18));for(const k of[56,72,88,104])s.rect(k-1,y-19,2,39,M[1]);
    const r=t*.5;for(let j=0;j<12;j++){const q=(j/12*6.283+r)%6.283,v=Math.sin(q);if(Math.cos(q)<.15)continue;const yy=Math.round(y+v*17);for(let i=0;i<9;i++){const k=Math.floor(i/3);s.rect(59+k*16+(i%3)*4,yy,3,Math.cos(q)>.6?2:1,rnd(i,j,4)>.12?'#7ff0d8':'#ff8a4c')}}
    /* water tanks, bridge, dish */
    for(const k of[-1,1])s.ell(115,y+k*8,6,5,(a,b,u,v)=>ramp(['#1b4a6c','#3f8cb8','#a4e0f0'],1.4-u-v*1.2,a,b));
    s.poly([[124,y-9],[138,y-9],[150,y-2],[150,y+3],[138,y+9],[124,y+9]],(a,b)=>sh(a,b,9));s.poly([[137,y-7],[146,y-2],[139,y-2],[135,y-5]],'#12203c');s.line(138,y-6,144,y-3,'#7fe6ff');for(let i=0;i<3;i++)s.rect(127+i*3,y+2,2,2,'#ffd24a');
    s.line(128,y-9,124,y-19,M[3]);s.ell(123,y-21,5,3,M[4]);s.ell(122,y-22,3,2,M[2]);p.put(s,'#04060f');
    const on=!t||Math.floor(t*2)%2;if(on){p.rect(149,y-1,2,2,'#ff5a4c');p.rect(40,y-26,2,2,'#5cf29a')}
    for(const k of[-10,0,10]){const L=12+(t?((Math.floor(t*15+k)%3)+3)%3*2:2);for(let i=0;i<L;i++){const w=Math.round(4*(1-i/L));p.rect(10-i,y+k-w,1,w*2+1,i<3?'#ffffff':i<L*.55?'#7fe6ff':'#2f86e0')}}
    glow(p,4,y,20,'#3fa0e0',.5)}
},

moonsurvival(p,t){
  const G=['#0a0b14','#1b1d2c','#333646','#54586a','#80849a','#b4b6c2','#e4e2e0','#fffaf0'];
  p.blit(keep('moonsurvival',p=>{
    p.each(0,0,160,62,(x,y)=>ramp(['#03040a','#080b18','#10162c'],noise(x/26,y/16,4)*2.2-.3,x,y));
    for(let i=0;i<80;i++){const b=rnd(i,3);p.p(rnd(i,1)*160,rnd(i,2)*56,b>.85?'#ffffff':b>.5?'#a4acc8':'#555c7c')}
    p.ell(28,17,9,9,(x,y,u,v)=>{const z=Math.sqrt(Math.max(0,1-u*u-v*v)),l=clamp(u*.65-v*.4+z*.35);return ramp(noise(u*3,v*6,7)>.56?['#10182c','#7c94bc','#ffffff']:noise(u*3+5,v*3,8)>.55?['#0a1a14','#2f7a48','#8cc46c']:['#050c24','#1c5cb0','#6cc0f4'],l*3.2,x,y)});
    for(const[b,a,f,sd,lo,hi]of[[56,24,22,13,.4,3.4],[62,13,15,17,1,4.4]]){const h=x=>b-(noise(x/f,sd,sd)*.7+noise(x/f*3,sd,1)*.3)*a;for(let x=0;x<160;x++){const y0=Math.round(h(x));for(let y=y0;y<76;y++)p.p(x,y,ramp(G,lo+(hi-lo)*clamp(.5-(h(x+2)-h(x-2))*.34+(noise(x/3,y/3,sd)-.5)*.5-(y-y0)*.008),x,y));}}
    p.each(0,62,160,48,(x,y)=>{if(y<62+Math.sin(x/17)*1.4)return;return ramp(G,4.3-(y-62)*.018+(noise(x/10,y/3,21)-.5)*1.7,x,y)});
    for(const[x,y,a,b]of[[18,82,12,3.4],[120,100,18,4.5],[66,70,7,1.6],[150,76,8,2],[40,104,10,2.6]])p.ell(x,y,a,b,(i,j,u,v)=>u*u+v*v>.74?(v<-.1?G[3]:G[7]):ramp(G,1.2-u*1.1+v*1.2,i,j));
    /* the relay dome far off */
    p.ell(66,62,6,5,(x,y,u,v)=>y>62?null:ramp(['#8c98b0','#dfe6f0','#ffffff'],1+u-v,x,y));p.rect(72,50,1,12,'#dfe6f0');p.rect(64,60,3,2,'#ffb43a');
    /* the furrow and the broken ship */
    p.poly([[160,70],[160,80],[104,94],[96,86]],(x,y)=>ramp(G,1.9+(noise(x/5,y/2,6)-.5)*1.6,x,y));
    const s=new Px(),H=['#3a4054','#6c748c','#a4acc0','#dce0ea','#ffffff'];
    s.poly([[92,84],[98,66],[134,52],[147,58],[150,74],[112,90]],(x,y)=>{const e=(x-92)*.38+(y-84);return Math.abs((x-92-y*.3)%13)<1?H[0]:ramp(H,2.3-e*.16+(noise(x/3,y/3,4)-.5)*.8,x,y)});
    s.poly([[92,84],[98,66],[105,68],[103,86]],(x,y)=>ramp(H,3.4+(noise(x/3,y/3,4)-.5),x,y));s.poly([[95,79],[98,70],[102,71],[101,80]],'#14304c');s.line(96,77,98,71,'#7fdcff');
    s.poly([[116,66],[129,61],[131,74],[119,79]],'#14101c');for(const[a,b,c,d]of[[118,68,124,76],[127,63,122,73],[129,70,122,70]])s.line(a,b,c,d,'#a8643c');s.poly([[134,52],[147,58],[150,46],[144,40]],(x)=>x>144?'#8c2c34':'#d84c44');s.poly([[108,62],[114,60],[115,63],[109,65]],'#d84c44');s.line(140,56,152,36,H[3],1);s.rect(104,89,10,3,H[0]);p.put(s,'#07080f');
    for(const[x,y,w]of[[84,96,6],[94,100,4],[142,90,7],[130,94,3],[108,98,5]]){p.poly([[x,y],[x+w*.6,y-w*.5],[x+w,y],[x+w*.5,y+2]],H[2]);p.p(x+w*.5,y-w*.3,'#ffffff')}
  }));
  /* sparks and smoke at the break */
  if(t){for(let i=0;i<5;i++){const q=(t*1.6+i*.2)%1;if(Math.sin(t*3+i)>0)p.p(124+(rnd(i,1)-.5)*q*24,70-q*12+q*q*18,q<.5?'#fff0a0':'#ff9a3c')}}
  for(let i=0;i<9;i++){const q=((t*.12)+i/9)%1,w=2+q*6;p.ell(126+q*9+Math.sin(q*6+i)*3,62-q*48,w,w*.8,(a,b)=>BAYER[(b&3)*4+(a&3)]<.4*(1-q)?'#6c7088':null)}
  /* you, in an orange suit, and your footprints */
  {const x=Math.round(50+(t?Math.sin(t*.7)*9:0)),y=99,w=t?Math.round(Math.sin(t*3.2)*2):1,d=t&&Math.cos(t*.7)<0?-1:1,s=new Px(),O=['#7c2c1c','#c85428','#f4883c','#ffc07c'],L=(a,b)=>ramp(O,1.9-(a-x)*.13-(b-y+22)*.03,a,b);
    for(let i=0;i<9;i++)p.rect(4+i*4.4,104-i*.5+(i&1)*2,3,1,G[2]);soft(p,x+6,y+1,15,2.6,'#1b1d2c');
    s.rect(x-9*d-(d<0?0:4),y-35,5,17,'#c8ced8');s.rect(x-9*d-(d<0?0:4),y-35,5,2,'#ffffff');s.rect(x-9*d-(d<0?0:3),y-28,3,3,'#d84c44');
    s.poly([[x-8,y-16],[x,y-16],[x-1-w,y-2],[x-8-w,y-2]],L);s.poly([[x+1,y-16],[x+8,y-16],[x+8+w,y-2],[x+1+w,y-2]],L);s.rect(x-10-w,y-3,10,4,'#dce0ea');s.rect(x+1+w,y-3,10,4,'#a4acc0');s.rect(x-9-w,y,9,1,'#54586a');s.rect(x+2+w,y,9,1,'#54586a');
    s.poly([[x-9,y-35],[x+9,y-35],[x+9,y-15],[x-9,y-15]],L);s.rect(x-9,y-18,18,2,'#7c2c1c');s.rect(x-5,y-30,10,7,'#dce0ea');s.rect(x-5,y-24,10,1,'#80849a');s.rect(x-4,y-29,3,2,'#5cf29a');s.rect(x+1,y-29,3,2,t&&Math.floor(t*3)%2?'#7a2030':'#ff5a4c');s.rect(x-4,y-26,7,1,'#54586a');
    s.line(x-10*1,y-32,x-13,y-20+w,O[2],4);s.line(x+10,y-32,x+13,y-20-w,O[1],4);s.rect(x-16,y-20+w,5,4,'#dce0ea');s.rect(x+11,y-20-w,5,4,'#a4acc0');
    s.ell(x,y-43,9,9,(a,b,u,v)=>ramp(['#80849a','#c8ced8','#ffffff'],1.7-u-v,a,b));s.ell(x+d*1.5,y-43,6.4,5.6,(a,b,u,v)=>ramp(['#3a1c08','#9c5414','#f0a83c','#fff0b0'],1.9-u*1.1-v*1.3,a,b));s.rect(x+d-3,y-47,3,2,'#fffbe8');p.put(s,'#07080f')}
},

gravenhall(p,t){
  const fl=t&&((t%3.7)<.12||((t%3.7)>.24&&(t%3.7)<.32));
  p.blit(keep('gravenhall',p=>{const M=['#1a0c16','#3a1a20','#64302a','#945038','#c8804c'];
    /* papered wall, panelling, chequered floor */
    p.each(0,0,160,84,(x,y)=>{if(y<56){const a=(x%12)-6,b=((y+((x/12|0)&1)*6)%12)-6,f=Math.abs(a)+Math.abs(b)<3.4||(Math.abs(a)<1&&Math.abs(b)<5);return ramp(['#160c22','#2a1638','#44224c','#64345c'],1.1+(f?.95:0)-Math.hypot((x-80)/150,(y-34)/90)*.9,x,y)}
      return ramp(M,1.5+(y<59?1.5:0)+(x%18<1?-1.2:x%18<2?.8:0)+(x%18>4&&x%18<15&&(y===64||y===79)?.9:0)+(noise(x/7,y/3,2)-.5)*.6,x,y)});
    p.each(0,84,160,26,(x,y)=>{const d=1+(y-84)*.06,u=(x-80)/d/13+40,v=8-9/d;return ramp(((Math.floor(u)+Math.floor(v*3.2))&1)?['#5c4a58','#9a8a8c','#dccfc0']:['#140c18','#2a1a2c','#402a40'],1.1+(noise(x/5,y/3,7)-.5)*.5-Math.abs(x-80)/130,x,y)});
    /* tall windows */
    for(const x of[6,136]){p.rect(x-2,8,22,42,M[3]);p.rect(x,10,18,38,'#141c40');p.ell(x+8.5,14,8,5,'#141c40');p.grad(x,10,18,38,['#101838','#1c2a5c','#2c4078']);p.rect(x+8,10,2,38,M[2]);for(const y of[22,35])p.rect(x,y,18,1,M[2]);for(const k of[-3,17])p.each(x+k,6,5,48,(a,b)=>ramp(['#4a0e20','#8c1c30','#c83c44'],1+Math.sin(a*1.7)*.9,a,b));p.rect(x-4,5,26,3,'#d8a040')}
    /* portraits up the stairs */
    for(const[x,y,c]of[[32,14,'#8a9ab0'],[32,36,'#b0705c']]){p.rect(x-1,y-1,17,18,'#d8a040');p.rect(x+1,y+1,13,14,'#241830');p.ell(x+7,y+6,3,4,'#e0b088');p.rect(x+3,y+10,9,5,c);p.rect(x+4,y+2,7,2,'#3a2420')}
    /* the staircase comes down from the right */
    for(let i=0;i<11;i++){const x=118-i*5.4,y=30+i*5.3;p.rect(x,y,160-x>42?44:160-x,7,(a,b)=>0);p.rect(x,y,46,2,M[4]);p.rect(x,y+2,46,4,M[2]);p.rect(x+8,y,30,2,'#e0505a');p.rect(x+8,y+2,30,4,'#9c2438');p.rect(x,y+5,46,1,M[0])}
    for(let i=0;i<11;i++){const x=Math.round(118-i*5.4),y=Math.round(30+i*5.3);p.rect(x,y-15,2,16,M[3]);p.rect(x,y-15,1,16,M[4])}for(let k=0;k<4;k++)p.line(119,13+k,63,68+k,k<1?'#f0b070':k<3?M[3]:M[1]);
    p.rect(57,63,7,25,M[3]);p.rect(57,63,2,25,M[4]);p.ell(60,60,5,5,(a,b,u,v)=>ramp(['#8c5a1c','#e0a840','#fff0b0'],1.3-u-v,a,b));
    /* a body at the foot of the stairs, in evening dress */
    soft(p,84,101,24,4,'#0c0610');p.rect(64,97,17,3,'#14101c');p.rect(63,95,4,5,'#0c0812');p.poly([[78,94],[97,93],[98,100],[78,101]],(a,b)=>b<96?'#3a3450':'#1e1a2c');p.rect(86,94,7,6,'#f4ece4');p.rect(89,95,2,4,'#c8303a');p.ell(102,97,5,4,(a,b,u,v)=>v<0?'#f0c8a4':'#c8967c');p.ell(105,96,3,4,'#4a2c24');p.line(92,99,82,105,'#2a2440',3);p.rect(79,104,4,2,'#f0c8a4');p.line(95,93,104,89,'#3a3450',3);p.rect(104,87,4,3,'#f0c8a4');
    p.rect(116,102,9,2,'#e0a840');p.rect(114,100,4,6,'#fff0b0');p.rect(124,102,4,2,'#8c5a1c');
  }));
  if(fl)for(const x of[6,136])p.each(x,10,18,38,(a,b)=>(a-x===8||a-x===9||b===22||b===35)?null:ramp(['#8ca4e0','#dce8ff','#ffffff'],1.6,a,b));
  /* chandelier */
  {const s=t?Math.round(Math.sin(t*.9)*1.4):0;p.rect(80+s*.4,0,1,10,'#8c5a1c');const x=80+s;p.rect(x-15,13,31,2,'#e0a840');p.rect(x-15,15,31,1,'#8c5a1c');p.ell(x,12,3,4,'#fff0b0');for(const k of[-15,-8,0,8,15]){p.rect(x+k-1,8,2,5,'#fff8e8');glow(p,x+k,6,14,'#ffc86a',.5);p.rect(x+k-1,5,2,3,'#ffd24a');p.p(x+k-1,5+(t?Math.floor(t*8+k)&1:0),'#ffffff')}}
  /* the detective bends over with a glass */
  {const s=new Px(),x=Math.round(32+(t?Math.sin(t*.8)*3:0)),y=104,C=['#4a3420','#8a6438','#c09454','#e8c88c'];
    s.rect(x-5,y-15,5,14,'#3a3450');s.rect(x+1,y-15,5,14,'#26223a');s.rect(x-6,y-2,7,3,'#140c14');s.rect(x+1,y-2,8,3,'#140c14');
    s.poly([[x-7,y-36],[x+7,y-36],[x+9,y-10],[x-10,y-10]],(a,b)=>(a+b)%7===0||(a-b)%7===0?C[1]:ramp(C,1.4+(a-x)*.11,a,b));s.poly([[x-9,y-37],[x+9,y-37],[x+11,y-25],[x-11,y-25]],(a,b)=>(a+b)%7===0?C[1]:ramp(C,1.9+(a-x)*.1,a,b));
    s.ell(x+2,y-43,6,6,(a,b,u)=>u<-.3?'#c8967c':'#f4cca4');s.rect(x+4,y-44,2,2,'#1a0c16');s.rect(x+8,y-43,2,2,'#f4cca4');s.poly([[x-6,y-45],[x-3,y-51],[x+6,y-51],[x+9,y-46]],C[2]);s.rect(x-8,y-46,5,2,C[1]);s.rect(x+6,y-46,7,2,C[1]);s.rect(x-1,y-52,4,2,C[1]);
    s.line(x+8,y-31,x+17,y-25,C[2],4);s.rect(x+17,y-27,4,4,'#f4cca4');s.line(x+20,y-26,x+24,y-31,'#5a3a20',2);p.put(s,'#0c0610');const g=t?Math.round(Math.sin(t*1.3)*1):0;p.ell(x+28,y-36+g,7,7,'#e0a840');p.ell(x+28,y-36+g,5,5,(a,b,u,v)=>u+v<-.5?'#ffffff':'#8cc8dc')}
  /* someone is watching from the top of the stairs */
  {const q=t?clamp(Math.sin(t*.6)*2+.6):1;if(q>.1){const x=150-q*3;p.ell(x,16,4,5,'#0c0610');p.rect(x-6,20,13,12,'#0c0610');if(!t||Math.sin(t*2.3)>-.85){p.rect(x-3,15,2,1,'#ffe48a');p.rect(x+1,15,2,1,'#ffe48a')}}}
},

reedmark(p,t){
  const river=y=>{const d=(y-46)/64;return[60+Math.sin(d*4.2+.4)*26*(.35+d)-d*18,3+d*30]};
  p.blit(keep('reedmark',p=>{
    p.grad(0,0,160,50,['#3f8cc8','#6cb4dc','#a8dce4','#fbe8b4','#ffd08c']);p.ell(124,18,10,10,'#fff6d0');p.ell(124,18,8,8,'#ffffff');
    for(const[b,a,f,sd,c]of[[44,16,26,4,['#8c8ca8','#b0aabc','#d4c8c8']],[48,9,18,9,['#8c7c5c','#b49c68','#d8c084']]])for(let x=0;x<160;x++){const y0=Math.round(b-noise(x/f,sd,sd)*a);for(let y=y0;y<52;y++)p.p(x,y,ramp(c,1.3-(y-y0)*.06+(noise(x/4,y/3,sd)-.5)*.9,x,y))}
    p.each(0,46,160,64,(x,y)=>ramp(['#4c7a34','#74a03c','#a8c450','#dcd870'],1.5+(noise(x/9,y/4,6)-.5)*1.7-(y-46)*.006,x,y));
    /* fields in strips, corn ripe or green or ploughed */
    const field=(x,y,w,h,k)=>{for(let j=0;j<h;j++)for(let i=0;i<w+j*.5;i++){const X=x+i-j*.35,Y=y+j,g=(i+j*.2)%4;p.p(X,Y,k===0?ramp(['#a86c1c','#e0a830','#ffd85c','#fff4a0'],1.5+(g<1?-1.1:g<2?.9:0)+(rnd(X,Y)-.5),X,Y):k===1?ramp(['#245c2c','#3c8c38','#7cc04c'],.9+(g<1?-.8:g<2?.9:0)+(rnd(X,Y)-.5)*.8,X,Y):ramp(['#4a2c20','#74482c','#9c6a40'],.9+(g<2?-.7:.7)+(rnd(X,Y)-.5)*.6,X,Y))}};
    field(88,54,22,7,0);field(114,54,22,7,1);field(140,54,22,7,2);field(90,64,26,10,1);field(120,64,24,10,0);field(148,64,20,10,0);field(92,78,30,13,0);field(128,78,34,13,2);field(4,58,24,8,0);field(2,70,20,10,1);
    /* the palace: a stepped tower */
    const S=['#7c5434','#b4804c','#e0b070','#fbdc9c'];for(let i=0;i<5;i++){const w=40-i*8,x=10+i*4,y=45-i*7;p.rect(x,y,w,8,S[2]);p.each(x,y,w,8,(a,b)=>ramp(S,a>x+w*.66?.8:2.1+(b===y?1:0)+((b-y)%4===3?-.6:0),a,b));}p.rect(26,20,8,26,S[3]);for(let j=0;j<13;j++)p.rect(26,20+j*2,8,1,S[1]);p.rect(27,11,7,6,'#2c4c8c');p.rect(27,11,7,1,'#6c9ce0');p.rect(29,13,3,4,'#14101c');for(const x of[13,44]){p.rect(x,36,4,9,'#2f6a34');p.ell(x+2,36,4,3,'#4c9a44')}
    /* mud-brick houses and a round granary */
    for(const[x,y,w]of[[58,49,9],[70,50,8],[64,55,10],[78,49,7]]){p.rect(x,y-6,w,7,S[3]);p.rect(x+w-3,y-6,3,7,S[1]);p.rect(x-1,y-7,w+2,1,S[2]);p.rect(x+2,y-3,2,4,'#3a2018')}
  }));
  /* the river */
  p.each(0,46,160,64,(x,y)=>{const[c,w]=river(y),d=Math.abs(x-c)/w;if(d>1.12)return;if(d>1)return y%3?'#2f6a34':'#8c6c3c';const g=Math.sin(y*1.1-t*3+Math.sin(x/5)*2);return ramp(['#12487c','#1f74ac','#48a8d0','#b0ecf0'],1.1+(g>.7?1.2:0)+(noise(x/6,y/3-t,3)-.5)*1.2-d*.4,x,y)});
  /* a reed boat */
  {const q=t?(t*.07)%1:.5,y=Math.round(mix(62,100,q)),[c]=river(y),s=new Px(),k=.6+q*.7,w=10*k;s.poly([[c-w*1.3,y-4*k],[c-w*.8,y],[c+w*.8,y],[c+w*1.3,y-4*k],[c+w*.8,y+4*k],[c-w*.8,y+4*k]],(a,b)=>b<y+1?'#f0cc74':'#b4843c');s.rect(c,y-15*k,1,15*k,'#74482c');s.poly([[c-7*k,y-15*k],[c+7*k,y-14*k],[c+6*k,y-4*k],[c-6*k,y-4*k]],(a)=>Math.floor((a-c+20)/3)%2?'#f8f0d8':'#d84c44');p.put(s,'#1a1420')}
  /* farmers cutting corn */
  for(const[x,y,k]of[[106,88,0],[140,73,1],[17,76,2]]){const w=t?Math.floor(t*3+k)%2:0;soft(p,x+1,y+1,6,2,'#4a2c20');man(p,x,y,{h:'#2a1a1c',f:'#c88c5c',b:['#f4ece0','#4c9ad0','#e8a04c'][k],B:'#b8a890',a:'#c88c5c',l:'#f0e0c4'},{edge:'#2a1820',step:w,flip:k&1,add:(s,x,y)=>{s.line(x+7,y-7-w*3,x+11,y-11-w*3,'#8c5a2c');s.line(x+11,y-12-w*3,x+14,y-9-w*3,'#e8ecf4')}})}
  /* reeds on the near bank, bending */
  for(let i=0;i<26;i++){const x=rnd(i,1)*54+(i%5?0:96),h=14+rnd(i,2)*20,b=(t?Math.sin(t*1.5+x/7)*2.4:1)+rnd(i,3)*2;for(let j=0;j<h;j++){const k=j/h;p.p(x+b*k*k*1.6,110-j,k<.5?'#1f5a34':i%3?'#4c9a44':'#8cc850')}if(i%2)p.rect(x+b*1.6-1,110-h-2,2,6,i%4>1?'#8c5424':'#b87838')}
  /* birds */
  for(let i=0;i<4;i++){const x=((60+i*9+t*7)%190)-10,y=12+i%2*4+i,w=t?Math.sin(t*8+i)>0:i&1;p.p(x,y,'#2c3c5c');p.rect(x-2,y-(w?1:-1),2,1,'#2c3c5c');p.rect(x+1,y-(w?1:-1),2,1,'#2c3c5c')}
},

emberhenge(p,t){
  p.blit(keep('emberhenge',p=>{
    p.each(0,0,160,60,(x,y)=>{const n=noise(x/28,y/9,4)*.6+noise(x/9,y/5,5)*.4;return ramp(['#070a1e','#10163c','#1e2460','#3c3484','#7c4c94'],y/22+n*1.5-.6,x,y)});
    for(let i=0;i<60;i++){const b=rnd(i,3);p.p(rnd(i,1)*160,rnd(i,2)*40,b>.8?'#ffffff':'#8c94c8')}p.ell(80,15,10,10,(x,y,u,v)=>noise(x/3,y/3,6)>.62?'#d8d0e0':'#fff8ec');
    for(let x=0;x<160;x++)for(let y=Math.round(50-noise(x/22,1,8)*12);y<60;y++)p.p(x,y,'#0e1030');
    p.each(0,54,160,56,(x,y)=>{const d=Math.hypot((x-80)/78,(y-84)/27);return ramp(['#0a1420','#14282c','#244438','#3c6444','#6c8c50'],2.7-d*1.5+(noise(x/6,y/3,9)-.5)*1.4,x,y)});
    /* a worn ring and runes in the turf */
    p.each(0,54,160,56,(x,y)=>{const d=Math.hypot((x-80)/50,(y-85)/16.5);return Math.abs(d-1)<.055||Math.abs(d-.45)<.07?ramp(['#5c4c3c','#8c7858'],rnd(x,y)*1.6,x,y):null});
  }));
  const R=['#171a2c','#2e3450','#525a78','#848ca4','#bcc2cc'];
  const stone=(x,y,w,h,s,lit)=>{soft(p,x+2,y+1,w*.8,3,'#070a14');p.poly([[x-w/2,y],[x-w/2+1,y-h+3],[x-w/4,y-h],[x+w/3,y-h+1],[x+w/2,y-h+5],[x+w/2+1,y]],(a,b)=>{const u=(a-x)/w;return ramp(R,2-u*2*(lit>0?-1:1)+(noise(a/3+s,b/4,s)-.5)*1.9,a,b)})};
  const cap=(x0,x1,y)=>p.poly([[x0,y-6],[x1,y-6],[x1+1,y+1],[x0-1,y+1]],(a,b)=>ramp(R,b<y-4?3.6:1.9+(noise(a/3,b/2,4)-.5)*1.4,a,b));
  /* stones behind, two with lintels */
  stone(38,68,9,31,1,1);stone(54,64,9,31,2,1);cap(32,60,37);stone(106,64,9,31,3,-1);stone(122,68,9,31,4,-1);cap(100,128,37);stone(80,62,11,24,5,1);
  /* the ring of fire, far side then near side */
  const ring=front=>{for(let i=0;i<46;i++){const a=i/46*6.283,s=Math.sin(a);if((s>0)!==front)continue;const x=80+Math.cos(a)*70,y=84+s*20,h=(front?10:7)+((i*7+Math.floor(t*10+(t?0:3)))%4)*2.2;for(let j=0;j<h;j++){const k=j/h,w=Math.round((1-k)*(front?2.6:1.9));p.rect(x-w+Math.round(Math.sin(j*.7+t*9+i)),y-j,w*2+1,1,k<.28?'#fff6c8':k<.55?'#ffc43c':k<.8?'#ff7a2c':'#c8302c')}}};
  ring(false);
  /* two wizards */
  const c=t%4,cast=t?c<2?1:2:1,wiz=(x,y,C,d,on)=>{const s=new Px(),b=t?Math.round(Math.sin(t*2+x)):0;
    s.poly([[x-4,y-27+b],[x+4,y-27+b],[x+10,y],[x-10,y]],(a,e)=>a%5===0&&e>y-14?C[0]:ramp(C,1.8-(a-x)*d*-.14,a,e));s.rect(x-9,y-2,19,2,C[0]);s.rect(x-6,y-15+b,12,2,'#ffd24a');
    s.ell(x+d,y-31+b,5,5,'#f4cca4');s.rect(x+d*3-1,y-32+b,2,2,'#1a1024');s.poly([[x+d-4,y-30+b],[x+d*5,y-30+b],[x+d*4,y-19+b],[x+d,y-17+b]],'#f0ecf4');s.poly([[x-8,y-34+b],[x+8,y-34+b],[x-d*3,y-51+b]],(a,e)=>ramp(C,2.2-(a-x)*d*-.15,a,e));s.rect(x-10,y-35+b,20,2,C[1]);s.rect(x-2,y-41+b,3,3,'#ffd24a');
    s.line(x+d*5,y-24+b,x+d*14,y-27+b-(on?4:0),C[2],4);s.rect(x+d*15-1,y-30+b-(on?4:0),4,4,'#f4cca4');s.line(x+d*17,y-5,x+d*17,y-42+b,WOOD[3],2);s.ell(x+d*17,y-44+b,3,3,C[3]);p.put(s,'#080814');glow(p,x+d*17,y-44+b,on?17:9,C[3],.75);p.ell(x+d*17,y-44+b,1,1,'#ffffff')};
  soft(p,42,97,13,3,'#070a14');soft(p,118,97,13,3,'#070a14');wiz(42,97,['#1b2c6c','#2f5cb8','#5c9cf0','#a4e4ff'],1,cast===1);wiz(118,97,['#5c1440','#a82c5c','#e8588c','#ffb0d8'],-1,cast===2);
  /* the spell in the air */
  {const k=t?clamp((c%2)/1.1):.5,l=cast===1,a=[l?61:99,51],b=[l?108:52,74],C=l?['#ffffff','#a4e4ff','#3c8cf0']:['#ffffff','#ffb0d8','#e83c8c'];if(k<1){const x=mix(a[0],b[0],k),y=mix(a[1],b[1],k)-Math.sin(k*3.14)*10;for(let i=7;i>0;i--){const q=Math.max(0,k-i*.05),X=mix(a[0],b[0],q),Y=mix(a[1],b[1],q)-Math.sin(q*3.14)*10;p.ell(X,Y+Math.sin(i+t*14)*2,2.6-i*.3,2.6-i*.3,C[2])}glow(p,x,y,18,C[1],.8);p.ell(x,y,4,4,C[1]);p.ell(x,y,2,2,C[0])}
    else{const r=(c%2-1.1)*26;for(let i=0;i<14;i++)p.rect(b[0]+Math.cos(i*.45)*r,b[1]+Math.sin(i*.45)*r*.8,2,2,C[i%3])}}
  stone(8,106,15,44,7,1);stone(153,107,15,48,8,-1);
  ring(true);
  for(let i=0;i<18;i++){const q=(t*.3+rnd(i,1))%1;p.p(14+rnd(i,2)*132+Math.sin(q*7+i)*4,100-q*76,q<.5?'#ffc43c':'#c8502c')}
},

thornwild(p,t){
  const S=17,hx=(c,r)=>[9+c*S*1.5,10+r*S*1.14+(c&1)*S*.57],F=(x,y,k=1)=>[[x-S*k,y],[x-S*.5*k,y-S*.57*k],[x+S*.5*k,y-S*.57*k],[x+S*k,y],[x+S*.5*k,y+S*.57*k],[x-S*.5*k,y+S*.57*k]];
  const M=['fmmfgfr','ffmgrfd','gfrrfgd','rrgfbfg','gbfgffm','ffbgmff'];
  const C={f:['#123428','#1e5038','#2f7044'],g:['#4c7a30','#74a03c','#a4c454'],m:['#4a4658','#6c6878','#928e98'],r:['#144a74','#2478a8','#54b0cc'],d:['#a87c3c','#d8ac5c','#f4d48c'],b:['#3a4828','#5c6a34','#848c44']};
  p.blit(keep('thornwild',p=>{
    p.rect(0,0,160,110,'#0e1418');
    const pine=(x,y,s,v)=>{p.rect(x,y-1,2,3,'#4a2c20');for(let k=0;k<3;k++)p.poly([[x-5*s+k,y-1-k*3.4*s],[x+1,y-9*s-k*3.6*s],[x+6*s-k,y-1-k*3.4*s]],(a)=>a>x+1?(v?'#0e3a2c':'#14503a'):(v?'#2c7448':'#48985a'))};
    for(let r=-1;r<6;r++)for(let c=0;c<7;c++){const k=(M[r]||M[5])[c],[x,y]=hx(c,r);p.poly(F(x,y+3),'#0a0e14');p.poly(F(x,y+2,.97),C[k][0]);p.poly(F(x,y,.97),(a,b)=>ramp(C[k],1.1+(noise(a/4,b/3,r*7+c)-.5)*1.5+((y-b)*.05),a,b));
      if(k==='r')for(let i=0;i<3;i++)p.rect(x-9+i*6,y-4+i*4,6,1,'#a4e4ec');if(k==='d')for(let i=0;i<4;i++)p.rect(x-9+rnd(i,c,r)*16,y-6+i*4,5,1,'#fff0b8');
      if(k==='b')for(let i=0;i<6;i++){const a=x-10+rnd(i,c,r)*19,b=y-5+rnd(i,r,c)*11;p.rect(a,b-4,1,5,'#a4ac54');p.rect(a+1,b-2,1,3,'#2c3820')}
      if(k==='g')for(let i=0;i<6;i++){const a=x-10+rnd(i,c,r)*19,b=y-5+rnd(i,r,c)*11;p.rect(a,b,1,2,'#c8e070');p.p(a+1,b-1,i%3?'#c8e070':'#fff0f0')}}
    for(let r=-1;r<6;r++)for(const half of[0,1])for(let c=half;c<7;c+=2){const k=(M[r]||M[5])[c],[x,y]=hx(c,r);
      if(k==='f')for(const[a,b,s]of[[-7,-1,.9],[5,-3,.85],[-2,4,1],[9,4,.8],[1,-5,.7]].sort((u,v)=>u[1]-v[1]))pine(x+a,y+b,s,rnd(a,c,r)>.5);
      if(k==='m')for(const[a,b,h]of[[-6,2,14],[6,1,12],[0,6,18]])p.poly([[x+a-9,y+b],[x+a,y+b-h],[x+a+9,y+b]],(i,j)=>{const m=x+a+(j-(y+b-h))*.15+Math.sin(j)*.8,sn=j<y+b-h*.6+Math.sin(i*1.4)*1.5;return i<m?(sn?'#ffffff':'#a49ca8'):(sn?'#b4c4e4':'#58526a')})}
  }));
  /* water glints */
  if(t)for(let r=0;r<6;r++)for(let c=0;c<7;c++)if(M[r][c]==='r'){const[x,y]=hx(c,r),k=Math.floor(t*2+c+r)%3;p.rect(x-8+k*6,y-3+k*3,5,1,'#e0fcfc')}
  /* the way walked so far, and the hex you stand on */
  const W=[[1,4],[2,4],[3,3],[4,4],[5,3]],T=t?(t*.55)%5:2.3,i=Math.min(3,Math.floor(T)),f=clamp((T-i)*1.5),e=f*f*(3-2*f),A=hx(...W[i]),B=hx(...W[i+1]),x=mix(A[0],B[0],e),y=mix(A[1],B[1],e);
  for(let n=0;n<=i;n++){const a=hx(...W[n]),b=n<i?hx(...W[n+1]):[x,y],L=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let d=0;d<L;d+=5){const X=mix(a[0],b[0],d/L),Y=mix(a[1],b[1],d/L)+2;p.rect(X-1,Y-1,3,2,'#2a1420');p.rect(X-1,Y-1,2,1,'#fff0c0')}}
  {const Q=F(...(f>.5?B:A)),q=t?Math.sin(t*4)*.5+.5:1;for(let k=0;k<6;k++)p.line(Q[k][0],Q[k][1],Q[(k+1)%6][0],Q[(k+1)%6][1],q>.4?'#ffe14d':'#d89a2c',2)}
  /* you */
  soft(p,x,y+3,8,3,'#0a0e14');{const s=new Px(),X=Math.round(x),Y=Math.round(y+3),w=t&&f<1?Math.floor(t*6)%2:0;
    s.rect(X-11,Y-23,8,14,'#3c6a9c');s.rect(X-11,Y-23,8,2,'#7cb0d8');s.rect(X-12,Y-26,10,4,'#d8b06c');s.rect(X-10,Y-16,5,1,'#1f3c60');
    s.rect(X-4-w,Y-9,4,9,'#5c4a34');s.rect(X+1+w,Y-9,4,9,'#40321f');s.rect(X-5-w,Y-2,6,3,'#2a1810');s.rect(X+1+w,Y-2,6,3,'#2a1810');s.poly([[X-5,Y-22],[X+5,Y-22],[X+6,Y-8],[X-5,Y-8]],(a)=>a<X?'#e8603c':'#b83c2c');s.rect(X-5,Y-12,11,2,'#5a1c1c');
    s.ell(X+1,Y-26,5,5,(a,b,u)=>u<-.2?'#d89a70':'#f8cfa0');s.rect(X+3,Y-27,2,2,'#2a1620');s.rect(X-5,Y-31,11,3,'#e8b83c');s.rect(X-2,Y-34,7,3,'#ffd86a');s.rect(X+5,Y-29,4,1,'#b8862c');s.line(X+4,Y-19,X+10,Y-14,'#e8603c',3);s.line(X+11,Y-26,X+12+w,Y,'#bb7c40',2);p.put(s,'#0a0e14')}
  /* the index card with your life level */
  {p.rect(5,90,63,16,'#0a0e14');p.rect(6,90,61,15,'#f8f0d8');p.rect(6,90,61,3,'#e0685a');const lv=t?Math.floor((t*.55)%5)+1:3;for(let k=0;k<9;k++)p.rect(8+k*6.5,96,5,6,k>=9-lv?'#d8ccb0':k<3?'#d84c44':k<6?'#e8a83c':'#4c9a44');const k=8-lv;p.rect(7+k*6.5,95,7,8,'#2a1620');p.rect(8+k*6.5,96,5,6,k<3?'#ff8a74':k<6?'#ffd86a':'#8cd87c')}
}
});
/* any picture, redrawn in shades of the tone colour: black, tone, then towards white */
function toTone(d,ink,white){
  const L=new Uint8Array(768);for(let i=0;i<256;i++){const q=i/255,l=Math.min(1,Math.max(0,.4+(Math.pow(q,.92)-.4)*1.22)),k=Math.min(1,l/.72),w=Math.max(0,(l-.72)/.28)*(white==null?.75:white);for(let c=0;c<3;c++)L[i*3+c]=(ink[c]*k)*(1-w)+255*w}
  for(let o=0;o<d.length;o+=4){const i=Math.round(d[o]*.3+d[o+1]*.59+d[o+2]*.11)*3;d[o]=L[i];d[o+1]=L[i+1];d[o+2]=L[i+2]}
}
window.PIXEL=PIXEL;window.Px=Px;window.toTone=toTone;
}
