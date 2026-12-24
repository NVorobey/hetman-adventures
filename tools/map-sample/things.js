import {rng,css,tint,brush,rgb,mix} from './lib.js';
const seg=(x,y,w,h)=>`M${x} ${y}h${w}v${h}h${-w}Z`;
// кладка: цеглини різного відтінку
const bricks=(c,bw,bh,seed=1,joint=.35)=>g=>{const r=rng(seed*331);for(let y=-10,j=0;y<115;y+=bh,j++)for(let x=-10-(j%2)*bw/2;x<115;x+=bw){g.fillStyle=css(tint(c,(r()-.5)*.42));g.fillRect(x,y,bw,bh);g.fillStyle='rgba(255,240,210,.2)';g.fillRect(x,y,bw,bh*.16);g.fillStyle='rgba(25,15,20,.5)';g.fillRect(x,y+bh-joint,bw,joint);g.fillRect(x+bw-joint,y,joint,bh);}};
const tiles=(c,s,seed=2)=>g=>{const r=rng(seed*77);for(let y=-5,j=0;y<110;y+=s,j++)for(let x=-5-(j%2)*s/2;x<110;x+=s){g.fillStyle=css(tint(c,(r()-.5)*.4));g.beginPath();g.ellipse(x,y,s*.52,s*.95,0,0,Math.PI);g.fill();g.strokeStyle='rgba(30,8,14,.45)';g.lineWidth=.22;g.stroke();}};
const planks=(c,h,seed=3)=>g=>{const r=rng(seed*91);for(let y=0;y<100;y+=h){g.fillStyle=css(tint(c,(r()-.5)*.35));g.fillRect(0,y,100,h);g.fillStyle='rgba(20,8,5,.55)';g.fillRect(0,y+h-.4,100,.4);g.strokeStyle='rgba(30,12,5,.28)';g.lineWidth=.2;for(let i=0;i<6;i++){const X=r()*100,Y=y+r()*h;g.beginPath();g.moveTo(X,Y);g.lineTo(X+6+r()*12,Y+(r()-.5)*.6);g.stroke();}}};
export function city(g,k){const B=brush(g,k),{part,ell,line,fill,dot}=B,wall='#cdbb98',roof='#b0452f';
 B.shadow(56,88,52,14,.5);
 const win=(x,y,s=1)=>{part(`M${x-1.1*s} ${y+3.4*s}V${y}a${1.1*s} ${1.1*s} 0 0 1 ${2.2*s} 0v${3.4*s}Z`,'#3b2a2c',{line:.35,b:1,off:.4});fill(seg(x-.6*s,y+.2*s,1.2*s,2.6*s),'#ffcf62',.9);};
 const house=(x,y,w,h,rf,s)=>{part(seg(x,y,w,h),'#efe4cc',{b:4});part(`M${x-1.6} ${y+.8}L${x+2} ${y-h*.95}H${x+w-2}L${x+w+1.6} ${y+.8}Z`,rf,{fn:tiles(rf,1.6,s)});win(x+w*.3,y+h*.3,.8);win(x+w*.7,y+h*.3,.8);};
 // собор за мурами: бароковi бані
 const dome=(x,y,s,c='#3f8f74')=>{part(seg(x-3*s,y,6*s,7*s),'#f3ead6',{b:3});win(x,y+2*s,.8*s);
  part(`M${x-3.6*s} ${y+.3}C${x-6.2*s} ${y-5*s} ${x-3*s} ${y-6.6*s} ${x-1.2*s} ${y-9*s}C${x-1.7*s} ${y-10.4*s} ${x-.9*s} ${y-11.6*s} ${x} ${y-13.4*s}C${x+.9*s} ${y-11.6*s} ${x+1.7*s} ${y-10.4*s} ${x+1.2*s} ${y-9*s}C${x+3*s} ${y-6.6*s} ${x+6.2*s} ${y-5*s} ${x+3.6*s} ${y+.3}Z`,c,{hi:.75,b:3,off:1.6});
  line(`M${x-1.5*s} ${y}C${x-3.2*s} ${y-4*s} ${x-1.2*s} ${y-6*s} ${x-.4*s} ${y-9*s}M${x+1.5*s} ${y}C${x+3*s} ${y-4*s} ${x+1.2*s} ${y-6*s} ${x+.4*s} ${y-9*s}`,css(tint(c,-.5)),.3,.7);
  line(`M${x} ${y-13.2*s}V${y-18*s}M${x-1.5*s} ${y-16.3*s}h${3*s}`,'#5a3a10',1.1);line(`M${x} ${y-13.2*s}V${y-18*s}M${x-1.5*s} ${y-16.3*s}h${3*s}`,'#ffd45c',.6);};
 house(24,50,15,12,'#a8593a',4);house(63,49,16,13,'#8f4433',5);
 part(seg(38,40,26,28),'#f3ead6',{b:5});part('M36 41L42 33H60L66 41Z','#3f8f74',{b:3});win(43,48,1.1);win(51,48,1.1);win(59,48,1.1);
 dome(41,33,.8);dome(61,33,.8);dome(51,29,1.25,'#e0a92e');
 // мур
 const mur=(x,y,w,h,s)=>{part(`M${x} ${y+h}V${y}${Array.from({length:Math.round(w/4)},(_,i)=>`h2v-2.6h2v2.6`).join('').replace(/^/,'')}V${y+h}Z`,wall,{fn:bricks(wall,4.2,2.5,s),b:6,off:2.6});};
 mur(16,66,68,21,7);
 const tower=(x,w,y,h,s)=>{part(`M${x} ${y}V${y+h}q${w/2} ${w*.22} ${w} 0V${y}Z`,wall,{fn:bricks(wall,3.8,2.5,s),b:9,off:4,lo:.75});part(`M${x-1.3} ${y-3}h${w+2.6}v3.4q${-w/2-1.3} ${w*.2} ${-w-2.6} 0Z`,'#8d6a42',{fn:g=>{for(let i=0;i<12;i++){g.fillStyle='rgba(30,14,6,.5)';g.fillRect(x-1+i*(w+2)/11,y-4,.4,9);}}});
  part(`M${x-3} ${y-2}L${x+w/2} ${y-22}L${x+w+3} ${y-2}q${-w/2-3} ${w*.26} ${-w-6} 0Z`,roof,{fn:tiles(roof,2,s),b:9,off:4,lo:.7});win(x+w/2,y+6);
  line(`M${x+w/2} ${y-22}v-7`,'#3a2a1c',.7);part(`M${x+w/2+.2} ${y-29}q4 -1.6 7 .4q-1.6 1.4 0 3.2q-3.4 -1.4 -7 .4Z`,s%2?'#2f62b8':'#f2c230',{line:.3,b:1.4,off:.6});};
 tower(8,15,54,34,11);tower(77,15,54,34,12);
 // брама
 part(seg(39,56,22,32),wall,{fn:bricks(wall,4,2.6,15),b:8,off:3});part('M37 57h26v-3.4h-26Z','#8d6a42');part('M35.5 54.5L42 43H58L64.5 54.5Z',roof,{fn:tiles(roof,2,9),b:6,off:3});
 part('M43 88.4V73a7 7.4 0 0 1 14 0V88.4Z','#a39377',{b:2});part('M44.7 88.4V73.4a5.3 5.8 0 0 1 10.6 0V88.4Z','#3a2418',{fn:g=>{for(let i=0;i<7;i++){g.fillStyle=i%2?'#5e3d24':'#6d4a2c';g.fillRect(44.5+i*1.6,60,1.4,30);}g.fillStyle='#2a2428';g.fillRect(44,74,12,1);g.fillRect(44,82,12,1);},hi:.1,lo:.8});
 part('M47 60h6v4.2q0 2.6 -3 4q-3 -1.4 -3 -4Z','#2f62b8',{b:1.5,off:.7,line:.4});line('M50 61.2v5M48.6 62.2v2q0 1 1.4 1q1.4 0 1.4 -1v-2','#ffd45c',.5);
 for(const x of [42,58]){dot(x,71,3.6,'#ffb347',.28);dot(x,71,1,'#ffe08a');}
 // кущі біля мурів
 const r=rng(8);for(const x of [15,29,34,66,72,88])for(let i=0;i<34;i++){const X=x+(r()-.5)*8,Y=88+(r()-.5)*4.5;dot(X,Y,.8+r()*.5,css(mix(rgb('#25431d'),rgb('#93ae4c'),Math.max(0,(90-Y)/5*r()+.1))));}}
export function pyramid(g,k){const B=brush(g,k),{part,line,dot,tube,ell}=B,c='#a9553c';B.shadow(56,86,46,12,.5);
 const n=6;for(let i=0;i<n;i++){const w=78-i*12.4,h=11.6,y=86-(i+1)*h,x=50-w/2;part(seg(x,y,w,h+.3),c,{fn:bricks(c,6,3.8,i+3),b:6,off:2.6});part(`M${x-1} ${y}l2.4 -2.6h${w-2.8}l2.4 2.6v1.5h${-w-2}Z`,'#cf8660',{b:1.5,off:.6,line:.45});}
 part('M36 86.3V66h28v20.3Z','#8f4632',{fn:bricks('#8f4632',4.6,3.4,21),b:4});part('M33.5 66.4L50 55L66.5 66.4Z','#c9805a',{b:4});
 part('M42.5 86.4V75a7.5 7.5 0 0 1 15 0V86.4Z','#1b1014',{hi:.05,line:1});B.fill('M45 86V77a5 5 0 0 1 10 0V86Z','#e8842c',.35);
 for(const x of [38.8,61.2]){dot(x,73,5.5,'#ff9a3a',.25);line(`M${x} 74.5v4.5`,'#2b1a12',1.2);part(`M${x-1.4} 74.6q-.6 -2.6 1.4 -5.4q2 2.8 1.4 5.4Z`,'#ffb52e',{line:0,b:1,off:.3});}
 for(const f of [1,-1]){g.save();g.translate(50,46);g.scale(f,1);g.rotate(.72);part('M-1.5 9V-14L0 -17.5L1.5 -14V9Z','#cfd8e2',{b:1.4,off:.8,line:.5});part(seg(-4.6,8.4,9.2,1.9),'#e0a92e',{b:1,off:.4,line:.5});part(seg(-.9,10,1.8,5),'#5b3520',{line:.5});g.restore();}
 const r=rng(4);for(let i=0;i<150;i++){const a=r();const x=14+a*72,y=86-Math.floor(r()*3)*11.6-r()*2.4;if(Math.abs(x-50)<17)continue;if(Math.abs(x-50)>(78-(86-y)/11.6*12.4)/2)continue;dot(x,y+1.5,.6+r()*.7,css(mix(rgb('#2f4a1f'),rgb('#8ba64a'),r())),.9);}}
export function chest(g,k){const B=brush(g,k),{part,line,dot,ell}=B,w='#8a5429';B.shadow(55,80,36,9,.5);
 part('M22 46L28 28Q50 19 72 28L78 46Z','#5e3417',{fn:planks('#6b3d1c',4),b:5});part('M26 46Q50 36 74 46L72 52H28Z','#2a1510',{hi:0});
 const r=rng(12);for(let i=0;i<95;i++){const x=50+(r()-.5)*42,y=50-(1-((x-50)/22)**2)*7*r()+r()*2;ell(x,y,1.9,1.2,r()<.15?'#fff0a0':'#e8b436',{b:.8,off:.4,line:.3,hi:.8});}
 part('M56 39l3 -3l3 3l-3 4Z','#d2434f',{b:1,off:.5,line:.35,hi:.9});part('M38 41l2.4 -2.4l2.4 2.4l-2.4 3.2Z','#3fa7c9',{b:1,off:.5,line:.35,hi:.9});
 part('M22 52H78V79Q50 82 22 79Z',w,{fn:planks(w,6.6),b:7,off:3});
 for(const x of [27,68])part(seg(x,51.5,5,28.6),'#d9a032',{b:1.6,off:.8,line:.5});part('M21 51H79V55.5H21Z','#d9a032',{b:1.6,off:.8,line:.5});part('M21.6 75.5Q50 78.4 78.4 75.5V79.4Q50 82.4 21.6 79.4Z','#d9a032',{b:1.6,off:.8,line:.5});
 for(const x of [29.5,70.5])for(const y of [59,65,71])dot(x,y,.8,'#7a4c12');part('M45 53h10v8q0 4 -5 5q-5 -1 -5 -5Z','#e8b93c',{b:2,off:1,line:.55});dot(50,58.4,1.3,'#2a1510');line('M50 58.5v3.4','#2a1510',1);
 for(const [x,y,s] of [[64,45,5],[37,48,3.4]])line(`M${x-s} ${y}h${2*s}M${x} ${y-s}v${2*s}`,'#fffbe0',.6,.95);}
export function rider(g,k,o){const B=brush(g,k),{part,tube,ell,line,dot,hair,fill}=B,{h,m,coat,cloak,cl,hat,flag,trim='#e6b53a',skin='#dfa67e',evil}=o,hd=css(tint(h,-.38));B.shadow(52,93,40,6.5,.5);
 const hoof=(x,y)=>part(`M${x-2.4} ${y}l.6 -3.6h3.8l1.9 3.6Z`,'#2a2226',{b:1,off:.5,line:.5});
 // дальні ноги (крок)
 tube([[31,62,9],[27,71,5.6],[30,78,3.6],[27,86,3],[26,90,3.2]],hd);hoof(26.4,93);
 tube([[66,62,7.6],[73,69,5.2],[79,75,3.8],[77,82,2.8],[75.5,85,3]],hd);hoof(75.6,88);
 // хвіст
 part('M22 52C10 50 8 62 9 72C9 79 6 82 4 85C13 85 18 77 18 69C18 62 20 60 25 58Z',m,{b:4});hair([[22,53],[24,57]],[[5,84],[15,78]],34,m,.8,9,3);
 // тулуб, шия, голова коня одним контуром
 const body='M22 57C20 48 28 44.5 37 46C46 48.5 54 48 60 45C64 40 67 33 71 28C73 25.6 75 24.6 77 24.4L79 20.4L80.6 25C84 27 87.4 32 90.6 37C92.4 40 91.6 43 88.6 43.4C85.6 43.6 84 41.4 81.4 40C79 40 77.6 42.6 77 47C76.4 54 75 60 70 64.6C64 68.6 56 66 48 67.4C41 68.6 36 70 30 68C25 66 22.6 62 22 57Z';
 part(body,h,{b:11,off:4.6,lo:.78,hi:.5});
 line('M69 62C72 56 71 51 68 47M31 50C27 55 28 61 33 66M63 48C61 54 62 60 65 64',css(tint(h,-.55)),.8,.35);line('M84 38.6C82 36 80.6 34 78.6 34',css(tint(h,-.6)),.6,.5);
 dot(89.4,39.2,.8,'#1b1012');line('M86.4 42.4q2 -.6 3 -.2','#2a1712',.5);
 ell(80.8,30,1.35,1.2,'#1a0f0d',{line:.3,b:.6,off:.2});dot(80.4,29.5,.45,evil?'#ff5a3a':'#fff');
 // ближні ноги
 tube([[29,60,13],[25,69,7.6],[21,76,4.6],[23,84,3.4],[21,90,3.6]],h,{lo:.7});hoof(21.4,93.4);
 tube([[68,60,10],[69,70,6.4],[68,78,4.2],[69,85,3.3],[68,90,3.6]],h,{lo:.7});hoof(68.6,93.4);
 // грива
 hair([[77,23.5],[72,27],[67,35],[62,43]],[[73,30],[66,34],[60,42],[55,50]],90,m,1.05,4,5);hair([[78,23],[79,24]],[[82,30],[79,31]],12,m,.8,3,6);
 // вуздечка
 line('M79 26.4L83.4 40.4M85.4 31.4L82 38M88 36L85 42.4',css(tint(trim,-.45)),1.5);line('M79 26.4L83.4 40.4M85.4 31.4L82 38M88 36L85 42.4',trim,.8);
 // попона
 part('M33 46.6C42 49.6 52 49.4 58 46.4C60 53 60 60 58.6 65.4C50 68 41 69 34.4 68.6C32 61 32 53 33 46.6Z',coat,{b:7,off:3});line('M34.7 66.4C42 66.8 50 65.8 58.6 63.2M33.6 49.6C42 52.4 52 52.2 58.6 49.4',trim,1.3);for(let i=0;i<8;i++){const x=36+i*3,y=68.7-i*.36;line(`M${x} ${y}v2.6`,trim,.8);}
 part('M44.6 55.4l2.6 3.4l-2.6 3.4l-2.6 -3.4Z',trim,{b:1,off:.4,line:.35});
 // плащ
 part('M47 20C39 23 34 31 28 39C23 45 17 47 13 47C18 51 22 51 25 50C26 53 30 54 33 52C39 53 45 49 48 44Z',cloak,{b:8,off:3.4,lo:.75});line('M46 24C40 32 36 42 26 49.4M48 28C44 38 40 46 33.6 51.6M42 25C35 33 30 42 19 48',css(tint(cloak,-.6)),.7,.55);
 // древко позаду руки
 line('M63 -1V60','#2d1a10',2.2);line('M62.7 -1V60','#9a6a3a',1);part('M63 -1l-1.7 -3.4L63 -8l1.7 3.6Z','#cfd8e2',{b:1,off:.4,line:.45});
 part('M64 1C71 -3 77 4 86 0C84.6 4 86 7 90 13.4C82 17 74 10.4 64 15Z',flag,{b:5,off:2.4});line('M71 0C70 5 71 9 70 12.4M78 1C77 6 78 10 78 13.2',css(tint(flag,-.5)),.7,.4);
 if(evil){ell(75.5,6.4,2.6,2.5,'#e9e2d2',{b:1,off:.5,line:.35});part('M74.2 8.4h2.6v2h-2.6Z','#e9e2d2',{line:.3,b:.6});dot(74.6,6.5,.7,'#201018');dot(76.5,6.5,.7,'#201018');}
 else line('M75.4 2.6v8M72.8 4v3q0 2.4 2.6 2.4q2.6 0 2.6 -2.4v-3','#2f62b8',1);
 // нога, чобіт, стремено
 tube([[49,45,10],[57,50,8],[58,58,5.4]],o.legs||'#3f3a52',{b:4});part('M54.8 56.4L61.4 56L61.6 65C64 66 66.6 66.6 67 68.6H55.6Z',o.boot||'#7c2f22',{b:2.6,off:1.2});line('M54 69.4H67M60.5 69V52',trim,.8,.9);
 // тулуб
 part('M44 22C47 19.4 54 19.4 57 22C59.4 30 58.6 38 60 46C54 49.6 46 49.6 42.4 47C43.6 38 42 30 44 22Z',coat,{b:7,off:3,lo:.7});
 if(evil){for(let y=26;y<44;y+=2.6)line(`M44 ${y}q7 2.4 14 0`,'#0d0f16',.5,.6);}else{line('M52.6 21.4C53.6 28 53 34 53.6 41',trim,1);for(const y of [25,29,33,37])line(`M50.4 ${y}h5`,trim,.7);}
 part('M42.8 40.4C48 42.6 54 42.6 59.2 40.4L59.8 44C54 46.2 48 46.2 42.6 44Z',o.sash||'#b8322a',{b:1.6,off:.8});
 // шабля при боці
 tube([[46,43,1.7],[38,49,2],[31,58,1.7]],'#3a2a30',{b:1,off:.5});line('M46 43l3.4 -2.6',trim,1.6);
 // рука до древка
 tube([[47,24,7.4],[50.6,33,6.2],[61,33.6,4.4]],coat,{b:3.4,off:1.6});part('M57.6 31.2l3 .3l.2 4.6l-3 .4Z',trim,{b:1,off:.4,line:.4});ell(63,33.6,2.5,2.4,evil?'#3a3d48':skin,{b:1.4,off:.7});line('M62 32.4h3M62 33.8h3.2','#6b3b28',.35,.7);
 // комір, голова
 part('M46 20.6Q51 24.6 56.4 20.6L55.4 17.4H47.4Z',o.fur||'#d8c6a2',{b:1.6,off:.8});
 if(evil){part('M45 17C43.6 8 47 2.6 52 2.6C57.4 2.6 59.6 8 58.6 12L59.4 16.6L55.6 20H47Z','#6a7280',{b:4,off:2,hi:.7});part('M51.6 9.2L59.4 9.6L58.8 11.6L53 11.8Z','#120c10',{line:.4,hi:0});dot(56.4,10.6,.7,'#ff4a2a');line('M55 13.4v4M56.8 13.4v3.6M53.4 13.6v4','#1a1c24',.55);line('M51.6 3Q50 9 51 18','#9aa4b2',.8);
  for(const f of [0,1])part(f?'M55 5.4C58 3 59 -.6 58 -4C62 0 61 5.4 57.4 7.8Z':'M47 7C43 5.6 40.6 2 41 -2C38 3 39.4 8.6 45.4 10.4Z','#d9ceb4',{b:2,off:1,line:.5});}
 else{ell(51.6,12.4,5.2,6,skin,{b:3.6,off:1.7});part('M56 11.4L58.6 14.2L56.2 14.8Z',skin,{line:.4,b:1,off:.4});part('M46.8 11C46 15 47 17.6 49.4 18.4C48.6 15.6 49.2 13.4 49 11Z','#3b2416',{line:.3,b:1});ell(48.6,13.4,1,1.5,skin,{line:.35,b:.8,off:.3});
  fill('M53.6 11.5q1.3 -1 2.6 0q-1.3 .9 -2.6 0Z','#fff');dot(55.1,11.5,.6,'#24140e');line('M53 10.2q1.5 -1 3.4 -.4','#3b2416',.7);
  part('M56.8 15.1C54.6 14.8 53 16 52 20C53.6 19.6 55.4 18 56.6 16.6C57.4 17.6 58.4 18.6 59.6 18.8C59.2 16.8 58.4 15.4 56.8 15.1Z','#3b2416',{line:.3,b:1,off:.4});
  // шапка з пером
  part('M46.2 7C45 0 48 -3 53 -2.4C58 -1.8 58.4 3 57.4 7Z',hat,{b:4,off:1.8});part('M45 9.6C44.6 6.4 46 5.6 52 5.6C57.4 5.6 59.4 6.6 58.8 9.4C54 11 49 11 45 9.6Z','#5a3b28',{b:1.8,off:.8});hair([[45.4,8],[58.4,8]],[[45,9.4],[59,9.4]],60,'#7d573a',.5,1.5,9);
  ell(56,5.2,1.2,1.2,'#5fd0e6',{line:.35,b:.6,off:.3,hi:.9});part('M55.6 5C51 1 47 -4 39 -5C44 -9 54 -7 56.8 3Z','#f4efe2',{b:2.6,off:1.2,line:.45});line('M56 4.4C52 -1 47 -4.6 41 -5.4','#9d9484',.4);}
}
export const HERO={h:'#a8663a',m:'#2e1c14',coat:'#2f5db4',cloak:'#bd2f28',hat:'#c23a2e',flag:'#f0be34'};
export const ENEMY={h:'#4a4550',m:'#16121a',coat:'#3a3f4c',cloak:'#5a1420',flag:'#7a1420',trim:'#a08a5a',evil:true,sash:'#7a1420',legs:'#2a2c36',boot:'#2a2226',fur:'#4a3a34'};
export function pier(g,k){const B=brush(g,k);B.shadow(48,58,46,9,.35);const r=rng(6);for(const x of [6,30,54])for(const y of [43,57])B.part(seg(x,y,3.4,10),'#5a3c24',{b:2,off:1});
 for(let i=0;i<17;i++)B.part(seg(2+i*4.4,43+(r()-.5)*1.4,4.1,14+(r()-.5)*1.4),css(tint('#a87645',(r()-.5)*.35)),{b:1.6,off:.8,line:.35});B.line('M3 42.5H76M3 57.5H76','#5a3c24',1);}
