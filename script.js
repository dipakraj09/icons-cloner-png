/* === JS Block 1 === */
const ICON_DEFS = [
  { label:'icon16',  size:16  },
  { label:'icon48',  size:48  },
  { label:'icon128', size:128 },
  { label:'icon32',  size:32  },
];

const dropZone    = document.getElementById('dropZone');
const fileInput   = document.getElementById('fileInput');
const addFileInput= document.getElementById('addFileInput');
const uploadBtn   = document.getElementById('uploadBtn');
const tabsSection = document.getElementById('tabsSection');
const tabBar      = document.getElementById('tabBar');
const tabPanels   = document.getElementById('tabPanels');
const addTabBtn   = document.getElementById('addTabBtn');

let images = [];
let viewMode = {}; // id -> 'grid'|'list'
let selected = {}; // id -> Set of indices

// ── FIX: Upload button directly triggers file input ──────
uploadBtn.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', e => { handleFiles([...e.target.files]); fileInput.value=''; });

// Add more
addTabBtn.addEventListener('click', () => addFileInput.click());
addFileInput.addEventListener('change', e => { handleFiles([...e.target.files]); addFileInput.value=''; });

// Drag & Drop
dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('drag-over'); });
dropZone.addEventListener('dragleave', e => { if (!dropZone.contains(e.relatedTarget)) dropZone.classList.remove('drag-over'); });
dropZone.addEventListener('drop', e => {
  e.preventDefault(); dropZone.classList.remove('drag-over');
  handleFiles([...e.dataTransfer.files].filter(f => f.type.startsWith('image/')));
});

// Feature 1: Paste image from clipboard
document.getElementById('pasteBtn').addEventListener('click', async () => {
  try {
    const items = await navigator.clipboard.read();
    for (const item of items) {
      for (const type of item.types) {
        if (type.startsWith('image/')) {
          const blob = await item.getType(type);
          const file = new File([blob], 'pasted_image.png', { type });
          handleFiles([file]);
          return;
        }
      }
    }
    showToast('No image found in clipboard', 'warn');
  } catch { showToast('Paste: Ctrl+V on page works too', 'warn'); }
});

// Ctrl+V paste anywhere
document.addEventListener('paste', e => {
  const items = [...e.clipboardData.items];
  const imgItem = items.find(i => i.type.startsWith('image/'));
  if (imgItem) {
    const file = imgItem.getAsFile();
    handleFiles([file]);
    e.preventDefault();
  }
});

// ── Handle Files ─────────────────────────────────────────
function handleFiles(files) {
  if (!files.length) return;
  let count = 0;
  files.forEach(file => {
    const reader = new FileReader();
    reader.onload = ev => {
      addImage(file.name, ev.target.result);
      count++;
      if (count === files.length) {
        dropZone.style.display = 'none';
        tabsSection.style.display = 'block';
      }
    };
    reader.readAsDataURL(file);
  });
}

function addImage(fileName, dataURL) {
  const id  = 'i' + Date.now() + Math.random().toString(36).slice(2,5);
  const ext = fileName.match(/\.[^.]+$/)?.[0] || '.png';
  const clones = ICON_DEFS.map(d => ({
    label:   d.label,
    name:    d.label + ext,
    pngName: d.label + '.png',
    size:    d.size,
    dataURL,
    customName: null
  }));
  images.push({ id, fileName, dataURL, clones });
  viewMode[id] = 'grid';
  selected[id]  = new Set();
  buildTab(id, fileName, dataURL);
  buildPanel(id);
  activateTab(id);
}

// ── Tab ──────────────────────────────────────────────────
function buildTab(id, fileName, dataURL) {
  const short = fileName.length > 14 ? fileName.slice(0,12)+'…' : fileName;
  const btn = document.createElement('button');
  btn.className = 'tab-btn';
  btn.dataset.id = id;
  btn.innerHTML = `<img class="tab-thumb" src="${dataURL}" alt=""><span>${short}</span><button class="close-tab" data-close="${id}">✕</button>`;
  btn.addEventListener('click', e => {
    const cl = e.target.closest('[data-close]');
    if (cl) { removeTab(cl.dataset.close); return; }
    activateTab(id);
  });
  tabBar.insertBefore(btn, addTabBtn);
}

function activateTab(id) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.id === id));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === 'panel_'+id));
}

function removeTab(id) {
  images = images.filter(i => i.id !== id);
  delete viewMode[id]; delete selected[id];
  document.querySelector(`.tab-btn[data-id="${id}"]`)?.remove();
  document.getElementById('panel_'+id)?.remove();
  if (!images.length) {
    tabsSection.style.display = 'none';
    dropZone.style.display = 'block';
  } else activateTab(images[images.length-1].id);
}

function clearAll() {
  images=[]; viewMode={}; selected={};
  tabBar.querySelectorAll('.tab-btn').forEach(b=>b.remove());
  tabPanels.innerHTML='';
  tabsSection.style.display='none';
  dropZone.style.display='block';
  showToast('↺ Cleared');
}

// ── Build Panel ──────────────────────────────────────────
function buildPanel(id) {
  const img = images.find(i => i.id === id);
  if (!img) return;

  const panel = document.createElement('div');
  panel.className = 'tab-panel';
  panel.id = 'panel_' + id;

  // Feature 2: Image info bar
  const imgEl = new Image();
  imgEl.onload = () => {
    const info = panel.querySelector('.info-bar');
    if (info) {
      info.querySelector('.dim-val').textContent = `${imgEl.width} × ${imgEl.height}px`;
    }
  };
  imgEl.src = img.dataURL;
  const sizeKB = Math.round(img.dataURL.length * 0.75 / 1024);

  panel.innerHTML = `
    <div class="info-bar">
      <div class="info-item"><div class="info-label">File</div><div class="info-val">${img.fileName}</div></div>
      <div class="info-item"><div class="info-label">Dimensions</div><div class="info-val dim-val">Loading…</div></div>
      <div class="info-item"><div class="info-label">Est. Size</div><div class="info-val">~${sizeKB} KB</div></div>
      <div class="info-item"><div class="info-label">Clones</div><div class="info-val">4 icons</div></div>
    </div>

    <div class="progress-wrap" id="prog_${id}"><div class="progress-bar" id="progbar_${id}"></div></div>

    <div class="toolbar">
      <button class="tb-btn active-view" id="vgrid_${id}" onclick="setView('${id}','grid')">▦ Grid</button>
      <button class="tb-btn" id="vlist_${id}" onclick="setView('${id}','list')">☰ List</button>
      <div class="tb-sep"></div>
      <button class="tb-btn" onclick="selectAll('${id}')">☑ Select All</button>
      <button class="tb-btn" onclick="clearSel('${id}')">☐ Deselect</button>
      <div class="tb-sep"></div>
      <input class="search-box" id="search_${id}" placeholder="🔍 filter names…" oninput="filterCards('${id}')">
    </div>

    <div class="section-title" id="gtitle_${id}">Clone Grid</div>
    <div class="grid" id="grid_${id}"></div>

    <div class="section-title" id="ltitle_${id}" style="display:none">File List</div>
    <div class="list-view" id="list_${id}" style="display:none">
      <div class="list-header"><div>Preview</div><div>File Name</div><div>Size</div><div>Status</div><div>Download</div></div>
      <div id="listbody_${id}"></div>
    </div>

    <div class="action-bar">
      <button class="btn-action btn-dl-all" onclick="dlAll('${id}')">⬇ Download All</button>
      <button class="btn-action btn-dl-png" onclick="dlAllPNG('${id}')">🖼 All as PNG</button>
      <button class="btn-action btn-dl-zip" onclick="dlZIP('${id}')">📦 Download ZIP</button>
      <button class="btn-action btn-dl-sel" onclick="dlSelected('${id}')">✅ Download Selected</button>
      <button class="btn-action btn-rm" onclick="removeTab('${id}')">✕ Remove Tab</button>
    </div>
  `;

  tabPanels.appendChild(panel);
  renderCards(id);
}

// ── Render Cards ─────────────────────────────────────────
function renderCards(id) {
  const img = images.find(i => i.id === id);
  if (!img) return;
  const grid = document.getElementById('grid_'+id);
  const listbody = document.getElementById('listbody_'+id);
  const query = document.getElementById('search_'+id)?.value.toLowerCase() || '';

  grid.innerHTML = '';
  listbody.innerHTML = '';

  img.clones.forEach((c, ci) => {
    const displayName = c.customName || c.name;
    if (query && !displayName.toLowerCase().includes(query)) return;
    const isSel = selected[id]?.has(ci);

    // Grid card
    const card = document.createElement('div');
    card.className = 'image-card' + (isSel ? ' selected' : '');
    card.id = `card_${id}_${ci}`;
    card.innerHTML = `
      <div class="card-select" onclick="toggleSelect('${id}',${ci})">${isSel?'✓':''}</div>
      <div class="card-img-wrap" onclick="openModal('${c.dataURL}','${displayName}')">
        <img src="${c.dataURL}" alt="${displayName}">
        <div class="card-badge">${c.size}×${c.size}</div>
      </div>
      <div class="card-body">
        <div class="card-name-row">
          <div class="card-name" id="cn_${id}_${ci}">📄 <span>${displayName}</span></div>
          <button class="rename-btn" title="Rename" onclick="startRename('${id}',${ci})">✏️</button>
        </div>
        <div class="card-actions">
          <button class="btn-dl" onclick="dlClone('${id}',${ci})">⬇ Download</button>
          <button class="btn-copy-img" title="Copy image" onclick="copyImg('${id}',${ci})">📋</button>
        </div>
      </div>
    `;
    grid.appendChild(card);

    // List row
    const row = document.createElement('div');
    row.className = 'list-row';
    row.innerHTML = `
      <img class="list-thumb" src="${c.dataURL}" alt="" onclick="openModal('${c.dataURL}','${displayName}')" style="cursor:zoom-in">
      <div class="list-name">${displayName}</div>
      <div class="list-size">${c.size}×${c.size}px</div>
      <div class="list-status"><span class="status-dot"></span>Ready</div>
      <button class="list-dl-btn" onclick="dlClone('${id}',${ci})">⬇ Download</button>
    `;
    listbody.appendChild(row);
  });
}

// Feature 3: View toggle grid/list
function setView(id, mode) {
  viewMode[id] = mode;
  document.getElementById('grid_'+id).style.display     = mode==='grid' ? '' : 'none';
  document.getElementById('gtitle_'+id).style.display   = mode==='grid' ? '' : 'none';
  document.getElementById('list_'+id).style.display     = mode==='list' ? '' : 'none';
  document.getElementById('ltitle_'+id).style.display   = mode==='list' ? '' : 'none';
  document.getElementById('vgrid_'+id).classList.toggle('active-view', mode==='grid');
  document.getElementById('vlist_'+id).classList.toggle('active-view', mode==='list');
}

// Feature 4: Search/filter
function filterCards(id) { renderCards(id); }

// Feature 5: Select / Download Selected
function toggleSelect(id, ci) {
  const s = selected[id];
  s.has(ci) ? s.delete(ci) : s.add(ci);
  renderCards(id);
}
function selectAll(id) {
  const img = images.find(i => i.id === id);
  if (!img) return;
  img.clones.forEach((_,ci) => selected[id].add(ci));
  renderCards(id);
}
function clearSel(id) { selected[id] = new Set(); renderCards(id); }

function dlSelected(id) {
  const img = images.find(i => i.id === id);
  if (!img || !selected[id].size) { showToast('No cards selected', 'warn'); return; }
  [...selected[id]].forEach((ci,i) => {
    const c = img.clones[ci];
    setTimeout(() => trigDL(c.dataURL, c.customName||c.name), i*280);
  });
  showToast(`⬇ Downloading ${selected[id].size} selected…`);
}

// Feature 6: Rename clone
function startRename(id, ci) {
  const img = images.find(i => i.id === id);
  if (!img) return;
  const c = img.clones[ci];
  const nameDiv = document.getElementById(`cn_${id}_${ci}`);
  const currentName = c.customName || c.name;
  nameDiv.innerHTML = `<input class="rename-input" id="ri_${id}_${ci}" value="${currentName}" onkeydown="commitRename(event,'${id}',${ci})" onblur="commitRename(null,'${id}',${ci})">`;
  document.getElementById(`ri_${id}_${ci}`).focus();
}

function commitRename(e, id, ci) {
  if (e && e.key === 'Escape') { renderCards(id); return; }
  if (e && e.key !== 'Enter') return;
  const input = document.getElementById(`ri_${id}_${ci}`);
  if (!input) return;
  const img = images.find(i => i.id === id);
  if (img) img.clones[ci].customName = input.value.trim() || img.clones[ci].name;
  renderCards(id);
  showToast('✏️ Renamed!');
}

// Feature 7: Copy image to clipboard
async function copyImg(id, ci) {
  const img = images.find(i => i.id === id);
  if (!img) return;
  try {
    const c = img.clones[ci];
    const blob = await fetch(c.dataURL).then(r => r.blob());
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    showToast('📋 Image copied to clipboard!');
  } catch { showToast('Copy failed (browser limitation)', 'warn'); }
}

// ── Zoom Modal ─────────────────────────────────────────
function openModal(src, name) {
  document.getElementById('modalImg').src = src;
  document.getElementById('modalName').textContent = name;
  document.getElementById('zoomModal').classList.add('show');
}
function closeModal() { document.getElementById('zoomModal').classList.remove('show'); }
document.getElementById('zoomModal').addEventListener('click', e => { if (e.target.id==='zoomModal') closeModal(); });
document.addEventListener('keydown', e => { if (e.key==='Escape') closeModal(); });

// ── Downloads ───────────────────────────────────────────
function getImg(id) { return images.find(i => i.id === id); }

function dlClone(id, ci) {
  const c = getImg(id)?.clones[ci];
  if (!c) return;
  trigDL(c.dataURL, c.customName || c.name);
  showToast(`✔ ${c.customName || c.name}`);
}

function dlAll(id) {
  const img = getImg(id);
  if (!img) return;
  showProgress(id);
  img.clones.forEach((c, i) => setTimeout(() => {
    trigDL(c.dataURL, c.customName || c.name);
    updateProgress(id, (i+1)/img.clones.length*100);
    if (i === img.clones.length-1) hideProgress(id);
  }, i*280));
  showToast('⬇ Downloading all 4 clones…');
}

function dlAllPNG(id) {
  const img = getImg(id);
  if (!img) return;
  img.clones.forEach((c,i) => setTimeout(() => toPNG(c.dataURL, png => trigDL(png, c.pngName)), i*320));
  showToast('🖼 Downloading as PNG…');
}

async function dlZIP(id) {
  const img = getImg(id);
  if (!img) return;
  const zip = new JSZip();
  const folder = zip.folder(img.fileName.replace(/\.[^.]+$/,''));
  const used = {};
  showProgress(id);
  await Promise.all(img.clones.map((c,i) => new Promise(res => toPNG(c.dataURL, png => {
    let name = c.pngName;
    used[name] = (used[name]||0)+1;
    if (used[name]>1) name = name.replace('.png',`_${used[name]}.png`);
    folder.file(name, png.split(',')[1], { base64:true });
    updateProgress(id, (i+1)/img.clones.length*80);
    res();
  }))));
  zip.generateAsync({type:'blob'}).then(blob => {
    updateProgress(id,100);
    setTimeout(() => hideProgress(id), 600);
    trigDL(URL.createObjectURL(blob), img.fileName.replace(/\.[^.]+$/,'')+'_icons.zip');
    showToast('📦 ZIP downloaded!');
  });
}

// Progress helpers
function showProgress(id) { const w=document.getElementById('prog_'+id); if(w){w.style.display='block'; updateProgress(id,0);} }
function updateProgress(id,pct) { const b=document.getElementById('progbar_'+id); if(b) b.style.width=pct+'%'; }
function hideProgress(id) { setTimeout(() => { const w=document.getElementById('prog_'+id); if(w) w.style.display='none'; },800); }

function toPNG(dataURL, cb) {
  const i=new Image(); i.onload=()=>{ const c=document.createElement('canvas'); c.width=i.width; c.height=i.height; c.getContext('2d').drawImage(i,0,0); cb(c.toDataURL('image/png')); }; i.src=dataURL;
}
function trigDL(url, name) { const a=document.createElement('a'); a.href=url; a.download=name; a.click(); }

// Feature 8: Light / Dark theme
function toggleTheme() {
  const isLight = document.documentElement.getAttribute('data-theme')==='light';
  document.documentElement.setAttribute('data-theme', isLight?'dark':'light');
  document.getElementById('themeBtn').textContent = isLight ? '🌙' : '☀️';
}

// Toast
function showToast(msg, type='') {
  const t=document.getElementById('toast');
  t.textContent=msg; t.className='toast '+(type==='warn'?'warn':'');
  t.classList.add('show');
  setTimeout(()=>t.classList.remove('show'),2700);
}