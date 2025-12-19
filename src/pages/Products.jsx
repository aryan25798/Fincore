import { useEffect, useState } from "react";
import { db } from "../firebase";
import { addDoc, collection, serverTimestamp, query, where, getDocs } from "firebase/firestore";
import { useAuth } from "../context/AuthContext";
import { motion, AnimatePresence } from "framer-motion";
import { AreaChart, Area, Tooltip, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { Search, TrendingUp, TrendingDown, Activity, X, Newspaper, Calendar } from "lucide-react";

// --- API KEYS ---
const RAPID_API_KEY = import.meta.env.VITE_RAPID_API_KEY;
const FINNHUB_KEY = import.meta.env.VITE_FINNHUB_KEY;

// --- SMART LOGO COMPONENT ---
const AssetLogo = ({ name, type, symbol }) => {
  const [error, setError] = useState(false);

  const getMFLogo = (fundName) => {
    const n = fundName.toLowerCase();
    if (n.includes("hdfc")) return "https://logo.clearbit.com/hdfcfund.com";
    if (n.includes("sbi")) return "https://logo.clearbit.com/sbimf.com";
    if (n.includes("icici")) return "https://logo.clearbit.com/icicipruamc.com";
    if (n.includes("axis")) return "https://logo.clearbit.com/axismf.com";
    if (n.includes("nippon")) return "https://logo.clearbit.com/nipponindiamf.com";
    if (n.includes("kotak")) return "https://logo.clearbit.com/kotakmf.com";
    if (n.includes("aditya") || n.includes("birla")) return "https://logo.clearbit.com/mutualfund.adityabirlacapital.com";
    if (n.includes("uti")) return "https://logo.clearbit.com/utimf.com";
    if (n.includes("tata")) return "https://logo.clearbit.com/tatamutualfund.com";
    if (n.includes("mirae")) return "https://logo.clearbit.com/miraeassetmf.co.in";
    if (n.includes("quant")) return "https://quantmutual.com/assets/images/logo.png";
    if (n.includes("parag")) return "https://logo.clearbit.com/amc.ppfas.com";
    return null;
  };

  const cleanSymbol = symbol.replace('.NS', '').replace('.BO', '');
  const logoSrc = type === 'MF' ? getMFLogo(name) : `https://financialmodelingprep.com/image-stock/${cleanSymbol}.png`;

  if (error || !logoSrc) {
    return (
      <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: '#222', border: '1px solid #444', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#d4af37', fontWeight: '700', fontFamily: 'Cinzel' }}>
        {name ? name.charAt(0) : "A"}
      </div>
    );
  }

  return <img src={logoSrc} alt={name} onError={() => setError(true)} style={{ width: '40px', height: '40px', borderRadius: '50%', objectFit: 'contain', background: '#fff', padding: '2px' }} />;
};

export default function Products() {
  const { user, userData } = useAuth();
  const [activeTab, setActiveTab] = useState("mf");
  const [searchTerm, setSearchTerm] = useState("");
  const [marketData, setMarketData] = useState([]);
  const [loading, setLoading] = useState(false);
  
  // Detail State
  const [selectedProduct, setSelectedProduct] = useState(null); 
  const [chartHistory, setChartHistory] = useState([]); 
  const [news, setNews] = useState([]); // New News State
  const [stats, setStats] = useState(null); // New Stats State (1D, 1W, 1M)
  const [chartLoading, setChartLoading] = useState(false);
  const [myHoldings, setMyHoldings] = useState(0); 
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // --- MOCK FALLBACK GENERATOR ---
  const generateMockHistory = (basePrice, trend) => {
    let data = [];
    let price = Number(basePrice) || 100;
    const now = new Date();
    for(let i=30; i>=0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      const change = (Math.random() * 5);
      price = trend === 'up' ? price + change - 2 : price - change + 2;
      data.push({ date: date.toLocaleDateString(), value: Number(price.toFixed(2)) });
    }
    return data;
  };

  // --- 1. YAHOO FINANCE ENGINE (PRIMARY) ---
  const fetchYahooHistory = async (symbol) => {
    const options = {
      method: 'GET',
      headers: {
        'X-RapidAPI-Key': RAPID_API_KEY,
        'X-RapidAPI-Host': 'yahoo-finance-low-latency.p.rapidapi.com'
      }
    };
    
    const res = await fetch(`https://yahoo-finance-low-latency.p.rapidapi.com/v8/finance/chart/${symbol}?range=1mo&interval=1d`, options);
    if (!res.ok) throw new Error("Yahoo API Error");
    
    const json = await res.json();
    const result = json.chart.result[0];
    
    return result.timestamp.map((t, i) => ({
      date: new Date(t * 1000).toLocaleDateString(),
      value: Number(result.indicators.quote[0].close[i].toFixed(2))
    }));
  };

  // --- 2. FINNHUB ENGINE (BACKUP & NEWS) ---
  const fetchFinnhubHistory = async (symbol) => {
    const end = Math.floor(Date.now() / 1000);
    const start = end - (30 * 24 * 60 * 60); 
    const res = await fetch(`https://finnhub.io/api/v1/stock/candle?symbol=${symbol}&resolution=D&from=${start}&to=${end}&token=${FINNHUB_KEY}`);
    if (!res.ok) throw new Error("Finnhub Error");
    const json = await res.json();
    if (json.s !== "ok") throw new Error("No Data");
    
    return json.t.map((t, i) => ({
      date: new Date(t * 1000).toLocaleDateString(),
      value: json.c[i]
    }));
  };

  // --- NEW: FETCH MARKET NEWS ---
  const fetchMarketNews = async (symbol) => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      
      const res = await fetch(`https://finnhub.io/api/v1/company-news?symbol=${symbol}&from=${weekAgo}&to=${today}&token=${FINNHUB_KEY}`);
      const data = await res.json();
      setNews(data.slice(0, 5)); // Top 5 news items
    } catch(e) {
      setNews([]); // No news found
    }
  };

  // --- NEW: CALCULATE RETURNS (1D, 1W, 1M) ---
  const calculateStats = (history, currentPrice) => {
    if(!history || history.length < 2) return null;
    
    const p = parseFloat(currentPrice);
    const day1 = history[history.length - 2]?.value || p; // Yesterday
    const week1 = history[history.length - 7]?.value || day1;
    const month1 = history[0]?.value || week1;

    return {
      d1: ((p - day1) / day1 * 100).toFixed(2),
      w1: ((p - week1) / week1 * 100).toFixed(2),
      m1: ((p - month1) / month1 * 100).toFixed(2),
    };
  };

  // --- MASTER FETCH FUNCTION ---
  const getStockHistory = async (symbol, price) => {
    setChartLoading(true);
    let data = [];
    try {
      data = await fetchYahooHistory(symbol);
    } catch (err1) {
      try {
        data = await fetchFinnhubHistory(symbol);
      } catch (err2) {
        data = generateMockHistory(price, 'up');
      }
    }
    setChartHistory(data);
    setStats(calculateStats(data, price));
    fetchMarketNews(symbol); // Fetch News
    setChartLoading(false);
  };

  const fetchMFHistory = async (schemeCode, currentPrice) => {
    setChartLoading(true);
    try {
      const res = await fetch(`https://api.mfapi.in/mf/${schemeCode}`);
      const json = await res.json();
      if(json.data) {
        const history = json.data.slice(0, 30).reverse().map(d => ({ date: d.date, value: parseFloat(d.nav) }));
        setChartHistory(history);
        setStats(calculateStats(history, currentPrice));
      }
    } catch(err) { 
      const mock = generateMockHistory(100, 'up');
      setChartHistory(mock);
      setStats(calculateStats(mock, 100));
    }
    setChartLoading(false);
  };

  // --- LIST LOADERS ---
  useEffect(() => {
    if (searchTerm === "") { activeTab === "mf" ? loadPopularMF() : loadPopularStocks(); }
  }, [activeTab, searchTerm]);

  useEffect(() => {
    const delaySearch = setTimeout(async () => {
      if (searchTerm.length > 2) {
        setLoading(true);
        try {
          if (activeTab === 'mf') {
            const res = await fetch(`https://api.mfapi.in/mf/search?q=${searchTerm}`);
            const data = await res.json();
            setMarketData(data.slice(0, 10).map(item => ({
              id: item.schemeCode, name: item.schemeName, price: "NAV CHECK", type: "MF", change: "0.00", 
              chartData: generateMockHistory(100, 'up')
            })));
          } else {
            const res = await fetch(`https://finnhub.io/api/v1/search?q=${searchTerm}&token=${FINNHUB_KEY}`);
            const data = await res.json();
            const filtered = data.result.filter(s => !s.symbol.includes("."));
            setMarketData(filtered.slice(0, 10).map(s => ({
              id: s.symbol, name: s.description, price: "LIVE", type: "STOCK", change: "0.00",
              chartData: generateMockHistory(100, 'up')
            })));
          }
        } catch(e) { console.error(e); }
        setLoading(false);
      }
    }, 600);
    return () => clearTimeout(delaySearch);
  }, [searchTerm, activeTab]);

  const loadPopularMF = async () => {
    setLoading(true);
    const popularCodes = ["119063", "120503", "118989", "122639"];
    const results = await Promise.all(popularCodes.map(async (code) => {
      try {
        const res = await fetch(`https://api.mfapi.in/mf/${code}`);
        const data = await res.json();
        return { 
          id: code, name: data.meta.scheme_name, price: data.data[0].nav, type: "MF", change: "+0.45",
          chartData: generateMockHistory(data.data[0].nav, 'up')
        };
      } catch(e) { return null; }
    }));
    setMarketData(results.filter(i => i));
    setLoading(false);
  };

  const loadPopularStocks = async () => {
    setLoading(true);
    const symbols = ["AAPL", "GOOGL", "RELIANCE.NS", "TCS.NS"];
    try {
      const results = await Promise.all(symbols.map(async (sym) => {
        const res = await fetch(`https://finnhub.io/api/v1/quote?symbol=${sym}&token=${FINNHUB_KEY}`);
        const data = await res.json();
        return { 
          id: sym, name: sym, price: data.c, type: "STOCK", 
          change: data.d ? data.d.toFixed(2) : "0.00",
          chartData: generateMockHistory(data.c, data.d > 0 ? 'up' : 'down')
        };
      }));
      setMarketData(results);
    } catch (e) { console.warn("List Load Error"); }
    setLoading(false);
  };

  const openDetails = async (item) => {
    let liveItem = { ...item };
    if (item.type === "MF" && item.price === "NAV CHECK") {
      try {
        const res = await fetch(`https://api.mfapi.in/mf/${item.id}`);
        const data = await res.json();
        liveItem.price = data.data[0].nav;
        fetchMFHistory(item.id, liveItem.price); 
      } catch(e) { liveItem.price = "100.00"; }
    } 
    else if (item.type === "STOCK") {
      getStockHistory(item.id, item.price);
    }
    const q = query(collection(db, "orders"), where("userId", "==", user.uid), where("product", "==", item.name), where("status", "==", "success"));
    const snap = await getDocs(q);
    const totalHeld = snap.docs.reduce((acc, curr) => acc + curr.data().amount, 0);
    setMyHoldings(totalHeld);
    setSelectedProduct(liveItem);
  };

  const handleInvest = async () => {
    if(!selectedProduct) return;
    const amt = prompt(`Invest in ${selectedProduct.name} (Min ₹500):`);
    if (!amt || amt < 500) return alert("Minimum amount is ₹500");
    const initialStatus = userData?.agentId ? "waiting_agent" : "waiting_admin";
    await addDoc(collection(db, "orders"), {
      userId: user.uid, userName: user.displayName,
      product: selectedProduct.name, symbol: selectedProduct.id,
      type: selectedProduct.type === 'MF' ? 'Mutual Fund' : 'Stock Equity',
      buyPrice: Number(selectedProduct.price), amount: Number(amt),
      agentId: userData?.agentId || null, status: initialStatus, date: serverTimestamp()
    });
    alert("Order Placed Successfully!");
    setSelectedProduct(null); 
  };

  return (
    <div style={{paddingBottom:'80px'}}>
      
      {/* HEADER */}
      <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'30px'}}>
        <div style={{display:'flex', gap:'20px'}}>
          <button onClick={() => {setActiveTab("mf"); setSearchTerm("");}} style={{background:'none', border:'none', color: activeTab === 'mf' ? '#d4af37' : '#555', fontSize:'1.2rem', fontWeight:'700', cursor:'pointer', borderBottom: activeTab === 'mf' ? '2px solid #d4af37' : 'none'}}>FUNDS</button>
          <button onClick={() => {setActiveTab("stocks"); setSearchTerm("");}} style={{background:'none', border:'none', color: activeTab === 'stocks' ? '#d4af37' : '#555', fontSize:'1.2rem', fontWeight:'700', cursor:'pointer', borderBottom: activeTab === 'stocks' ? '2px solid #d4af37' : 'none'}}>STOCKS</button>
        </div>
        <Search size={20} color="#555" />
      </div>

      <input placeholder="SEARCH ASSETS..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />

      {/* GRID */}
      {loading ? <div className="loader"></div> : (
        <div className="grid">
          <AnimatePresence>
            {marketData.map((item, i) => (
              <motion.div 
                key={i} 
                className="card" 
                onClick={() => openDetails(item)}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03 }}
                style={{cursor:'pointer'}}
              >
                <div style={{display:'flex', gap:'15px', alignItems:'center', marginBottom:'15px'}}>
                  <AssetLogo name={item.name} type={item.type} symbol={item.id} />
                  <div style={{flex:1, overflow:'hidden'}}>
                    <h3 style={{fontSize:'1rem', margin:0, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{item.name}</h3>
                    <small style={{color:'#666'}}>{item.type}</small>
                  </div>
                </div>
                <div style={{display:'flex', alignItems:'center', gap:'5px', color: Number(item.change) >= 0 ? '#10b981' : '#ef4444', marginBottom:'10px'}}>
                    {Number(item.change) >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                    <span style={{fontSize:'0.8rem', fontWeight:'700'}}>{item.change}%</span>
                </div>
                <div style={{height:'40px', margin:'10px -24px', opacity:0.5}}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={item.chartData}>
                      <Area type="monotone" dataKey="value" stroke={Number(item.change) >= 0 ? "#10b981" : "#ef4444"} fill="transparent" strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <div style={{display:'flex', justifyContent:'space-between', marginTop:'auto', alignItems:'flex-end'}}>
                  <div><small style={{color:'#444'}}>PRICE</small><h2 style={{fontSize:'1.2rem', margin:0}}>{item.price === "NAV CHECK" ? "VIEW" : `$${item.price}`}</h2></div>
                  <button style={{background:'rgba(255,255,255,0.05)', border:'none', color:'#fff', padding:'5px 10px', borderRadius:'4px', cursor:'pointer', fontSize:'0.7rem'}}>DETAILS</button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* --- PRO SLIDE-OVER DRAWER --- */}
      <AnimatePresence>
      {selectedProduct && (
        <>
          <motion.div className="drawer-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelectedProduct(null)} />
          <motion.div className="product-drawer" initial={isMobile ? { y: "100%" } : { x: "100%" }} animate={isMobile ? { y: 0 } : { x: 0 }} exit={isMobile ? { y: "100%" } : { x: "100%" }} transition={{ type: "spring", damping: 25, stiffness: 200 }}>
            
            <div className="drawer-header">
              <div style={{display:'flex', alignItems:'center', gap:'15px'}}>
                <AssetLogo name={selectedProduct.name} type={selectedProduct.type} symbol={selectedProduct.id} />
                <div>
                  <h2 style={{margin:0, fontSize:'1.2rem', fontFamily:'Manrope', color:'#fff', maxWidth:'250px', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{selectedProduct.name}</h2>
                  <p style={{margin:0, fontSize:'0.8rem', color:'#888'}}>{selectedProduct.id}</p>
                </div>
              </div>
              <button onClick={() => setSelectedProduct(null)} style={{background:'none', border:'none', cursor:'pointer', color:'#888'}}><X /></button>
            </div>

            <div className="drawer-scroll-area">
              <div style={{marginBottom:'30px'}}>
                <h1 className="price-display">${selectedProduct.price}</h1>
                <div className={`price-change ${Number(selectedProduct.change) >= 0 ? 'positive' : 'negative'}`}>
                  {Number(selectedProduct.change) >= 0 ? '+' : ''}{selectedProduct.change}% Today
                </div>
              </div>

              {/* --- BIG CHART --- */}
              <div style={{height:'300px', width:'100%', marginBottom:'40px'}}>
                {chartLoading ? ( <div style={{width:'100%', height:'100%', display:'flex', alignItems:'center', justifyContent:'center', color:'#555'}}>Loading...</div> ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartHistory}>
                      <defs>
                        <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={Number(selectedProduct.change) >= 0 ? "#10b981" : "#ef4444"} stopOpacity={0.3}/>
                          <stop offset="95%" stopColor={Number(selectedProduct.change) >= 0 ? "#10b981" : "#ef4444"} stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <Tooltip contentStyle={{backgroundColor:'#111', border:'1px solid #333', borderRadius:'4px'}} itemStyle={{color:'#fff'}} />
                      <Area type="monotone" dataKey="value" stroke={Number(selectedProduct.change) >= 0 ? "#10b981" : "#ef4444"} fill="url(#chartFill)" strokeWidth={2} />
                      <XAxis dataKey="date" hide />
                      <YAxis hide domain={['auto', 'auto']} />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>

              {/* --- PERFORMANCE STATS (1D, 1W, 1M) --- */}
              {stats && (
                <div style={{display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:'15px', marginBottom:'30px'}}>
                  <div style={{padding:'15px', background:'#111', borderRadius:'8px', textAlign:'center'}}>
                    <small style={{color:'#666', display:'flex', alignItems:'center', justifyContent:'center', gap:'5px'}}><Calendar size={12}/> 1 DAY</small>
                    <h4 style={{margin:'5px 0', color: stats.d1 >= 0 ? '#10b981' : '#ef4444'}}>{stats.d1}%</h4>
                  </div>
                  <div style={{padding:'15px', background:'#111', borderRadius:'8px', textAlign:'center'}}>
                    <small style={{color:'#666', display:'flex', alignItems:'center', justifyContent:'center', gap:'5px'}}><Calendar size={12}/> 1 WEEK</small>
                    <h4 style={{margin:'5px 0', color: stats.w1 >= 0 ? '#10b981' : '#ef4444'}}>{stats.w1}%</h4>
                  </div>
                  <div style={{padding:'15px', background:'#111', borderRadius:'8px', textAlign:'center'}}>
                    <small style={{color:'#666', display:'flex', alignItems:'center', justifyContent:'center', gap:'5px'}}><Calendar size={12}/> 1 MONTH</small>
                    <h4 style={{margin:'5px 0', color: stats.m1 >= 0 ? '#10b981' : '#ef4444'}}>{stats.m1}%</h4>
                  </div>
                </div>
              )}

              {/* --- NEWS SECTION --- */}
              {selectedProduct.type === 'STOCK' && news.length > 0 && (
                <div>
                  <h3 style={{color:'#fff', fontSize:'1rem', marginBottom:'15px', display:'flex', alignItems:'center', gap:'10px'}}>
                    <Newspaper size={16} color="#d4af37"/> RECENT NEWS
                  </h3>
                  {news.map((n, i) => (
                    <a key={i} href={n.url} target="_blank" rel="noreferrer" style={{textDecoration:'none', display:'block', marginBottom:'15px', padding:'15px', background:'#111', borderRadius:'8px', border:'1px solid #222'}}>
                      <div style={{display:'flex', justifyContent:'space-between', marginBottom:'5px'}}>
                        <small style={{color:'#d4af37'}}>{n.source}</small>
                        <small style={{color:'#666'}}>{new Date(n.datetime * 1000).toLocaleDateString()}</small>
                      </div>
                      <h4 style={{margin:0, color:'#ddd', fontSize:'0.9rem', lineHeight:'1.4'}}>{n.headline}</h4>
                    </a>
                  ))}
                </div>
              )}
            </div>

            <div className="drawer-footer">
              <div style={{flex:1}}>
                <small style={{color:'#888', display:'block'}}>YOUR HOLDINGS</small>
                <strong style={{color:'#fff', fontSize:'1.1rem'}}>₹{myHoldings.toLocaleString()}</strong>
              </div>
              <button onClick={handleInvest} className="btn-primary" style={{margin:0, width:'60%'}}>BUY {selectedProduct.id}</button>
            </div>

          </motion.div>
        </>
      )}
      </AnimatePresence>
    </div>
  );
}