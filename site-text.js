(()=>{
  const pageKey=(()=>{const p=location.pathname.split('/').pop()||'site.html';return p.replace(/\.html$/i,'')||'site'})();
  const apply=(items)=>{for(const x of items||[]){try{const el=document.querySelector(x.selector);if(!el)continue;const i=Number(x.text_index||0),n=el.childNodes[i];if(n&&n.nodeType===3)n.nodeValue=String(x.value??'')}catch{}}};
  const load=async()=>{try{
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),4000);
    const r=await fetch('/api/public-text-overrides',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({page_key:pageKey}),cache:'no-store',signal:controller.signal});
    clearTimeout(timer);
    if(!r.ok)return;
    const j=await r.json();
    if(j.ok)apply(j.overrides);
  }catch{}};
  const start=()=>setTimeout(load,1300);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();

  const loadBrand=async()=>{try{
    const r=await fetch('/api/public-content',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',cache:'no-store'});
    if(!r.ok)return;const j=await r.json();if(!j.ok)return;
    const row=(j.pages||[]).find(x=>x.key==='brand-assets'&&x.enabled!==false);if(!row)return;
    let assets={};try{assets=JSON.parse(row.content||'{}')}catch{}
    const logo=String(assets.logo||'').trim();if(!logo)return;
    document.querySelectorAll('.brand-logo img, img[src*="assets/logo.png"], img[alt*="EPISTEME" i], img[alt*="EXCELSIOR" i]').forEach(img=>{img.src=logo;img.alt="EXCELSIOR’27 logo"});
    let icon=document.querySelector('link[rel="icon"]');if(!icon){icon=document.createElement('link');icon.rel='icon';document.head.appendChild(icon)}icon.href=logo;
  }catch{}};
  const startBrand=()=>setTimeout(loadBrand,700);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',startBrand,{once:true});else startBrand();
})();
