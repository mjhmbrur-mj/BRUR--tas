import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  linkWithRedirect,
  onAuthStateChanged,
  signInAnonymously,
  signInWithRedirect,
  signInWithPopup,
  signOut
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import { deleteDoc, doc, getDoc, getFirestore, setDoc, updateDoc } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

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
const studentRedirectKey = 'brurStudentGoogleRedirectMode';
const studentDraftKey = 'brurStudentRegistrationDraft';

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
  async saveStudentInfo(info) {
    let user = auth.currentUser;
    if (user && !user.isAnonymous) {
      throw new Error('Sign out of the current account before starting student registration.');
    }
    if (!user) user = (await signInAnonymously(auth)).user;
    const ref = doc(db, 'students info', user.uid);
    const existing = await getDoc(ref);
    const now = Date.now();
    await setDoc(ref, {
      ...info,
      status: 'pending_google',
      createdAt: existing.exists() ? existing.data().createdAt : now,
      updatedAt: now
    });
    sessionStorage.removeItem(studentDraftKey);
    return user.uid;
  },
  async getStudentInfo(uid) {
    const snapshot = await getDoc(doc(db, 'students info', uid));
    return snapshot.exists() ? snapshot.data() : null;
  },
  async completeStudentInfo(uid, email) {
    await updateDoc(doc(db, 'students info', uid), {
      status: 'registered',
      email,
      firebaseUid: uid,
      linkedAt: Date.now()
    });
  },
  async saveRegisteredStudentInfo(info, email) {
    const user = auth.currentUser;
    if (!user || user.isAnonymous || user.email?.trim().toLowerCase() !== email) {
      throw new Error('Sign in with the Google account used for this registration.');
    }
    const ref = doc(db, 'students info', user.uid);
    const existing = await getDoc(ref);
    if (existing.exists()) return existing.data();
    const now = Date.now();
    const registeredInfo = {
      ...info,
      status: 'registered',
      email,
      firebaseUid: user.uid,
      createdAt: info.createdAt || now,
      updatedAt: now,
      linkedAt: now
    };
    await setDoc(ref, registeredInfo);
    return registeredInfo;
  },
  async discardPendingStudentInfo(uid) {
    const ref = doc(db, 'students info', uid);
    const snapshot = await getDoc(ref);
    if (snapshot.exists() && snapshot.data().status === 'pending_google') {
      const { fullName, departmentId, studentId, year, semester, session, createdAt } = snapshot.data();
      sessionStorage.setItem(studentDraftKey, JSON.stringify({
        fullName, departmentId, studentId, year, semester, session, createdAt
      }));
      await deleteDoc(ref);
    }
  },
  getStudentInfoDraft() {
    const draft = sessionStorage.getItem(studentDraftKey);
    return draft ? JSON.parse(draft) : null;
  },
  clearStudentInfoDraft() {
    sessionStorage.removeItem(studentDraftKey);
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
    const user = auth.currentUser;
    if (!user?.isAnonymous) {
      throw new Error('Submit your student information before continuing with Google.');
    }
    sessionStorage.setItem(studentRedirectKey, 'link');
    try {
      await linkWithRedirect(user, googleProvider);
    } catch (error) {
      sessionStorage.removeItem(studentRedirectKey);
      throw error;
    }
  },
  async signInExistingStudentWithGoogleRedirect() {
    const user = auth.currentUser;
    if (user?.isAnonymous) {
      await window.brurFirestoreApi.discardPendingStudentInfo(user.uid);
    }
    if (user) await signOut(auth);
    sessionStorage.setItem(studentRedirectKey, 'existing');
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (error) {
      sessionStorage.removeItem(studentRedirectKey);
      throw error;
    }
  },
  hasPendingStudentRedirect() {
    return Boolean(sessionStorage.getItem(studentRedirectKey));
  },
  getPendingStudentRedirectMode() {
    return sessionStorage.getItem(studentRedirectKey);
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
