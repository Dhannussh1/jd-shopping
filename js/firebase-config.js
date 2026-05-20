// ============================================================
//  firebase-config.js  –  JD Shopping
//  Replace the firebaseConfig object with YOUR project values
//  from Firebase Console → Project Settings → General → SDK
// ============================================================

const firebaseConfig = {
  apiKey: "AIzaSyCiigmRutxyo-KREgRZRrDJSUBBC1NamME",
  authDomain: "jd-shopping-adf60.firebaseapp.com",
  projectId: "jd-shopping-adf60",
  storageBucket: "jd-shopping-adf60.firebasestorage.app",
  messagingSenderId: "517101611579",
  appId: "1:517101611579:web:cc6680808cf69d00670a1e",
  measurementId: "G-46NH2ZTJ56"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);

const auth = getAuth(app);
const db   = getFirestore(app);

// Firestore persistence (offline support)
db.enablePersistence().catch(err => {
  if (err.code === 'failed-precondition') console.warn('Multi-tab persistence unavailable');
  else if (err.code === 'unimplemented')  console.warn('Browser does not support persistence');
});

// Admin email – only this email gets admin privileges
const ADMIN_EMAIL = "dhannusshr@gmail.com";

// Default credit limit for new customers
const DEFAULT_CREDIT_LIMIT = 1000;

// Axios base – we use Axios for all REST calls; Firestore SDK for real-time
// Firebase REST base (used when we need raw REST, e.g. batch exports)
const FB_REST_BASE = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents`;

// Helper: get current id-token for authenticated REST calls
async function getIdToken() {
  const user = auth.currentUser;
  if (!user) return null;
  return user.getIdToken();
}