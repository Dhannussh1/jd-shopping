// ============================================================
//  db-service.js  –  All Firestore / REST data operations
//  Uses Axios for REST calls; Firestore SDK for realtime ops
// ============================================================

/* ================================================================
   CATEGORIES
================================================================ */
const categoryService = {
  async getAll() {
    const snap = await db.collection('categories').orderBy('name').get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },
  async create(data) {
    return db.collection('categories').add({ ...data, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
  },
  async update(id, data) {
    return db.collection('categories').doc(id).update(data);
  },
  async delete(id) {
    return db.collection('categories').doc(id).delete();
  }
};

/* ================================================================
   PRODUCTS  (soft-delete via active flag)
================================================================ */
const productService = {
  async getAll(includeInactive = false) {
    let q = db.collection('products');
    if (!includeInactive) q = q.where('active', '==', true);
    const snap = await q.orderBy('title').get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },
  async getByCategory(catId) {
    const snap = await db.collection('products')
      .where('catId', '==', catId)
      .where('active', '==', true)
      .get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },
  async getById(id) {
    const doc = await db.collection('products').doc(id).get();
    return doc.exists ? { id: doc.id, ...doc.data() } : null;
  },
  async create(data) {
    return db.collection('products').add({
      ...data,
      active: true,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
  },
  async update(id, data) {
    return db.collection('products').doc(id).update({ ...data, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
  },
  async toggleActive(id, active) {
    return db.collection('products').doc(id).update({ active });
  },
  async delete(id) {
    // Hard delete – ONLY from admin inventory; order-line snapshots are preserved
    return db.collection('products').doc(id).delete();
  },
  async search(term) {
    // Client-side search (Firestore has no full-text); load all active products
    const all = await this.getAll();
    const t   = term.toLowerCase();
    return all.filter(p =>
      p.title.toLowerCase().includes(t) ||
      (p.description || '').toLowerCase().includes(t)
    );
  }
};

/* ================================================================
   CUSTOMERS
================================================================ */
const customerService = {
  async getAll() {
    const snap = await db.collection('customers').orderBy('name').get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },
  async getById(uid) {
    const doc = await db.collection('customers').doc(uid).get();
    return doc.exists ? { id: doc.id, ...doc.data() } : null;
  },
  async update(uid, data) {
    return db.collection('customers').doc(uid).update(data);
  },
  async updateCreditLimit(uid, limit) {
    return db.collection('customers').doc(uid).update({ creditLimit: limit });
  }
};

/* ================================================================
   CART  (stored in Firestore per user – survives refresh)
================================================================ */
const cartService = {
  _ref(uid) { return db.collection('carts').doc(uid); },

  async get(uid) {
    const doc = await this._ref(uid).get();
    return doc.exists ? doc.data().items || [] : [];
  },

  async add(uid, product, qty = 1) {
    const items = await this.get(uid);
    const idx   = items.findIndex(i => i.productId === product.id);
    if (idx >= 0) {
      items[idx].qty += qty;
    } else {
      items.push({
        productId:   product.id,
        title:       product.title,
        price:       product.price,
        imageUrl:    product.imageUrl || '',
        qty
      });
    }
    return this._ref(uid).set({ items, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
  },

  async updateQty(uid, productId, qty) {
    const items = await this.get(uid);
    const idx   = items.findIndex(i => i.productId === productId);
    if (idx >= 0) {
      if (qty <= 0) items.splice(idx, 1);
      else          items[idx].qty = qty;
    }
    return this._ref(uid).set({ items, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
  },

  async remove(uid, productId) {
    const items = (await this.get(uid)).filter(i => i.productId !== productId);
    return this._ref(uid).set({ items });
  },

  async clear(uid) {
    return this._ref(uid).set({ items: [] });
  },

  total(items) {
    return items.reduce((s, i) => s + i.price * i.qty, 0);
  }
};

/* ================================================================
   ORDERS / BILLS
================================================================ */
const orderService = {
  async place(uid, customer, items, paymentMethod) {
    const total     = cartService.total(items);
    const orderId   = 'ORD-' + Date.now();
    const orderData = {
      orderId,
      uid,
      customerName:  customer.name,
      customerEmail: customer.email,
      customerMob:   customer.mob || '',
      items:         items.map(i => ({ ...i })),   // snapshot – product safe-to-delete
      total,
      paymentMethod,  // 'cash' | 'credit'
      status:         'completed',
      placedAt:       firebase.firestore.FieldValue.serverTimestamp()
    };

    const batch = db.batch();

    // 1. Save order
    const orderRef = db.collection('orders').doc(orderId);
    batch.set(orderRef, orderData);

    // 2. Deduct stock
    items.forEach(item => {
      const pRef = db.collection('products').doc(item.productId);
      batch.update(pRef, { qty: firebase.firestore.FieldValue.increment(-item.qty) });
    });

    // 3. Credit used
    if (paymentMethod === 'credit') {
      const cRef = db.collection('customers').doc(uid);
      batch.update(cRef, { creditUsed: firebase.firestore.FieldValue.increment(total) });
    }

    await batch.commit();

    // 4. Clear cart
    await cartService.clear(uid);

    return orderData;
  },

  async getByUser(uid) {
    const snap = await db.collection('orders')
      .where('uid', '==', uid)
      .orderBy('placedAt', 'desc')
      .get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  async getAll() {
    const snap = await db.collection('orders').orderBy('placedAt', 'desc').get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  async getByDateRange(from, to) {
    const snap = await db.collection('orders')
      .where('placedAt', '>=', from)
      .where('placedAt', '<=', to)
      .orderBy('placedAt', 'desc')
      .get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  }
};

/* ================================================================
   BILL PDF generation helper (uses browser print)
================================================================ */
function generateBillHTML(order) {
  const rows = order.items.map(i => `
    <tr>
      <td>${i.title}</td>
      <td style="text-align:center">${i.qty}</td>
      <td style="text-align:right">₹${i.price.toFixed(2)}</td>
      <td style="text-align:right">₹${(i.price * i.qty).toFixed(2)}</td>
    </tr>`).join('');

  return `
  <!DOCTYPE html><html><head>
  <style>
    body{font-family:Arial,sans-serif;padding:40px;color:#333}
    h1{color:#e63946;text-align:center;margin-bottom:4px}
    .sub{text-align:center;color:#666;margin-bottom:24px}
    table{width:100%;border-collapse:collapse;margin-top:16px}
    th{background:#e63946;color:#fff;padding:8px 12px;text-align:left}
    td{padding:8px 12px;border-bottom:1px solid #eee}
    .total{font-size:1.2em;font-weight:bold;text-align:right;padding:12px 0}
    .meta{display:flex;justify-content:space-between;margin-bottom:8px;font-size:.9em}
  </style></head><body>
  <h1>🛍 JD Shopping</h1>
  <div class="sub">Your Premium Shopping Destination</div>
  <div class="meta"><span><b>Order ID:</b> ${order.orderId}</span><span><b>Date:</b> ${order.placedAt?.toDate ? order.placedAt.toDate().toLocaleString() : new Date().toLocaleString()}</span></div>
  <div class="meta"><span><b>Customer:</b> ${order.customerName}</span><span><b>Email:</b> ${order.customerEmail}</span></div>
  <div class="meta"><span><b>Payment:</b> ${order.paymentMethod === 'credit' ? 'Credit' : 'Cash'}</span><span><b>Status:</b> ${order.status}</span></div>
  <table><thead><tr><th>Item</th><th style="text-align:center">Qty</th><th style="text-align:right">Price</th><th style="text-align:right">Subtotal</th></tr></thead>
  <tbody>${rows}</tbody></table>
  <div class="total">Total: ₹${order.total.toFixed(2)}</div>
  <p style="text-align:center;color:#999;font-size:.85em;margin-top:40px">Thank you for shopping with JD Shopping!</p>
  </body></html>`;
}

function printBill(order) {
  const w = window.open('', '_blank');
  w.document.write(generateBillHTML(order));
  w.document.close();
  w.print();
}