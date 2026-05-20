// ============================================================
//  ui-helpers.js  –  Reusable UI utilities
// ============================================================

/* ---------- Toast ---------- */
function showToast(msg, type = 'info', duration = 3500) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${icons[type] || 'ℹ️'}</span><span>${msg}</span>`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), duration);
}

/* ---------- Loader ---------- */
function showLoader(container) {
  if (typeof container === 'string') container = document.querySelector(container);
  container.innerHTML = '<div class="loader"><div class="spinner"></div></div>';
}

function emptyState(container, icon, title, subtitle = '') {
  if (typeof container === 'string') container = document.querySelector(container);
  container.innerHTML = `
    <div class="empty-state">
      <div class="icon">${icon}</div>
      <h3>${title}</h3>
      ${subtitle ? `<p>${subtitle}</p>` : ''}
    </div>`;
}

/* ---------- Confirm dialog ---------- */
function confirmDialog(msg) {
  return new Promise(resolve => {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay open';
    overlay.innerHTML = `
      <div class="modal" style="max-width:400px;text-align:center">
        <div style="font-size:48px;margin-bottom:12px">⚠️</div>
        <h3 style="margin-bottom:8px">Confirm</h3>
        <p style="color:var(--muted);margin-bottom:24px">${msg}</p>
        <div style="display:flex;gap:12px;justify-content:center">
          <button class="btn btn-outline" id="cfm-no">Cancel</button>
          <button class="btn btn-danger" id="cfm-yes">Yes, Delete</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    overlay.querySelector('#cfm-yes').onclick = () => { overlay.remove(); resolve(true); };
    overlay.querySelector('#cfm-no').onclick  = () => { overlay.remove(); resolve(false); };
  });
}

/* ---------- Pagination helper ---------- */
function paginate(arr, page, perPage) {
  const start = (page - 1) * perPage;
  return arr.slice(start, start + perPage);
}

function renderPagination(container, total, page, perPage, onChange) {
  const pages = Math.ceil(total / perPage);
  if (pages <= 1) { container.innerHTML = ''; return; }
  let html = `<button ${page <= 1 ? 'disabled' : ''} data-p="${page-1}">‹</button>`;
  for (let i = 1; i <= pages; i++) {
    html += `<button class="${i === page ? 'active' : ''}" data-p="${i}">${i}</button>`;
  }
  html += `<button ${page >= pages ? 'disabled' : ''} data-p="${page+1}">›</button>`;
  container.innerHTML = html;
  container.querySelectorAll('button:not(:disabled)').forEach(btn => {
    btn.onclick = () => onChange(+btn.dataset.p);
  });
}

/* ---------- Format helpers ---------- */
function rupee(n) { return '₹' + (+n).toFixed(2); }
function fmtDate(ts) {
  if (!ts) return '—';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' });
}
function fmtDateTime(ts) {
  if (!ts) return '—';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleString('en-IN');
}

/* ---------- Modal open/close ---------- */
function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('open');
}
function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('open');
}

/* ---------- Cart badge counter ---------- */
function updateCartBadge(count) {
  const badges = document.querySelectorAll('.cart-count');
  badges.forEach(b => { b.textContent = count; });
}

/* ---------- initCartBadge for any page ---------- */
async function initCartBadge(uid) {
  if (!uid) return;
  const items = await cartService.get(uid);
  updateCartBadge(items.reduce((s,i) => s + i.qty, 0));
}