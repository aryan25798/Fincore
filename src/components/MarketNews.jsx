import React, { useEffect, useState } from "react";
import { Newspaper, ExternalLink, Clock, TrendingUp } from "lucide-react";
import { motion } from "framer-motion";


const FINNHUB_KEY = import.meta.env.VITE_FINNHUB_KEY; // Your Key

const MarketNews = () => {
  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("general"); // general, forex, crypto, merger

  useEffect(() => {
    const fetchNews = async () => {
      setLoading(true);
      try {
        // Fetch General Market News (not specific to one stock)
        const res = await fetch(
          `https://finnhub.io/api/v1/news?category=${category}&token=${FINNHUB_KEY}`
        );
        const data = await res.json();
        setNews(data.slice(0, 10)); // Top 10 stories
      } catch (error) {
        console.error("News Fetch Error:", error);
      }
      setLoading(false);
    };

    fetchNews();
  }, [category]);

  return (
    <div style={styles.container}>
      {/* Header with Filters */}
      <div style={styles.header}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <Newspaper color="#d4af37" size={24} />
          <h2 style={styles.title}>Market Pulse</h2>
        </div>
        <div style={styles.filters}>
          {["general", "forex", "crypto"].map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              style={{
                ...styles.filterBtn,
                background: category === cat ? "#d4af37" : "#222",
                color: category === cat ? "#000" : "#888",
              }}
            >
              {cat.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* News List */}
      <div style={styles.list}>
        {loading ? (
          <p style={{ color: "#666", textAlign: "center", padding: "20px" }}>
            Loading updates...
          </p>
        ) : (
          news.map((item, index) => (
            <motion.a
              key={item.id}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              style={styles.card}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              whileHover={{ scale: 1.01, backgroundColor: "#1a1a1a" }}
            >
              <div style={styles.imageContainer}>
                {item.image ? (
                  <img src={item.image} alt="news" style={styles.image} />
                ) : (
                  <div style={styles.placeholder}>
                    <TrendingUp size={24} color="#444" />
                  </div>
                )}
              </div>
              <div style={styles.content}>
                <div style={styles.meta}>
                  <span style={styles.source}>{item.source}</span>
                  <span style={styles.date}>
                    <Clock size={12} style={{ marginRight: "4px" }} />
                    {new Date(item.datetime * 1000).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <h3 style={styles.headline}>{item.headline}</h3>
                <p style={styles.summary}>
                  {item.summary.length > 80
                    ? item.summary.substring(0, 80) + "..."
                    : item.summary}
                </p>
              </div>
              <ExternalLink size={16} color="#666" style={{ minWidth: "16px" }} />
            </motion.a>
          ))
        )}
      </div>
    </div>
  );
};

// --- CSS-IN-JS STYLES (Dark Theme) ---
const styles = {
  container: {
    background: "#111",
    padding: "20px",
    borderRadius: "16px",
    border: "1px solid #222",
    maxWidth: "100%",
    margin: "0 auto",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "20px",
    flexWrap: "wrap",
    gap: "10px",
  },
  title: {
    color: "#fff",
    margin: 0,
    fontFamily: "Cinzel, serif",
    fontSize: "1.2rem",
  },
  filters: {
    display: "flex",
    gap: "8px",
  },
  filterBtn: {
    border: "none",
    padding: "5px 12px",
    borderRadius: "20px",
    fontSize: "0.75rem",
    fontWeight: "bold",
    cursor: "pointer",
    transition: "0.2s",
  },
  list: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    maxHeight: "500px", // Makes it scrollable inside the dashboard
    overflowY: "auto",
    paddingRight: "5px",
  },
  card: {
    display: "flex",
    gap: "15px",
    padding: "12px",
    background: "#0a0a0a",
    borderRadius: "8px",
    textDecoration: "none",
    alignItems: "center",
    border: "1px solid #1a1a1a",
    transition: "background 0.2s",
  },
  imageContainer: {
    width: "60px",
    height: "60px",
    flexShrink: 0,
    borderRadius: "6px",
    overflow: "hidden",
  },
  image: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
  },
  placeholder: {
    width: "100%",
    height: "100%",
    background: "#111",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    flex: 1,
    overflow: "hidden",
  },
  meta: {
    display: "flex",
    justifyContent: "space-between",
    marginBottom: "4px",
    fontSize: "0.7rem",
  },
  source: {
    color: "#d4af37",
    fontWeight: "bold",
    textTransform: "uppercase",
  },
  date: {
    color: "#555",
    display: "flex",
    alignItems: "center",
  },
  headline: {
    color: "#eee",
    fontSize: "0.9rem",
    margin: "0 0 4px 0",
    fontWeight: "600",
    lineHeight: "1.3",
  },
  summary: {
    color: "#888",
    fontSize: "0.75rem",
    margin: 0,
    display: "-webkit-box",
    WebkitLineClamp: 1,
    WebkitBoxOrient: "vertical",
    overflow: "hidden",
  },
};

export default MarketNews;