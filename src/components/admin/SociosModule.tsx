import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Pencil,
  Loader2,
  X,
  ShieldCheck,
  UserRound,
  Monitor,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useAdminStore } from '@/store/useAdminStore';

interface ProfileRow {
  id: string;
  nome: string | null;
  role: string | null;
  expositor_id: string | null;
  expositores: { nome: string } | null;
}

interface FormState {
  nome: string;
  role: string;
  expositor_id: string;
}

const ROLE_CONFIG: Record<string, { label: string; color: string; borderColor: string; bgColor: string }> = {
  superadmin: {
    label: 'Superadmin',
    color: 'text-amber-400',
    borderColor: 'border-amber-500/20',
    bgColor: 'bg-amber-500/10',
  },
  admin: {
    label: 'Admin',
    color: 'text-blue-400',
    borderColor: 'border-blue-500/20',
    bgColor: 'bg-blue-500/10',
  },
  cliente: {
    label: 'Cliente',
    color: 'text-slate-400',
    borderColor: 'border-slate-500/20',
    bgColor: 'bg-slate-500/10',
  },
};

const SociosModule = () => {
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<ProfileRow | null>(null);
  const expositores = useAdminStore((s) => s.expositores);

  const [formData, setFormData] = useState<FormState>({
    nome: '',
    role: 'admin',
    expositor_id: '',
  });

  // ── Fetch profiles ─────────────────────────────────────
  const fetchProfiles = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('profiles')
        .select('id, nome, role, expositor_id, expositores(nome)')
        .order('role');

      if (error) throw error;
      setProfiles((data as unknown as ProfileRow[]) || []);
    } catch (error: any) {
      toast.error('Erro ao carregar usuários: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfiles();
  }, []);

  // ── Open modal ─────────────────────────────────────────
  const handleOpenModal = (profile: ProfileRow) => {
    setEditingProfile(profile);
    setFormData({
      nome: profile.nome || '',
      role: profile.role || 'admin',
      expositor_id: profile.expositor_id || '',
    });
    setIsModalOpen(true);
  };

  // ── Save (Update) ──────────────────────────────────────
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProfile) return;

    try {
      setSaving(true);

      const { error } = await supabase
        .from('profiles')
        .update({
          nome: formData.nome || null,
          role: formData.role,
          expositor_id: formData.expositor_id || null,
        })
        .eq('id', editingProfile.id);

      if (error) throw error;

      toast.success('Usuário atualizado com sucesso!');
      setIsModalOpen(false);
      fetchProfiles();
    } catch (error: any) {
      toast.error('Erro ao atualizar usuário: ' + error.message);
    } finally {
      setSaving(false);
    }
  };

  // ── Helpers ────────────────────────────────────────────
  const getRoleConfig = (role: string | null) => {
    return ROLE_CONFIG[role || 'cliente'] || ROLE_CONFIG.cliente;
  };

  const inputClass =
    'w-full bg-[#0F172A] border border-slate-700 rounded-xl px-4 py-2.5 text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all';

  return (
    <div className="space-y-6">
      {/* ── Header ─────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-slate-400 text-sm">
          Gerencie os usuários, cargos e vínculos com máquinas.
        </p>
      </div>

      {/* ── Table ──────────────────────────────────────── */}
      <div className="bg-[#1E293B] rounded-2xl border border-slate-700 shadow-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[600px]">
            <thead>
              <tr className="bg-slate-800/50 text-slate-400 text-xs md:text-sm uppercase tracking-wider">
                <th className="px-4 md:px-6 py-3 md:py-4 font-semibold">Usuário</th>
                <th className="px-4 md:px-6 py-3 md:py-4 font-semibold">Cargo</th>
                <th className="px-4 md:px-6 py-3 md:py-4 font-semibold">Máquina Vinculada</th>
                <th className="px-4 md:px-6 py-3 md:py-4 font-semibold text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/50 text-slate-300">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center">
                    <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-500 opacity-50" />
                    <p className="mt-2 text-slate-500">Carregando usuários...</p>
                  </td>
                </tr>
              ) : profiles.length > 0 ? (
                profiles.map((profile) => {
                  const roleCfg = getRoleConfig(profile.role);
                  return (
                    <tr key={profile.id} className="hover:bg-slate-800/30 transition-colors">
                      {/* Usuário */}
                      <td className="px-4 md:px-6 py-3 md:py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-blue-500/20 to-purple-600/20 border border-slate-700 flex items-center justify-center shrink-0">
                            <UserRound className="w-4 h-4 text-slate-400" />
                          </div>
                          <div className="min-w-0">
                            {profile.nome ? (
                              <p className="font-medium text-white truncate">{profile.nome}</p>
                            ) : (
                              <p className="font-medium text-slate-500 truncate text-sm">
                                Sem nome definido
                              </p>
                            )}
                            <p className="text-[10px] text-slate-600 font-mono mt-0.5">
                              ID: {profile.id.slice(0, 8)}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Cargo */}
                      <td className="px-4 md:px-6 py-3 md:py-4">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border whitespace-nowrap',
                            roleCfg.bgColor,
                            roleCfg.color,
                            roleCfg.borderColor,
                          )}
                        >
                          <ShieldCheck className="w-3 h-3" />
                          {roleCfg.label}
                        </span>
                      </td>

                      {/* Máquina Vinculada */}
                      <td className="px-4 md:px-6 py-3 md:py-4">
                        {profile.expositores?.nome ? (
                          <div className="flex items-center gap-1.5 text-sm text-slate-300">
                            <Monitor className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                            <span className="line-clamp-1">{profile.expositores.nome}</span>
                          </div>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-800 text-slate-500 border border-slate-700">
                            Sem vínculo
                          </span>
                        )}
                      </td>

                      {/* Ações */}
                      <td className="px-4 md:px-6 py-3 md:py-4 text-right">
                        <button
                          onClick={() => handleOpenModal(profile)}
                          className="p-2 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-blue-400 transition-colors"
                          title="Editar vínculo"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-slate-500">
                    Nenhum usuário encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Modal (Edit) ──────────────────────────────── */}
      {isModalOpen && editingProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            onClick={() => setIsModalOpen(false)}
          />
          <div className="relative w-full max-w-lg bg-[#1E293B] border border-slate-700 rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            {/* Header */}
            <div className="p-6 border-b border-slate-700 flex items-center justify-between">
              <div>
                <h3 className="text-xl font-bold text-white">Editar Usuário</h3>
                <p className="text-sm text-slate-500 mt-1 font-mono">
                  ID: {editingProfile.id.slice(0, 12)}...
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 hover:bg-slate-800 rounded-full text-slate-400 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSave} className="p-6 space-y-5">
              {/* Nome */}
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">
                  Nome do Usuário
                </label>
                <input
                  type="text"
                  value={formData.nome}
                  onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                  placeholder="Ex: João Silva"
                  className={inputClass}
                />
              </div>

              {/* Cargo */}
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">
                  Cargo
                </label>
                <select
                  required
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  className={cn(inputClass, 'appearance-none')}
                >
                  <option value="superadmin">⭐ Superadmin</option>
                  <option value="admin">🛡️ Admin</option>
                  <option value="cliente">👤 Cliente</option>
                </select>
              </div>

              {/* Máquina Vinculada */}
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">
                  Máquina Vinculada
                </label>
                <select
                  value={formData.expositor_id}
                  onChange={(e) => setFormData({ ...formData, expositor_id: e.target.value })}
                  className={cn(inputClass, 'appearance-none')}
                >
                  <option value="">Nenhuma</option>
                  {expositores.map((exp) => (
                    <option key={exp.id} value={exp.id}>
                      🏪 {exp.nome}
                    </option>
                  ))}
                </select>
              </div>

              {/* Resumo visual */}
              <div className="bg-[#0F172A] border border-slate-700/50 rounded-xl p-4 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Resumo da alteração</p>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-400">Nome</span>
                  <span className="text-white font-medium truncate ml-4">
                    {formData.nome || '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-400">Cargo</span>
                  <span className={cn('font-medium', getRoleConfig(formData.role).color)}>
                    {getRoleConfig(formData.role).label}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-400">Máquina</span>
                  <span className="text-white font-medium truncate ml-4">
                    {formData.expositor_id
                      ? expositores.find((e) => e.id === formData.expositor_id)?.nome || '—'
                      : 'Nenhuma'}
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 px-6 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium transition-colors shadow-lg shadow-blue-900/20 flex items-center justify-center gap-2"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    'Salvar Alterações'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SociosModule;
