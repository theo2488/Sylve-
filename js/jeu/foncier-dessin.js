// Sylve, le jeu : foncier, le dessin du plan.
// Le plan cadastral à la plume : signes des neuf milieux, relief en hachures, rivières, limites, bornes. Il ne connaît ni les règles ni la partie : js/jeu/foncier-plan.js
// lui dit quoi montrer. Traits : js/data-cadastre.js (node tools/cadastre.js). « L'arpenteur dessine, l'achat met en couleur » : une terre qui ne touche rien à toi est du
// papier blanc ; une terre levée est à l'encre ; une terre à toi est lavée à la couleur de son milieu. Tout est enfermé ici : les noms courts ne sortent pas.
'use strict';

const CADASTRE = (() => {
  const D=Object.assign({nom:Object.fromEntries(FONC_IDS.map(i=>[i,FONT.parcelles[i].nom]))},window.SYLVE.cadastre),B=['friche','prairie','mare','bocage','foret','ripisylve','tourbiere','marais','montagne'];
  const PAR={};D.terres.forEach((p,i)=>{p.i=i;PAR[p.id]=p});

  // ---------- la main du dessinateur ----------
  let gr=1;const graine=n=>{gr=(n*48271+11)%2147483647||1},R=()=>(gr=gr*16807%2147483647)/2147483647,entre=(a,b)=>a+(b-a)*R(),r0=Math.round;
  const tremble=(x,y,k)=>[x+k*(Math.sin(x*.031+y*.043)+.6*Math.sin(x*.11-y*.083+2)),y+k*(Math.sin(x*.047-y*.029+1)+.6*Math.sin(y*.12+x*.071))]; // le tremblé dépend du lieu seul : deux voisines gardent la même limite
  const main=(L,k,ferme,pas)=>{let s='';const n=L.length;for(let i=0;i<n-(ferme?0:1);i++){const a=L[i],b=L[(i+1)%n],m=Math.max(1,r0(Math.hypot(b[0]-a[0],b[1]-a[1])/(pas||26)));for(let j=0;j<m;j++){const q=tremble(a[0]+(b[0]-a[0])*j/m,a[1]+(b[1]-a[1])*j/m,k);s+=(s?'L':'M')+r0(q[0]*10)/10+' '+r0(q[1]*10)/10}}if(ferme)return s+'Z';const f=tremble(...L[n-1],k);return s+`L${r0(f[0])} ${r0(f[1])}`};
  const dans=(L,x,y)=>{let r=false;for(let i=0,j=L.length-1;i<L.length;j=i++){const a=L[i],b=L[j];if(a[1]>y!==b[1]>y&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])r=!r}return r};
  const dl=(L,x,y,f)=>{let m=1e9;for(let i=0;i<L.length-(f?0:1);i++){const a=L[i],b=L[(i+1)%L.length],u=b[0]-a[0],v=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*u+(y-a[1])*v)/(u*u+v*v||1)));m=Math.min(m,Math.hypot(x-a[0]-t*u,y-a[1]-t*v))}return m};
  const n1=v=>r0(v*10)/10,l=(x,y,...p)=>{let s=`M${n1(x)} ${n1(y)}`;for(let i=0;i<p.length;i+=2)s+=`l${n1(p[i])} ${n1(p[i+1])}`;return s};
  const q=(x,y,a,b,c,d)=>`M${n1(x)} ${n1(y)}q${n1(a)} ${n1(b)} ${n1(c)} ${n1(d)}`;
  // signes : chacun rend [formes à laver, traits]
  const S={
   herbe(x,y,g){const w=entre(4,6)*g,h=entre(8,12)*g;return['',q(x-w*.5,y,-1*g,-h*.5,-w*.5,-h*.75)+l(x,y,entre(-1,1)*g,-h)+q(x+w*.5,y,1*g,-h*.5,w*.5,-h*.7)]},
   fleur(x,y,g){const h=entre(11,15)*g,r=2.2*g;return[`M${n1(x-r)} ${n1(y-h-r)}a${n1(r)} ${n1(r)} 0 1 1 ${n1(2*r)} 0a${n1(r)} ${n1(r)} 0 1 1 ${n1(-2*r)} 0`,l(x,y,0,-h+r*.2)+q(x,y-h*.35,3*g,-1*g,4*g,-4*g)]},
   arbre(x,y,g,t){const r=entre(11,14)*g*(t||1),n=7;let s='';for(let i=0;i<=n;i++){const a=-Math.PI*.5+i*2*Math.PI/n+.2,b=a-Math.PI/n,p=[x+Math.cos(a)*r,y-r*1.25+Math.sin(a)*r*.92];s+=i?`Q${n1(x+Math.cos(b)*r*1.42)} ${n1(y-r*1.25+Math.sin(b)*r*1.32)} ${n1(p[0])} ${n1(p[1])}`:`M${n1(p[0])} ${n1(p[1])}`}
    return[s+'Z',l(x-1.3*g,y-r*.3,0,r*.42)+l(x+1.3*g,y-r*.3,0,r*.42)+l(x+r*.15,y-r*.55,r*.5,-r*.35)+l(x+r*.1,y-r*.95,r*.68,-r*.45)+l(x+r*.3,y-r*1.3,r*.45,-r*.28)+l(x+2*g,y+r*.08,r*.75,0)]},
   peuplier(x,y,g){const w=entre(6,8)*g,h=entre(28,35)*g;return[`M${n1(x)} ${n1(y-h)}C${n1(x+w*1.5)} ${n1(y-h*.62)} ${n1(x+w)} ${n1(y-h*.14)} ${n1(x)} ${n1(y-h*.14)}C${n1(x-w)} ${n1(y-h*.14)} ${n1(x-w*1.5)} ${n1(y-h*.62)} ${n1(x)} ${n1(y-h)}Z`,l(x,y,0,-h*.6)+l(x+w*.1,y-h*.3,w*.6,-h*.1)+l(x+w*.1,y-h*.44,w*.7,-h*.1)+l(x+w*.1,y-h*.58,w*.6,-h*.09)+l(x-3*g,y,9*g,0)]},
   buisson(x,y,g){const r=entre(5,6.500)*g;return[`M${n1(x-r)} ${n1(y)}c${n1(-r*.7)} ${n1(-r)} ${n1(r*.1)} ${n1(-r*1.6)} ${n1(r*.7)} ${n1(-r*1.2)}c${n1(r*.5)} ${n1(-r*.7)} ${n1(r*1.2)} ${n1(-r*.2)} ${n1(r*.9)} ${n1(r*.35)}c${n1(r*.7)} ${n1(r*.1)} ${n1(r*.6)} ${n1(r*.8)} ${n1(r*.2)} ${n1(r*.85)}Z`,l(x+r*.2,y-r*.3,r*.5,-r*.35)]},
   ronce(x,y,g){const w=entre(11,15)*g;return['',q(x-w,y,w*.6,-w*1.300,w*1.3,-w*.1)+q(x-w*.1,y,w*.5,-w,w*1.1,w*.05)+l(x-w*.62,y-w*.52,-2*g,-3*g)+l(x-w*.2,y-w*.62,1*g,-3.5*g)+l(x+w*.35,y-w*.46,1*g,-3*g)]},
   jeune(x,y,g){const h=entre(20,26)*g;return['',l(x,y,entre(-1,1)*g,-h)+l(x,y-h*.35,5*g,-5*g)+l(x,y-h*.5,-5*g,-5*g)+l(x,y-h*.68,4*g,-4*g)+l(x,y-h*.8,-3*g,-3.500*g)+l(x-4*g,y,8*g,0)]},
   mare(x,y,g){const a=entre(26,34)*g,b=a*.5;let s='';for(let i=0;i<=8;i++){const t=i*Math.PI/4,k=1+.1*Math.sin(i*2.3+x);const p=[x+Math.cos(t)*a*(i%8?k:1),y+Math.sin(t)*b*(i%8?k:1)],m=t-Math.PI/8;s+=i?`Q${n1(x+Math.cos(m)*a*1.09)} ${n1(y+Math.sin(m)*b*1.09)} ${n1(p[0])} ${n1(p[1])}`:`M${n1(p[0])} ${n1(p[1])}`}
    let t=q(x-a*.72,y+b*.12,a*.7,b*.7,a*1.4,0)+q(x-a*.45,y-b*.12,a*.45,b*.42,a*.9,0)+q(x-a*.2,y-b*.35,a*.2,b*.2,a*.4,0);for(let i=0;i<5;i++){const u=x+a*(.62+i*.12),v=y+b*(.55-i*.2);t+=l(u,v,entre(-1,2)*g,-entre(13,19)*g)}for(let i=0;i<3;i++)t+=l(x-a*(.85-i*.1),y-b*(.3+i*.15),entre(-2,1)*g,-entre(10,15)*g);return[s+'Z',t,1]},
   roseau(x,y,g){let t=l(x-15*g,y,30*g,0);for(let i=-2;i<3;i++)t+=q(x+i*2.200*g,y,i*.8*g,-8*g,i*3*g,-(15-Math.abs(i)*3)*g);return['',t+(R()<.4?l(x-9*g,y+4.500*g,entre(12,20)*g,0):'')]},
   butte(x,y,g){const w=entre(13,17)*g;let t=l(x-w*1.25,y,w*2.5,0)+l(x-w*.6,y+4.500*g,w*1.1,0);for(const i of[-.45,0,.42])t+=l(x+i*w,y-w*(.52-Math.abs(i)*.3),i*4*g,-9*g);let s=`M${n1(x-w)} ${n1(y)}q${n1(w)} ${n1(-w*1.1)} ${n1(2*w)} 0Z`;for(const i of[-.45,0,.42]){const u=x+i*w+i*4*g,v=y-w*(.52-Math.abs(i)*.3)-10*g;s+=`M${n1(u-2*g)} ${n1(v)}a${n1(2*g)} ${n1(2*g)} 0 1 1 ${n1(4*g)} 0a${n1(2*g)} ${n1(2*g)} 0 1 1 ${n1(-4*g)} 0`}return[s,t]},
   mont(x,y,g){const w=entre(20,27)*g,h=entre(34,46)*g;let t='';for(let i=1;i<7;i++){const k=i/7;t+=l(x+w*k*.92,y-h*(1-k)*.97,-w*.1-w*.16*(1-k),h*(.16+.2*k))}return[`M${n1(x-w)} ${n1(y)}L${n1(x-w*.62)} ${n1(y-h*.45)}L${n1(x-w*.42)} ${n1(y-h*.52)}L${n1(x)} ${n1(y-h)}L${n1(x+w*.36)} ${n1(y-h*.6)}L${n1(x+w*.55)} ${n1(y-h*.48)}L${n1(x+w)} ${n1(y)}`,t+l(x,y-h,-w*.1,h*.3,w*.12,h*.16)]}
  };
  // motif d'un milieu dans une zone : rangées du fond vers l'avant, chacune { s: formes, t: traits }
  function motif(m,c){ // c : { b:[x0,y0,x1,y1], ok(x,y,marge), g, riv, evite }
   const g=c.g,[ax,ay,bx,by]=c.b,L=[],libre=(x,y,d)=>c.ok(x,y,d)&&!(c.evite&&x>c.evite[0]-d&&x<c.evite[2]+d&&y>c.evite[1]-d*.3&&y<c.evite[3]+d*1.6);
   graine(m*977+r0(ax)*31+r0(ay)*17+3);const pose=(y,a)=>{const z=S[a[0]](a[1],a[2],a[3]||g,a[4]);L.push([y,z[0],z[1],z[2]])};
   const semis=(dx,dy,d,f)=>{let k=0;for(let y=ay+dy*.5;y<by+dy;y+=dy,k++)for(let x=ax+(k%2?dx*.5:0);x<bx+dx;x+=dx){const u=x+entre(-.24,.24)*dx,v=y+entre(-.24,.24)*dy;if(libre(u,v,d))f(u,v)}};
   if(m===0)semis(32*g,27*g,11*g,(x,y)=>{const a=R();pose(y,[a<.3?'ronce':a<.52?'jeune':a<.72?'buisson':'herbe',x,y])});
   if(m===1)semis(23*g,17*g,7*g,(x,y)=>pose(y,[R()<.17?'fleur':'herbe',x,y]));
   if(m===2){const V=[];semis(88*g,58*g,24*g,(x,y)=>{V.push([x,y]);pose(y,['mare',x,y])});if(!V.length&&libre((ax+bx)/2,(ay+by)/2,0)){V.push([(ax+bx)/2,(ay+by)/2]);pose(0,['mare',(ax+bx)/2,(ay+by)/2])}semis(27*g,22*g,7*g,(x,y)=>{if(V.every(v=>Math.hypot((x-v[0])/1.3,(y-v[1])*1.4)>38*g))pose(y,['herbe',x,y,g*.85])})}
   if(m===9){semis(38*g,17*g,12*g,(x,y)=>L.push([y,'',q(x-9*g,y,4.5*g,-3*g,9*g,0)+q(x,y,4.500*g,3*g,9*g,0)]));L.push([-1,'','M0 0'])}
   if(m===3){const A=.16,ca=Math.cos(A),sa=Math.sin(A),U=100*g,V=66*g,ox=(ax+bx)/2,oy=(ay+by)/2,n=9;let t='';
    for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){const o=j%2?U*.5:0,W=(u,v)=>[ox+u*ca-v*sa,oy+u*sa+v*ca];for(let u=0;u<U;u+=10.5*g){const p=W(i*U+o+u,j*V);if(libre(p[0],p[1],7*g)&&!(u>U*.38&&u<U*.5))R()<.1?pose(p[1],['arbre',p[0],p[1],g,.78]):pose(p[1],['buisson',...p])}for(let v=10*g;v<V-4*g;v+=10.5*g){const p=W(i*U+o,j*V+v);if(libre(p[0],p[1],7*g))pose(p[1],['buisson',...p])}
     if((i*3+j*5)%3===0)for(let v=14*g;v<V-10*g;v+=7*g){const a=W(i*U+o+15*g,j*V+v),b=W(i*U+o+U-14*g,j*V+v);let d=null;for(let k=0;k<=10;k++){const x=a[0]+(b[0]-a[0])*k/10,y=a[1]+(b[1]-a[1])*k/10,w=libre(x,y,3*g);if(w&&!d)d=[x,y];if(d&&(!w||k===10)){t+=`M${n1(d[0])} ${n1(d[1])}L${n1(x)} ${n1(y)}`;d=null}}}}
    L.push([-1e4,'',t,2])}
   if(m===4)semis(25*g,18*g,10*g,(x,y)=>pose(y,['arbre',x,y]));
   if(m===5){const rv=c.riv;semis(21*g,19*g,9*g,(x,y)=>{const d=rv?dl(rv,x,y):0;if(d>13*g&&d<46*g)pose(y,[R()<.62?'peuplier':'arbre',x,y,g,.85]);else if(d>50*g&&R()<.55)pose(y,['herbe',x,y,g*.9])})}
   if(m===6)semis(44*g,30*g,13*g,(x,y)=>R()<.78?pose(y,['butte',x,y]):pose(y,['herbe',x,y]));
   if(m===7)semis(38*g,20*g,11*g,(x,y)=>pose(y,['roseau',x,y]));
   if(m===8)semis(46*g,33*g,15*g,(x,y)=>pose(y,['mont',x,y]));
   L.sort((a,b)=>a[0]-b[0]);const O=[];let cur=null,h=(m===4||m===5||m===8?9:26)*g;for(const e of L){if(!cur||e[0]-cur.y>h||e[3]===1&&!cur.o||e[3]===2||cur.o&&e[3]!==1){cur={y:e[0],s:'',t:'',o:e[3]};O.push(cur)}cur.s+=e[1];cur.t+=e[2]}
   return O;
  }
  const enPaths=(O,m,lave)=>O.map(o=>(o.s?`<path d="${o.s}" class="i" style="fill:${lave?o.o===1?'var(--eau)':`color-mix(in srgb,var(--l${m}) 72%,var(--papier))`:'var(--papier)'}"/>`:'')+(o.t?`<path d="${o.t}" class="i"${o.o===2?' opacity=".5"':''}/>`:'')).join('');
  const vignette=(m,lave=true)=>{const riv=[[-10,58],[50,44],[105,52],[170,36]],mg=[18,8,8,12,12,12,20,16,20][m],O=motif(m,{b:m===2?[10,8,186,92]:[0,0,160,100],ok:(x,y,d)=>x>mg&&x<160-mg&&y>[30,17,17,14,26,34,26,20,46][m]&&y<95,g:m===4?1.05:1.12,riv});
   return`<svg class="vig" viewBox="0 0 160 100" aria-hidden="true"><rect width="160" height="100" style="fill:var(--l${m});opacity:${lave?'var(--teinte)':0}"/>${m===5?`<path d="${main(riv,2)}" fill="none" stroke="var(--encre)" stroke-width="15"/><path d="${main(riv,2)}" fill="none" stroke="var(--eau)" stroke-width="12.500"/>`:''}<g stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${enPaths(O,m,lave)}</g></svg>`};
  let VIG=null;const vig=b=>(VIG=VIG||B.map((_,i)=>vignette(i)))[B.indexOf(b)]; // dessinées à la première ouverture

  // ---------- le plan ----------
  let F=null,V=null,U=1,petit=false,g=1,rem=16; // F : la feuille ; V : ce qu'il faut montrer ; U : unités du plan par pixel
  const NSV='viewBox="-30 -30 1720 1220"',e=k=>`stroke-width="${n1(k*U*100)/100}"`;
  function mesurer(){U=1720/(F.clientWidth||620);petit=(F.clientWidth||620)<620;g=petit?Math.min(1.75,U*.4):Math.max(.62,Math.min(1.05,U*.55));rem=parseFloat(getComputedStyle(document.documentElement).fontSize)}
  // le motif du milieu m sur la terre p, qui laisse la place à son étiquette
  function motifDe(p,m){const xs=p.L.map(a=>a[0]),ys=p.L.map(a=>a[1]),nom=D.nom[p.id]||'',lb=petit?[19*U,17*U]:[(nom.length>15?50:Math.max(40,nom.length*4.4))*U*rem/16,(nom.length>15?30:21)*U*rem/16],ev=[p.e[0]-lb[0],p.e[1]-lb[1],p.e[0]+lb[0],p.e[1]+lb[1]];
   const rv=p.riv?D.rivieres[p.riv-1].pts:null,gp=petit?Math.min(1.3,g):g;return motif(m,{b:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)],g:gp,riv:rv,evite:ev,ok:(X,Y,d)=>dans(p.L,X,Y)&&dl(p.L,X,Y,true)>d*(petit?.5:.75)&&(m<4||m===6||m===7||dans(p.L,X,Y-(m===8?34:22)*gp*(petit?.8:1)))&&(m===5||!rv||dl(rv,X,Y)>d+16)})}
  // Le milieu à l'essai, à l'encre : seule cette parcelle est redessinée. m : rang du milieu, ou null pour effacer.
  function essayer(id,m){const G=F&&F.querySelector('#planEssai');if(G)G.innerHTML=m==null?'':`<path d="${PAR[id].c}" fill="var(--papier2)" opacity=".45"/><g ${e(petit?.8:1)} stroke-linejoin="round">${enPaths(motifDe(PAR[id],m),m,false)}</g>`}
  // La terre choisie : un trait rouge, bordé de papier.
  function choisir(id){const G=F&&F.querySelector('#planChoix');if(G)G.innerHTML=id?`<path d="${PAR[id].c}" stroke="var(--papier2)" ${e(petit?6:7)}/><path d="${PAR[id].c}" stroke="var(--rouge)" ${e(petit?3:3.6)}/>`:''}
  const leve=p=>V.E[p.id]!=='vierge',visible=a=>a.some(i=>leve(D.terres[i]));
  function morceaux(P){const O=[];let c=null;for(const p of P){if(visible(p[2])){c?c.push(p):O.push(c=[p])}else c=null}return O.filter(c=>c.length>2)}
  function ruban(L,la,lb,tot){const A=[],B=[];L.forEach((p,i)=>{const a=L[Math.max(0,i-1)],b=L[Math.min(L.length-1,i+1)],n=Math.hypot(b[0]-a[0],b[1]-a[1])||1,k=(la+(lb-la)*(p[3]||0))*(1+.13*Math.sin(p[0]*.05+p[1]*.07)),u=-(b[1]-a[1])/n*k,v=(b[0]-a[0])/n*k;A.push([p[0]+u,p[1]+v]);B.push([p[0]-u,p[1]-v])});return[A,B]}
  const poly=L=>L.map((p,i)=>(i?'L':'M')+n1(p[0])+' '+n1(p[1])).join('');
  // Le plan entier. V : { E: { terre: état }, m: { terre: rang du milieu }, pret: { terre: chantier fini }, ouverts: [rangs des milieux ouverts du domaine], niveau (du village) }.
  function dessiner(feuille,v){F=feuille;V=v;
   mesurer();
   F.classList.toggle('petit',petit);F.classList.toggle('moyen',!petit&&U>1.9);
   let s='';
   // eau
   const riv=D.rivage,haut=riv[0],bas=riv[riv.length-1];
   s+=`<g clip-path="url(#planCadre)"><path d="${main(riv,3,false,20)}L-60 1240L-60 -60Z" fill="var(--eau)" opacity=".62"/>${D.flots.map((d,i)=>petit&&i>4?'':`<path d="${d}" stroke="var(--eau2)" ${e(.9-.08*i)} opacity="${.75-.08*i}"/>`).join('')}<path d="${main(riv,3,false,20)}" class="i" ${e(1.3)}/></g>`;
   // teintes des parcelles
   let def='<clipPath id="planCadre"><path d="M0 0H1660V1160H0Z"/></clipPath>',mot='',lav='',lis='';
   const centre=[];
   for(const p of D.terres){const c=main(p.L,2.6,true),x={e:V.E[p.id]};p.c=c;def+=`<clipPath id="planC${p.id}"><path d="${c}"/></clipPath>`;
    const m=x.e==='acquise'?V.m[p.id]:null,apercu=!V.pret[p.id]; // chantier en cours : à l'encre ; terre prête : lavée
    if(m!==null){const O=motifDe(p,m);
     if(!apercu)lav+=`<g id="lav-${p.id}"><path d="${c}" fill="var(--l${m})" opacity="var(--teinte)"/><g clip-path="url(#planC${p.id})"><path d="${c}" stroke="var(--l${m})" stroke-width="26" opacity=".5"/><path d="${c}" stroke="var(--l${m})" stroke-width="11" opacity=".7"/></g></g>`;
     mot+=`<g id="mot-${p.id}" ${e(petit?.8:1)}>${enPaths(O,m,!apercu)}</g>`}
    if(x.e==='achetable')lis+=`<g clip-path="url(#planC${p.id})"><path d="${c}" fill="var(--papier2)" opacity=".5"/><path d="${c}" stroke="var(--rouge)" ${e(petit?9:15)} opacity="var(--lis)"/><path d="${c}" stroke="var(--rouge)" ${e(petit?4:6)} opacity="var(--lis)"/></g>`;
    if(x.e==='chere')lis+=`<g clip-path="url(#planC${p.id})"><path d="${c}" stroke="var(--mine)" ${e(petit?6:11)} opacity=".26"/></g>`;
    if(x.e==='bloquee'){const xs=p.L.map(a=>a[0]),ys=p.L.map(a=>a[1]),a=Math.min(...xs),b=Math.max(...xs),y=Math.min(...ys),z=Math.max(...ys),pas=Math.max(17,U*7);let t='';for(let k=a-(z-y);k<b;k+=pas){const A=tremble(k,z,2),B=tremble(k+z-y,y,2);t+=`M${r0(A[0])} ${r0(A[1])}L${r0(B[0])} ${r0(B[1])}`}lis+=`<g clip-path="url(#planC${p.id})"><path d="${c}" fill="var(--mine)" opacity=".17"/><path d="${t}" stroke="var(--encre2)" ${e(.9)} opacity=".6"/></g>`}
   }
   // domaine : ses neuf milieux ; un milieu fermé reste à l'encre, sans lavis
   const dom=PAR.B2,x0=450,y0=250;
   D.zones.forEach((d,m)=>{const ouv=V.ouverts.includes(m);if(ouv)lav+=`<g clip-path="url(#planCB2)"><path d="${d}" fill="var(--${m===2?'eau':'l'+m})" opacity="var(--teinte)"/><path d="${d}" stroke="var(--${m===2?'eau2':'l'+m})" stroke-width="7" opacity=".6"/></g>`;
    const dg=(x,y)=>{const i=Math.floor((x-x0)/10),j=Math.floor((y-y0)/10);return i>=0&&j>=0&&i<60&&j<44?+D.grille[j][i]:-1};
    const ev=[dom.e[0]-(petit?24*U:58*U*rem/16),dom.e[1]-(petit?20*U:22*U*rem/16),dom.e[0]+(petit?24*U:58*U*rem/16),dom.e[1]+(petit?20*U:22*U*rem/16)];
    const O=motif(m===2?9:m,{b:[x0,y0,x0+600,y0+440],g:g*(petit?.82:.8),riv:D.rivieres[0].pts,evite:ev,ok:(X,Y,k)=>{k*=.7;return dg(X,Y)===m&&dg(X-k,Y)===m&&dg(X+k,Y)===m&&dg(X,Y-k)===m&&dg(X,Y+k*.6)===m&&dl(dom.L,X,Y,true)>k&&(m===5||dl(D.rivieres[0].pts,X,Y)>k+12)}});
    mot+=`<g ${e(petit?.75:.9)} opacity="${ouv?1:.55}">${enPaths(O,m,ouv)}</g>`});
   s+=`<g class="lavis">${lav}</g>`;
   // relief
   let h='';for(const id in D.hach){if(!leve(PAR[id]))continue;const k=V.E[id]==='acquise'||id==='B2';h+=`<g opacity="${k?.4:1}">${D.hach[id].map((c,i)=>`<path d="${c[0]+(petit?'':c[1])}" ${e((petit?[.5,.75,1.1]:[.6,.95,1.45])[i])}/>`).join('')}</g>`}
   s+=`<g stroke="var(--encre)" opacity="var(--hach)">${h}</g>`+lis;
   // chemins puis rivières, puis motifs
   let ch='';D.chemins.forEach(C=>morceaux(C).forEach(L=>{const[A,B]=ruban(L,petit?6:5,petit?6:5);ch+=`<path d="${poly(A)}${poly(B)}" class="i" ${e(.8)} stroke-dasharray="${n1(4*U)} ${n1(2.6*U)}" opacity=".85"/>`}));s+=ch;
   let ri='',nomR='';D.rivieres.forEach(r=>{const n=r.pts.length;r.pts.forEach((p,i)=>p[3]=i/n);const ext=r.id===1?r.pts.findIndex(p=>p[0]<560):n;morceaux(r.pts).forEach(L=>{const T=r.id===1?L.filter(p=>p[0]>=555):L.filter(p=>p[0]>325),[A,B]=ruban(T,r.l[0]*(petit?8:6.5),r.l[1]*(petit?7:6));
     ri+=`<path d="${poly(A)}${poly(B.slice().reverse()).replace('M','L')}Z" fill="var(--eau)"/><path d="${poly(A)}${poly(B)}" class="i" ${e(1.15)}/><path d="${poly(T)}" stroke="var(--eau2)" ${e(.8)} stroke-dasharray="${n1(9*U)} ${n1(5*U)} ${n1(3*U)} ${n1(6*U)}"/>`;
     const Q=r.id===1?L.filter(p=>p[0]<=560):L.filter(p=>p[0]<=330);if(Q.length>2)ri+=`<path d="${poly(Q)}" stroke="var(--eau2)" ${e(1.3)} stroke-dasharray="${n1(6*U)} ${n1(5*U)}"/>`});
    if(leve(D.terres[r.pts[0][2][0]])){const p=r.pts[0];ri+=`<circle cx="${p[0]}" cy="${p[1]}" r="${n1(4.500*U)}" fill="var(--papier2)" class="i" style="fill:var(--papier2)" ${e(1.4)}/><circle cx="${p[0]}" cy="${p[1]}" r="${n1(1.4*U)}" fill="var(--eau2)"/>`}});
   s+=ri+`<g class="motifs" stroke-linejoin="round">${mot}</g>`;
   // gués, village
   D.gues.forEach(([x,y],i)=>{let t='';for(let k=-2;k<3;k++)t+=`<circle cx="${x+k*2}" cy="${y+k*8}" r="${n1(2.2*Math.max(1,U*.6))}" fill="var(--papier2)" style="stroke:var(--encre)" ${e(.9)}/>`;s+=t});
   const kb=petit?1.35:1.1,rect=(x,y,a,L,P)=>{const c=Math.cos(a),n=-Math.sin(a),w=L*kb/2,h=P*kb/2;return[[-w,-h],[w,-h],[w,h],[-w,h]].map(([u,v])=>[x+u*c-v*n,y+u*n+v*c])};
   D.potagers.filter(m=>m[0]<=V.niveau).forEach(m=>{const Q=rect(...m.slice(1));let t='';for(let k=1;k<6;k++)t+=`M${n1(Q[0][0]+(Q[1][0]-Q[0][0])*k/6)} ${n1(Q[0][1]+(Q[1][1]-Q[0][1])*k/6)}L${n1(Q[3][0]+(Q[2][0]-Q[3][0])*k/6)} ${n1(Q[3][1]+(Q[2][1]-Q[3][1])*k/6)}`;s+=`<path d="${poly(Q)}Z${t}" class="i" style="fill:var(--l1)" ${e(.7)}/>`});
   D.maisons.filter(m=>m[0]<=V.niveau).forEach(m=>{const Q=rect(...m.slice(1));s+=`<path d="${poly(Q)}Z" class="i" style="fill:var(--rose)" ${e(1)}/><path d="${poly([Q[1],Q[2],Q[3]])}" class="i" ${e(2.3)}/>`});
   // limites : de la moins à la plus importante
   const T={vierge:p=>`<path d="${p.c}" stroke="var(--mine)" ${e(1)} stroke-dasharray="${n1(2*U)} ${n1(5*U)}"/>`,bloquee:p=>`<path d="${p.c}" class="i" ${e(1.2)}/>`,chere:p=>`<path d="${p.c}" class="i" ${e(1.3)} stroke-dasharray="${n1(11*U)} ${n1(4*U)}"/>`,achetable:p=>`<path d="${p.c}" class="i" ${e(1.6)}/>`,fixe:p=>`<path d="${p.c}" class="i" ${e(2)}/>`,acquise:p=>`<path d="${p.c}" class="i" ${e(2.5)}/><path d="${main(p.L,3.6,true,34)}" class="i" ${e(.7)} opacity=".7"/>`};
   let b='<g clip-path="url(#planCadre)">';for(const k of['vierge','bloquee','chere','achetable','fixe','acquise'])for(const p of D.terres)if(V.E[p.id]===k&&p.id!=='A2')b+=T[k](p);b+='</g>';
   const bo=new Set();D.terres.forEach(p=>{if((V.E[p.id]==='acquise'||p.id==='B2')){const n=p.L.length;p.L.forEach((a,i)=>{const o=p.L[(i+n-1)%n],w=p.L[(i+1)%n],v1=Math.atan2(a[1]-o[1],a[0]-o[0]),v2=Math.atan2(w[1]-a[1],w[0]-a[0]);if(Math.abs(Math.sin(v2-v1))>.5)bo.add(a.join())})}});
   bo.forEach(k=>{const a=k.split(',').map(Number),t=tremble(...a,2.6),r=2.7*U;b+=`<rect x="${n1(t[0]-r)}" y="${n1(t[1]-r)}" width="${n1(2*r)}" height="${n1(2*r)}" class="i" style="fill:var(--papier2)" ${e(1.3)}/>`});s+=b;
   s+='<g id="planEssai"></g><g id="planChoix"></g>';
   // cadre, nord, échelle
   s+=`<path d="${main([[0,0],[1660,0],[1660,1160],[0,1160]],1.5,true,60)}" class="i" ${e(1)}/><path d="${main([[-13,-13],[1673,-13],[1673,1173],[-13,1173]],1.5,true,60)}" class="i" ${e(2.6)}/>`;
   const nx=1525,ny=145,rr=petit?72:78;let et='';for(let i=0;i<8;i++){const a=i*Math.PI/4-Math.PI/2,L=i%2?rr*.5:i?rr*.78:rr,w=i%2?.13:.16,p=[nx+Math.cos(a)*L,ny+Math.sin(a)*L],u=[nx+Math.cos(a-Math.PI/8*1.6)*rr*w*1.3,ny+Math.sin(a-Math.PI/8*1.6)*rr*w*1.3],v=[nx+Math.cos(a+Math.PI/8*1.6)*rr*w*1.3,ny+Math.sin(a+Math.PI/8*1.6)*rr*w*1.3];et+=`<path d="M${nx} ${ny}L${n1(u[0])} ${n1(u[1])}L${n1(p[0])} ${n1(p[1])}Z" class="i" style="fill:var(--papier2)" ${e(.8)}/><path d="M${nx} ${ny}L${n1(v[0])} ${n1(v[1])}L${n1(p[0])} ${n1(p[1])}Z" class="i" style="fill:${i?'var(--encre)':'var(--rouge)'}" ${e(.8)}/>`}
   const f=k=>`style="font-size:${n1(k*U*rem/16)}px" ${e(3.5)}`;
   s+=`<circle cx="${nx}" cy="${ny}" r="${rr*.44}" class="i" ${e(.8)}/>${et}<text x="${nx}" y="${ny-rr-6}" text-anchor="middle" class="txt" ${f(petit?16:21)}>N</text>`;
   if(!petit){const ex=U>1.9?1425:1478,ey=1080,c=45.2;s+=`<rect x="${ex}" y="${ey+22}" width="${c}" height="${c}" class="i" ${e(1.1)}/><text x="${ex+c+12}" y="${ey+50}" class="txt" ${f(15)}>un arpent</text>`;
    // cartouche et noms d'eau
    const w=Math.min(330,188*U*rem/16),hh=Math.min(200,112*U*rem/16),cx=42,cy=48,mx=cx+w/2,vol=(a,b,i,j)=>`<path d="M${a} ${b}q${26*i} ${-2*j} ${24*i} ${18*j}q${-2*i} ${12*j} ${-12*i} ${8*j}q${-7*i} ${-5*j} 0 ${-9*j}" class="i" ${e(1.4)}/>`;
    s+=`<path d="${main([[cx,cy],[cx+w,cy],[cx+w,cy+hh],[cx,cy+hh]],2,true,30)}" class="i" style="fill:var(--papier2)" ${e(1.8)}/><path d="${main([[cx+9,cy+9],[cx+w-9,cy+9],[cx+w-9,cy+hh-9],[cx+9,cy+hh-9]],2,true,30)}" class="i" ${e(.8)}/>${vol(cx+w,cy,1,1)}${vol(cx+w,cy+hh,1,-1)}${vol(cx,cy,-1,1)}${vol(cx,cy+hh,-1,-1)}
    <text x="${mx}" y="${cy+hh*.36}" text-anchor="middle" class="txt" style="font-size:${n1(Math.min(27*U*rem/16,w*.128))}px;stroke:none">Plan des terres</text><text x="${mx}" y="${cy+hh*.59}" text-anchor="middle" class="txt" style="font-size:${n1(Math.min(20*U*rem/16,w*.1))}px;stroke:none">du pays de Sylve</text><path d="M${mx-w*.2} ${cy+hh*.69}q${w*.1} ${-7} ${w*.2} 0t${w*.2} 0" class="i" ${e(1)}/><text x="${mx}" y="${cy+hh*.86}" text-anchor="middle" class="txt" style="font-size:${n1(Math.min(15*U*rem/16,w*.078))}px;stroke:none">${Object.keys(D.nom).length} parcelles, 2 rivières</text>`;
    const N=D.rivieres[1].pts.filter(p=>p[0]>420&&p[0]<1080).slice().reverse().map(p=>[p[0],p[1]-7*U*rem/16-6]);def+=`<path id="planFil" d="${poly(N)}"/>`;s+=`<text class="txt" style="font-size:${n1(16*U*rem/16)}px;fill:var(--eau2);letter-spacing:.06em" ${e(4)}><textPath href="#planFil" startOffset="97%" text-anchor="end">la seconde rivière</textPath></text>`}
   const old=F.querySelector('svg.d'),neuf=`<svg class="d" ${NSV} aria-hidden="true" focusable="false"><defs>${def}</defs><g id="planTraits">${s}</g>${D.terres.map(p=>`<path class="zone" data-p="${p.id}" d="${p.c}"/>`).join('')}</svg>`;
   if(old)old.outerHTML=neuf;else F.insertAdjacentHTML('afterbegin',neuf);
  }
  // l'encre d'abord, puis le lavis qui s'étend en taches
  function colorier(id){const p=PAR[id],g=$('lav-'+id),m=$('mot-'+id);if(!g||RMq.matches)return;
   const xs=p.L.map(a=>a[0]),ys=p.L.map(a=>a[1]),r=Math.hypot(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))*.62;graine(p.i+5);
   const T=[[0,0,0]];for(let i=0;i<7;i++){const a=i*.9+R();T.push([Math.cos(a)*r*.45*R(),Math.sin(a)*r*.45*R(),.08+i*.05])}
   const c=document.createElementNS('http://www.w3.org/2000/svg','clipPath');c.id='planTache';T.forEach(()=>c.append(document.createElementNS('http://www.w3.org/2000/svg','circle')));g.parentNode.prepend(c);g.setAttribute('clip-path','url(#planTache)');
   const f=m.querySelectorAll('path[style]');f.forEach(e=>{e.dataset.f=e.style.fill;e.style.fill='var(--papier)';e.style.fillOpacity=0});
   const t0=performance.now(),pas=t=>{const k=Math.min(1,(t-t0)/1500);T.forEach((a,i)=>{const u=Math.max(0,Math.min(1,(k-a[2])/(1-a[2]))),e=1-Math.pow(1-u,2.2),n=c.children[i];n.setAttribute('cx',p.e[0]+a[0]);n.setAttribute('cy',p.e[1]+a[1]);n.setAttribute('r',Math.max(0,e*r*1.15))});if(k<1&&g.isConnected)requestAnimationFrame(pas);else{g.removeAttribute('clip-path');c.remove();f.forEach(e=>{e.style.fill=e.dataset.f;e.style.fillOpacity=''})}};pas(t0);requestAnimationFrame(pas)}
  // ---------- la légende ----------
  function mini(e){const c='M4 4L58 6L56 34L6 35Z',b={acquise:`<path d="${c}" style="fill:var(--l4)" opacity=".8"/><path d="${c}" class="i" stroke-width="2.6"/>`,achetable:`<path d="${c}" fill="none" stroke="var(--rouge)" stroke-width="9" opacity=".3"/><path d="${c}" class="i" stroke-width="1.6"/>`,chere:`<path d="${c}" fill="none" stroke="var(--mine)" stroke-width="7" opacity=".28"/><path d="${c}" class="i" stroke-width="1.4" stroke-dasharray="9 4"/>`,bloquee:`<path d="${c}" fill="var(--mine)" opacity=".2"/><path d="M6 20L18 5M7 34L30 5M18 35L42 5M30 35L54 6M42 35L57 16M52 35L56 29" stroke="var(--encre2)" opacity=".7"/><path d="${c}" class="i" stroke-width="1.2"/>`,vierge:`<path d="${c}" fill="none" stroke="var(--mine)" stroke-width="1.2" stroke-dasharray="1.500 4" stroke-linecap="round"/>`}[e];
   return`<svg viewBox="0 0 62 40" aria-hidden="true">${b}<svg x="21" y="10" width="20" height="20" viewBox="0 0 20 20"><rect width="20" height="20" rx="3" fill="var(--papier2)" opacity="${e==='vierge'?0:1}"/><use href="#pl-${e}" x="3" y="3" width="14" height="14" style="color:${e==='achetable'?'var(--rouge)':'var(--encre)'}"/></svg></svg>`}
  const SIGNES=[['Rivière et sa source','<path d="M8 12q18 14 48 14" fill="none" stroke="var(--encre)" stroke-width="8"/><path d="M8 12q18 14 48 14" fill="none" stroke="var(--eau)" stroke-width="5.500"/><circle cx="8" cy="12" r="4.500" style="fill:var(--papier2)" class="i"/>'],['Chenal sous l’étang','<rect width="62" height="36" fill="var(--eau)" opacity=".6"/><path d="M4 18q26-8 54 2" fill="none" stroke="var(--eau2)" stroke-width="1.8" stroke-dasharray="7 5"/>'],['Relief : plus c’est serré, plus la pente est forte','<path d="M6 8l3 16M12 7l3 15M18 6l3 14M24 5l2 12M29 5l2 10M34 4l1 9M38 4l1 8" class="i" stroke-width="1"/><path d="M42 4v7M45.500 4v7M49 4v7M52.500 4v7M56 4v7" class="i" stroke-width="2"/>'],['Chemin et gué','<path d="M2 13h22M2 21h22M38 13h22M38 21h22" class="i" stroke-width="1.200" stroke-dasharray="5 3"/><path d="M31 0v36" stroke="var(--encre)" stroke-width="13"/><path d="M31 0v36" stroke="var(--eau)" stroke-width="10.500"/><circle cx="27" cy="17" r="2" class="i" style="fill:var(--papier2)"/><circle cx="31" cy="17" r="2" class="i" style="fill:var(--papier2)"/><circle cx="35" cy="17" r="2" class="i" style="fill:var(--papier2)"/>'],['Maison du village','<path d="M18 9l24 3-3 17-24-3z" class="i" style="fill:var(--rose)" stroke-width="1.200"/><path d="M42 12l-3 17-24-3" class="i" stroke-width="3"/>'],['Borne, à l’angle d’une terre à toi','<path d="M31 18h29M31 18v18" class="i" stroke-width="2.500"/><rect x="26" y="13" width="10" height="10" class="i" style="fill:var(--papier2)" stroke-width="1.600"/>']];
  return{terres:D.terres,terre:id=>PAR[id],rang:b=>B.indexOf(b),milieux:B,vignette:vig,dessiner,essayer,choisir,colorier,mini,SIGNES};
})();
