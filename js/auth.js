// ============================================================
//  auth.js  –  Authentication helpers (Google + Email/Password)
// ============================================================

/* ---------- Auth state watcher ---------- */
function onAuthReady(cb) {
  auth.onAuthStateChanged(cb);
}

/* ---------- Google Sign-In ---------- */
async function signInWithGoogle() {
  const provider = new firebase.auth.GoogleAuthProvider();
  try {
    const result = await auth.signInWithPopup(provider);
    await ensureUserDoc(result.user);
    return result.user;
  } catch (e) {
    throw e;
  }
}

/* ---------- Email / Password ---------- */
async function signUpEmail(name, email, mob, password) {
  const cred = await auth.createUserWithEmailAndPassword(email, password);
  await cred.user.updateProfile({ displayName: name });
  await ensureUserDoc(cred.user, { name, mob });
  await auth.currentUser.sendEmailVerification();
  return cred.user;
}

async function signInEmail(email, password) {
  const cred = await auth.signInWithEmailAndPassword(email, password);
  await ensureUserDoc(cred.user);
  return cred.user;
}

async function resetPassword(email) {
  await auth.sendPasswordResetEmail(email);
}

async function signOut() {
  await auth.signOut();
  window.location.href = '/index.html';
}

/* ---------- Ensure user doc exists ---------- */
async function ensureUserDoc(user, extra = {}) {
  const ref = db.collection('customers').doc(user.uid);
  const snap = await ref.get();
  if (!snap.exists) {
    await ref.set({
      id:           user.uid,
      name:         extra.name || user.displayName || '',
      email:        user.email,
      mob:          extra.mob  || '',
      creditLimit:  DEFAULT_CREDIT_LIMIT,
      creditUsed:   0,
      createdAt:    firebase.firestore.FieldValue.serverTimestamp()
    });
  }
}

/* ---------- Role check ---------- */
function isAdmin(user) {
  return user && user.email === ADMIN_EMAIL;
}

/* ---------- Guard pages ---------- */
function requireAuth(redirectTo = '/index.html') {
  onAuthReady(user => {
    if (!user) window.location.href = redirectTo;
  });
}
function requireAdmin(redirectTo = '/index.html') {
  onAuthReady(user => {
    if (!user || !isAdmin(user)) window.location.href = redirectTo;
  });
}