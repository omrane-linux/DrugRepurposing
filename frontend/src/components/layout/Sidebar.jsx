import React from 'react';
import { NavLink } from 'react-router-dom';
import { Activity, LayoutDashboard, History, Network, Stethoscope } from 'lucide-react';
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const Sidebar = () => {
  const links = [
    { to: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} /> },
    { to: '/prediction/new', label: 'New Prediction', icon: <Stethoscope size={20} /> },
    { to: '/history', label: 'Analysis History', icon: <History size={20} /> },
    { to: '/digital-twin', label: 'Digital Twin', icon: <Network size={20} /> },
  ];

  return (
    <div className="w-64 border-r border-border bg-card h-screen flex flex-col hidden md:flex">
      <div className="p-6 flex items-center gap-3 border-b border-border">
        <Activity className="text-primary" size={28} />
        <h1 className="font-bold text-xl tracking-tight text-foreground">NeoRepurpose</h1>
      </div>
      <nav className="flex-1 p-4 space-y-2">
        {links.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            className={({ isActive }) => cn(
              "flex items-center gap-3 px-4 py-3 rounded-md transition-colors font-medium text-sm",
              isActive 
                ? "bg-primary/10 text-primary" 
                : "text-muted-foreground hover:bg-secondary hover:text-foreground"
            )}
          >
            {link.icon}
            {link.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
};

export default Sidebar;
