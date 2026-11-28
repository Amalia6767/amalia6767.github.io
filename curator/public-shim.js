// Loaded before the app modules on the public, view-only copy.
// Placeholders (STAMP, CREDIT, PROJECTS) are filled in by build-public.mjs.
(() => {
  const STAMP = '1795834752621', CREDIT = { name: '斗转Xingyi', url: 'https://amalia6767.github.io/xingyi/book/' };
  const PROJECTS = [{"date":"Sep 2026","href":"/aha/#953abf65-8a26-4110-a91d-620bfd0e6d73","en":"Aha Spatial Workflow","zh":"早期展纲分区原型","tagEn":"Early prototype","tagZh":"早期原型","descEn":"From a written outline to simple zones in a box-shaped room. Where 4D Curator began.","descZh":"从文字展纲生成简单分区，4D Curator 的起点。"},{"date":"Sep 2026","href":"/curator/#project/7874edbf-0237-4969-9a7a-538247029f7f","en":"Personal Histories","zh":"通用工作台示例","tagEn":"General workspace","tagZh":"通用工作台","descEn":"A rectangular venue, design references and a sequence of visitor events.","descZh":"矩形场地、设计参考与观众事件序列。"},{"date":"Sep 2026","href":"/curator/route-study/#study/86da5a33-bcb3-4e0c-a3d2-7f3c46edc452","en":"HART HAUS route study","zh":"HART HAUS 路线研究","tagEn":"AMCC5000 · route study","tagZh":"路线研究","descEn":"Two visiting orders through the AMC graduation show, compared across floors.","descZh":"比较 AMC 毕业展跨楼层的两种参观顺序。"},{"date":"Oct 2026","href":"/curator/duplex/#project/c6cbdd1a-9c95-4cfe-bce5-40bf6e6850d7/map","en":"Entering a Landscape","zh":"《入山：从笔墨到游境》","tagEn":"AMCC5000 · main case","tagZh":"主案例","descEn":"Theme, twelve display units, a two-level Tai Kwun model and a walk-in landscape.","descZh":"主题、12 个展示单元、大馆双层模型与步入式山水。"},{"date":"Nov 2026","href":"/curator/duplex/#project/d0335f43-bd79-45f4-8d1d-e78f8f98734d/map","en":"Under the Same Mountains and Seas","zh":"《童一片山海 · 香港＋连云港》","tagEn":"AMCC5330 · group proposal","tagZh":"小组提案","descEn":"A children's calligraphy and painting exhibition for Hong Kong and Lianyungang, laid out in Tai Kwun's LG2 hall.","descZh":"香港＋连云港少儿书画展，在大馆 LG2 主厅布展。"}];
  const MSG_EN = 'View-only online demo · the full version is editable', MSG_ZH = '在线演示为只读，完整版可编辑';

  // 1. Static API: GET → snapshot file, anything else → friendly view-only error.
  const real = window.fetch.bind(window);
  window.fetch = (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url, location.href);
    const p = url.pathname, curator = p.startsWith('/curator/api/'), aha = p.startsWith('/api/');
    if (url.origin === location.origin && (curator || aha)) {
      const method = (init.method || (typeof input !== 'string' && input.method) || 'GET').toUpperCase();
      if (method === 'GET') return real((aha ? '/aha' : '') + p.replace(/\/$/, '') + '.json?v=' + STAMP, { cache: 'no-cache' });
      return Promise.resolve(new Response(JSON.stringify({ error: `${MSG_EN}. ${MSG_ZH}。` }), { status: 403, headers: { 'Content-Type': 'application/json' } }));
    }
    return real(input, init);
  };

  // 2. Write controls stay visible but greyed out, with a bilingual tooltip.
  const WRITE = [
    '[data-action="new"]', '[data-action="demo"]', '[data-action="save"]', '[data-action="create"]', '[data-action="duplicate"]',
    '[data-action="upload"]', '[data-action="generate-layout"]', '[data-action="confirm-layout"]',
    '#save-button', '#save-draft', '#save', '#new-project', '#generate', '#command-preview', '#commit-preview',
    '#object-form button[type="submit"]', '[data-restore]', 'input[type="file"]', 'label:has(> input[type="file"])'
  ].join(',');
  const css = document.createElement('style');
  css.textContent = `.vo-locked{opacity:.42!important;cursor:not-allowed!important;filter:grayscale(.6)}
  .vo-tip{position:fixed;z-index:2147483647;max-width:260px;padding:7px 10px;border-radius:8px;background:rgba(32,44,36,.94);color:#fff;font:12px/1.35 -apple-system,Helvetica,sans-serif;pointer-events:none;box-shadow:0 4px 14px rgba(0,0,0,.18)}
  .vo-tip small{display:block;font-size:11px;opacity:.75;margin-top:2px}
  .vo-intro{margin:28px auto 8px;max-width:1240px;padding:0 24px;font-family:inherit;color:inherit}
  .vo-intro h2{font:600 30px/1.2 Georgia,'Times New Roman',serif;margin:0 0 6px}
  .vo-intro .zh{font-size:.8em;opacity:.7;margin-left:.4em}
  .vo-intro p{margin:4px 0;font-size:15px;line-height:1.5}
  .vo-intro .meta{font-size:13px;opacity:.75}
  .vo-intro .meta a{color:inherit}
  .vo-line{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin:18px 0 6px;counter-reset:vo}
  .vo-card{display:block;text-decoration:none;color:inherit;border:1px solid rgba(128,128,128,.32);border-radius:14px;padding:14px;background:rgba(128,128,128,.07);transition:border-color .15s,transform .15s}
  .vo-card:hover{border-color:rgba(128,128,128,.75);transform:translateY(-1px)}
  .vo-card .step{font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.6}
  .vo-card h3{font:600 17px/1.3 Georgia,'Times New Roman',serif;margin:6px 0 2px}
  .vo-card h3 .zh{display:block;margin:2px 0 0;font:13px/1.3 -apple-system,Helvetica,sans-serif}
  .vo-card .tag{display:inline-block;font-size:11px;padding:2px 7px;border-radius:9px;background:rgba(128,128,128,.16);margin:6px 0}
  .vo-card p{font-size:13px;line-height:1.45;margin:4px 0 0}
  .vo-card p .zh{display:block;margin:2px 0 0;font-size:12px}`;
  let tip;
  const showTip = el => {
    if (!tip) { tip = document.createElement('div'); tip.className = 'vo-tip'; tip.innerHTML = `${MSG_EN}<small>${MSG_ZH}</small>`; document.body.appendChild(tip); }
    const r = el.getBoundingClientRect(); tip.style.display = 'block';
    tip.style.left = Math.min(innerWidth - 270, Math.max(8, r.left)) + 'px';
    tip.style.top = (r.bottom + 8 + 60 > innerHeight ? r.top - 52 : r.bottom + 8) + 'px';
  };
  const hideTip = () => { if (tip) tip.style.display = 'none'; };
  const lock = root => root.querySelectorAll?.(WRITE).forEach(el => {
    if (el.classList.contains('vo-locked')) return;
    el.classList.add('vo-locked'); el.setAttribute('aria-disabled', 'true'); el.removeAttribute('title');
    el.addEventListener('mouseenter', () => showTip(el)); el.addEventListener('mouseleave', hideTip);
  });
  const block = e => { const el = e.target.closest?.('.vo-locked'); if (el) { e.preventDefault(); e.stopImmediatePropagation(); showTip(el); setTimeout(hideTip, 1800); } };
  ['click', 'mousedown', 'change'].forEach(t => document.addEventListener(t, block, true));
  document.addEventListener('submit', e => { if (e.target.matches?.('#brief-form,#object-form')) { e.preventDefault(); e.stopImmediatePropagation(); const b = e.target.querySelector('[type="submit"]'); if (b) { showTip(b); setTimeout(hideTip, 1800); } } }, true);

  // 3. Small header wording + corner credit.
  const swap = [['Local workspace', 'View-only demo'], ['Saved locally', 'Snapshot']];
  const fixText = n => { const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); let t; while ((t = w.nextNode())) for (const [f, r] of swap) if (t.nodeValue.includes(f)) t.nodeValue = t.nodeValue.replace(f, r); };

  // 4. Homepage introduction: projects from early experiments to real cases.
  const intro = () => {
    if (location.pathname !== '/curator/' || document.querySelector('.vo-intro')) return;
    const grid = document.getElementById('project-grid'); if (!grid) return;
    const main = document.querySelector('main') || document.body;
    const box = document.createElement('section'); box.className = 'vo-intro';
    box.innerHTML = `<h2>4D Curator<span class="zh">四维策展工作台</span></h2>
      <p>From a vague exhibition idea to a spatial draft you can see and revise.<span class="zh">从模糊的展览想法，到能看见、能修改的空间草稿。</span></p>
      <p>Five projects, from early experiments to real cases.<span class="zh">五个项目，从早期实验到真实案例。</span></p>
      <div class="vo-line">${PROJECTS.map((p, i) => `<a class="vo-card" href="${p.href}">
        <span class="step">${String(i + 1).padStart(2, '0')} · ${p.date}</span>
        <h3>${p.en}<span class="zh">${p.zh}</span></h3>
        <span class="tag">${p.tagEn} · ${p.tagZh}</span>
        <p>${p.descEn}<span class="zh">${p.descZh}</span></p></a>`).join('')}</div>
      <p class="meta">View-only online demo; the full version runs locally and is editable.<span class="zh">在线演示为只读，完整版在本地运行，可编辑。</span></p>
      <p class="meta">Exhibitions shown are study proposals, not affiliated with the venues. Artwork and venue images are used for academic research only.<span class="zh">展览均为研究提案，与场地方无合作关系；作品与场地图片仅作学术研究使用。</span></p>
      <p class="meta">Designed and built by <a href="${CREDIT.url}" target="_blank" rel="noopener">${CREDIT.name}</a>.<span class="zh">设计与开发：${CREDIT.name}</span></p>`;
    main.insertBefore(box, main.firstChild);
  };

  addEventListener('DOMContentLoaded', () => {
    document.head.appendChild(css);
    const a = document.createElement('a'); a.href = CREDIT.url; a.target = '_blank'; a.rel = 'noopener';
    a.textContent = '4D Curator · ' + CREDIT.name; a.title = `${MSG_EN} · ${CREDIT.name}`;
    a.style.cssText = 'position:fixed;right:12px;bottom:10px;z-index:2147483646;font:11px/1.4 -apple-system,Helvetica,sans-serif;color:rgba(40,52,44,.55);background:rgba(250,248,242,.75);padding:3px 8px;border-radius:10px;text-decoration:none;backdrop-filter:blur(4px)';
    a.onmouseenter = () => a.style.color = 'rgba(40,52,44,.95)'; a.onmouseleave = () => a.style.color = 'rgba(40,52,44,.55)';
    document.body.appendChild(a);
    const all = () => { fixText(document.body); lock(document); intro(); };
    all();
    let queued = false;
    new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; all(); }); })
      .observe(document.body, { childList: true, subtree: true });
    addEventListener('hashchange', () => setTimeout(all, 50));
  });
})();
