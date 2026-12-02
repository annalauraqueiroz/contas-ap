import React from 'react';
import {
  CreditCard as CardIcon,
  LayoutDashboard,
  PiggyBank,
  Plus,
  Users,
} from 'lucide-react';

export type TabId = 'overview' | 'cards' | 'couple' | 'piggy' | 'annual';

interface BottomNavProps {
  activeTab: TabId;
  coupleTabLabel: string;
  onSelectTab: (tab: TabId) => void;
  onOpenAddModal: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  coupleTabLabel,
  onSelectTab,
  onOpenAddModal,
}) => {
  const leftTabs: Array<{
    id: TabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'overview', label: 'Resumo', icon: LayoutDashboard },
    { id: 'cards', label: 'Cartões', icon: CardIcon },
  ];

  const rightTabs: Array<{
    id: TabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'couple', label: coupleTabLabel, icon: Users },
    { id: 'piggy', label: 'PigBank', icon: PiggyBank },
  ];

  const renderTab = (tab: {
    id: TabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }) => {
    const Icon = tab.icon;
    const active = activeTab === tab.id;
    return (
      <button
        key={tab.id}
        type="button"
        onClick={() => onSelectTab(tab.id)}
        className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition ${
          active ? 'text-emerald-700 font-bold' : 'text-slate-400 hover:text-slate-600'
        }`}
      >
        <Icon className={`w-5 h-5 ${active ? 'stroke-[2.5]' : 'stroke-[1.9]'}`} />
        <span className="text-[11px] mt-0.5 truncate max-w-full px-1">{tab.label}</span>
      </button>
    );
  };

  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200/80 pb-safe shadow-[0_-4px_20px_rgba(15,23,42,0.06)]">
      <div className="max-w-xl mx-auto grid grid-cols-5 items-end px-1.5 pt-1.5">
        {leftTabs.map(renderTab)}

        {/* Botão central + Gasto integrado na barra (nunca sobrepõe conteúdo nem fica atrás do menu no iPhone) */}
        <div className="flex flex-col items-center justify-center -mt-4 pb-1">
          <button
            type="button"
            onClick={onOpenAddModal}
            className="w-12 h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white shadow-lg shadow-emerald-600/35 flex items-center justify-center transition ring-4 ring-white"
            aria-label="Lançar novo gasto"
          >
            <Plus className="w-6 h-6 stroke-[2.5]" />
          </button>
          <span className="text-[10px] font-bold text-emerald-700 mt-0.5 leading-tight">
            Gasto
          </span>
        </div>

        {rightTabs.map(renderTab)}
      </div>
    </nav>
  );
};
