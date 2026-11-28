// Firebase (Google girişi + Firestore) — tarayıcı için tek dosya. Yeniden üretmek için:
//   npm i --no-save firebase@11 esbuild@0.24 && npx esbuild tools/fb-entry.js --bundle --format=esm --minify --target=es2020 --outfile=public/fb.js
export { initializeApp } from 'firebase/app';
export { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut, browserLocalPersistence, setPersistence, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, updateProfile, EmailAuthProvider, linkWithCredential, updatePassword } from 'firebase/auth';
export { getFirestore, doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
