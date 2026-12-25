// Спільні інструменти: шум, освітлені деталі, трубки
export function hash(x,y,s=0){let h=(x*374761393+y*668265263+s*1442695041)|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295;}
export function noise(x,y,s=0){const X=Math.floor(x),Y=Math.floor(y);let u=x-X,v=y-Y;u=u*u*(3-2*u);v=v*v*(3-2*v);
 const a=hash(X,Y,s),b=hash(X+1,Y,s),c=hash(X,Y+1,s),d=hash(X+1,Y+1,s);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;}
export function fbm(x,y,o=4,s=0){let a=.5,t=0,n=0;for(let i=0;i<o;i++){t+=a*noise(x,y,s+i);n+=a;a*=.5;x=x*2.03+7.1;y=y*2.03+3.7;}return t/n;}
export const sm=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x);};
export const rgb=h=>h[0]==='r'?h.match(/[\d.]+/g).slice(0,3).map(Number):[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
export const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
export const css=(c,a=1)=>`rgba(${c.map(v=>Math.max(0,Math.min(255,Math.round(v)))).join(',')},${a})`;
export const tint=(h,t)=>{const c=typeof h==='string'?rgb(h):h;return t<0?mix(c,[22,12,34],-t):mix(c,[255,244,210],t);};
export function rng(seed){let s=seed>>>0||1;return()=>{s=Math.imul(s^(s>>>15),s|1);s^=s+Math.imul(s^(s>>>7),s|61);return((s^(s>>>14))>>>0)/4294967295;};}
// Пензель: координати 0..100, k — пікселів на одиницю
export function brush(g,k){
 const B={g,k};
 const P=d=>d instanceof Path2D?d:new Path2D(d);
 B.part=(d,color,o={})=>{const p=P(d),{hi=.4,lo=.55,b=5,off=2.2,line=.7,fn}=o;
  g.fillStyle=Array.isArray(color)?color[0]:color;const base=Array.isArray(color)?color[0]:color;g.fill(p);
  g.save();g.clip(p);if(fn)fn(g);
  const hole=new Path2D();hole.rect(-300,-300,700,700);hole.addPath(p);g.fillStyle='#000';
  g.shadowBlur=b*k;g.shadowColor=css(tint(base,-.8),lo);g.shadowOffsetX=-off*k;g.shadowOffsetY=-off*k*1.15;g.fill(hole,'evenodd');
  g.shadowBlur=b*.7*k;g.shadowColor=css(tint(base,.65),hi);g.shadowOffsetX=off*.75*k;g.shadowOffsetY=off*.8*k;g.fill(hole,'evenodd');
  g.restore();
  if(line){g.strokeStyle=css(tint(base,-.78));g.lineWidth=line;g.lineJoin='round';g.lineCap='round';g.stroke(p);}return p;};
 // плавна трубка змінної товщини
 B.tubePath=pts=>{const q=[];const n=pts.length,at=i=>pts[Math.max(0,Math.min(n-1,i))];
  for(let i=0;i<n-1;i++)for(let j=0;j<10;j++){const t=j/10,[a,b,c,d]=[at(i-1),at(i),at(i+1),at(i+2)];q.push([0,1,2].map(m=>.5*(2*b[m]+(c[m]-a[m])*t+(2*a[m]-5*b[m]+4*c[m]-d[m])*t*t+(3*b[m]-a[m]-3*c[m]+d[m])*t*t*t)));}
  q.push(pts[n-1]);const L=[],R=[];q.forEach((p,i)=>{const a=q[Math.max(0,i-1)],c=q[Math.min(q.length-1,i+1)];const dx=c[0]-a[0],dy=c[1]-a[1],l=Math.hypot(dx,dy)||1;const w=p[2]/2;L.push([p[0]-dy/l*w,p[1]+dx/l*w]);R.push([p[0]+dy/l*w,p[1]-dx/l*w]);});
  const e=q[q.length-1],s=q[0];const f=v=>v.map(n=>n.toFixed(2)).join(' ');
  return `M${f(L[0])}L${L.map(f).join('L')}A${e[2]/2} ${e[2]/2} 0 0 0 ${f(R[R.length-1])}L${R.reverse().map(f).join('L')}A${s[2]/2} ${s[2]/2} 0 0 0 ${f(L[0])}Z`;};
 B.tube=(pts,c,o)=>B.part(B.tubePath(pts),c,{b:3,off:1.3,...o});
 B.ell=(x,y,rx,ry,c,o)=>B.part(`M${x-rx} ${y}A${rx} ${ry} 0 1 0 ${x+rx} ${y}A${rx} ${ry} 0 1 0 ${x-rx} ${y}Z`,c,o);
 B.line=(d,c,w=.6,a=1)=>{g.save();g.globalAlpha=a;g.strokeStyle=c;g.lineWidth=w;g.lineCap='round';g.lineJoin='round';g.stroke(P(d));g.restore();};
 B.fill=(d,c,a=1)=>{g.save();g.globalAlpha=a;g.fillStyle=c;g.fill(P(d));g.restore();};
 B.dot=(x,y,r,c,a=1)=>{g.save();g.globalAlpha=a;g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.restore();};
 // пасма волосся/гриви: віяло кривих між двома лініями
 B.hair=(from,to,n,c,w=.7,bend=2,seed=1)=>{const r=rng(seed*977);for(let i=0;i<n;i++){const t=r(),u=t+(r()-.5)*.1;const L=(l,t)=>{t=Math.max(0,Math.min(.999,t))*(l.length-1);const i=t|0;return[l[i][0]+(l[i+1][0]-l[i][0])*(t-i),l[i][1]+(l[i+1][1]-l[i][1])*(t-i)];};
  const a=L(from,t),b=L(to,u);const col=css(tint(c,(r()-.55)*.7));B.line(`M${a}Q${(a[0]+b[0])/2+(r()-.5)*bend} ${(a[1]+b[1])/2+(r()-.5)*bend} ${b}`,col,w*(.5+r()*.8));}};
 B.gold='#e0a92e';B.steel='#aab4c0';B.skin='#dda27a';B.leather='#6d4526';
 B.shadow=(x,y,rx,ry,a=.42)=>{g.save();g.translate(x,y);g.scale(1,ry/rx);const q=g.createRadialGradient(0,0,0,0,0,rx);q.addColorStop(0,`rgba(12,14,24,${a})`);q.addColorStop(.6,`rgba(12,14,24,${a*.7})`);q.addColorStop(1,'rgba(12,14,24,0)');g.fillStyle=q;g.fillRect(-rx,-rx,2*rx,2*rx);g.restore();};
 return B;}
