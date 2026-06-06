import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useNavigate } from '@tanstack/react-router';
import { 
  LayoutDashboard, 
  Package, 
  Users, 
  TrendingUp, 
  ShoppingCart, 
  Monitor,
  Calendar,
  DollarSign,
  LogOut
} from 'lucide-react';
import InventoryModule from '@/components/admin/InventoryModule';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';

interface DashboardStats {
  faturamentoTotal: number;
  vendasRealizadas: number;
  maquinasAtivas: number;
}

interface Venda {
  id: string;
  valor: number;
  status_pagamento: string;
  created_at: string;
}

const AdminPanel = () => {
  const [activeTab, setActiveTab] = useState('Dashboard');
  const [stats, setStats] = useState<DashboardStats>({
    faturamentoTotal: 0,
    vendasRealizadas: 0,
    maquinasAtivas: 0
  });
  const [lastSales, setLastSales] = useState<Venda[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      toast.success('Até logo!');
      navigate({ to: '/login' });
    } catch (error: any) {
      toast.error('Erro ao sair: ' + error.message);
    }
  };

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        
        // 1. Buscar estatísticas
        const { data: vendas, error: salesError } = await supabase
          .from('vendas')
          .select('valor, status_pagamento');
        
        const { count: countMaquinas, error: machinesError } = await supabase
          .from('expositores')
          .select('*', { count: 'exact', head: true });

        if (salesError) throw salesError;
        if (machinesError) throw machinesError;

        const faturamento = vendas
          ? vendas.reduce((acc, curr) => acc + (curr.valor || 0), 0)
          : 0;

        setStats({
          faturamentoTotal: faturamento,
          vendasRealizadas: vendas?.length || 0,
          maquinasAtivas: countMaquinas || 0
        });

        // 2. Buscar últimas 5 vendas
        const { data: latestSales, error: latestError } = await supabase
          .from('vendas')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(5);

        if (latestError) throw latestError;
        setLastSales(latestSales || []);

      } catch (error) {
        console.error('Erro ao carregar dashboard:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const menuItems = [
    { name: 'Dashboard', icon: LayoutDashboard },
    { name: 'Estoque', icon: Package },
    { name: 'Sócios', icon: Users },
  ];

  return (
    <div className="flex h-screen bg-[#0F172A] text-slate-100 font-sans overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-[#1E293B] border-r border-slate-700 flex flex-col">
        <div className="p-6">
          <h1 className="text-xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
            Smart Admin
          </h1>
        </div>
        
        <nav className="flex-1 px-4 space-y-2">
          {menuItems.map((item) => (
            <button
              key={item.name}
              onClick={() => setActiveTab(item.name)}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group",
                activeTab === item.name 
                  ? "bg-blue-600/10 text-blue-400 border border-blue-600/20" 
                  : "text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              )}
            >
              <item.icon className={cn(
                "w-5 h-5",
                activeTab === item.name ? "text-blue-400" : "text-slate-500 group-hover:text-slate-100"
              )} />
              <span className="font-medium">{item.name}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-700 space-y-4">
          <div className="flex items-center gap-3 px-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-500 to-purple-600" />
            <div className="flex-1 overflow-hidden">
              <p className="text-sm font-medium truncate">Administrador</p>
              <p className="text-xs text-slate-500 truncate">admin@smart.com</p>
            </div>
          </div>
          
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-2 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-all duration-200"
          >
            <LogOut className="w-4 h-4" />
            <span className="text-sm font-medium">Sair do Painel</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-8 lg:p-12">
        <header className="mb-10">
          <h2 className="text-3xl font-bold text-white">{activeTab}</h2>
          <p className="text-slate-400 mt-2">
            {activeTab === 'Dashboard' ? 'Bem-vindo ao centro de controle.' : `Gerencie seu ${activeTab.toLowerCase()}.`}
          </p>
        </header>

        {activeTab === 'Dashboard' ? (
          <div className="space-y-10">
            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                { 
                  label: 'Faturamento Total', 
                  value: `R$ ${stats.faturamentoTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, 
                  icon: DollarSign,
                  color: 'from-emerald-500/20 to-emerald-600/5',
                  iconColor: 'text-emerald-400'
                },
                { 
                  label: 'Vendas Realizadas', 
                  value: stats.vendasRealizadas, 
                  icon: ShoppingCart,
                  color: 'from-blue-500/20 to-blue-600/5',
                  iconColor: 'text-blue-400'
                },
                { 
                  label: 'Máquinas Ativas', 
                  value: stats.maquinasAtivas, 
                  icon: Monitor,
                  color: 'from-purple-500/20 to-purple-600/5',
                  iconColor: 'text-purple-400'
                },
              ].map((kpi) => (
                <div key={kpi.label} className={cn(
                  "relative overflow-hidden bg-[#1E293B] p-6 rounded-2xl border border-slate-700 shadow-xl"
                )}>
                  <div className={cn("absolute top-0 right-0 w-32 h-32 bg-gradient-to-br -mr-10 -mt-10 blur-3xl opacity-20", kpi.color)} />
                  <div className="relative z-10">
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-slate-400 font-medium">{kpi.label}</span>
                      <kpi.icon className={cn("w-6 h-6", kpi.iconColor)} />
                    </div>
                    <div className="text-3xl font-bold text-white">{kpi.value}</div>
                    <div className="mt-4 flex items-center text-xs text-emerald-400 gap-1">
                      <TrendingUp className="w-3 h-3" />
                      <span>Atualizado em tempo real</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Last Sales Table */}
            <div className="bg-[#1E293B] rounded-2xl border border-slate-700 shadow-xl overflow-hidden">
              <div className="p-6 border-b border-slate-700 flex items-center justify-between">
                <h3 className="text-xl font-semibold text-white">Últimas Vendas</h3>
                <button className="text-sm text-blue-400 hover:text-blue-300 transition-colors">Ver tudo</button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-slate-800/50 text-slate-400 text-sm uppercase tracking-wider">
                      <th className="px-6 py-4 font-semibold">Data</th>
                      <th className="px-6 py-4 font-semibold">Valor</th>
                      <th className="px-6 py-4 font-semibold">Status</th>
                      <th className="px-6 py-4 font-semibold text-right">ID</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700/50">
                    {lastSales.length > 0 ? (
                      lastSales.map((venda) => (
                        <tr key={venda.id} className="hover:bg-slate-800/30 transition-colors">
                          <td className="px-6 py-4 flex items-center gap-3">
                            <Calendar className="w-4 h-4 text-slate-500" />
                            <span className="text-slate-300">
                              {format(new Date(venda.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <span className="font-semibold text-white">
                              R$ {venda.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <span className={cn(
                              "px-3 py-1 rounded-full text-xs font-medium border",
                              venda.status_pagamento === 'pago' 
                                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" 
                                : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                            )}>
                              {venda.status_pagamento === 'pago' ? 'Aprovado' : 'Pendente'}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right text-slate-500 text-xs font-mono">
                            #{venda.id.slice(0, 8)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="px-6 py-10 text-center text-slate-500">
                          {loading ? 'Carregando vendas...' : 'Nenhuma venda registrada ainda.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : activeTab === 'Estoque' ? (
          <InventoryModule />
        ) : (
          <div className="flex flex-col items-center justify-center h-[50vh] text-slate-500 border-2 border-dashed border-slate-800 rounded-3xl">
            <Package className="w-16 h-16 mb-4 opacity-20" />
            <p className="text-lg">Módulo de {activeTab} em desenvolvimento.</p>
          </div>
        )}
      </main>
    </div>
  );
};

export default AdminPanel;