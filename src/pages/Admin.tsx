import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase, isDemoModeActive } from '@/lib/supabase';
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
  LogOut,
  Menu,
  Cpu,
  ShoppingBag,
  Settings,
  Crown,
  Unlock,
  Search,
  X,
  History,
  ChevronDown,
} from 'lucide-react';
import ProductsModule from '@/components/admin/ProductsModule';
import ConfigModule from '@/components/admin/ConfigModule';
import ExpositoresModule from '@/components/admin/ExpositoresModule';
import SociosModule from '@/components/admin/SociosModule';
import AssociadosModule from '@/components/admin/AssociadosModule';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAdminStore } from '@/store/useAdminStore';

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

const baseMenuItems = [
  { name: 'Dashboard', icon: LayoutDashboard },
  { name: 'Produtos', icon: ShoppingBag },
  { name: 'Configurações', icon: Settings },
  { name: 'Associados', icon: Crown },
];

/** Superadmin-only menu items – only shown when userRole === 'superadmin'. */
const superadminOnlyItems = [
  { name: 'Máquinas', icon: Cpu },
  { name: 'Sócios', icon: Users },
];

/** Expositor context switcher rendered inside the sidebar. */
const ExpositorSwitcher = () => {
  const { selectedExpositorId, setSelectedExpositorId, expositores, userRole, userExpositorId } = useAdminStore();

  // Admin view (restricted): show a static badge with the linked machine name
  if (userRole === 'admin') {
    const linkedName = expositores.find((e) => e.id === userExpositorId)?.nome;
    return (
      <div className="px-4 pb-4">
        <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2 px-1">
          Sua Máquina
        </label>
        <div className="w-full bg-[#0F172A] border border-purple-500/30 rounded-xl h-10 px-3 flex items-center gap-2 text-sm">
          <span className="text-purple-400">🏪</span>
          <span className="text-slate-200 font-medium truncate">
            {linkedName || 'Não vinculada'}
          </span>
        </div>
      </div>
    );
  }

  // Superadmin view: full dropdown selector
  return (
    <div className="px-4 pb-4">
      <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2 px-1">
        Máquina
      </label>
      <Select
        value={selectedExpositorId ?? 'all'}
        onValueChange={(value) => setSelectedExpositorId(value === 'all' ? null : value)}
      >
        <SelectTrigger className="w-full bg-[#0F172A] border-slate-700 text-slate-200 rounded-xl h-10 text-sm focus:ring-blue-500/50">
          <SelectValue placeholder="Selecione a máquina" />
        </SelectTrigger>
        <SelectContent className="bg-[#1E293B] border-slate-700 text-slate-200">
          <SelectItem value="all" className="focus:bg-slate-800 focus:text-white">
            🌍 Visão Geral
          </SelectItem>
          {expositores.map((exp) => (
            <SelectItem
              key={exp.id}
              value={exp.id}
              className="focus:bg-slate-800 focus:text-white"
            >
              🏪 {exp.nome}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};

/** Shared navigation content used by both the desktop sidebar and the mobile Sheet. */
const SidebarNav = ({
  activeTab,
  onTabChange,
  onLogout,
  menuItems,
  userName,
  userEmail,
  isDemo,
}: {
  activeTab: string;
  onTabChange: (tab: string) => void;
  onLogout: () => void;
  menuItems: { name: string; icon: React.ElementType }[];
  userName: string;
  userEmail: string;
  isDemo: boolean;
}) => (
  <>
    <div className="p-6 flex items-center justify-between gap-2">
      <h1 className="text-xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
        ClubeHub Admin
      </h1>
      {isDemo && (
        <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
          Demo
        </span>
      )}
    </div>

    {/* Context Switcher */}
    <ExpositorSwitcher />

    <nav className="flex-1 px-4 space-y-2">
      {menuItems.map((item) => (
        <button
          key={item.name}
          onClick={() => onTabChange(item.name)}
          className={cn(
            "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group",
            activeTab === item.name 
              ? "bg-white/10 text-white shadow-sm border border-white/5" 
              : "text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          )}
        >
          <item.icon className={cn(
            "w-5 h-5",
            activeTab === item.name ? "text-white" : "text-slate-500 group-hover:text-slate-100"
          )} />
          <span className={cn(activeTab === item.name ? "font-bold" : "font-medium")}>{item.name}</span>
        </button>
      ))}
    </nav>

    <div className="p-4 border-t border-slate-700 space-y-4">
      <div className="flex items-center gap-3 px-2">
        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-500 to-purple-600 flex items-center justify-center text-xs font-bold text-white shrink-0">
          {userName.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1 overflow-hidden">
          <p className="text-sm font-medium truncate">{userName}</p>
          <p className="text-xs text-slate-500 truncate">{userEmail}</p>
        </div>
      </div>
      
      <button
        onClick={onLogout}
        className="w-full flex items-center gap-3 px-4 py-2 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-all duration-200"
      >
        <LogOut className="w-4 h-4" />
        <span className="text-sm font-medium">Sair do Painel</span>
      </button>
    </div>
  </>
);

const AdminPanel = () => {
  const [activeTab, setActiveTab] = useState('Dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [stats, setStats] = useState<DashboardStats>({
    faturamentoTotal: 0,
    vendasRealizadas: 0,
    maquinasAtivas: 0
  });
  const [lastSales, setLastSales] = useState<Venda[]>([]);
  const [loading, setLoading] = useState(true);
  // ── Histórico Completo de Vendas
  const [isAllSalesOpen, setIsAllSalesOpen] = useState(false);
  const [allSales, setAllSales] = useState<Venda[]>([]);
  const [allSalesLoading, setAllSalesLoading] = useState(false);
  const [salesSearchTerm, setSalesSearchTerm] = useState('');
  const [salesStatusFilter, setSalesStatusFilter] = useState<'todos' | 'aprovado' | 'cancelado' | 'pendente' | 'abertura'>('todos');
  const [salesPage, setSalesPage] = useState(0);
  const [userName, setUserName] = useState('Administrador');
  const [userEmail, setUserEmail] = useState('');
  const [isDemo, setIsDemo] = useState(false);
  const SALES_PAGE_SIZE = 50;
  const navigate = useNavigate();

  const selectedExpositorId = useAdminStore((s) => s.selectedExpositorId);
  const setSelectedExpositorId = useAdminStore((s) => s.setSelectedExpositorId);
  const refreshExpositores = useAdminStore((s) => s.refreshExpositores);
  const userRole = useAdminStore((s) => s.userRole);
  const setUserRole = useAdminStore((s) => s.setUserRole);
  const userExpositorId = useAdminStore((s) => s.userExpositorId);
  const setUserExpositorId = useAdminStore((s) => s.setUserExpositorId);

  // 🔒 RBAC: The effective expositor that MUST be used for all queries
  const isRestrictedAdmin = userRole === 'admin';
  const effectiveExpositorId = isRestrictedAdmin ? userExpositorId : selectedExpositorId;

  // Build menu items dynamically based on user role
  const menuItems = useMemo(() => {
    if (userRole === 'superadmin') {
      return [...baseMenuItems, ...superadminOnlyItems];
    }
    return baseMenuItems;
  }, [userRole]);

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      setUserRole(null);
      setUserExpositorId(null);
      setSelectedExpositorId(null);
      toast.success('Até logo!');
      navigate({ to: '/login' });
    } catch (error: any) {
      toast.error('Erro ao sair: ' + error.message);
    }
  };

  // ── Fetch all sales (sem limite) ───────────────────────────
  const fetchAllSales = useCallback(async () => {
    if (allSalesLoading) return;
    setAllSalesLoading(true);
    try {
      let query = supabase
        .from('vendas')
        .select('*')
        .order('created_at', { ascending: false });

      if (effectiveExpositorId) {
        query = query.eq('expositor_id', effectiveExpositorId);
      }

      const { data, error } = await query;
      if (error) throw error;
      setAllSales(data || []);
    } catch (err: any) {
      toast.error('Erro ao carregar histórico: ' + err.message);
    } finally {
      setAllSalesLoading(false);
    }
  }, [effectiveExpositorId, allSalesLoading]);

  const handleOpenAllSales = () => {
    setSalesPage(0);
    setSalesSearchTerm('');
    setSalesStatusFilter('todos');
    setIsAllSalesOpen(true);
    fetchAllSales();
  };

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    setIsMobileMenuOpen(false);
  };

  // Fetch user role + expositor_id from profiles table on mount
  useEffect(() => {
    const fetchUserProfile = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user) {
          navigate({ to: '/login' });
          return;
        }

        setIsDemo(isDemoModeActive());
        setUserEmail(session.user.email || '');

        const { data, error } = await supabase
          .from('profiles')
          .select('nome, role, expositor_id')
          .eq('id', session.user.id)
          .single();

        if (error) {
          // profiles table may not exist yet — fallback to 'superadmin' for dev
          console.warn('Tabela profiles não encontrada ou sem registro. Usando role "superadmin" como fallback.', error.message);
          setUserName(session.user.user_metadata?.nome || 'Administrador');
          setUserRole('superadmin');
          return;
        }

        const role = data?.role || 'cliente';
        const expositorId = data?.expositor_id || null;
        setUserName(data?.nome || session.user.user_metadata?.nome || 'Administrador');

        // 🚫 Route Guard: kick clients out immediately
        if (role === 'cliente' || (!role)) {
          toast.error('Acesso negado. Área restrita à equipe.');
          await supabase.auth.signOut();
          navigate({ to: '/login' });
          return;
        }

        setUserRole(role);
        setUserExpositorId(expositorId);

        // 🔒 Regra de Ouro: auto-lock context for admins (franqueados)
        if (role === 'admin' && expositorId) {
          setSelectedExpositorId(expositorId);
        } else if (role === 'superadmin') {
          setSelectedExpositorId(null);
        }
      } catch (error) {
        console.error('Erro ao buscar perfil:', error);
        // Fallback to superadmin so the panel remains usable in dev
        setUserRole('superadmin');
      }
    };

    fetchUserProfile();
  }, [setUserRole, setUserExpositorId, setSelectedExpositorId, navigate]);

  // Fetch expositores once on mount → cache in the global store
  useEffect(() => {
    refreshExpositores();
  }, [refreshExpositores]);

  // Re-fetch dashboard data whenever the effective expositor or role changes
  // 🛡️ RBAC: Wait for userRole to be loaded before fetching dashboard data
  useEffect(() => {
    // Don't fetch until auth has resolved (userRole is loaded)
    if (userRole === null) return;

    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        
        // 1. Buscar estatísticas de vendas
        // 🔒 RBAC: Admin Local SEMPRE filtra pelo seu expositor
        let salesQuery = supabase
          .from('vendas')
          .select('valor, status_pagamento');

        if (effectiveExpositorId) {
          salesQuery = salesQuery.eq('expositor_id', effectiveExpositorId);
        }

        const { data: vendas, error: salesError } = await salesQuery;

        // Contagem de máquinas — Admin Local SEMPRE vê 1
        let machineCount: number;
        if (isRestrictedAdmin) {
          // Admin vê apenas a sua máquina
          machineCount = 1;
        } else if (effectiveExpositorId) {
          // Superadmin com uma máquina selecionada no switcher
          machineCount = 1;
        } else {
          // Superadmin sem filtro — conta todas
          const { count, error: machinesError } = await supabase
            .from('expositores')
            .select('*', { count: 'exact', head: true });
          if (machinesError) throw machinesError;
          machineCount = count || 0;
        }

        if (salesError) throw salesError;

        const faturamento = vendas
          ? vendas.reduce((acc, curr) => acc + (curr.valor || 0), 0)
          : 0;

        setStats({
          faturamentoTotal: faturamento,
          vendasRealizadas: vendas?.length || 0,
          maquinasAtivas: machineCount
        });

        // 2. Buscar últimas 5 vendas
        // 🔒 RBAC: Mesmo filtro para as últimas vendas
        let latestQuery = supabase
          .from('vendas')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(5);

        if (effectiveExpositorId) {
          latestQuery = latestQuery.eq('expositor_id', effectiveExpositorId);
        }

        const { data: latestSales, error: latestError } = await latestQuery;

        if (latestError) throw latestError;
        setLastSales(latestSales || []);

      } catch (error) {
        console.error('Erro ao carregar dashboard:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [effectiveExpositorId, userRole]);

  return (
    <div className="flex h-screen bg-[#0F172A] text-slate-100 font-sans overflow-hidden">
      {/* ───────────────────────────────────────────────
          DESKTOP SIDEBAR – hidden on mobile, visible md+
         ─────────────────────────────────────────────── */}
      <aside className="hidden md:flex w-64 bg-[#1E293B] border-r border-slate-700 flex-col shrink-0">
        <SidebarNav
          activeTab={activeTab}
          onTabChange={handleTabChange}
          onLogout={handleLogout}
          menuItems={menuItems}
          userName={userName}
          userEmail={userEmail}
          isDemo={isDemo}
        />
      </aside>

      {/* ───────────────────────────────────────────────
          MOBILE SHEET – slide-in drawer from the left
         ─────────────────────────────────────────────── */}
      <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
        <SheetContent
          side="left"
          className="w-72 bg-[#1E293B] border-r border-slate-700 p-0 flex flex-col md:hidden"
        >
          <SheetTitle className="sr-only">Menu de navegação</SheetTitle>
          <SidebarNav
            activeTab={activeTab}
            onTabChange={handleTabChange}
            onLogout={handleLogout}
            menuItems={menuItems}
            userName={userName}
            userEmail={userEmail}
            isDemo={isDemo}
          />
        </SheetContent>
      </Sheet>

      {/* ───────────────────────────────────────────────
          MAIN CONTENT AREA
         ─────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* MOBILE HEADER – visible only on small screens */}
        <header className="flex md:hidden items-center justify-between bg-[#1E293B] border-b border-slate-700 px-4 py-3 shrink-0">
          <button
            onClick={() => setIsMobileMenuOpen(true)}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            aria-label="Abrir menu"
          >
            <Menu className="w-6 h-6" />
          </button>

          <h1 className="text-lg font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
            Smart Admin
          </h1>

          {/* Avatar placeholder to balance the header */}
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-500 to-purple-600" />
        </header>

        {/* SCROLLABLE CONTENT */}
        <main className="flex-1 overflow-y-auto p-4 md:p-8 lg:p-12">
          <header className="mb-6 md:mb-10">
            <h2 className="text-2xl md:text-3xl font-bold text-white">{activeTab}</h2>
            <p className="text-slate-400 mt-1 md:mt-2 text-sm md:text-base">
              {activeTab === 'Dashboard' ? 'Bem-vindo ao centro de controle.' : `Gerencie seu ${activeTab.toLowerCase()}.`}
            </p>
          </header>

          {activeTab === 'Dashboard' ? (
            <div className="space-y-6 md:space-y-10">
              {/* KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 md:gap-6">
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
                    "relative overflow-hidden bg-[#1E293B] p-5 md:p-6 rounded-2xl border border-slate-700 shadow-xl"
                  )}>
                    <div className={cn("absolute top-0 right-0 w-32 h-32 bg-gradient-to-br -mr-10 -mt-10 blur-3xl opacity-20", kpi.color)} />
                    <div className="relative z-10">
                      <div className="flex items-center justify-between mb-3 md:mb-4">
                        <span className="text-slate-400 font-medium text-sm md:text-base">{kpi.label}</span>
                        <kpi.icon className={cn("w-5 h-5 md:w-6 md:h-6", kpi.iconColor)} />
                      </div>
                      <div className="text-2xl md:text-3xl font-bold text-white">{kpi.value}</div>
                      <div className="mt-3 md:mt-4 flex items-center text-xs text-emerald-400 gap-1">
                        <TrendingUp className="w-3 h-3" />
                        <span>Atualizado em tempo real</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Last Sales Table */}
              <div className="bg-[#1E293B] rounded-2xl border border-slate-700 shadow-xl overflow-hidden">
                <div className="p-4 md:p-6 border-b border-slate-700 flex items-center justify-between">
                  <h3 className="text-lg md:text-xl font-semibold text-white">Últimas Vendas</h3>
                  <button
                    onClick={handleOpenAllSales}
                    className="text-sm text-blue-400 hover:text-blue-300 transition-colors flex items-center gap-1.5 font-medium"
                  >
                    <History className="w-3.5 h-3.5" />
                    Ver histórico completo
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left min-w-full md:min-w-[500px]">
                    <thead className="hidden md:table-header-group">
                      <tr className="bg-slate-800/50 text-slate-400 text-xs md:text-sm uppercase tracking-wider">
                        <th className="px-4 md:px-6 py-3 md:py-4 font-semibold">Data</th>
                        <th className="px-4 md:px-6 py-3 md:py-4 font-semibold">Valor</th>
                        <th className="px-4 md:px-6 py-3 md:py-4 font-semibold">Status</th>
                        <th className="px-4 md:px-6 py-3 md:py-4 font-semibold text-right">ID</th>
                      </tr>
                    </thead>
                    <tbody className="block md:table-row-group divide-y md:divide-y divide-slate-700/50 p-3 md:p-0">
                      {lastSales.length > 0 ? (
                        lastSales.map((venda) => (
                          <tr key={venda.id} className="block md:table-row bg-[#1E293B] hover:bg-slate-800/30 transition-colors mb-4 md:mb-0 border border-slate-700 md:border-none rounded-xl md:rounded-none shadow-sm md:shadow-none overflow-hidden">
                            <td className="flex justify-between items-center md:table-cell px-4 md:px-6 py-3 md:py-4 border-b border-slate-700/50 md:border-none">
                              <span className="md:hidden text-[10px] text-slate-500 font-bold uppercase tracking-wider">Data</span>
                              <div className="flex items-center gap-2 md:gap-3 text-right md:text-left">
                                <Calendar className="w-4 h-4 text-slate-500 shrink-0 hidden md:block" />
                                <span className="text-slate-300 text-sm whitespace-nowrap">
                                  {format(new Date(venda.created_at.endsWith('Z') || venda.created_at.includes('+') ? venda.created_at : venda.created_at + 'Z'), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                                </span>
                              </div>
                            </td>
                            <td className="flex justify-between items-center md:table-cell px-4 md:px-6 py-3 md:py-4 border-b border-slate-700/50 md:border-none">
                              <span className="md:hidden text-[10px] text-slate-500 font-bold uppercase tracking-wider">Valor</span>
                              <span className="font-semibold text-white text-sm whitespace-nowrap">
                                {venda.valor === 0 
                                  ? "—" 
                                  : `R$ ${venda.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
                              </span>
                            </td>
                            <td className="flex justify-between items-center md:table-cell px-4 md:px-6 py-3 md:py-4 border-b border-slate-700/50 md:border-none">
                              <span className="md:hidden text-[10px] text-slate-500 font-bold uppercase tracking-wider">Status</span>
                              {venda.valor === 0 ? (
                                <span className="px-2.5 md:px-3 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap bg-slate-500/10 text-slate-400 border-slate-500/20 flex items-center gap-1 w-max">
                                  <Unlock className="w-3 h-3" /> Abertura Admin
                                </span>
                              ) : (
                                <span className={cn(
                                  "px-2.5 md:px-3 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap inline-flex items-center w-max",
                                  venda.status_pagamento === 'aprovado' || venda.status_pagamento === 'pago'
                                    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                    : venda.status_pagamento === 'cancelado'
                                      ? "bg-red-500/10 text-red-400 border-red-500/20"
                                      : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                                )}>
                                  {venda.status_pagamento === 'aprovado' || venda.status_pagamento === 'pago' 
                                    ? 'Aprovado' 
                                    : venda.status_pagamento === 'cancelado' 
                                      ? 'Cancelado' 
                                      : 'Pendente'}
                                </span>
                              )}
                            </td>
                            <td className="flex justify-between items-center md:table-cell px-4 md:px-6 py-3 md:py-4 text-right text-slate-500 text-[11px] font-mono bg-slate-800/20 md:bg-transparent">
                              <span className="md:hidden text-[10px] text-slate-500 font-bold uppercase tracking-wider">ID</span>
                              #{venda.id.slice(0, 8)}
                            </td>
                          </tr>
                        ))
                      ) : loading ? (
                        [1, 2, 3].map(i => (
                          <tr key={i} className="animate-pulse bg-[#1E293B] block md:table-row border-b border-slate-700/50 md:border-none mb-4 md:mb-0">
                            <td className="hidden md:table-cell px-6 py-4"><div className="h-4 w-32 bg-slate-700 rounded" /></td>
                            <td className="flex justify-between items-center md:table-cell px-4 md:px-6 py-3 md:py-4 border-b border-slate-700/50 md:border-none">
                              <span className="md:hidden text-[10px] text-slate-500 font-bold uppercase tracking-wider">Valor</span>
                              <div className="h-4 w-16 bg-slate-700 rounded" />
                            </td>
                            <td className="hidden md:table-cell px-6 py-4"><div className="h-6 w-20 bg-slate-700 rounded-full" /></td>
                            <td className="hidden md:table-cell px-6 py-4"><div className="h-4 w-16 bg-slate-700 rounded ml-auto" /></td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={4} className="px-6 py-16 text-center">
                            <div className="flex flex-col items-center justify-center">
                              <div className="w-16 h-16 bg-slate-800/50 rounded-full flex items-center justify-center mb-4">
                                <ShoppingCart className="w-8 h-8 text-slate-500" />
                              </div>
                              <p className="text-slate-400 font-medium">Nenhuma venda registrada ainda.</p>
                              <p className="text-slate-500 text-sm mt-1">As vendas do seu expositor aparecerão aqui.</p>
                            </div>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : activeTab === 'Produtos' ? (
            <ProductsModule />
          ) : activeTab === 'Configurações' ? (
            <ConfigModule />
          ) : activeTab === 'Associados' ? (
            <AssociadosModule />
          ) : activeTab === 'Máquinas' ? (
            <ExpositoresModule />
          ) : activeTab === 'Sócios' ? (
            <SociosModule />
          ) : (
            <div className="flex flex-col items-center justify-center h-[50vh] text-slate-500 border-2 border-dashed border-slate-800 rounded-3xl">
              <Package className="w-12 h-12 md:w-16 md:h-16 mb-4 opacity-20" />
              <p className="text-base md:text-lg text-center px-4">Módulo de {activeTab} em desenvolvimento.</p>
            </div>
          )}
        </main>
      </div>
      {/* ── Histórico Completo de Vendas ────────────────────── */}
      <Sheet open={isAllSalesOpen} onOpenChange={setIsAllSalesOpen}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-4xl bg-[#0F172A] border-slate-700 text-slate-100 p-0 flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700 shrink-0">
            <div>
              <SheetTitle className="text-white font-bold text-xl flex items-center gap-2">
                <History className="w-5 h-5 text-blue-400" />
                Histórico Completo de Vendas
              </SheetTitle>
              <p className="text-slate-400 text-sm mt-0.5">
                {allSales.length} registro{allSales.length !== 1 ? 's' : ''} encontrado{allSales.length !== 1 ? 's' : ''}
              </p>
            </div>
            <button
              onClick={() => setIsAllSalesOpen(false)}
              className="p-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Filters */}
          <div className="px-6 py-3 border-b border-slate-700/50 flex flex-col sm:flex-row gap-3 shrink-0">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="text"
                placeholder="Buscar por ID..."
                value={salesSearchTerm}
                onChange={(e) => { setSalesSearchTerm(e.target.value); setSalesPage(0); }}
                className="w-full pl-9 pr-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/30"
              />
            </div>
            {/* Status filter */}
            <select
              value={salesStatusFilter}
              onChange={(e) => { setSalesStatusFilter(e.target.value as any); setSalesPage(0); }}
              className="bg-slate-800 border border-slate-700 rounded-lg text-sm text-slate-200 px-3 py-2 focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="todos">Todos os status</option>
              <option value="aprovado">Aprovado</option>
              <option value="pendente">Pendente</option>
              <option value="cancelado">Cancelado</option>
              <option value="abertura">Abertura Admin</option>
            </select>
          </div>

          {/* Table */}
          <div className="flex-1 overflow-auto">
            {allSalesLoading ? (
              <div className="flex flex-col items-center justify-center h-64 gap-3">
                <div className="w-8 h-8 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                <p className="text-slate-400 text-sm">Carregando histórico...</p>
              </div>
            ) : (() => {
              const filtered = allSales.filter(v => {
                const matchSearch = !salesSearchTerm || v.id.toLowerCase().includes(salesSearchTerm.toLowerCase());
                const matchStatus =
                  salesStatusFilter === 'todos' ? true :
                  salesStatusFilter === 'abertura' ? v.valor === 0 :
                  salesStatusFilter === 'aprovado' ? (v.status_pagamento === 'aprovado' || v.status_pagamento === 'pago') && v.valor !== 0 :
                  salesStatusFilter === 'cancelado' ? v.status_pagamento === 'cancelado' && v.valor !== 0 :
                  v.status_pagamento === 'pendente' && v.valor !== 0;
                return matchSearch && matchStatus;
              });
              const paginated = filtered.slice(0, (salesPage + 1) * SALES_PAGE_SIZE);
              const hasMore = filtered.length > paginated.length;

              if (filtered.length === 0) return (
                <div className="flex flex-col items-center justify-center h-64 gap-3">
                  <ShoppingCart className="w-12 h-12 text-slate-600" />
                  <p className="text-slate-400">Nenhuma venda encontrada com os filtros aplicados.</p>
                </div>
              );

              return (
                <>
                  <table className="w-full text-left">
                    <thead className="bg-slate-800/60 sticky top-0 z-10">
                      <tr className="text-slate-400 text-xs uppercase tracking-wider">
                        <th className="px-6 py-3 font-semibold">Data</th>
                        <th className="px-6 py-3 font-semibold">Valor</th>
                        <th className="px-6 py-3 font-semibold">Status</th>
                        <th className="px-6 py-3 font-semibold text-right">ID</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700/40">
                      {paginated.map((venda) => (
                        <tr key={venda.id} className="hover:bg-slate-800/30 transition-colors">
                          {/* Data */}
                          <td className="px-6 py-3.5">
                            <div className="flex items-center gap-2">
                              <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                              <span className="text-slate-300 text-sm whitespace-nowrap">
                                {format(
                                  new Date(venda.created_at.endsWith('Z') || venda.created_at.includes('+') ? venda.created_at : venda.created_at + 'Z'),
                                  'dd/MM/yyyy HH:mm',
                                  { locale: ptBR }
                                )}
                              </span>
                            </div>
                          </td>
                          {/* Valor */}
                          <td className="px-6 py-3.5">
                            <span className="font-semibold text-white text-sm whitespace-nowrap">
                              {venda.valor === 0
                                ? '—'
                                : `R$ ${Number(venda.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
                            </span>
                          </td>
                          {/* Status */}
                          <td className="px-6 py-3.5">
                            {venda.valor === 0 ? (
                              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap bg-slate-500/10 text-slate-400 border-slate-500/20 flex items-center gap-1 w-max">
                                <Unlock className="w-3 h-3" /> Abertura Admin
                              </span>
                            ) : (
                              <span className={cn(
                                'px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap inline-flex items-center w-max',
                                venda.status_pagamento === 'aprovado' || venda.status_pagamento === 'pago'
                                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                  : venda.status_pagamento === 'cancelado'
                                  ? 'bg-red-500/10 text-red-400 border-red-500/20'
                                  : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                              )}>
                                {venda.status_pagamento === 'aprovado' || venda.status_pagamento === 'pago'
                                  ? 'Aprovado'
                                  : venda.status_pagamento === 'cancelado'
                                  ? 'Cancelado'
                                  : 'Pendente'}
                              </span>
                            )}
                          </td>
                          {/* ID */}
                          <td className="px-6 py-3.5 text-right">
                            <span className="text-slate-500 text-[11px] font-mono">#{venda.id.slice(0, 8)}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {hasMore && (
                    <div className="flex justify-center py-4">
                      <button
                        onClick={() => setSalesPage(p => p + 1)}
                        className="flex items-center gap-2 px-5 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-lg text-sm text-slate-300 font-medium transition-colors"
                      >
                        <ChevronDown className="w-4 h-4" />
                        Carregar mais ({filtered.length - paginated.length} restantes)
                      </button>
                    </div>
                  )}
                </>
              );
            })()}
          </div>

          {/* Footer summary */}
          {!allSalesLoading && allSales.length > 0 && (
            <div className="px-6 py-3 border-t border-slate-700 bg-slate-800/30 shrink-0 flex items-center justify-between">
              <span className="text-slate-400 text-xs">
                Faturamento total (aprovados):
              </span>
              <span className="text-emerald-400 font-bold text-sm">
                R$ {allSales
                  .filter(v => (v.status_pagamento === 'aprovado' || v.status_pagamento === 'pago') && v.valor !== 0)
                  .reduce((acc, v) => acc + Number(v.valor), 0)
                  .toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default AdminPanel;