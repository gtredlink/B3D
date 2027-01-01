// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
// Joue des étapes dans un Chrome sans fenêtre et capture l'écran. Le serveur (npm run dev) doit tourner.
// node outils/capture.mjs etapes.js dossier
// etapes.js contient un tableau d'étapes [nom, expression ou "KEY bas|haut Code", attente en ms].
// Un nom qui commence par « ? » affiche la valeur ; les autres enregistrent dossier/<nom>.png.
import { spawn } from "node:child_process"; import { writeFileSync, mkdtempSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os"; import { join } from "node:path";
const D=process.argv[3]??"captures"; mkdirSync(D,{recursive:true});
const prof=mkdtempSync(join(tmpdir(),"b3d-"));
const ch=spawn("google-chrome",["--headless=new","--remote-debugging-port=0","--user-data-dir="+prof,"--window-size=1920,1080","--no-first-run","--enable-gpu","--use-angle=vulkan","--enable-features=Vulkan","--ignore-gpu-blocklist","--autoplay-policy=no-user-gesture-required","--mute-audio","about:blank"],{stdio:["ignore","ignore","pipe"]});
const ws=await new Promise((r,j)=>{let b="";ch.stderr.on("data",d=>{b+=d;const m=b.match(/ws:\/\/\S+/);if(m)r(m[0])});setTimeout(()=>j(new Error(b)),15000)});
const port=new URL(ws).port;const tab=(await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t=>t.type==="page");
const s=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(r=>s.onopen=r);let id=0;const at=new Map();
s.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){at.get(m.id)(m);at.delete(m.id)}else if(m.method==="Runtime.exceptionThrown")console.log("ERREUR",m.params.exceptionDetails.exception?.description??m.params.exceptionDetails.text);else if(m.method==="Runtime.consoleAPICalled"&&["error","warning"].includes(m.params.type))console.log(m.params.type,m.params.args.map(a=>a.value??a.description).join(" ").slice(0,900))};
const env=(method,params={})=>new Promise(r=>{at.set(++id,r);s.send(JSON.stringify({id,method,params}))});
const att=ms=>new Promise(r=>setTimeout(r,ms));
await env("Runtime.enable");await env("Page.enable");await env("Emulation.setDeviceMetricsOverride",{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
await env("Page.navigate",{url:"http://127.0.0.1:5180/"});await att(5000);
try{for(const [nom,expr,ms=500] of eval(readFileSync(process.argv[2],"utf8"))){
 if(expr&&expr.startsWith('KEY')){const [,t,code]=expr.split(' ');await env('Input.dispatchKeyEvent',{type:t==='bas'?'rawKeyDown':'keyUp',code,key:code,windowsVirtualKeyCode:0})}else if(expr){const r=await env("Runtime.evaluate",{expression:expr,awaitPromise:true,returnByValue:true});if(r.result.exceptionDetails)console.log("EXC",r.result.exceptionDetails.exception?.description);else if(r.result.result?.value!==undefined&&nom.startsWith("?"))console.log(nom,JSON.stringify(r.result.result.value))}
 await att(ms);
 if(!nom.startsWith("?")){const r=await env("Page.captureScreenshot",{format:"png"});writeFileSync(join(D,nom+".png"),Buffer.from(r.result.data,"base64"))}
}}finally{s.close();ch.once("exit",()=>rmSync(prof,{recursive:true,force:true,maxRetries:5,retryDelay:200}));ch.kill()}
