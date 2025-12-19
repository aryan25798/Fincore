import { useState, useEffect } from "react";
import { auth, googleProvider } from "../firebase";
import { signInWithPopup } from "firebase/auth";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import logo from "../assets/logo.jpg"; // Keeping your logo import

// --- PREMIUM STYLES (Optional: matching your dashboard theme) ---
const GOLD_GRADIENT = "linear-gradient(135deg, #d4af37 0%, #f3c677 50%, #d4af37 100%)";

export default function Login() {
  const [isSignup, setIsSignup] = useState(false);
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [name, setName] = useState("");
  const [refCode, setRefCode] = useState("");
  const [loading, setLoading] = useState(false);
  
  // 1. Get 'user' from context to listen for changes
  const { signup, login, user } = useAuth(); 
  const navigate = useNavigate();

  // --- 2. CRITICAL FIX: AUTO-REDIRECT ---
  // This watches the 'user' state. As soon as Firebase confirms login 
  // (via Google OR Email), it redirects to Dashboard immediately.
  useEffect(() => {
    if (user) {
      navigate("/dashboard");
    }
  }, [user, navigate]);

  const handleAuth = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isSignup) await signup(email, pass, name, refCode);
      else await login(email, pass);
      // navigation is handled by useEffect above
    } catch (err) { 
      alert(err.message); 
      setLoading(false);
    }
  };

  const googleLogin = async () => {
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      // navigation is handled by useEffect above
    } catch (err) { 
      alert(err.message);
      setLoading(false);
    }
  };

  return (
    <div className="center-screen" style={{
      background: "#050505",
      backgroundImage: "radial-gradient(circle at 50% -10%, #1a1a00 0%, #000 40%)",
      minHeight: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center"
    }}>
      <div className="auth-container" style={{
        background: "rgba(10, 10, 10, 0.8)",
        border: "1px solid rgba(212, 175, 55, 0.2)",
        backdropFilter: "blur(12px)",
        padding: "40px",
        borderRadius: "24px",
        maxWidth: "400px",
        width: "100%",
        textAlign: "center",
        boxShadow: "0 20px 50px rgba(0,0,0,0.5)"
      }}>
        {/* LOGO DISPLAY */}
        <div style={{
           width: '80px', height: '80px', margin: '0 auto 15px',
           borderRadius: '50%', border: '2px solid #d4af37', overflow: 'hidden',
           boxShadow: '0 0 15px rgba(212, 175, 55, 0.4)'
        }}>
           <img src={logo} alt="Logo" style={{width:'100%', height:'100%', objectFit:'cover'}} />
        </div>
        
        <h2 style={{
          fontFamily: 'Cinzel', margin: '0 0 5px 0', fontSize: '1.8rem',
          background: GOLD_GRADIENT, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent'
        }}>
          FINCORE
        </h2>
        <p style={{color:'#888', fontSize:'0.8rem', letterSpacing:'2px', marginBottom:'2rem'}}>WEALTH MANAGEMENT</p>

        <form onSubmit={handleAuth} style={{display: 'flex', flexDirection: 'column', gap: '15px'}}>
          {isSignup && <input placeholder="FULL NAME" onChange={e=>setName(e.target.value)} required style={inputStyle} />}
          <input placeholder="EMAIL ADDRESS" type="email" onChange={e=>setEmail(e.target.value)} required style={inputStyle} />
          <input placeholder="PASSWORD" type="password" onChange={e=>setPass(e.target.value)} required style={inputStyle} />
          
          {isSignup && <input placeholder="AGENT CODE (OPTIONAL)" maxLength={6} onChange={e=>setRefCode(e.target.value)} style={{...inputStyle, borderColor:'#d4af37'}} />}
          
          <button className="btn-primary" disabled={loading} style={{
            marginTop: '10px', padding: '12px', borderRadius: '8px', border: 'none',
            background: loading ? '#333' : '#fff', color: loading ? '#888' : '#000', fontWeight: 'bold', cursor: 'pointer'
          }}>
            {loading ? "PROCESSING..." : (isSignup ? "CREATE PORTFOLIO" : "ACCESS ACCOUNT")}
          </button>
        </form>

        <div style={{margin: '25px 0', height:'1px', background: 'rgba(255,255,255,0.1)'}}></div>
        
        <button onClick={googleLogin} className="btn-secondary" style={{
            width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #333',
            background: 'transparent', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px'
        }}>
            <img src="https://www.svgrepo.com/show/475656/google-color.svg" alt="G" style={{ width: "20px" }} />
            CONTINUE WITH GOOGLE
        </button>
        
        <p onClick={() => setIsSignup(!isSignup)} style={{cursor:'pointer', color:'#d4af37', marginTop:'20px', fontSize:'0.8rem', letterSpacing:'1px', textTransform: 'uppercase'}}>
          {isSignup ? "EXISTING MEMBER? LOGIN" : "BECOME A MEMBER"}
        </p>
      </div>
    </div>
  );
}

// Simple internal style for inputs to keep things clean
const inputStyle = {
  padding: '12px',
  borderRadius: '8px',
  background: '#111',
  border: '1px solid #333',
  color: '#fff',
  outline: 'none',
  fontSize: '0.9rem'
};