import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithRedirect,
  signInWithPopup,
  signOut
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import { doc, getDoc, getFirestore, setDoc, updateDoc } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyCOQlNsPpX7gEDqI3gNmq4olVSQGPPvh3o',
  authDomain: 'brur-ats.firebaseapp.com',
  projectId: 'brur-ats',
  storageBucket: 'brur-ats.firebasestorage.app',
  messagingSenderId: '944170205568',
  appId: '1:944170205568:web:5a1296689915d42b380165',
  measurementId: 'G-SGGR4CXT1B'
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
const studentRedirectKey = 'brurStudentGoogleRedirectPending';

function getIdentity(user) {
  if (!user?.email) {
    throw new Error('Google did not provide an email address for this account.');
  }
  return {
    email: user.email.trim().toLowerCase(),
    uid: user.uid,
    emailVerified: user.emailVerified
  };
}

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
    return getIdentity(result.user);
  },
  async signInStudentWithGoogleRedirect() {
    sessionStorage.setItem(studentRedirectKey, 'true');
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (error) {
      sessionStorage.removeItem(studentRedirectKey);
      throw error;
    }
  },
  hasPendingStudentRedirect() {
    return sessionStorage.getItem(studentRedirectKey) === 'true';
  },
  async consumeStudentRedirectIdentity() {
    if (!window.brurFirebaseAuth.hasPendingStudentRedirect()) return null;
    try {
      const result = await getRedirectResult(auth);
      if (result) return getIdentity(result.user);
      await initialAuth;
      return auth.currentUser ? getIdentity(auth.currentUser) : null;
    } finally {
      sessionStorage.removeItem(studentRedirectKey);
    }
  },
  async getCurrentIdentity() {
    await initialAuth;
    const user = auth.currentUser;
    if (!user?.email) return null;
    return getIdentity(user);
  },
  signOut() {
    return signOut(auth);
  }
};
