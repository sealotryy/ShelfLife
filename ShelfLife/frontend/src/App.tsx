import { NavLink, Route, Routes, useLocation } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import Scan from "./pages/Scan";
import Recipes from "./pages/Recipes";
import Shopping from "./pages/Shopping";
import { useSwipeNavigation } from "./swipe";

const link = ({ isActive }: { isActive: boolean }) =>
  `px-3 py-2 rounded-lg text-sm font-medium ${
    isActive ? "bg-emerald-600 text-white" : "text-slate-600 hover:bg-slate-100"
  }`;

export default function App() {
  const from = useSwipeNavigation();   // on phones, swipe left/right to change page
  const { pathname } = useLocation();
  return (
    <div className="min-h-screen text-slate-900">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 p-4">
          <h1 className="text-xl font-bold text-emerald-700">ShelfLife</h1>
          <nav className="flex flex-wrap gap-1 sm:gap-2">
            <NavLink to="/" end className={link}>Inventory</NavLink>
            <NavLink to="/scan" className={link}>Scan</NavLink>
            <NavLink to="/recipes" className={link}>Recipes</NavLink>
            <NavLink to="/shopping-list" className={link}>Shopping</NavLink>
          </nav>
        </div>
      </header>
      <main key={pathname} className={`mx-auto max-w-5xl p-4 ${from ? `page-from-${from}` : ""}`}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/scan" element={<Scan />} />
          <Route path="/recipes" element={<Recipes />} />
          {/* not "/shopping": in the one-server app that path is the API */}
          <Route path="/shopping-list" element={<Shopping />} />
        </Routes>
      </main>
      <footer className="mx-auto max-w-5xl p-4 text-xs text-slate-500">
        Freshness dates are estimates for organization only, not food-safety guarantees.
      </footer>
    </div>
  );
}
