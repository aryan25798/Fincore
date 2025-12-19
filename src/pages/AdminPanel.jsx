import { useEffect, useState } from "react";
import { db } from "../firebase";
import { collection, query, where, getDocs, updateDoc, doc, increment, getDoc } from "firebase/firestore";

export default function AdminPanel() {
  const [activeTab, setActiveTab] = useState("orders"); // 'orders', 'direct_users', 'agents'
  
  // Data States
  const [orders, setOrders] = useState([]);
  const [pendingUsers, setPendingUsers] = useState([]);
  
  // User Categories
  const [directClients, setDirectClients] = useState([]);   // Customers with NO Agent
  const [agents, setAgents] = useState([]);                 // All Agents
  const [allUsers, setAllUsers] = useState([]);             // Master list

  // Modal States
  const [viewingAgent, setViewingAgent] = useState(null); 
  const [agentClients, setAgentClients] = useState([]);   
  const [viewingPortfolio, setViewingPortfolio] = useState(null); 
  const [clientHoldings, setClientHoldings] = useState([]);       

  // --- REFRESH DATA (The Engine) ---
  const refresh = async () => {
    // 1. Fetch Orders
    const qOrders = query(collection(db, "orders"), where("status", "==", "waiting_admin"));
    const snapOrders = await getDocs(qOrders);
    setOrders(snapOrders.docs.map(d => ({ id: d.id, ...d.data() })));

    // 2. Fetch Pending Access Requests
    const qPending = query(collection(db, "users"), where("accountStatus", "==", "pending"));
    const snapPending = await getDocs(qPending);
    setPendingUsers(snapPending.docs.map(d => ({ id: d.id, ...d.data() })));

    // 3. Fetch ALL Users & Categorize Them
    const snapAll = await getDocs(collection(db, "users"));
    const all = snapAll.docs.map(d => ({ id: d.id, ...d.data() }));
    setAllUsers(all);

    // FILTER LOGIC
    // A. Agents
    setAgents(all.filter(u => u.role === 'agent'));
    
    // B. Direct Clients (Role is customer AND agentId is missing/null)
    setDirectClients(all.filter(u => u.role === 'customer' && !u.agentId));
  };

  useEffect(() => { refresh(); }, []);

  // --- ACTIONS ---

  const approveAccess = async (userId) => {
    await updateDoc(doc(db, "users", userId), { accountStatus: "active" });
    alert("Access Granted"); refresh();
  };

  const promoteToAgent = async (userId) => {
    if(!confirm("Promote this Direct Client to AGENT?")) return;
    const randomCode = Math.floor(100000 + Math.random() * 900000).toString();
    await updateDoc(doc(db, "users", userId), { role: "agent", referralCode: randomCode });
    alert(`Agent Created! Code: ${randomCode}`); refresh();
  };

  const finalApproveOrder = async (order) => {
    if (!confirm(`Final Authorization for ₹${order.amount}?`)) return;
    if (order.agentId) {
      const agentRef = doc(db, "users", order.agentId);
      const snap = await getDoc(agentRef);
      if (snap.exists()) await updateDoc(agentRef, { wallet_balance: increment(order.amount * 0.01) });
    }
    await updateDoc(doc(db, "orders", order.id), { status: "success" });
    refresh();
  };

  // --- MAP CLIENT TO AGENT (The "Move" Logic) ---
  const mapClientToAgent = async (userId) => {
    const code = prompt("Enter 6-Digit Agent Code to assign:");
    if(!code) return;

    // 1. Validate Code
    const targetAgent = agents.find(a => a.referralCode === code);
    
    if(!targetAgent) {
      alert("Invalid Agent Code. Please check the Agent List tab.");
      return;
    }

    // 2. Update DB
    await updateDoc(doc(db, "users", userId), { agentId: targetAgent.id });
    alert(`Success! User moved to ${targetAgent.name}'s client list.`);
    refresh(); // This will auto-remove them from "Direct Clients" list
  };

  // --- VIEWERS ---
  const openAgentView = async (agent) => {
    // Find all clients belonging to this agent from our master list
    const myClients = allUsers.filter(u => u.agentId === agent.id);
    setAgentClients(myClients);
    setViewingAgent(agent);
  };

  const openPortfolioView = async (client) => {
    const q = query(collection(db, "orders"), where("userId", "==", client.id), where("status", "==", "success"));
    const snap = await getDocs(q);
    setClientHoldings(snap.docs.map(d => ({ id: d.id, ...d.data() }))); // Ensure ID is mapped here too
    setViewingPortfolio(client);
  };

  return (
    <>
      <div className="background-orbs"><div className="orb orb-1"></div></div>
      <div className="p-4">
        {/* Header */}
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'30px'}}>
          <div>
             <h1 style={{fontSize:'2.5rem', color:'white', margin:0}}>SUPER ADMIN</h1>
             <p style={{color:'#00f3ff', letterSpacing:'2px', margin:0}}>FULL ACCESS MODE</p>
          </div>
          <button onClick={refresh} className="btn-secondary" style={{width:'auto', color:'#00f3ff', borderColor:'#00f3ff'}}>
            REFRESH DB
          </button>
        </div>

        {/* 3-WAY TABS */}
        <div style={{display:'flex', gap:'20px', marginBottom:'30px', borderBottom:'1px solid rgba(255,255,255,0.1)'}}>
          <h3 onClick={() => setActiveTab("orders")} style={{cursor:'pointer', paddingBottom:'10px', color: activeTab==='orders'?'#00f3ff':'#8b9bb4', borderBottom: activeTab==='orders'?'2px solid #00f3ff':'none'}}>
            APPROVALS ({orders.length + pendingUsers.length})
          </h3>
          <h3 onClick={() => setActiveTab("direct_users")} style={{cursor:'pointer', paddingBottom:'10px', color: activeTab==='direct_users'?'#facc15':'#8b9bb4', borderBottom: activeTab==='direct_users'?'2px solid #facc15':'none'}}>
            DIRECT CLIENTS ({directClients.length})
          </h3>
          <h3 onClick={() => setActiveTab("agents")} style={{cursor:'pointer', paddingBottom:'10px', color: activeTab==='agents'?'#bc13fe':'#8b9bb4', borderBottom: activeTab==='agents'?'2px solid #bc13fe':'none'}}>
            AGENTS ({agents.length})
          </h3>
        </div>

        {/* --- TAB 1: APPROVALS --- */}
        {activeTab === "orders" && (
          <>
            {pendingUsers.length > 0 && (
              <div style={{marginBottom:'40px'}}>
                 <h4 style={{color:'#facc15'}}>⚠ NEW SIGNUPS (NEED ACCESS)</h4>
                 <div className="grid">
                   {pendingUsers.map((u, index) => (
                     <div key={u.id || index} className="card" style={{borderColor:'#facc15'}}>
                       <h3>{u.name}</h3> <p>{u.email}</p>
                       <button onClick={() => approveAccess(u.id)} className="btn-primary" style={{background:'#facc15', color:'black'}}>AUTHORIZE LOGIN</button>
                     </div>
                   ))}
                 </div>
              </div>
            )}
            <div className="grid">
              {orders.length === 0 ? <p style={{color:'#8b9bb4'}}>No pending financial orders.</p> : orders.map((o, index) => (
                <div key={o.id || index} className="card">
                  <div style={{display:'flex', justifyContent:'space-between'}}><small>{o.userName}</small> <small style={{color:'#00f3ff'}}>VERIFIED</small></div>
                  <h3>{o.product}</h3> <h2>₹{o.amount}</h2>
                  <p>Agent: {o.agentId ? <span style={{color:'#bc13fe'}}>Linked</span> : "Direct"}</p>
                  <button onClick={() => finalApproveOrder(o)} className="btn-primary">FINAL AUTHORIZE</button>
                </div>
              ))}
            </div>
          </>
        )}

        {/* --- TAB 2: DIRECT CLIENTS (UNASSIGNED) --- */}
        {activeTab === "direct_users" && (
          <div className="grid">
            {directClients.length === 0 ? <p style={{color:'#8b9bb4'}}>No unassigned clients.</p> : directClients.map((u, index) => (
              <div key={u.id || index} className="card" style={{borderColor:'#facc15'}}>
                <small style={{color:'#facc15'}}>UNASSIGNED</small>
                <h3>{u.name}</h3> <p>{u.email}</p>
                
                <div style={{display:'flex', gap:'10px', marginTop:'15px'}}>
                   <button onClick={() => openPortfolioView(u)} className="btn-secondary" style={{flex:1}}>VIEW PORTFOLIO</button>
                   <button onClick={() => mapClientToAgent(u.id)} className="btn-primary" style={{flex:1, marginTop:0, background:'#facc15', color:'black'}}>
                     ASSIGN AGENT
                   </button>
                </div>
                <button onClick={() => promoteToAgent(u.id)} className="btn-secondary" style={{marginTop:'10px', width:'100%', borderColor:'#bc13fe', color:'#bc13fe'}}>
                   MAKE AGENT INSTEAD
                </button>
              </div>
            ))}
          </div>
        )}

        {/* --- TAB 3: AGENTS (AND THEIR CLIENTS) --- */}
        {activeTab === "agents" && (
          <div className="grid">
            {agents.map((u, index) => (
              <div key={u.id || index} className="card" style={{borderColor:'#bc13fe'}}>
                <small style={{color:'#bc13fe'}}>AGENT</small>
                <h3>{u.name}</h3>
                <p style={{color:'#bc13fe', margin:'5px 0'}}>CODE: {u.referralCode}</p>
                <p style={{fontSize:'0.9rem'}}>{u.email}</p>
                <button onClick={() => openAgentView(u)} className="btn-primary" style={{background:'#bc13fe', marginTop:'15px'}}>
                  MANAGE BUSINESS
                </button>
                <button onClick={() => openPortfolioView(u)} className="btn-secondary" style={{marginTop:'10px'}}>
                  VIEW PERSONAL PORTFOLIO
                </button>
              </div>
            ))}
          </div>
        )}

        {/* --- MODAL 1: AGENT INSPECTOR --- */}
        {viewingAgent && (
          <div className="detail-overlay">
            <div className="detail-container">
               <div className="detail-header">
                 <h1>AGENT: {viewingAgent.name.toUpperCase()}</h1>
                 <button className="close-btn" onClick={() => setViewingAgent(null)}>CLOSE</button>
               </div>
               <div className="grid" style={{marginTop:0}}>
                 <div className="card highlight-card"><p style={{color:'white'}}>COMMISSION WALLET</p><h1>₹{viewingAgent.wallet_balance || 0}</h1></div>
                 <div className="card"><h3>TOTAL CLIENTS</h3><h2 style={{color:'#bc13fe'}}>{agentClients.length}</h2></div>
               </div>
               
               <h3>ASSIGNED CLIENT LIST</h3>
               <div className="grid">
                 {agentClients.length === 0 ? <p>No clients assigned.</p> : agentClients.map((c, index) => (
                   <div key={c.id || index} className="card">
                     <h3>{c.name}</h3> <p>{c.email}</p>
                     <button onClick={() => {setViewingAgent(null); openPortfolioView(c);}} className="btn-secondary">Check Portfolio</button>
                   </div>
                 ))}
               </div>
            </div>
          </div>
        )}

        {/* --- MODAL 2: FULL PORTFOLIO VIEWER (WORKS FOR EVERYONE) --- */}
        {viewingPortfolio && (
          <div className="detail-overlay">
            <div className="detail-container">
               <div className="detail-header">
                 <div>
                   <h1>PORTFOLIO INSPECTOR</h1>
                   <p style={{color:'#00f3ff', margin:0}}>TARGET: {viewingPortfolio.name.toUpperCase()}</p>
                 </div>
                 <button className="close-btn" onClick={() => setViewingPortfolio(null)}>CLOSE</button>
               </div>
               
               <div className="card highlight-card">
                 <p style={{color:'white'}}>TOTAL ASSETS MANAGED</p>
                 <h1>₹{clientHoldings.reduce((acc, curr) => acc + curr.amount, 0).toLocaleString()}</h1>
               </div>

               <h3>ACTIVE HOLDINGS</h3>
               <div className="grid">
                 {clientHoldings.length === 0 ? <p>No investments found.</p> : clientHoldings.map((h, i) => (
                   <div key={h.id || i} className="card">
                     <div style={{display:'flex', justifyContent:'space-between'}}><small style={{color:'#bc13fe'}}>{h.type}</small> <small style={{color:'#00f3ff'}}>ACTIVE</small></div>
                     <h3>{h.product}</h3>
                     <h2>₹{h.amount}</h2>
                     <p style={{color:'#8b9bb4', fontSize:'0.8rem'}}>Bought @ ${h.buyPrice || 'NAV'}</p>
                   </div>
                 ))}
               </div>
            </div>
          </div>
        )}

      </div>
    </>
  );
}