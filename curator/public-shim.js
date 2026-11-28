(()=>{const real=window.fetch.bind(window);
window.fetch=(input,init={})=>{const url=new URL(typeof input==='string'?input:input.url,location.href);
if(url.origin===location.origin&&url.pathname.startsWith('/curator/api/')){
const method=(init.method||(typeof input!=='string'&&input.method)||'GET').toUpperCase();
if(method==='GET')return real(url.pathname.replace(/\/$/,'')+'.json?v=1795834292395',{cache:'no-cache'});
return Promise.resolve(new Response(JSON.stringify({error:'This public version of 4D Curator is view-only. Changes are not saved.'}),{status:403,headers:{'Content-Type':'application/json'}}));}
return real(input,init);};
addEventListener('DOMContentLoaded',()=>{const a=document.createElement('a');a.href="https://amalia6767.github.io/xingyi/book/";a.target='_blank';a.rel='noopener';
a.textContent='4D Curator · 斗转Xingyi';a.title='View-only demo · Designed and built by 斗转Xingyi';
a.style.cssText='position:fixed;right:12px;bottom:10px;z-index:2147483647;font:11px/1.4 -apple-system,Helvetica,sans-serif;color:rgba(40,52,44,.55);background:rgba(250,248,242,.75);padding:3px 8px;border-radius:10px;text-decoration:none;backdrop-filter:blur(4px)';
a.onmouseenter=()=>a.style.color='rgba(40,52,44,.95)';a.onmouseleave=()=>a.style.color='rgba(40,52,44,.55)';document.body.appendChild(a);
const swap=[['Local workspace','View-only demo'],['Saved locally','Snapshot']];
const fix=n=>{const w=document.createTreeWalker(n,NodeFilter.SHOW_TEXT);let t;while((t=w.nextNode()))for(const[f,r]of swap)if(t.nodeValue.includes(f))t.nodeValue=t.nodeValue.replace(f,r);};
fix(document.body);new MutationObserver(m=>m.forEach(x=>x.addedNodes.forEach(n=>n.nodeType===1?fix(n):n.nodeType===3&&fix(n.parentNode||document.body)))).observe(document.body,{childList:true,subtree:true,characterData:false});});})();