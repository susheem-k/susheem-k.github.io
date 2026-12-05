// Renders cover.html, a chart of Table 2 and two playground views into assets/posts/prompt-caching/.
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {pathToFileURL,fileURLToPath} from "node:url";
import {tmpdir} from "node:os";
import path from "node:path";
const S = path.join(tmpdir(), "cache-shots"); mkdirSync(S, {recursive: true});
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(repo, "assets/posts/prompt-caching");
const edge = process.env.BROWSER_EXE; // a Chrome or chrome-headless-shell executable
if (!edge) throw new Error("set BROWSER_EXE");
const page = readFileSync(path.join(repo, "prompt-caching-playground/index.html"), "utf8");
const shot = (file, url, w, h) => execFileSync(edge, ["--no-first-run","--disable-gpu","--hide-scrollbars",`--user-data-dir=${path.join(S,"edge")}`,"--force-device-scale-factor=2",`--window-size=${w},${h}`,"--virtual-time-budget=2000",`--screenshot=${path.join(out,file)}`,url], {stdio:"ignore"});
const view = (name, setup, h) => {
  const inject = `<style>body{overflow:hidden}.wrap>*{display:none}.wrap>section:nth-of-type(2),.wrap>section:nth-of-type(3),.wrap>#cap{display:block}</style><script>${setup}
  const d=document.createElement('div');d.id='cap';d.innerHTML='<b>Simulation.</b> '+window.CAP;document.querySelector('.wrap').prepend(d);
  document.querySelector('#modes').style.display='none';document.querySelector('#modes').previousElementSibling.style.display='none';</script></body>`;
  const f = path.join(S, name + ".html");
  writeFileSync(f, page.replace("</body>", () => inject));
  shot(name + ".png", pathToFileURL(f).href, 1100, h);
};
const common = `const $$=i=>document.getElementById(i);$$('calls').value=3;$$('calls').dispatchEvent(new Event('input'));`;
view("02-full-context", common + `document.querySelector('[data-mode=full]').click();$$('sel').value=4;$$('sel').dispatchEvent(new Event('input'));window.CAP='Full context, request 4 of 4, Claude Sonnet 4.5 prices from the paper.';`, 520);
view("03-broken-cache", common + `document.querySelector('[data-mode=full]').click();$$('sysOn').checked=true;$$('sysAt').value=0;$$('sysOn').dispatchEvent(new Event('input'));$$('sel').value=4;$$('sel').dispatchEvent(new Event('input'));window.CAP='A changing value at the start of the system prompt, boundary still at the end.';`, 540);
// chart: Table 2 of the paper
const data=[["GPT-5.2",[79.3,81.4,79.6],[9.5,10.5,13.0]],["Claude Sonnet 4.5",[77.8,78.5,78.1],[21.8,22.9,20.9]],["Gemini 2.5 Pro",[38.3,41.4,27.8],[6.0,6.1,-2.9]],["GPT-4o",[47.8,45.9,46.8],[-8.8,30.9,28.1]]];
const col=["#ff8279","#2dd4bf","#fbbf24"], names=["Full context","System prompt only","Exclude tool results"];
const panel=(title,k,top,h,min,max)=>{const Y=v=>top+h-(v-min)/(max-min)*h;let g=`<text x="40" y="${top-18}" fill="#eef3f8" font-size="16" font-weight="600">${title}</text>`;
 data.forEach((d,i)=>{const x0=60+i*230;d[k].forEach((v,j)=>{const x=x0+j*58;g+=`<rect x="${x}" y="${Math.min(Y(v),Y(0))}" width="50" height="${Math.abs(Y(v)-Y(0))}" fill="${col[j]}"/><text x="${x+25}" y="${v<0?Y(v)+15:Y(v)-5}" fill="#eef3f8" font-size="12" text-anchor="middle">${v.toFixed(1)}</text>`});
 g+=`<text x="${x0+83}" y="${Y(min)+20}" fill="#a9b8c8" font-size="13" text-anchor="middle">${d[0]}</text>`});
 return g+`<line x1="40" x2="970" y1="${Y(0)}" y2="${Y(0)}" stroke="#a9b8c8"/>`};
const legend=names.map((n,j)=>`<rect x="${40+j*200}" y="14" width="12" height="12" fill="${col[j]}"/><text x="${58+j*200}" y="25" fill="#eef3f8" font-size="13">${n}</text>`).join("");
const svg=`<!doctype html><meta charset="utf-8"><body style="margin:0;background:#0f1419;font-family:Segoe UI,sans-serif"><svg width="1000" height="600" style="display:block">${legend}${panel("Cost reduction vs no cache (%)",1,80,200,0,90)}${panel("TTFT improvement vs no cache (%), below zero is slower",2,370,150,-12,34)}<text x="40" y="585" fill="#a9b8c8" font-size="12">Redrawn from Table 2 of Lumer et al., arXiv:2601.06007v2.</text></svg>`;
writeFileSync(path.join(S,"chart.html"),svg); shot("01-results.png", pathToFileURL(path.join(S,"chart.html")).href,1000,600);
shot("cover.png", pathToFileURL(path.join(repo,"prompt-caching-playground/cover.html")).href,1000,420);
