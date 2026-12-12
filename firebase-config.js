import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

export const firebaseConfig = {
  apiKey: "AIzaSyDaXANQu2OAki7Sb8Ado2FlV5lrqAzA1r4",
  authDomain: "secret-santa-by-sk.firebaseapp.com",
  projectId: "secret-santa-by-sk",
  storageBucket: "secret-santa-by-sk.firebasestorage.app",
  messagingSenderId: "635051170499",
  appId: "1:635051170499:web:372697924fb1e12be8a076"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
