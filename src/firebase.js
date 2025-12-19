import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDXLLNMAncrDy_c4WlWSYF26SVC9AxS4Nk",
  authDomain: "fincore-c3ef0.firebaseapp.com",
  projectId: "fincore-c3ef0",
  storageBucket: "fincore-c3ef0.firebasestorage.app",
  messagingSenderId: "894430094800",
  appId: "1:894430094800:web:bebd9f00b92168302205d5"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);