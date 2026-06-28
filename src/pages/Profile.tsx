import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { 
  User as UserIcon, 
  LogOut, 
  Clock, 
  ShoppingBag, 
  Bell, 
  Crown, 
  ChevronRight,
  ShieldCheck,
  AlertCircle,
  CreditCard,
  ArrowLeft,
  Pencil,
  Check,
  X,
  Lock,
  Mail,
  Loader2
} from 'lucide-react';
import ReactDOM from 'react-dom';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

type Tab = 'perfil' | 'gremio' | 'historico' | 'avisos';

const BRAND = '#EA1D2C';

export default function ProfilePage() {
  const [activeTab, setActiveTab] = useState<Tab>('perfil');
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  
  // Data states
  const [compras, setCompras] = useState<any[]>([]);
  const [associacoes, setAssociacoes] = useState<any[]>([]);

  // Profile edit states
  const [isEditingName, setIsEditingName] = useState(false);
  const [editName, setEditName] = useState('');
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [editEmail, setEditEmail] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [loading, setLoading] = useState(true);

  // Invite and Gremio states
  const [inviteCode, setInviteCode] = useState('');
  const [isSubmittingCode, setIsSubmittingCode] = useState(false);
  const [isLeavingGremio, setIsLeavingGremio] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        window.location.href = '/login';
        return;
      }
      setUser(session.user);

      // 1. Perfil
      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();
      setProfile(profileData);

      // 2. Compras
      const { data: comprasData } = await supabase
        .from('vendas')
        .select(`
          id, valor, status_pagamento, created_at,
          produtos ( nome, imagem_url )
        `)
        .eq('usuario_id', session.user.id)
        .order('created_at', { ascending: false });
      setCompras(comprasData || []);

      // 3. Associações (Grêmio)
      const { data: associacoesData } = await supabase
        .from('associados')
        .select(`
          id, status, validade,
          expositores ( nome )
        `)
        .eq('usuario_id', session.user.id);
      setAssociacoes(associacoesData || []);

    } catch (err: any) {
      toast.error('Erro ao carregar dados: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    window.location.href = '/';
  };

  const handleSaveName = async () => {
    if (!editName.trim()) { toast.error('O nome não pode ficar vazio.'); return; }
    try {
      setIsSaving(true);
      const { error } = await supabase.from('profiles').update({ nome: editName.trim() }).eq('id', user.id);
      if (error) throw error;
      await supabase.auth.updateUser({ data: { nome: editName.trim() } });
      setProfile((prev: any) => ({ ...prev, nome: editName.trim() }));
      setIsEditingName(false);
      toast.success('Nome atualizado!');
    } catch (err: any) {
      toast.error(err.message || 'Erro ao salvar nome.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveEmail = async () => {
    if (!editEmail.trim() || !editEmail.includes('@')) { toast.error('Informe um e-mail válido.'); return; }
    try {
      setIsSaving(true);
      const { error } = await supabase.auth.updateUser({ email: editEmail.trim() });
      if (error) {
        if (error.message.includes('already registered')) throw new Error('Este e-mail já está em uso.');
        throw error;
      }
      setIsEditingEmail(false);
      toast.success('E-mail atualizado! Verifique a caixa de entrada do novo e-mail se necessário.');
    } catch (err: any) {
      toast.error(err.message || 'Erro ao alterar e-mail.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleChangePassword = async () => {
    if (newPassword.length < 6) { toast.error('A senha deve ter pelo menos 6 caracteres.'); return; }
    if (newPassword !== confirmPassword) { toast.error('As senhas não conferem.'); return; }
    try {
      setIsSavingPassword(true);
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setShowPasswordModal(false);
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Senha alterada com sucesso!');
    } catch (err: any) {
      toast.error(err.message || 'Erro ao alterar senha.');
    } finally {
      setIsSavingPassword(false);
    }
  };

  const handleJoinGremio = async () => {
    if (!inviteCode.trim()) { toast.error('Digite o código de convite.'); return; }
    try {
      setIsSubmittingCode(true);
      
      // 1. Busca o código na tabela
      const { data: convite, error: fetchError } = await supabase
        .from('convites')
        .select('*')
        .eq('codigo', inviteCode.trim().toUpperCase())
        .single();
        
      if (fetchError || !convite) {
        toast.error('Código vencido ou inexistente.');
        return;
      }
      
      // Regra de validade
      if (new Date(convite.validade) < new Date()) {
        toast.error('Código vencido ou inexistente.');
        return;
      }
      
      // 2. Insere usuário em associados
      const validadePlano = new Date();
      validadePlano.setDate(validadePlano.getDate() + 30);
      
      const { error: insertError } = await supabase.from('associados').insert({
        usuario_id: user.id,
        expositor_id: convite.expositor_id,
        status: 'ativo',
        validade: validadePlano.toISOString()
      });
      
      if (insertError) {
        console.error("Erro no Supabase:", insertError.message, insertError.details, insertError.hint);
        toast.error(`Falha ao entrar no clube: ${insertError.message}`);
        return;
      }
      
      // 3. Deleta o convite (só chega aqui se o INSERT funcionou)
      await supabase.from('convites').delete().eq('codigo', convite.codigo);
      
      toast.success('Bem-vindo ao Grêmio!');
      setInviteCode('');
      fetchData();
      
    } catch (err: any) {
      toast.error('Erro ao resgatar código: ' + err.message);
    } finally {
      setIsSubmittingCode(false);
    }
  };

  const handleLeaveGremio = async (associadoId: string) => {
    if (!window.confirm('Tem certeza que deseja se desvincular deste Clube? Você perderá todos os benefícios.')) return;
    try {
      setIsLeavingGremio(true);
      const { error } = await supabase.from('associados').delete().eq('id', associadoId);
      if (error) throw error;
      toast.success('Você foi desvinculado do Clube.');
      fetchData();
    } catch (err: any) {
      toast.error('Erro ao sair do Clube: ' + err.message);
    } finally {
      setIsLeavingGremio(false);
    }
  };

  const userName = profile?.nome || user?.user_metadata?.nome || user?.email?.split('@')[0] || 'Usuário';
  const initial = userName.charAt(0).toUpperCase();
  const inputClass = 'w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-500/40 transition-all';

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center">
        <div className="w-8 h-8 border-4 border-red-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* ── Header ─────────────────────────────────────── */}
      <header className="bg-white border-b border-gray-100 pt-8 pb-4 px-5 sticky top-0 z-30 shadow-sm">
        <div className="flex items-center gap-3">
          <button onClick={() => window.history.back()} className="p-2 -ml-2 bg-gray-50 rounded-full active:scale-95 transition-transform text-gray-600">
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-xl font-bold text-gray-900">Minha Conta</h1>
        </div>
      </header>

      {/* ── User Card (Always visible) ───────────────── */}
      <div className="bg-white px-5 py-6 border-b border-gray-100">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center border border-red-100 shrink-0 shadow-inner">
            <span className="text-2xl font-bold text-red-500">{initial}</span>
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-lg font-bold text-gray-900 truncate">{userName}</h2>
            <p className="text-sm text-gray-500 truncate">{user?.email}</p>
          </div>
        </div>
      </div>

      {/* ── Tabs Navigation ──────────────────────────── */}
      <div className="bg-white px-2 pt-2 border-b border-gray-100 sticky top-[73px] z-20 flex overflow-x-auto scrollbar-none">
        <TabButton active={activeTab === 'perfil'} onClick={() => setActiveTab('perfil')} icon={UserIcon} label="Perfil" />
        <TabButton active={activeTab === 'gremio'} onClick={() => setActiveTab('gremio')} icon={Crown} label="Meu Grêmio" />
        <TabButton active={activeTab === 'historico'} onClick={() => setActiveTab('historico')} icon={ShoppingBag} label="Pedidos" />
        <TabButton active={activeTab === 'avisos'} onClick={() => setActiveTab('avisos')} icon={Bell} label="Avisos" />
      </div>

      {/* ── Tab Content ──────────────────────────────── */}
      <main className="p-5">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {/* 1. PERFIL */}
            {activeTab === 'perfil' && (
              <div className="space-y-4">
                {/* Dados da Conta */}
                <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
                  <h3 className="text-sm font-bold text-gray-900 mb-4 flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-emerald-500" />
                    Dados da Conta
                  </h3>
                  <div className="space-y-5">
                    {/* Nome */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-medium text-gray-500">Nome Completo</label>
                        {!isEditingName && (
                          <button onClick={() => { setEditName(userName); setIsEditingName(true); }} className="text-xs font-medium text-red-500 flex items-center gap-1 hover:text-red-600">
                            <Pencil className="w-3 h-3" /> Editar
                          </button>
                        )}
                      </div>
                      {isEditingName ? (
                        <div className="flex items-center gap-2">
                          <input value={editName} onChange={e => setEditName(e.target.value)} className={inputClass} autoFocus />
                          <button onClick={handleSaveName} disabled={isSaving} className="p-2 bg-emerald-500 text-white rounded-xl shrink-0 active:scale-95 transition-transform disabled:opacity-50">
                            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                          </button>
                          <button onClick={() => setIsEditingName(false)} className="p-2 bg-gray-100 text-gray-500 rounded-xl shrink-0 active:scale-95 transition-transform">
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <p className="text-sm font-medium text-gray-900">{userName}</p>
                      )}
                    </div>

                    {/* E-mail */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-medium text-gray-500">E-mail</label>
                        {!isEditingEmail && (
                          <button onClick={() => { setEditEmail(user?.email || ''); setIsEditingEmail(true); }} className="text-xs font-medium text-red-500 flex items-center gap-1 hover:text-red-600">
                            <Pencil className="w-3 h-3" /> Editar
                          </button>
                        )}
                      </div>
                      {isEditingEmail ? (
                        <div className="flex items-center gap-2">
                          <input type="email" value={editEmail} onChange={e => setEditEmail(e.target.value)} className={inputClass} autoFocus />
                          <button onClick={handleSaveEmail} disabled={isSaving} className="p-2 bg-emerald-500 text-white rounded-xl shrink-0 active:scale-95 transition-transform disabled:opacity-50">
                            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                          </button>
                          <button onClick={() => setIsEditingEmail(false)} className="p-2 bg-gray-100 text-gray-500 rounded-xl shrink-0 active:scale-95 transition-transform">
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <p className="text-sm font-medium text-gray-900">{user?.email}</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Segurança */}
                <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
                  <h3 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-2">
                    <Lock className="w-5 h-5 text-amber-500" />
                    Segurança
                  </h3>
                  <button
                    onClick={() => setShowPasswordModal(true)}
                    className="w-full bg-gray-50 border border-gray-200 text-gray-700 rounded-xl p-3 flex items-center justify-between hover:bg-gray-100 transition-colors"
                  >
                    <span className="text-sm font-medium">Alterar Senha</span>
                    <ChevronRight className="w-4 h-4 text-gray-400" />
                  </button>
                </div>

                {/* Logout */}
                <button
                  onClick={handleLogout}
                  className="w-full bg-white border border-red-100 text-red-600 rounded-2xl p-4 flex items-center justify-between shadow-sm active:scale-[0.98] transition-transform"
                >
                  <span className="font-bold">Sair da Conta</span>
                  <LogOut className="w-5 h-5" />
                </button>

                {/* Password Modal */}
                {showPasswordModal && typeof document !== 'undefined' && ReactDOM.createPortal(
                  <div className="fixed inset-0 flex items-end sm:items-center justify-center p-0 sm:p-4" style={{ zIndex: 9998 }}>
                    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => { setShowPasswordModal(false); setNewPassword(''); setConfirmPassword(''); }} />
                    <div className="relative w-full max-w-sm bg-white rounded-t-[28px] sm:rounded-2xl shadow-2xl overflow-hidden mt-auto sm:mt-0" style={{ zIndex: 9999 }}>
                      <div className="p-4 flex justify-center sm:hidden"><div className="w-10 h-1.5 bg-gray-200 rounded-full" /></div>
                      <div className="px-6 pb-8 pt-2">
                        <div className="flex items-center justify-between mb-5">
                          <h3 className="text-lg font-bold text-gray-900">Alterar Senha</h3>
                          <button onClick={() => { setShowPasswordModal(false); setNewPassword(''); setConfirmPassword(''); }} className="p-1.5 bg-gray-100 rounded-full text-gray-400 hover:text-gray-600 transition-colors">
                            <X className="w-5 h-5" />
                          </button>
                        </div>
                        <div className="space-y-3">
                          <div>
                            <label className="text-xs font-medium text-gray-500 mb-1 block">Nova Senha</label>
                            <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="Mínimo 6 caracteres" className={inputClass} />
                          </div>
                          <div>
                            <label className="text-xs font-medium text-gray-500 mb-1 block">Confirmar Senha</label>
                            <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Repita a nova senha" className={inputClass} />
                          </div>
                        </div>
                        <div className="flex gap-2 mt-5">
                          <button onClick={() => { setShowPasswordModal(false); setNewPassword(''); setConfirmPassword(''); }} className="flex-1 py-3 rounded-xl font-bold text-gray-600 bg-gray-100 active:scale-[0.98] transition-transform text-sm">
                            Cancelar
                          </button>
                          <button onClick={handleChangePassword} disabled={isSavingPassword} className="flex-1 py-3 rounded-xl font-bold text-white bg-red-500 active:scale-[0.98] transition-transform text-sm flex items-center justify-center gap-2 disabled:opacity-50">
                            {isSavingPassword ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Salvar'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>,
                  document.body
                )}
              </div>
            )}

            {/* 2. MEU GRÊMIO */}
            {activeTab === 'gremio' && (
              <div className="space-y-4">
                {associacoes.length === 0 ? (
                  <div className="bg-white rounded-2xl p-6 border border-gray-100 flex flex-col items-center text-center shadow-sm">
                    <div className="w-16 h-16 bg-purple-50 rounded-full flex items-center justify-center mb-4 border border-purple-100">
                      <Crown className="w-8 h-8 text-purple-500" />
                    </div>
                    <h3 className="font-bold text-gray-900 mb-2">Sem Clube de Benefícios</h3>
                    <p className="text-sm text-gray-500 mb-6">
                      Você ainda não faz parte de nenhum Grêmio. Procure o administrador local para solicitar acesso.
                    </p>
                    
                    <div className="w-full max-w-sm space-y-3">
                      <input
                        type="text"
                        value={inviteCode}
                        onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                        placeholder="CÓDIGO DE CONVITE"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-center text-sm font-bold tracking-widest text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500/40 transition-all uppercase"
                      />
                      <button
                        onClick={handleJoinGremio}
                        disabled={isSubmittingCode || !inviteCode}
                        className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 px-4 rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {isSubmittingCode ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Entrar no Grêmio'}
                      </button>
                    </div>
                  </div>
                ) : (
                  associacoes.map((assoc) => {
                    const isAtivo = assoc.status === 'ativo';
                    const expData = assoc.validade ? new Date(assoc.validade).toLocaleDateString('pt-BR') : 'N/A';
                    
                    return (
                      <div key={assoc.id} className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm relative overflow-hidden flex flex-col gap-4">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/5 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2" />
                        
                        <div className="flex flex-col gap-4 relative z-10">
                          <div className="flex items-start justify-between">
                            <div>
                              <span className="text-[10px] font-bold tracking-wider text-purple-600 uppercase mb-1 block">Clube de Benefícios</span>
                              <h3 className="font-bold text-gray-900 text-lg">{assoc.expositores?.nome || 'Expositor'}</h3>
                            </div>
                            <div className={cn(
                              "px-2.5 py-1 rounded-md text-[10px] font-bold border",
                              isAtivo ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200"
                            )}>
                              {isAtivo ? 'ATIVO' : 'INATIVO'}
                            </div>
                          </div>

                          <div className="bg-gray-50 rounded-xl p-3 flex items-center justify-between">
                            <div className="flex items-center gap-2 text-gray-600">
                              <Clock className="w-4 h-4 text-gray-400" />
                              <span className="text-xs font-medium">Válido até</span>
                            </div>
                            <span className="text-sm font-bold text-gray-900">{expData}</span>
                          </div>
                          
                          <button
                            onClick={() => handleLeaveGremio(assoc.id)}
                            disabled={isLeavingGremio}
                            className="w-full mt-2 bg-white border border-red-200 text-red-600 hover:bg-red-50 font-bold py-2.5 px-4 rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-2 text-sm"
                          >
                            {isLeavingGremio ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Desvincular do Clube'}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* 3. HISTÓRICO DE COMPRAS */}
            {activeTab === 'historico' && (
              <div className="space-y-3">
                {compras.length === 0 ? (
                  <EmptyState icon={ShoppingBag} message="Você ainda não fez nenhuma compra." />
                ) : (
                  compras
                  .filter((compra) => {
                    // Filtra pedidos fantasmas: produto nulo ou valor zerado
                    if (!compra.produtos || !compra.produtos.nome) return false;
                    if (!compra.valor || Number(compra.valor) <= 0) return false;
                    return true;
                  })
                  .map((compra) => {
                    const dataFormatada = new Date(compra.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
                    const isPago = compra.status_pagamento === 'pago';
                    const produtoNome = compra.produtos?.nome || 'Produto Indisponível';
                    const imgUrl = compra.produtos?.imagem_url;

                    return (
                      <div key={compra.id} className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm flex items-center gap-4">
                        <div className="w-12 h-12 bg-gray-50 rounded-xl shrink-0 flex items-center justify-center overflow-hidden border border-gray-100">
                          {imgUrl ? (
                            <img src={imgUrl} alt={produtoNome} className="w-full h-full object-cover" />
                          ) : (
                            <ShoppingBag className="w-5 h-5 text-gray-300" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="text-sm font-bold text-gray-900 truncate mb-0.5">{produtoNome}</h4>
                          <p className="text-[11px] text-gray-400 font-medium">{dataFormatada}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-bold text-gray-900 mb-0.5">R$ {Number(compra.valor).toFixed(2)}</p>
                          <span className={cn(
                            "text-[10px] font-bold",
                            isPago ? "text-emerald-500" : "text-amber-500"
                          )}>
                            {isPago ? 'Pago' : 'Pendente'}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* 4. AVISOS */}
            {activeTab === 'avisos' && (
              <div className="space-y-3">
                <div className="bg-blue-50 rounded-2xl p-4 border border-blue-100 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center shrink-0 mt-0.5">
                    <AlertCircle className="w-4 h-4 text-blue-600" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-blue-900 mb-1">Seja bem-vindo(a)!</h4>
                    <p className="text-xs text-blue-800/80 leading-relaxed">
                      Esta é a sua nova área de cliente. Em breve você receberá notificações sobre promoções e reposições de estoque por aqui.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}

// ── Components ────────────────────────────────────────────────
const TabButton = ({ active, onClick, icon: Icon, label }: { active: boolean, onClick: () => void, icon: any, label: string }) => (
  <button
    onClick={onClick}
    className={cn(
      "flex-1 min-w-[90px] pb-3 pt-2 flex flex-col items-center gap-1.5 border-b-2 transition-colors",
      active ? "border-red-500 text-red-500" : "border-transparent text-gray-400 hover:text-gray-600"
    )}
  >
    <Icon className="w-5 h-5" />
    <span className="text-[10px] font-bold uppercase tracking-wider">{label}</span>
  </button>
);

const EmptyState = ({ icon: Icon, message }: { icon: any, message: string }) => (
  <div className="bg-white rounded-2xl p-8 border border-gray-100 flex flex-col items-center justify-center text-center shadow-sm">
    <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
      <Icon className="w-8 h-8 text-gray-300" />
    </div>
    <p className="text-sm font-medium text-gray-500 max-w-[200px]">{message}</p>
  </div>
);
