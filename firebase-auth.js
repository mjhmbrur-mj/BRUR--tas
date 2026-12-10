import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import { doc, getDoc, getFirestore, setDoc, updateDoc } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyB1x3geaHCYU6IAfeK0ik7rCCkSPPWhWXU',
  authDomain: 'brur-tas.firebaseapp.com',
  databaseURL: 'https://brur-tas-default-rtdb.firebaseio.com',
  projectId: 'brur-tas',
  storageBucket: 'brur-tas.firebasestorage.app',
  messagingSenderId: '978901929001',
  appId: '1:978901929001:web:987979794b08eeff0d6038',
  measurementId: 'G-SNV37EH775'
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

let resolveInitialAuth;
const initialAuth = new Promise(resolve => { resolveInitialAuth = resolve; });
let initialAuthResolved = false;
onAuthStateChanged(auth, user => {
  if (!initialAuthResolved) {
    initialAuthResolved = true;
    resolveInitialAuth(user);
  }
});

window.brurFirestore = db;
window.brurFirestoreApi = {
  async getProfile(uid) {
    const snapshot = await getDoc(doc(db, 'profiles', uid));
    return snapshot.exists() ? snapshot.data() : null;
  },
  async createProfile(profile) {
    await setDoc(doc(db, 'profiles', profile.firebaseUid), profile);
  },
  async updateProfile(uid, changes) {
    await updateDoc(doc(db, 'profiles', uid), changes);
  }
};

window.brurFirebaseAuth = {
  async signInWithGoogle() {
    const result = await signInWithPopup(auth, googleProvider);
    if (!result.user.email) {
      throw new Error('Google did not provide an email address for this account.');
    }

    return {
      email: result.user.email.trim().toLowerCase(),
      uid: result.user.uid,
      emailVerified: result.user.emailVerified
    };
  },
  async getCurrentIdentity() {
    await initialAuth;
    const user = auth.currentUser;
    if (!user?.email) return null;
    return {
      email: user.email.trim().toLowerCase(),
      uid: user.uid,
      emailVerified: user.emailVerified
    };
  },
  signOut() {
    return signOut(auth);
  }
};
