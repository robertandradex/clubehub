import React, { useState, useEffect } from 'react';
import {
  UserCheck,
  UserX,
  RefreshCw,
  Copy,
  X,
  Search,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Ticket,
  Users,
  CalendarDays,
  Pencil,
  Loader2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useAdminStore } from '@/store/useAdminStore';
import { supabase } from '@/lib/supabase';

// ── Types (prepared for backend integration) ─────────────
type AssociadoStatus = 'ativo' | 'pendente' | 'inadimplente' | 'suspenso';

interface Associado {
  id: string;
  created_at: string; // ISO date
  validade: string | null; // ISO date
  status: AssociadoStatus;
  profiles?: {
    nome: string;
  };
}

// ── Helpers ──────────────────────────────────────────────
const statusConfig: Record<AssociadoStatus, { label: string; color: string; bg: string; border: string; icon: React.ElementType }> = {
  ativo: { label: 'Ativo', color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', icon: CheckCircle2 },
  pendente: { label: 'Pendente', color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/20', icon: Clock },
  inadimplente: { label: 'Vencido', color: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/20', icon: AlertTriangle },
  suspenso: { label: 'Suspenso', color: 'text-slate-400', bg: 'bg-slate-500/10', border: 'border-slate-500/20', icon: UserX },
};

/** Compute the effective display status (auto-inadimplência) */
const getEffectiveStatus = (a: Associado): AssociadoStatus => {
  if (a.status === 'suspenso') return 'suspenso';
  if (a.status === 'pendente') return 'pendente';
  // Auto-inadimplência: if validade < today
  if (a.validade && new Date(a.validade) < new Date()) return 'inadimplente';
  return a.status;
};

const addDays = (dateStr: string | null, days: number): string => {
  const base = dateStr && new Date(dateStr) > new Date()
    ? new Date(dateStr)
    : new Date();
  base.setDate(base.getDate() + days);
  return base.toISOString();
};

const generateInviteCode = (): string => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = 'GREMIO-';
  for (let i = 0; i < 4; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

const formatDate = (iso: string | null | undefined): string => {
  if (!iso) return '-';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('pt-BR');
};

// ── Component ────────────────────────────────────────────
const AssociadosModule = () => {
  const [search, setSearch] = useState('');
  const [associados, setAssociados] = useState<Associado[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [isGeneratingInvite, setIsGeneratingInvite] = useState(false);

  // Date editor state
  const [editingDateId, setEditingDateId] = useState<string | null>(null);
  const [editingDateValue, setEditingDateValue] = useState('');

  const expositores = useAdminStore((s) => s.expositores);
  const userRole = useAdminStore((s) => s.userRole);
  const userExpositorId = useAdminStore((s) => s.userExpositorId);
  const selectedExpositorId = useAdminStore((s) => s.selectedExpositorId);
  const isRestricted = userRole === 'admin';
  const effectiveExpositorId = isRestricted ? userExpositorId : selectedExpositorId;

  const expositorName = expositores.find((e) => e.id === effectiveExpositorId)?.nome || 'Expositor';

  // Data fetching
  useEffect(() => {
    if (effectiveExpositorId) {
      fetchAssociados();
    } else {
      setAssociados([]);
    }
  }, [effectiveExpositorId]);

  const fetchAssociados = async () => {
    try {
      console.log("📍 Buscando associados para o Expositor:", effectiveExpositorId);
      setIsLoading(true);
      const { data, error } = await supabase
        .from('associados')
        .select('*, profiles(nome)')
        .eq('expositor_id', effectiveExpositorId);
        
      if (error) {
        console.error("❌ Erro ao buscar lista:", error.message, error.details);
        toast.error("Erro ao carregar associados");
        return;
      }
      // If we need to order them, we can do it in JS or just leave it if not strictly required,
      // but to match the request "EXATAMENTE esta query", I'm leaving it without .order unless requested.
      setAssociados(data as unknown as Associado[]);
    } catch (err: any) {
      console.error("Erro capturado no fetchAssociados:", err);
      toast.error('Erro ao carregar associados');
    } finally {
      setIsLoading(false);
    }
  };

  // Filter
  const filtered = search
    ? associados.filter(
        (a) =>
          a.profiles?.nome?.toLowerCase().includes(search.toLowerCase())
      )
    : associados;

  // Stats (computed with effective status)
  const stats = {
    total: associados.length,
    ativos: associados.filter((a) => getEffectiveStatus(a) === 'ativo').length,
    pendentes: associados.filter((a) => getEffectiveStatus(a) === 'pendente').length,
    vencidos: associados.filter((a) => getEffectiveStatus(a) === 'inadimplente').length,
  };

  // ── Actions ────────────────────────────────────────────
  const handleApprove = async (id: string) => {
    const newValidade = addDays(null, 30); // Today + 30 days
    try {
      const { error } = await supabase.from('associados').update({
        status: 'ativo',
        validade: newValidade
      }).eq('id', id);
      if (error) throw error;
      toast.success('Associado aprovado! Validade: 30 dias a partir de hoje.');
      fetchAssociados();
    } catch (err: any) {
      toast.error('Erro ao aprovar: ' + err.message);
    }
  };

  const handleSuspend = async (id: string) => {
    try {
      const { error } = await supabase.from('associados').update({
        status: 'suspenso'
      }).eq('id', id);
      if (error) throw error;
      toast.info('Associado suspenso.');
      fetchAssociados();
    } catch (err: any) {
      toast.error('Erro ao suspender: ' + err.message);
    }
  };

  const handleRenew = async (id: string) => {
    const associado = associados.find(a => a.id === id);
    if (!associado) return;
    const newValidade = addDays(associado.validade, 30);
    try {
      const { error } = await supabase.from('associados').update({
        status: 'ativo',
        validade: newValidade
      }).eq('id', id);
      if (error) throw error;
      toast.success('Validade renovada por +30 dias!');
      fetchAssociados();
    } catch (err: any) {
      toast.error('Erro ao renovar: ' + err.message);
    }
  };

  const handleReactivate = async (id: string) => {
    const newValidade = addDays(null, 30);
    try {
      const { error } = await supabase.from('associados').update({
        status: 'ativo',
        validade: newValidade
      }).eq('id', id);
      if (error) throw error;
      toast.success('Associado reativado com 30 dias de validade!');
      fetchAssociados();
    } catch (err: any) {
      toast.error('Erro ao reativar: ' + err.message);
    }
  };

  // ── Date editor ────────────────────────────────────────
  const startEditDate = (a: Associado) => {
    setEditingDateId(a.id);
    setEditingDateValue(a.validade ? a.validade.split('T')[0] : new Date().toISOString().split('T')[0]);
  };

  const saveEditDate = async () => {
    if (!editingDateId || !editingDateValue) return;
    
    // Convert the YYYY-MM-DD from input to a full ISO string to store in validade
    const newDate = new Date(editingDateValue);
    newDate.setHours(23, 59, 59); // Set to end of day for convenience
    const newIsoString = newDate.toISOString();

    try {
      const { error } = await supabase.from('associados').update({
        validade: newIsoString
      }).eq('id', editingDateId);
      if (error) throw error;
      toast.success('Data de validade atualizada!');
      setEditingDateId(null);
      setEditingDateValue('');
      fetchAssociados();
    } catch (err: any) {
      toast.error('Erro ao atualizar validade: ' + err.message);
    }
  };

  const cancelEditDate = () => {
    setEditingDateId(null);
    setEditingDateValue('');
  };

  // ── Invite ─────────────────────────────────────────────
  const handleGenerateInvite = async () => {
    if (!effectiveExpositorId) {
      toast.error('Selecione uma máquina primeiro.');
      return;
    }
    try {
      setIsGeneratingInvite(true);
      const code = generateInviteCode();
      const validade = new Date(Date.now() + 3600000).toISOString(); // +1 hora

      const { error } = await supabase.from('convites').insert({
        codigo: code,
        expositor_id: effectiveExpositorId,
        usos_restantes: 1,
        validade: validade,
      });

      if (error) throw error;

      setInviteCode(code);
      setInviteModalOpen(true);
    } catch (err: any) {
      toast.error('Erro ao gerar código: ' + err.message);
    } finally {
      setIsGeneratingInvite(false);
    }
  };

  const handleRefreshInvite = async () => {
    if (!effectiveExpositorId) return;
    try {
      setIsGeneratingInvite(true);
      const code = generateInviteCode();
      const validade = new Date(Date.now() + 3600000).toISOString(); // +1 hora

      const { error } = await supabase.from('convites').insert({
        codigo: code,
        expositor_id: effectiveExpositorId,
        usos_restantes: 1,
        validade: validade,
      });

      if (error) throw error;

      setInviteCode(code);
    } catch (err: any) {
      toast.error('Erro ao gerar novo código: ' + err.message);
    } finally {
      setIsGeneratingInvite(false);
    }
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(inviteCode).then(() => {
      toast.success('Código copiado!');
    }).catch(() => {
      toast.error('Erro ao copiar. Copie manualmente.');
    });
  };

  if (!effectiveExpositorId) {
    return (
      <div className="flex flex-col items-center justify-center h-[50vh] text-slate-500">
        <Users className="w-12 h-12 mb-4 opacity-20" />
        <p>Selecione uma máquina para gerenciar os associados.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ── Header ────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-slate-400 text-sm">
          Comunidade de <span className="text-white font-medium">{expositorName}</span>
        </p>
        <button
          onClick={handleGenerateInvite}
          disabled={isGeneratingInvite}
          className="flex items-center justify-center gap-2 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white px-6 py-2.5 rounded-xl font-medium transition-all shadow-lg shadow-purple-900/20 shrink-0 disabled:opacity-50"
        >
          {isGeneratingInvite ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Ticket className="w-4 h-4" />}
          Gerar Código de Convite
        </button>
      </div>

      {/* ── Summary Cards ─────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total', value: stats.total, color: 'text-blue-400' },
          { label: 'Ativos', value: stats.ativos, color: 'text-emerald-400' },
          { label: 'Pendentes', value: stats.pendentes, color: 'text-amber-400' },
          { label: 'Vencidos', value: stats.vencidos, color: 'text-red-400' },
        ].map((stat) => (
          <div key={stat.label} className="bg-[#1E293B] border border-slate-700 rounded-xl px-4 py-3">
            <p className="text-[11px] text-slate-500 uppercase tracking-wider font-semibold">{stat.label}</p>
            <p className={cn("text-2xl font-bold mt-0.5", stat.color)}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* ── Search ────────────────────────────────────── */}
      <div className="relative w-full sm:w-72">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar associado..."
          className="w-full bg-[#1E293B] border border-slate-700 rounded-xl py-2 pl-10 pr-4 text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all text-sm"
        />
      </div>

      {/* ── Table ─────────────────────────────────────── */}
      <div className="bg-[#1E293B] rounded-2xl border border-slate-700 shadow-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[800px]">
            <thead>
              <tr className="bg-slate-800/50 text-slate-400 text-xs md:text-sm uppercase tracking-wider">
                <th className="px-4 md:px-6 py-3 md:py-4 font-semibold">Associado</th>
                <th className="px-4 md:px-6 py-3 md:py-4 font-semibold">Desde</th>
                <th className="px-4 md:px-6 py-3 md:py-4 font-semibold">Validade</th>
                <th className="px-4 md:px-6 py-3 md:py-4 font-semibold text-center">Status</th>
                <th className="px-4 md:px-6 py-3 md:py-4 font-semibold text-center">Compras</th>
                <th className="px-4 md:px-6 py-3 md:py-4 font-semibold text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/50 text-slate-300">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 opacity-50" />
                    Carregando associados...
                  </td>
                </tr>
              ) : filtered.length > 0 ? (
                filtered.map((a) => {
                  const effectiveStatus = getEffectiveStatus(a);
                  const statusCfg = statusConfig[effectiveStatus];
                  const StatusIcon = statusCfg.icon;
                  const isExpired = a.validade && new Date(a.validade) < new Date();
                  const isEditingThis = editingDateId === a.id;
                  const nome = a.profiles?.nome || 'Usuário Sem Nome';

                  return (
                    <tr key={a.id} className="hover:bg-slate-800/30 transition-colors">
                      {/* Name + Email */}
                      <td className="px-4 md:px-6 py-3 md:py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-purple-500/30 to-blue-500/30 border border-purple-500/20 flex items-center justify-center shrink-0">
                            <span className="text-xs font-bold text-purple-300">{nome.charAt(0).toUpperCase()}</span>
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-white text-sm truncate">{nome}</p>
                            <p className="text-[11px] text-slate-500 truncate">Membro Ativo</p>
                          </div>
                        </div>
                      </td>

                      {/* Data de associação */}
                      <td className="px-4 md:px-6 py-3 md:py-4 text-sm text-slate-400">
                        {formatDate(a.created_at)}
                      </td>

                      {/* Validade (editable) */}
                      <td className="px-4 md:px-6 py-3 md:py-4">
                        {isEditingThis ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="date"
                              value={editingDateValue}
                              onChange={(e) => setEditingDateValue(e.target.value)}
                              className="bg-[#0F172A] border border-blue-500/50 rounded-lg px-2 py-1 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 w-36"
                              autoFocus
                            />
                            <button onClick={saveEditDate}
                              className="p-1 rounded bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30 transition-colors" title="Salvar">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={cancelEditDate}
                              className="p-1 rounded bg-slate-700 text-slate-400 hover:bg-slate-600 transition-colors" title="Cancelar">
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : a.validade ? (
                          <button
                            onClick={() => startEditDate(a)}
                            className={cn(
                              "inline-flex items-center gap-1.5 text-sm group cursor-pointer",
                              isExpired ? 'text-red-400' : 'text-slate-400'
                            )}
                            title="Clique para editar a data"
                          >
                            <CalendarDays className="w-3.5 h-3.5" />
                            <span>{formatDate(a.validade)}</span>
                            <Pencil className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity text-blue-400" />
                          </button>
                        ) : (
                          <span className="text-slate-600 text-xs">—</span>
                        )}
                      </td>

                      {/* Status (auto-computed) */}
                      <td className="px-4 md:px-6 py-3 md:py-4">
                        <div className="flex justify-center">
                          <span className={cn(
                            "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border",
                            statusCfg.color, statusCfg.bg, statusCfg.border
                          )}>
                            <StatusIcon className="w-3 h-3" />
                            {statusCfg.label}
                          </span>
                        </div>
                      </td>

                      {/* Compras (Not implemented yet in this view) */}
                      <td className="px-4 md:px-6 py-3 md:py-4 text-center">
                        <span className="text-sm font-mono text-slate-500">—</span>
                      </td>

                      {/* Actions (contextual by effective status) */}
                      <td className="px-4 md:px-6 py-3 md:py-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {/* Pendente → Aprovar */}
                          {effectiveStatus === 'pendente' && (
                            <button
                              onClick={() => handleApprove(a.id)}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/20 transition-colors flex items-center gap-1"
                              title="Aprovar — define 30 dias de validade"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              Aprovar
                            </button>
                          )}

                          {/* Ativo → Renovar + Suspender */}
                          {effectiveStatus === 'ativo' && (
                            <>
                              <button
                                onClick={() => handleRenew(a.id)}
                                className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 border border-blue-500/20 transition-colors flex items-center gap-1"
                                title="Renovar — +30 dias"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                                +30d
                              </button>
                              <button
                                onClick={() => handleSuspend(a.id)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                                title="Suspender"
                              >
                                <UserX className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}

                          {/* Inadimplente (vencido) → Renovar + Suspender */}
                          {effectiveStatus === 'inadimplente' && (
                            <>
                              <button
                                onClick={() => handleRenew(a.id)}
                                className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 border border-blue-500/20 transition-colors flex items-center gap-1"
                                title="Renovar — +30 dias a partir de hoje"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                                Renovar
                              </button>
                              <button
                                onClick={() => handleSuspend(a.id)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                                title="Suspender"
                              >
                                <UserX className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}

                          {/* Suspenso → Reativar */}
                          {effectiveStatus === 'suspenso' && (
                            <button
                              onClick={() => handleReactivate(a.id)}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/20 transition-colors flex items-center gap-1"
                              title="Reativar — 30 dias de validade"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              Reativar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                    {search ? 'Nenhum associado encontrado.' : 'Nenhum associado ainda. Gere um código de convite!'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Invite Code Modal ─────────────────────────── */}
      {inviteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setInviteModalOpen(false)} />
          <div className="relative w-full max-w-sm bg-[#1E293B] border border-slate-700 rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            {/* Header */}
            <div className="p-6 border-b border-slate-700 flex items-center justify-between">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Ticket className="w-5 h-5 text-purple-400" />
                Código de Convite
              </h3>
              <button onClick={() => setInviteModalOpen(false)} className="p-2 hover:bg-slate-800 rounded-full text-slate-400 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-6 flex flex-col items-center">
              <div className="w-full bg-[#0F172A] border-2 border-dashed border-purple-500/30 rounded-2xl p-6 text-center mb-4">
                <p className="text-3xl font-mono font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-blue-400 tracking-widest select-all">
                  {inviteCode}
                </p>
              </div>

              <p className="text-sm text-slate-400 text-center mb-6">
                Envie este código para o cliente se associar ao seu clube de benefícios.
              </p>

              <div className="flex gap-3 w-full">
                <button
                  onClick={handleCopyCode}
                  className="flex-1 flex items-center justify-center gap-2 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white px-4 py-3 rounded-xl font-medium transition-all"
                >
                  <Copy className="w-4 h-4" />
                  Copiar Código
                </button>
                <button
                  onClick={handleRefreshInvite}
                  disabled={isGeneratingInvite}
                  className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors disabled:opacity-50"
                  title="Gerar novo código"
                >
                  <RefreshCw className={cn("w-4 h-4", isGeneratingInvite && "animate-spin")} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AssociadosModule;
