// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
// Joueur au clavier, approximatif : touches tout ou rien, réactions tardives, vitesse trop forte. Compte les chutes en 6 minutes.
// node outils/joueur-maladroit.ts [sec|pluie] [arcade|route|sport] [détail]
import { NIVEAUX } from "../src/physique/aides.ts";
import { Moto, COMMANDES_NEUTRES as N } from "../src/physique/moto.ts";
import { ROADSTER } from "../src/motos.ts";
import { lireSol, projeter, PISTE, capPiste, mettrePluie } from "../src/piste.ts";
mettrePluie(process.argv[2]==="pluie");
const cas:Record<string,number>={};let chutes=0,temps=0;const ex:string[]=[];
for(let g=1;g<=6;g++){let r=g*7919;const al=()=>(r=(r*16807)%2147483647)/2147483647;
 const m=new Moto(ROADSTER);Object.assign(m.aides,NIVEAUX[(process.argv[3]??"route")].aides,{boiteAuto:true});const place=(i:number)=>{const p=PISTE[i%PISTE.length];m.placer(p.x-p.tz*1.5,p.z+p.tx*1.5,capPiste(i%PISTE.length),lireSol)};place(g*250);
 let G=0,D=0,B=0,k=0,gz=0,fr=0,hist:string[]=[];
 for(let i=0;i<60000;i++){
  if(i%120===0){const p=projeter(m.x,m.z);if(!p){place(g*250);continue}const L=PISTE.length;
   const q=PISTE[(p.index+Math.round((5+m.u*.8)/2))%L],e0=Math.atan2(q.x-m.x,-(q.z-m.z))-m.cap,e=Math.atan2(Math.sin(e0),Math.cos(e0))+(al()-.5)*.12;
   const want=Math.atan(m.u**2*2*Math.sin(e)/Math.hypot(q.x-m.x,q.z-m.z)/9.81);k=want-m.roulis>.12?1:want-m.roulis<-.12?-1:Math.abs(want)>.35?Math.sign(want):0;
   let v=40;for(let j=0;j<35;j++)v=Math.min(v,Math.sqrt((7+g*.5)/Math.max(1e-4,Math.abs(PISTE[(p.index+j)%L].courbure))+j*14));
   fr=m.u>v+1?1:0;gz=!fr&&m.u<v-1?1:0}
  const vers=(a:number,c:number,mo:number,b:number)=>a+Math.max(-(c<a?b:mo)/1000,Math.min(mo/1000,c-a));
  G=vers(G,gz,2.6,7);B=vers(B,fr,2.8,8);{const al=k===0||k*D<0?4.5:Math.abs(D)<.65?1.9:.45;D+=Math.max(-al/1000,Math.min(al/1000,k-D))}
  m.pas({...N,gaz:G,freinAvant:B*.92,freinArriere:B*.35,direction:D},lireSol);temps+=.001;
  if(i%100===0){hist.push(`${(m.u*3.6).toFixed(0)}:${(m.roulis*57).toFixed(0)}/${(m.angleVoulu*57).toFixed(0)} d${projeter(m.x,m.z)?.d.toFixed(1)} mu${m.solAv.mu} N${m.chargeAv.toFixed(0)} us${m.effortAv.usage.toFixed(1)},${m.effortAr.usage.toFixed(1)} g${G.toFixed(1)}f${B.toFixed(1)}`);if(hist.length>9)hist.shift()}
  if(m.chute){chutes++;const s=m.solAv.mu<.6?"herbe":m.solAv.mu<.9?"vibreur":"route";const c=`${m.raisonChute}, ${s}, ${B>.1?"au frein":G>.3?"aux gaz":"neutre"}`;cas[c]=(cas[c]??0)+1;if(ex.length<5)ex.push(c+"\n   "+hist.join("\n   "));place((projeter(m.x,m.z)?.index??0)+3);G=B=D=0}}}
console.log("chutes",chutes,"en",(temps/60).toFixed(1),"min",cas);if(process.argv[4])console.log(ex.join("\n"));
