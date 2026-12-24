import {hash,noise,fbm,sm,rgb,mix,css,tint,rng,brush} from './lib.js';
// Місцевість малюється у світових координатах — швів між клітинками немає
const G1=rgb('#47702c'),G2=rgb('#6f9a3c'),G3=rgb('#9db455'),DIRT=rgb('#8d7347'),SAND=rgb('#dcbc7e'),SAND2=rgb('#bd935a'),WET=rgb('#9b8258'),
 W1=rgb('#4fa3a6'),W2=rgb('#2e7596'),W3=rgb('#1f5480'),FLOOR=rgb('#2c4a26');
export function land(cv,map,T,opt={}){
 const g=cv.getContext('2d'),W=cv.width,H=cv.height,at=(x,y)=>map[Math.max(0,Math.min(map.length-1,y))]?.[Math.max(0,Math.min(map[0].length-1,x))];
 const weight=(x,y,c)=>{x-=.5;y-=.5;const X=Math.floor(x),Y=Math.floor(y),u=sm(.12,.88,x-X),v=sm(.12,.88,y-Y);const a=+(at(X,Y)===c),b=+(at(X+1,Y)===c),d=+(at(X,Y+1)===c),e=+(at(X+1,Y+1)===c);return a+(b-a)*u+(d-a)*v+(a-b-d+e)*u*v;};
 const warp=(x,y)=>[x+(fbm(x*3.1,y*3.1,3,11)-.5)*.3,y+(fbm(x*3.1,y*3.1,3,23)-.5)*.3];
 const img=g.createImageData(W,H),D=img.data;
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const x=i/T,y=j/T,[wx,wy]=warp(x,y);
  const w=weight(wx,wy,'W'),d=weight(wx,wy,'d'),f=weight(wx,wy,'F');
  // трава
  const big=fbm(x*1.3,y*1.3,3,1),mid=fbm(x*7,y*7,3,5),fine=noise(i/2.2,j/3.4,9);
  let c=mix(G1,G2,sm(.25,.62,big*.65+mid*.4));c=mix(c,G3,sm(.56,.8,big*.5+mid*.5)*.65);
  c=mix(c,DIRT,sm(.66,.76,fbm(x*3.3+9,y*3.3,3,31))*.55);
  c=c.map(v=>v*(.86+fine*.26));
  if(f>.1)c=mix(c,FLOOR,sm(.25,.6,f)*.85);
  if(d>.2){ // пісок із брижами
   const r=Math.sin((x*.55+y*1.5+fbm(x*2,y*2,3,41)*1.5)*24),q=fbm(x*2.2,y*2.2,3,45);
   let s=mix(SAND2,SAND,sm(.2,.65,q));s=s.map(v=>v*(1+r*.055+(noise(i/1.5,j/1.5,3)-.5)*.1));
   c=mix(c,s,sm(.42,.56,d+(mid-.5)*.22));}
  if(w>.28){
   const bank=sm(.33,.43,w+(mid-.5)*.08);let s=mix(SAND,WET,sm(.42,.5,w)).map(v=>v*(.93+fine*.13));c=mix(c,s,bank);
   if(w>.5){const dep=sm(.5,1,w);let a=mix(W1,W2,sm(0,.4,dep));a=mix(a,W3,sm(.35,1,dep)*(.75+big*.4));
    // хвилі: м'які схили + відблиски на гребенях
    const h=(X,Y)=>fbm(X*4.2+fbm(X*3,Y*3,2,61)*1.4,Y*8,3,51),h0=h(x,y),sl=(h0-h(x+.012,y+.018))*9;
    a=a.map(v=>v*(1+Math.max(-.6,Math.min(.6,sl))*.26));const cr=sm(.62,.7,h0)*sm(.0,.12,sl);a=mix(a,[205,232,238],cr*.34);
    const sand=sm(.62,.5,w);a=mix(a,WET,sand*.55);
    const foam=Math.max(sm(.035,.0,Math.abs(w-.515-(mid-.5)*.05)),.6*sm(.022,0,Math.abs(w-.6-(mid-.5)*.12))*sm(.4,.6,fine*.4+mid*.6));
    a=mix(a,[238,246,240],foam*.85);c=a;}
  }
  const o=(j*W+i)*4;D[o]=c[0];D[o+1]=c[1];D[o+2]=c[2];D[o+3]=255;}
 g.putImageData(img,0,0);
 // травинки, квіти, камінці
 const r=rng(77),n=W/T*H/T*260;g.lineCap='round';
 const spots=[];for(let q=0;q<n;q++)spots.push([r()*W/T,r()*H/T]);spots.sort((a,b)=>a[1]-b[1]);
 for(const [x,y] of spots){const [wx,wy]=warp(x,y);if(weight(wx,wy,'W')>.3||weight(wx,wy,'d')>.42||weight(wx,wy,'M')>.55)continue;
  const den=fbm(x*2.4,y*2.4,2,71),X=x*T,Y=y*T;if(den<.38)continue;
  const k=T/256,sh=noise(x*4,y*4,5);
  if(r()<.014){const c=['#f6f1dc','#f2cf4a','#c94f4a','#8d7fd6'][Math.floor(noise(x*1.5,y*1.5,88)*3.99)];for(let m=0;m<5;m++){const a=X+(r()-.5)*26*k,b=Y+(r()-.5)*16*k;g.fillStyle='rgba(20,40,16,.5)';g.fillRect(a-.4*k,b,1*k,5*k);g.fillStyle=c;g.beginPath();g.arc(a,b,2.1*k,0,7);g.fill();g.fillStyle='rgba(255,255,255,.5)';g.beginPath();g.arc(a-.6*k,b-.6*k,.8*k,0,7);g.fill();}continue;}
  if(r()<.008){const s=(3+r()*5)*k;g.fillStyle='rgba(15,25,15,.4)';g.beginPath();g.ellipse(X+s*.3,Y+s*.4,s*1.3,s*.6,0,0,7);g.fill();const q=g.createLinearGradient(X-s,Y-s,X+s,Y+s);q.addColorStop(0,'#c9c6b8');q.addColorStop(1,'#5f5d5b');g.fillStyle=q;g.beginPath();g.ellipse(X,Y,s,s*.68,.2,0,7);g.fill();continue;}
  for(let m=0;m<4;m++){const a=X+(m-1.5)*2.3*k,l=(5+r()*7)*k,b=(r()-.4)*5*k;g.strokeStyle=css(mix(rgb('#35591f'),rgb('#b3c766'),r()*.55+sh*.4),.85);g.lineWidth=(1+r()*.7)*k;g.beginPath();g.moveTo(a,Y);g.quadraticCurveTo(a+b*.2,Y-l*.6,a+b,Y-l);g.stroke();}}
 const k=T/256;for(let y=0;y<map.length;y++)for(let x=0;x<map[0].length;x++)if(map[y][x]==='d'){const h=hash(x,y,7);for(let q=0;q<3;q++){const X=(x+.15+hash(x,y,q)*.7)*T,Y=(y+.35+hash(x,y,q+9)*.55)*T;for(let m=-5;m<6;m++){g.strokeStyle=m%2?'#8f7a3c':'#b9a355';g.lineWidth=1.5*k;g.beginPath();g.moveTo(X+m*.7*k,Y);g.quadraticCurveTo(X+m*1.5*k,Y-9*k,X+m*3*k,Y-(15-Math.abs(m))*k);g.stroke();}}
  if(h<.7){const B=brush(g,k*.62),X=(x+.55)*T,Y=(y+.72)*T;g.save();g.translate(X,Y);g.scale(k*.62,k*.62);B.shadow(12,0,42,9,.4);for(const p of [[[-1,-34,13],[-22,-36,13],[-25,-62,12]],[[2,-24,12],[21,-27,12],[24,-50,11]],[[0,-2,18],[0,-40,20],[0,-84,17]]]){B.tube(p,'#5c8a48',{b:7,off:4,line:1.6});}for(let i=-1;i<2;i++)B.line(`M${i*5} -6V-84`,'#2f5530',1.1,.6);B.dot(0,-93,5,'#d9527a');B.dot(-2,-95,2,'#ffb3c8');g.restore();}}
 return {weight,warp};}
// Гори: карта висот у косій проєкції
export function mountains(cv,map,T,L){const g=cv.getContext('2d'),W=cv.width,H=cv.height,img=g.getImageData(0,0,W,H),D=img.data;
 const pk=[],r=rng(31);for(let Y=-1;Y<map.length+1;Y++)for(let X=-1;X<map[0].length+1;X++)for(const [ox,oy,q] of [[.27,.34,.8],[.74,.3,.72],[.5,.74,1]]){const px=X+ox+(r()-.5)*.16,py=Y+oy+(r()-.5)*.12,z=q*(.85+r()*.3);if(L.weight(px,py,'M')>.62)pk.push([px,py,z,.44+.1*z]);}
 const hgt=(x,y)=>{const [wx,wy]=L.warp(x,y),m=L.weight(wx,wy,'M');if(m<.4)return 0;const e=sm(.4,.62,m);
  const u=x+(fbm(x*5,y*5,3,111)-.5)*.2,v=y+(fbm(x*5,y*5,3,117)-.5)*.2;let h=0;
  for(const p of pk){const dx=u-p[0],dy=(v-p[1])*1.15,d=Math.hypot(dx,dy);if(d>p[3])continue;const an=Math.atan2(dy,dx),t=1-d/p[3];
   const rib=1-Math.abs(((an*1.12+p[2]*9+d*1.5)%1+1)%1*2-1);h=Math.max(h,p[2]*Math.pow(t,1.18)*(.84+.2*rib*Math.min(1,d*7)));}
  const n=fbm(x*14,y*14,3,121);return e*(.05+h*.95+(n-.5)*.075);};
 const HS=.8*T,st=1/T;
 for(let i=0;i<W;i++){let prev=-1;const x=i/T;for(let j=0;j<H;j++){const y=j/T,h=hgt(x,y);if(!h){prev=-1;continue;}
  const dx=(hgt(x+2*st,y)-hgt(x-2*st,y))/(4*st),dy=(hgt(x,y+2*st)-hgt(x,y-2*st))/(4*st);
  const l=1/Math.hypot(dx,dy,.9),li=(dx*.8-dy*.22+.9*.42)*l; // світло згори-зліва
  const lay=fbm(x*5+h*2,h*26+y*3,3,131),n=noise(i/2,j/2,133);
  let c=mix(rgb('#574d49'),rgb('#a08f7b'),lay*.8+.1);c=mix(c,rgb('#66803a'),sm(.2,.05,h+(lay-.5)*.12)*.85);
  c=mix(c,rgb('#eef3fa'),sm(.47,.53,h+(lay-.5)*.2)*.96);
  const b=.5+Math.max(0,li)*.85;c=[c[0]*b*1.03,c[1]*b,c[2]*(b*.9+.12)].map(v=>v*(.92+n*.16));
  const Y=Math.round(j-h*HS),from=prev<0?Y:Math.min(prev,Y),to=Y;
  for(let q=(prev<0?Y:from);q<=Math.max(to,from);q++)if(q>=0&&q<H){const o=(q*W+i)*4;D[o]=c[0];D[o+1]=c[1];D[o+2]=c[2];}
  prev=Y;}}
 g.putImageData(img,0,0);}
// Дерева
export function fir(g,x,y,s,seed){const r=rng(seed*7919+3),dark=rgb('#15301f'),lit=rgb(r()<.5?'#5f8f45':'#4b8050');
 g.save();g.translate(x,y);g.scale(s,s);g.fillStyle='rgba(8,16,14,.38)';g.beginPath();g.ellipse(11,1,22,7,.12,0,7);g.fill();
 g.fillStyle='#4a3020';g.fillRect(-2,-9,4,10);g.lineCap='round';const tiers=11,H=74+r()*14;
 for(let t=0;t<tiers;t++){const u=t/(tiers-1),yy=-7-u*(H-9),w=(19-u*17.5)*(1+(r()-.5)*.14);
  g.fillStyle=css(mix(dark,lit,.08+u*.12));g.beginPath();g.moveTo(-w,yy+3);g.quadraticCurveTo(0,yy+7,w,yy+3);g.lineTo(1,yy-15*(1-u*.4));g.fill();
  const n=Math.round(14+ (1-u)*30);for(let q=0;q<n;q++){const v=r()*2-1,d=r(),X=v*w*(.35+d*.65),Y=yy-9*(1-Math.abs(v))*(1-d)+d*4;const l=Math.max(0,.62-v*.6)*(.45+u*.45)*(1.05-d*.45);
   g.strokeStyle=css(mix(dark,lit,Math.min(1.15,l+r()*.22)));g.lineWidth=1+r()*1.1;g.beginPath();g.moveTo(X,Y-2.5);g.lineTo(X+v*4.5,Y+2.5+r()*2);g.stroke();}}
 g.restore();}
export function oak(g,x,y,s,seed){const r=rng(seed*6151+9),pal=[['#1c3a1a','#86a844'],['#223d18','#a3b04a'],['#1d3d22','#6f9d47']][Math.floor(r()*3)].map(rgb);
 g.save();g.translate(x,y);g.scale(s,s);g.fillStyle='rgba(8,16,14,.38)';g.beginPath();g.ellipse(11,1,27,9,.12,0,7);g.fill();
 g.fillStyle='#4b3422';g.beginPath();g.moveTo(-4,1);g.lineTo(-2.4,-24);g.lineTo(3,-24);g.lineTo(5,1);g.fill();g.fillStyle='#76553a';g.fillRect(-3,-22,1.8,21);
 const bl=[];for(let i=0;i<9;i++){const a=i/8*6.28;bl.push(i<8?[Math.cos(a)*13,-36+Math.sin(a)*11,11+r()*3]:[0,-39,15]);}
 g.fillStyle=css(pal[0]);for(const b of bl){g.beginPath();g.arc(b[0],b[1],b[2],0,7);g.fill();}
 for(const [p,cnt] of [[.0,150],[.35,190],[.7,150],[1,80]])for(let i=0;i<cnt;i++){const b=bl[Math.floor(r()*9)],a=r()*6.28,d=Math.sqrt(r())*b[2]*(1.08-p*.25),X=b[0]+Math.cos(a)*d-p*3,Y=b[1]+Math.sin(a)*d-p*3.5;
  const L=(-(X)*.6-(Y+36)*.85)/30+.42-((X-b[0])*.6+(Y-b[1])*.8)/b[2]*.25;if(p&&L<p*.55-.05)continue;g.fillStyle=css(mix(pal[0],pal[1],Math.max(0,Math.min(1.12,L*.75+p*.28+(r()-.5)*.22))));g.beginPath();g.ellipse(X,Y,1.5+r()*1.3,1+r()*.7,r()*3,0,7);g.fill();}
 g.restore();}
export function trees(g,map,T,L){const out=[],r=rng(5);const R=map.length,C=map[0].length,st=.205;
 for(let y=st/2;y<R;y+=st*.72)for(let x=0;x<C+.1;x+=st){const X=x+(r()-.5)*st*.8,Y=y+(r()-.5)*st*.6,[wx,wy]=L.warp(X,Y);if(L.weight(wx,wy,'F')<.55)continue;out.push([X,Y,r()]);}
 out.sort((a,b)=>a[1]-b[1]);const k=T/256;out.forEach(([x,y,q],i)=>(fbm(x*1.1,y*1.1,2,201)>.53?oak:fir)(g,x*T,y*T,k*(.92+q*.3),i+1));}
