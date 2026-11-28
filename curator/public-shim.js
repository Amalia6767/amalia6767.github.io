// Loaded before the app modules on the public, view-only copy.
// Placeholders (STAMP, CREDIT, PROJECTS) are filled in by build-public.mjs.
(() => {
  const STAMP = '1795835936608', CREDIT = { name: '斗转Xingyi', url: 'https://amalia6767.github.io/xingyi/book/' };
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
  .vo-intro{max-width:1240px;margin:72px auto 24px;padding:56px 32px 8px;border-top:1px solid rgb(58,63,54);color:rgb(245,244,237);font-family:Inter,"Helvetica Neue",Arial,sans-serif}
  .vo-intro .eyebrow{font-size:12px;font-weight:600;letter-spacing:2.4px;text-transform:uppercase;color:rgb(234,208,155);margin:0 0 14px}
  .vo-intro h2{font-size:38px;font-weight:450;letter-spacing:-1.4px;line-height:1.1;margin:0}
  .vo-intro h2 .zh{display:block;font-size:15px;letter-spacing:0;font-weight:400;color:rgba(245,244,237,.5);margin-top:10px}
  .vo-intro .lede{max-width:640px;font-size:16px;line-height:1.55;color:rgba(245,244,237,.72);margin:18px 0 0}
  .vo-intro .lede .zh{display:block;font-size:13px;color:rgba(245,244,237,.45);margin-top:4px}
  .vo-rail{position:relative;margin:44px 0 0}
  .vo-rail:before{content:"";position:absolute;left:0;right:0;top:5px;height:1px;background:linear-gradient(90deg,rgba(234,208,155,.15),rgba(234,208,155,.6))}
  .vo-line{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:16px}
  @media (max-width:1000px){.vo-line{grid-template-columns:repeat(2,minmax(0,1fr))}.vo-rail:before{display:none}}
  @media (max-width:560px){.vo-line{grid-template-columns:1fr}}
  .vo-item{display:flex;flex-direction:column;text-decoration:none;color:inherit}
  .vo-dot{width:11px;height:11px;border-radius:50%;background:rgb(18,21,19);border:2px solid rgb(234,208,155);margin-bottom:14px}
  .vo-item:last-child .vo-dot{background:rgb(234,208,155)}
  .vo-date{font-size:11px;font-weight:600;letter-spacing:1.8px;text-transform:uppercase;color:rgba(245,244,237,.5);margin-bottom:10px}
  .vo-card{flex:1;display:flex;flex-direction:column;background:rgb(26,29,26);border:1px solid rgb(58,63,54);border-radius:8px;padding:18px 18px 16px;transition:border-color .2s,transform .2s}
  .vo-item:hover .vo-card{border-color:rgb(234,208,155);transform:translateY(-2px)}
  .vo-card h3{font-size:17px;font-weight:500;letter-spacing:-.2px;line-height:1.25;margin:0}
  .vo-card h3 .zh{display:block;font-size:12.5px;font-weight:400;letter-spacing:0;color:rgba(245,244,237,.5);margin-top:5px}
  .vo-card .tag{align-self:flex-start;font-size:10.5px;letter-spacing:.6px;text-transform:uppercase;color:rgb(234,208,155);border:1px solid rgb(118,103,73);border-radius:4px;padding:3px 7px;margin:14px 0 12px}
  .vo-card .tag .zh{text-transform:none;letter-spacing:0;opacity:.75;margin-left:4px}
  .vo-card p{font-size:13.5px;line-height:1.5;color:rgba(245,244,237,.72);margin:0}
  .vo-card p .zh{display:block;font-size:12px;color:rgba(245,244,237,.42);margin-top:6px}
  .vo-card .open{margin-top:auto;padding-top:14px;font-size:12.5px;color:rgb(234,208,155)}
  .vo-notes{display:flex;flex-wrap:wrap;gap:6px 28px;margin:40px 0 0;padding-top:20px;border-top:1px solid rgba(58,63,54,.7);font-size:12px;line-height:1.5;color:rgba(245,244,237,.5)}
  .vo-notes span{max-width:560px}.vo-notes .zh{display:block;font-size:11px;color:rgba(245,244,237,.35)}
  .vo-notes a{color:rgb(234,208,155);text-decoration:none}
  @media (min-width:901px){.home-hero{height:clamp(520px,50vw,780px)!important;display:flex;align-items:center}.home-hero .hero-art{object-position:70% 100%!important}.home-hero .hero-content{padding:48px 0!important}.home-hero .concept-tag{top:18px!important;bottom:auto!important;right:24px!important}}
  .vo-tabs{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 22px}
  .vo-tabs .btn{cursor:pointer}
  .vo-tabs .n{font-size:.82em;opacity:.6;margin-left:6px}
  .vo-pgrid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:16px}
  @media (max-width:1100px){.vo-pgrid{grid-template-columns:repeat(3,minmax(0,1fr))}}
  @media (max-width:700px){.vo-pgrid{grid-template-columns:1fr}}
  .vo-pgrid .catalog-card{height:100%;margin:0}
  .vo-pgrid .catalog-card[hidden]{display:none}
  .vo-pgrid .project-copy{display:flex;flex-direction:column;height:100%}
  .vo-pgrid .project-copy .text-button{margin-top:auto}`;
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
  const swap = [['Local workspace', 'View-only demo'], ['Saved locally', 'Snapshot'], ['saved on this computer', 'view-only online demo']];
  const fixText = n => { const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); let t; while ((t = w.nextNode())) for (const [f, r] of swap) if (t.nodeValue.includes(f)) t.nodeValue = t.nodeValue.replace(f, r); };

  // 4. Homepage introduction: projects from early experiments to real cases.
  const intro = () => {
    if (location.pathname !== '/curator/' || document.querySelector('.vo-intro')) return;
    if (!document.getElementById('project-grid')) return;
    const main = document.querySelector('main') || document.body;
    const box = document.createElement('section'); box.className = 'vo-intro';
    box.innerHTML = `<p class="eyebrow">Project timeline · 项目历程</p>
      <h2>From early experiments to real cases.<span class="zh">从早期实验到真实案例</span></h2>
      <p class="lede">Five projects built with 4D Curator, a workspace that turns a vague exhibition idea into a spatial draft you can see and revise.<span class="zh">五个用 4D Curator 完成的项目。它把模糊的展览想法，变成能看见、能修改的空间草稿。</span></p>
      <div class="vo-rail"><div class="vo-line">${PROJECTS.map(p => `<a class="vo-item" href="${p.href}">
        <span class="vo-dot"></span><span class="vo-date">${p.date}</span>
        <span class="vo-card"><h3>${p.en}<span class="zh">${p.zh}</span></h3>
        <span class="tag">${p.tagEn}<span class="zh">${p.tagZh}</span></span>
        <p>${p.descEn}<span class="zh">${p.descZh}</span></p>
        <span class="open">Open project ↗</span></span></a>`).join('')}</div></div>
      <div class="vo-notes">
        <span>View-only online demo. The full version runs locally and is editable.<span class="zh">在线演示为只读，完整版在本地运行，可编辑。</span></span>
        <span>Exhibitions are study proposals, not affiliated with the venues. Artwork and venue images are for academic research only.<span class="zh">展览均为研究提案，与场地方无合作关系；作品与场地图片仅作学术研究使用。</span></span>
        <span>Designed and built by <a href="${CREDIT.url}" target="_blank" rel="noopener">${CREDIT.name}</a><span class="zh">设计与开发：${CREDIT.name}</span></span>
      </div>`;
    const footer = main.querySelector('.site-footer') || document.querySelector('.site-footer');
    if (footer && footer.parentNode === main) main.insertBefore(box, footer); else main.appendChild(box);
  };

  // 5. Projects: one grid with filter tabs instead of separate category sections.
  let voFilter = 'all';
  const AHA = PROJECTS[0];
  const compact = () => {
    if (location.pathname !== '/curator/') return;
    const grid = document.getElementById('project-grid'); if (!grid || grid.querySelector(':scope > .vo-pgrid') || !grid.querySelector('.catalog-section')) return;
    const sec = grid.closest('section.projects'); if (!sec) return;
    const cards = [...grid.querySelectorAll('.catalog-card')];
    const kindOf = c => { const t = (c.querySelector('.tag')?.textContent || '').toUpperCase(); return t.startsWith('TAI KWUN') ? 'taikwun' : t.startsWith('HART HAUS') ? 'hart' : t.startsWith('GENERAL') ? 'general' : 'other'; };
    cards.forEach(c => c.dataset.kind = kindOf(c));
    const searching = !!document.getElementById('project-search')?.value;
    if (!searching) { const a = document.createElement('article'); a.className = 'project-card catalog-card'; a.dataset.kind = 'early';
      a.innerHTML = `<div class="project-copy"><span class="tag">AHA · EARLY PROTOTYPE</span><h3>${AHA.en} · 从压抑到释放</h3><p class="meta">早期展纲分区原型 · v1<br>13 Sept</p><a class="text-button" href="${AHA.href}">打开项目 / Open project ↗</a></div>`;
      cards.push(a); }
    const order = { taikwun: 0, hart: 1, general: 2, early: 3, other: 4 };
    cards.sort((x, y) => order[x.dataset.kind] - order[y.dataset.kind]);
    const wrap = document.createElement('div'); wrap.className = 'vo-pgrid'; cards.forEach(c => wrap.appendChild(c));
    grid.replaceChildren(wrap);
    const count = k => cards.filter(c => k === 'all' || c.dataset.kind === k).length;
    const tabs = [['all', 'All', '全部'], ['taikwun', 'Tai Kwun', '大馆工作台'], ['hart', 'HART HAUS', '路径研究'], ['general', 'General site', '通用场地'], ['early', 'Early prototype', '早期原型']].filter(([k]) => count(k));
    let bar = sec.querySelector('.vo-tabs');
    if (!bar) { bar = document.createElement('div'); bar.className = 'vo-tabs'; const old = sec.querySelector(':scope > .catalog-tools'); (old || grid).before(bar); old?.remove(); }
    const apply = () => { cards.forEach(c => c.hidden = !(voFilter === 'all' || c.dataset.kind === voFilter));
      bar.querySelectorAll('.btn').forEach(b => { const on = b.dataset.k === voFilter; b.classList.toggle('primary', on); b.classList.toggle('ghost', !on); }); };
    bar.innerHTML = tabs.map(([k, en, zh]) => `<button type="button" class="btn" data-k="${k}">${en} <span class="n">${zh} · ${count(k)}</span></button>`).join('');
    bar.querySelectorAll('.btn').forEach(b => b.addEventListener('click', () => { voFilter = b.dataset.k; apply(); }));
    if (!tabs.some(([k]) => k === voFilter)) voFilter = 'all';
    apply();
    sec.querySelector(':scope > .catalog-note')?.remove();
    const meta = sec.querySelector('.section-head h2 .meta'); if (meta) meta.textContent = '/ ' + cards.length;
  };

  addEventListener('DOMContentLoaded', () => {
    document.head.appendChild(css);
    const a = document.createElement('a'); a.href = CREDIT.url; a.target = '_blank'; a.rel = 'noopener';
    a.textContent = '4D Curator · ' + CREDIT.name; a.title = `${MSG_EN} · ${CREDIT.name}`;
    a.style.cssText = 'position:fixed;right:12px;bottom:10px;z-index:2147483646;font:11px/1.4 -apple-system,Helvetica,sans-serif;color:rgba(40,52,44,.55);background:rgba(250,248,242,.75);padding:3px 8px;border-radius:10px;text-decoration:none;backdrop-filter:blur(4px)';
    a.onmouseenter = () => a.style.color = 'rgba(40,52,44,.95)'; a.onmouseleave = () => a.style.color = 'rgba(40,52,44,.55)';
    document.body.appendChild(a);
    const all = () => { fixText(document.body); compact(); lock(document); intro(); };
    all();
    let queued = false;
    new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; all(); }); })
      .observe(document.body, { childList: true, subtree: true });
    addEventListener('hashchange', () => setTimeout(all, 50));
  });
})();
