import React, { useState } from 'react';
import { supabase, isAdminRole } from '@/lib/supabase';
import { useNavigate } from '@tanstack/react-router';
import { Lock, Mail, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const performLogin = async (loginEmail: string, loginPassword: string) => {
    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password: loginPassword,
      });

      if (error) throw error;

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', data.user.id)
        .single();

      if (profileError || !isAdminRole(profile?.role)) {
        await supabase.auth.signOut();
        throw new Error('Acesso negado. Área restrita à equipe.');
      }

      toast.success('Login realizado com sucesso!');
      navigate({ to: '/admin' });
    } catch (error: any) {
      toast.error(
        'Erro ao entrar: ' +
          (error.message === 'Invalid login credentials'
            ? 'Credenciais inválidas'
            : error.message),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLogin(email, password);
  };


  return (
    <div className="min-h-screen bg-[#0F172A] flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <div className="bg-[#1E293B] border border-slate-700 rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300">
          <div className="p-8 text-center border-b border-slate-700">
            <div className="w-16 h-16 bg-blue-600/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Lock className="w-8 h-8 text-blue-500" />
            </div>
            <h1 className="text-2xl font-bold text-white">ClubeHub Admin</h1>
            <p className="text-slate-300 mt-2 text-sm">
              Painel de gestão para matriz e franqueados
            </p>
          </div>

          <form onSubmit={handleLogin} className="p-8 space-y-5">
            <div className="space-y-2">
              <label htmlFor="login-email" className="text-sm font-medium text-slate-300 flex items-center gap-2">
                <Mail aria-hidden="true" className="w-4 h-4" />
                E-mail
              </label>
              <input
                id="login-email"
                autoComplete="email"
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                className="w-full bg-[#0F172A] border border-slate-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="login-senha" className="text-sm font-medium text-slate-300 flex items-center gap-2">
                <Lock aria-hidden="true" className="w-4 h-4" />
                Senha
              </label>
              <input
                id="login-senha"
                autoComplete="current-password"
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-[#0F172A] border border-slate-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3.5 rounded-xl transition-all shadow-lg shadow-blue-900/20 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Entrando...
                </>
              ) : (
                'Entrar'
              )}
            </button>
          </form>
          <nav aria-label="Documentos legais" className="flex justify-center gap-4 pb-6 text-sm">
            <a href="/privacidade" className="text-slate-300 underline-offset-4 hover:underline">Privacidade</a>
            <a href="/termos" className="text-slate-300 underline-offset-4 hover:underline">Termos</a>
            <a href="/reembolso" className="text-slate-300 underline-offset-4 hover:underline">Reembolso</a>
          </nav>
        </div>

      </div>
    </div>
  );
};

export default LoginPage;
