import { auth } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useState, useEffect } from "react";
import logo from "../assets/logo.jpg"; 

export default function Navbar() {
  const { user } = useAuth();
  const [isVisible, setIsVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      
      if (currentScrollY > lastScrollY && currentScrollY > 50) {
        // Scrolling DOWN -> Hide
        setIsVisible(false);
      } else {
        // Scrolling UP -> Show
        setIsVisible(true);
      }
      setLastScrollY(currentScrollY);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, [lastScrollY]);

  return (
    <nav className={`navbar ${isVisible ? "nav-show" : "nav-hide"}`}>
      {/* BRANDING */}
      <div className="logo-container">
        <img src={logo} alt="FinCore" className="logo-img" />
        <h2 className="nav-title">FINCORE</h2>
      </div>
      
      {/* LOGOUT */}
      {user && (
        <button onClick={() => auth.signOut()} className="btn-logout">
          LOGOUT
        </button>
      )}
    </nav>
  );
}