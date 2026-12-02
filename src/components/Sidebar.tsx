import React from 'react';
import { LayoutDashboard, ClipboardList, Package, Users, Wrench, DollarSign } from 'lucide-react';

export type TabType = 'dashboard' | 'os' | 'inventory' | 'clients' | 'technicians' | 'financial';

interface SidebarProps {
  currentTab: TabType;
  setCurrentTab: (tab: TabType) => void;
  osCount: number;
  lowStockCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  setCurrentTab,
  osCount,
  lowStockCount
}) => {
  const menuItems = [
    { id: 'dashboard', label: 'Visão Geral', icon: LayoutDashboard },
    { id: 'os', label: 'Ordens de Serviço', icon: ClipboardList, badge: osCount },
    { id: 'inventory', label: 'Estoque & Mov.', icon: Package, badge: lowStockCount, badgeColor: 'bg-rose-500' },
    { id: 'clients', label: 'Clientes', icon: Users },
    { id: 'technicians', label: 'Técnicos', icon: Wrench },
    { id: 'financial', label: 'Financeiro & Caixa', icon: DollarSign },
  ];

  return (
    <aside className="w-full md:w-64 bg-slate-900 border-r border-slate-800 flex flex-col shrink-0">
      <div className="p-4 hidden md:block">
        <p className="text-xs uppercase tracking-wider text-slate-500 font-bold px-3">Menu Principal</p>
      </div>
      <nav className="flex md:flex-col overflow-x-auto md:overflow-x-visible p-2 md:p-3 space-x-1 md:space-x-0 md:space-y-1.5 scrollbar-none">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setCurrentTab(item.id as TabType)}
              className={`flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-cyan-500/20 to-blue-500/20 text-cyan-400 border border-cyan-500/30 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center space-x-3">
                <Icon className={`w-5 h-5 ${isActive ? 'text-cyan-400' : 'text-slate-500'}`} />
                <span className="font-semibold">{item.label}</span>
              </div>
              {item.badge !== undefined && item.badge > 0 && (
                <span className={`ml-2 px-2 py-0.5 text-xs rounded-full font-bold text-white ${item.badgeColor || 'bg-cyan-500'}`}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer Info inside sidebar */}
      <div className="mt-auto p-4 hidden md:block border-t border-slate-800/80">
        <div className="bg-slate-800/40 rounded-xl p-3 border border-slate-700/50">
          <p className="text-xs font-semibold text-slate-300">TEC. MOV. Oficina</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Versão 2.4 Pro - Rápido e Seguro</p>
        </div>
      </div>
    </aside>
  );
};
