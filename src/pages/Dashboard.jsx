import { useAuth } from "../context/AuthContext";
import AdminPanel from "./AdminPanel";
import Products from "./Products";
import MarketNews from "../components/MarketNews";
import { useEffect, useState } from "react";
import { db, auth } from "../firebase";
import { doc, getDoc, collection, query, where, getDocs, updateDoc } from "firebase/firestore";
import { signOut } from "firebase/auth";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { AreaChart, Area, Tooltip, ResponsiveContainer, XAxis, YAxis } from 'recharts'; // Added missing imports
import { TrendingUp, TrendingDown } from "lucide-react"; // Added missing icons

// --- PREMIUM STYLES CONFIG ---
const GOLD_GRADIENT = "linear-gradient(135deg, #d4af37 0%, #f3c677 50%, #d4af37 100%)";
const GLASS_BORDER = "1px solid rgba(212, 175, 55, 0.2)";
const GLASS_BLUR = "blur(12px)";

export default function Dashboard() {
  const { user, role, status, userData } = useAuth();
  const [wallet, setWallet] = useState(0);
  const [holdings, setHoldings] = useState([]);
  const [totalInvested, setTotalInvested] = useState(0);
  
  // Agent States
  const [myClients, setMyClients] = useState([]);
  const [agentPendingOrders, setAgentPendingOrders] = useState([]);
  const [viewingClient, setViewingClient] = useState(null);

  // Popup States
  const [showReferralPopup, setShowReferralPopup] = useState(false);
  const [inputCode, setInputCode] = useState("");
  
  const navigate = useNavigate();

  // --- LOGOUT FUNCTION ---
  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate("/"); 
    } catch (error) {
      console.error("Logout Error:", error);
    }
  };

  // --- AUTH CHECKS ---
  useEffect(() => { 
    if (role === 'guest' || (!user && role !== 'loading')) {
      navigate("/"); 
    }
  }, [role, user, navigate]);

  useEffect(() => {
    if (userData?.referralPending) setShowReferralPopup(true);
  }, [userData]);

  const submitReferral = async () => {
    if(!inputCode) return;
    const q = query(collection(db, "users"), where("referralCode", "==", inputCode));
    const snap = await getDocs(q);
    if (snap.empty) { alert("Invalid Code."); return; }
    const agentId = snap.docs[0].id;
    await updateDoc(doc(db, "users", user.uid), { agentId: agentId, referralPending: false });
    alert(`Mapped to Agent: ${snap.docs[0].data().name}`);
    window.location.reload();
  };

  const skipReferral = async () => {
    if(!confirm("Are you sure?")) return;
    await updateDoc(doc(db, "users", user.uid), { referralPending: false });
    setShowReferralPopup(false);
  };

  // --- DATA FETCHING ---
  useEffect(() => {
    if (role === 'agent' && user) {
      getDoc(doc(db, "users", user.uid)).then(d => setWallet(d.data()?.wallet_balance || 0));
      const fetchClients = async () => {
        const q = query(collection(db, "users"), where("agentId", "==", user.uid));
        const snap = await getDocs(q);
        setMyClients(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      };
      const fetchAgentOrders = async () => {
        const q = query(collection(db, "orders"), where("agentId", "==", user.uid), where("status", "==", "waiting_agent"));
        const snap = await getDocs(q);
        setAgentPendingOrders(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      };
      fetchClients();
      fetchAgentOrders();
    }
  }, [role, user]);

  useEffect(() => {
    if (role === 'customer' && user) fetchMyHoldings(user.uid);
  }, [role, user]);

  const fetchMyHoldings = async (uid) => {
    const q = query(collection(db, "orders"), where("userId", "==", uid), where("status", "==", "success"));
    const snap = await getDocs(q);
    const data = snap.docs.map(d => d.data());
    setHoldings(data);
    setTotalInvested(data.reduce((acc, curr) => acc + curr.amount, 0));
  };

  const authorizeClientOrder = async (orderId) => {
    if(!confirm("Authorize payment?")) return;
    await updateDoc(doc(db, "orders", orderId), { status: "waiting_admin" });
    setAgentPendingOrders(prev => prev.filter(o => o.id !== orderId));
  };

  const viewClientPortfolio = async (client) => {
    setViewingClient(client);
    await fetchMyHoldings(client.id);
  };

  // --- RENDER GUARDS ---
  if (role === 'loading') return <div className="loader"></div>;
  if (!user) return null; 
  if (user && !user.emailVerified) return <div className="center-screen"><h1 style={{color:'#ef4444'}}>EMAIL NOT VERIFIED</h1></div>;
  if (status === 'pending') return <div className="center-screen"><h1 style={{color:'#d4af37'}}>APPROVAL PENDING</h1></div>;
  if (role === 'admin') return <AdminPanel />;

  // --- SUB-COMPONENTS ---
  
  const Layout = ({ children }) => (
    <div style={{ 
      minHeight: '100vh', 
      background: '#050505', 
      color: '#fff', 
      fontFamily: 'Manrope',
      backgroundImage: 'radial-gradient(circle at 50% -10%, #1a1a00 0%, #000 40%)',
      paddingBottom: '50px',
      paddingTop: '20px'
    }}>
      <div className="p-4" style={{ maxWidth: '1600px', margin: '0 auto' }}>
        {children}
      </div>
    </div>
  );

  // ===========================================
  // AGENT DASHBOARD
  // ===========================================
  if (role === 'agent') return (
    <Layout>
      <div style={{ background: 'linear-gradient(135deg, rgba(20,20,20,0.9), rgba(0,0,0,0.9))', padding: '40px', borderRadius: '24px', border: GLASS_BORDER, marginBottom: '40px', backdropFilter: GLASS_BLUR }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1 style={{ fontSize: '2rem', margin: 0, color: '#fff', fontFamily: 'Cinzel' }}>AGENT PORTAL</h1>
            <p style={{ color: '#d4af37', margin: '5px 0 0 0', fontSize: '0.9rem', letterSpacing: '2px', opacity: 0.8 }}>ID: {userData?.referralCode || "---"}</p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <p style={{ color: '#888', fontSize: '0.8rem', margin: 0, textTransform: 'uppercase', letterSpacing: '1px' }}>Total Earnings</p>
            <h1 style={{ fontSize: '3rem', margin: 0, background: GOLD_GRADIENT, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              ₹{wallet.toLocaleString()}
            </h1>
          </div>
        </div>
      </div>

      <h3 style={{ color: '#fff', fontSize: '1.2rem', fontFamily: 'Cinzel', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
        <span style={{ width: '8px', height: '8px', background: '#d4af37', borderRadius: '50%' }}></span> PENDING APPROVALS
      </h3>

      {agentPendingOrders.length === 0 ? <p style={{ color: '#555', fontStyle: 'italic', paddingLeft: '20px' }}>No pending actions.</p> : (
        <div className="grid">
          {agentPendingOrders.map(o => (
            <div key={o.id} className="card" style={{ background: 'rgba(20,20,20,0.6)', border: GLASS_BORDER, backdropFilter: GLASS_BLUR }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><small style={{ color: '#aaa' }}>{o.userName}</small> <small style={{ color: '#d4af37' }}>WAITING</small></div>
              <h3 style={{ fontSize: '1.2rem', margin: '15px 0' }}>{o.product}</h3>
              <h2 style={{ fontSize: '1.5rem', margin: '0 0 20px 0' }}>₹{o.amount}</h2>
              <button onClick={() => authorizeClientOrder(o.id)} className="btn-primary" style={{ width: '100%', borderRadius: '8px' }}>AUTHORIZE</button>
            </div>
          ))}
        </div>
      )}

      <h3 style={{ color: '#fff', fontSize: '1.2rem', fontFamily: 'Cinzel', margin: '40px 0 20px 0' }}>MY CLIENTS</h3>
      <div className="grid">
        {myClients.map(c => (
          <div key={c.id} className="card" style={{background:'#111', border:'1px solid #333'}}>
            <h3>{c.name}</h3>
            <p style={{color:'#666'}}>{c.email}</p>
            <button onClick={() => viewClientPortfolio(c)} className="btn-secondary">VIEW HOLDINGS</button>
          </div>
        ))}
      </div>
      
       <div style={{marginTop:'60px'}}>
        <h3 style={{color:'#fff', fontSize:'1rem', letterSpacing:'1px', borderBottom:'1px solid #333', paddingBottom:'10px', marginBottom:'20px'}}>MARKET INTELLIGENCE</h3>
        <MarketNews />
      </div>
    </Layout>
  );

  // ===========================================
  // CUSTOMER DASHBOARD
  // ===========================================
  return (
    <Layout>
      {/* REFERRAL MODAL */}
      <AnimatePresence>
      {showReferralPopup && (
        <motion.div className="detail-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ backdropFilter: 'blur(20px)' }}>
           <motion.div className="auth-container" initial={{ scale: 0.9 }} animate={{ scale: 1 }} style={{ border: GLASS_BORDER, background: '#000' }}>
             <h2 style={{ color: '#d4af37', fontFamily: 'Cinzel' }}>LINK AGENT</h2>
             <p style={{ color: '#888', marginBottom: '20px' }}>Enter your wealth manager's code.</p>
             <input placeholder="000000" value={inputCode} onChange={e=>setInputCode(e.target.value)} 
               style={{ textAlign: 'center', fontSize: '1.5rem', letterSpacing: '8px', background: '#111', border: '1px solid #333', color: '#d4af37', borderRadius: '8px', padding: '10px' }} maxLength={6} />
             <button onClick={submitReferral} className="btn-primary" style={{ marginTop: '20px' }}>CONFIRM</button>
             <button onClick={skipReferral} className="btn-secondary" style={{ marginTop: '10px' }}>SKIP</button>
           </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '40px' }}>
        
        {/* 1. WELCOME SECTION */}
        <div>
          <h1 style={{ fontSize: '3rem', margin: 0, color: '#fff', fontFamily: 'Manrope', fontWeight: '300' }}>
            Hello, <span style={{ fontWeight: '700', background: 'linear-gradient(to right, #fff, #888)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>{user.displayName?.split(" ")[0]}</span>
          </h1>
          {userData?.agentId && <p style={{ color: '#666', marginTop: '5px', fontSize: '0.9rem' }}>Managed by ID: <span style={{ color: '#d4af37' }}>{userData.agentId}</span></p>}
        </div>

        {/* 2. SUMMARY CARD */}
        <div style={{ 
          background: 'rgba(255, 255, 255, 0.03)', 
          border: '1px solid rgba(255, 255, 255, 0.08)', 
          borderRadius: '24px', padding: '40px', 
          display: 'flex', justifyContent: 'space-around', alignItems: 'center', 
          boxShadow: '0 20px 50px rgba(0,0,0,0.5)', backdropFilter: 'blur(10px)',
          position: 'relative', overflow: 'hidden'
        }}>
          <div style={{ position: 'absolute', top: '-50%', left: '20%', width: '200px', height: '200px', background: '#d4af37', opacity: '0.05', filter: 'blur(80px)' }}></div>

          <div style={{ textAlign: 'center', zIndex: 1 }}>
            <p style={{ color: '#888', fontSize: '0.8rem', letterSpacing: '2px', marginBottom: '10px', textTransform: 'uppercase' }}>Invested Amount</p>
            <h2 style={{ fontSize: '2.5rem', margin: 0, color: '#fff', fontFamily: 'Cinzel' }}>₹{totalInvested.toLocaleString()}</h2>
          </div>
          <div style={{ width: '1px', height: '60px', background: 'linear-gradient(to bottom, transparent, #333, transparent)' }}></div>
          <div style={{ textAlign: 'center', zIndex: 1 }}>
            <p style={{ color: '#888', fontSize: '0.8rem', letterSpacing: '2px', marginBottom: '10px', textTransform: 'uppercase' }}>Current Value</p>
            <h2 style={{ fontSize: '2.5rem', margin: 0, color: '#10b981', fontFamily: 'Cinzel', display: 'flex', alignItems: 'center', gap: '15px' }}>
              ₹{(totalInvested * 1.12).toLocaleString(undefined, {maximumFractionDigits: 0})} 
              <span style={{ fontSize: '0.9rem', background: 'rgba(16, 185, 129, 0.15)', padding: '5px 10px', borderRadius: '20px', border: '1px solid rgba(16, 185, 129, 0.2)' }}>+12%</span>
            </h2>
          </div>
        </div>

        {/* 3. SPLIT CONTENT (DATA LEFT, NEWS RIGHT) */}
        <div className="dashboard-split" style={{ display: 'flex', gap: '30px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
            
            {/* LEFT: PORTFOLIO & TRENDS */}
            <div style={{ flex: '3', minWidth: '300px' }}>
               
               {/* MY PORTFOLIO */}
               {holdings.length > 0 && (
                <div style={{ marginBottom: '50px' }}>
                  <h3 style={{ color: '#fff', fontSize: '1.2rem', fontFamily: 'Cinzel', marginBottom: '20px' }}>My Portfolio</h3>
                  <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '20px' }}> 
                    {holdings.map((h, i) => (
                      <div key={i} className="card" style={{ 
                        background: 'rgba(30,30,30,0.4)', border: '1px solid rgba(255,255,255,0.05)', 
                        backdropFilter: 'blur(5px)', borderRadius: '16px' 
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                          <div>
                            <small style={{ color: '#d4af37', letterSpacing: '1px', fontSize: '0.7rem' }}>{h.type?.toUpperCase()}</small>
                            <h3 style={{ fontSize: '1.2rem', margin: '8px 0', fontWeight: '600' }}>{h.product}</h3>
                          </div>
                          {/* Mini Chart for Portfolio Items */}
                          <div style={{width:'80px', height:'30px'}}>
                            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                              <AreaChart data={[{v:100},{v:105},{v:102},{v:108},{v:112}]}>
                                <Area type="monotone" dataKey="v" stroke="#10b981" fill="none" strokeWidth={2} />
                              </AreaChart>
                            </ResponsiveContainer>
                          </div>
                        </div>
                        <div style={{ marginTop: '20px', paddingTop: '15px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                          <p style={{ color: '#666', fontSize: '0.8rem', margin: 0 }}>Invested</p>
                          <h2 style={{ fontSize: '1.4rem', margin: 0, color: '#fff' }}>₹{h.amount.toLocaleString()}</h2>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* MARKET TRENDS (Stock/MF Search) */}
              <h3 style={{ color: '#fff', fontSize: '1.2rem', fontFamily: 'Cinzel', marginBottom: '20px' }}>Market Trends</h3>
              <div style={{ background: '#0a0a0a', padding: '20px', borderRadius: '20px', border: '1px solid #222' }}>
                <Products />
              </div>
            </div>

            {/* RIGHT: NEWS (Fixed Height Scrollable) */}
            <div style={{ flex: '1', minWidth: '320px', position: 'sticky', top: '20px' }}>
               <div style={{ 
                 background: '#080808', padding: '20px', borderRadius: '20px', border: '1px solid #222',
                 boxShadow: '0 10px 30px rgba(0,0,0,0.5)'
               }}>
                 <MarketNews />
               </div>
            </div>

        </div>
      </div>
    </Layout>
  );
}