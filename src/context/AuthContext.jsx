import { createContext, useContext, useEffect, useState } from "react";
import { auth, db } from "../firebase";
// 1. ADD 'signOut' TO IMPORTS
import { onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile, sendEmailVerification, signOut } from "firebase/auth";
import { doc, getDoc, setDoc, collection, query, where, getDocs } from "firebase/firestore";

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState("loading");
  const [status, setStatus] = useState("active");
  const [userData, setUserData] = useState(null);

  const findAgentByCode = async (code) => {
    if (!code) return null;
    const q = query(collection(db, "users"), where("referralCode", "==", code));
    const snap = await getDocs(q);
    if (!snap.empty) return snap.docs[0].id;
    return null;
  };

  const ensureUserDoc = async (u, name, providerType, referralCodeInput) => {
    const ref = doc(db, "users", u.uid);
    const snap = await getDoc(ref);
    
    if (!snap.exists()) {
      let assignedAgentId = null;
      if (referralCodeInput) {
        assignedAgentId = await findAgentByCode(referralCodeInput);
      }

      const initialStatus = providerType === 'password' ? 'pending' : 'active';
      const isGoogleNew = providerType === 'google.com';

      const newProfile = {
        email: u.email,
        name: name || u.displayName || "New User",
        role: "customer",
        accountStatus: initialStatus,
        wallet_balance: 0,
        agentId: assignedAgentId,
        referralPending: isGoogleNew,
        createdAt: new Date()
      };

      await setDoc(ref, newProfile);
      return { role: "customer", status: initialStatus, data: newProfile };
    }
    return { role: snap.data().role, status: snap.data().accountStatus || 'active', data: snap.data() };
  };

  const signup = async (email, pass, name, referralCode) => {
    const res = await createUserWithEmailAndPassword(auth, email, pass);
    await updateProfile(res.user, { displayName: name });
    await ensureUserDoc(res.user, name, 'password', referralCode);
    await sendEmailVerification(res.user);
  };

  const login = (email, pass) => signInWithEmailAndPassword(auth, email, pass);

  // 2. ADD THE LOGOUT FUNCTION HERE
  const logout = () => {
    return signOut(auth);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (u) {
        setUser(u);
        const providerId = u.providerData[0]?.providerId; 
        const res = await ensureUserDoc(u, null, providerId, null);
        setRole(res.role);
        setStatus(res.status);
        setUserData(res.data);
      } else {
        setUser(null);
        setRole("guest");
        setStatus("active");
        setUserData(null);
      }
    });
    return unsub;
  }, []);

  return (
    // 3. EXPORT 'logout' IN THE VALUE OBJECT
    <AuthContext.Provider value={{ user, role, status, userData, signup, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);