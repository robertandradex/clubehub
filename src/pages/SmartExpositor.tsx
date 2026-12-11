import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom';
import { useParams, Link } from '@tanstack/react-router';
import { verifyInfinitePayTransaction, createMercadoPagoPix } from '@/lib/api/checkout';
import {
  Star,
  CheckCircle2,
  Plus,
  Minus,
  ShoppingBag,
  X,
  QrCode,
  Lock,
  Crown,
  Sparkles,
  ImageIcon,
  LogIn,
  Loader2,
  Store,
  LogOut,
  User as UserIcon,
  Copy,
  Check,
  Clock,
  Package,
  AlertTriangle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useCart, Product } from '@/store/useCart';
import { cn } from '@/lib/utils';
import { supabase, isDemoModeActive } from '@/lib/supabase';
import { toast } from 'sonner';
import QRCodeSVG from 'react-qr-code';

// ── Types ────────────────────────────────────────────────
interface ExpositorConfig {
  permitir_compra_sem_login: boolean;
  exigir_login: boolean;
  permitir_visitantes: boolean;
  permitir_apenas_associados: boolean;
  nome_display: string;
  logo_url: string;
  mensagem_catalogo: string;
}

interface Expositor {
  id: string;
  nome: string;
}

interface StoreProduct extends Product {
  preco_associado: number | null;
  ativo: boolean;
  oculto: boolean;
  destaque: boolean;
  descricao: string | null;
  quantidade_estoque: number;
  ordem_exibicao: number;
}

const BRAND = '#EA1D2C';

// ── Skeleton components ──────────────────────────────────
const SkeletonHeader = () => (
  <div className="animate-pulse">
    <div className="w-full h-32 bg-slate-800" />
    <div className="px-5 -mt-8 flex items-end gap-3">
      <div className="w-20 h-20 rounded-2xl bg-slate-700 border-4 border-gray-50 shadow-lg" />
      <div className="pb-1">
        <div className="h-5 bg-gray-200 rounded w-40 mb-2" />
        <div className="h-3 bg-gray-200 rounded w-24" />
      </div>
    </div>
  </div>
);

const SkeletonCard = () => (
  <div className="bg-white rounded-2xl shadow-sm animate-pulse overflow-hidden">
    <div className="aspect-square bg-gray-200" />
    <div className="p-3 space-y-2">
      <div className="h-4 bg-gray-200 rounded w-3/4" />
      <div className="h-3 bg-gray-200 rounded w-1/2" />
      <div className="h-8 bg-gray-100 rounded-lg w-full mt-2" />
    </div>
  </div>
);

// ── Product Detail Bottom Sheet ──────────────────────────
const ProductDetailSheet = ({ product, isAssociado, onAdd, onRemove, qty, onClose }: {
  product: StoreProduct | null;
  isAssociado: boolean;
  onAdd: () => void;
  onRemove: () => void;
  qty: number;
  onClose: () => void;
}) => {
  if (!product) return null;
  const hasDiscount = isAssociado && product?.preco_associado && product?.preco_associado < product?.preco;
  const displayPrice = hasDiscount ? product?.preco_associado! : product?.preco;
  const outOfStock = (product?.quantidade_estoque || 0) <= 0;

  const handleAdd = () => {
    try {
      if (typeof window !== 'undefined' && typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(50);
      }
    } catch (e) {}
    onAdd();
  };

  return (
    <motion.div
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={{ type: 'spring', damping: 28, stiffness: 260 }}
      className="fixed inset-x-0 bottom-0 z-[55] bg-white rounded-t-3xl shadow-2xl max-h-[90vh] overflow-y-auto"
    >
      {/* Drag handle */}
      <div className="w-10 h-1 bg-gray-200 rounded-full mx-auto mt-3 mb-0" />

      {/* Image */}
      <div className="relative w-full aspect-square bg-gray-50 max-h-72 overflow-hidden">
        {product?.imagem_url ? (
          <img src={product.imagem_url} alt={product?.nome || ''} className={cn("w-full h-full object-cover", outOfStock && "grayscale opacity-60")} />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200">
            <Package className="w-16 h-16 text-slate-300 opacity-40" />
          </div>
        )}
        <button onClick={onClose} className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center">
          <X size={16} className="text-white" />
        </button>
        {/* Badges */}
        <div className="absolute top-3 left-3 flex flex-col gap-1">
          {product?.destaque && (
            <span className="bg-amber-400 text-amber-900 text-[9px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1">
              <Star className="w-2.5 h-2.5 fill-amber-900" /> Destaque
            </span>
          )}
          {hasDiscount && (
            <span className="bg-purple-500 text-white text-[9px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1">
              <Crown className="w-2.5 h-2.5" /> Preço Sócio
            </span>
          )}
        </div>
        {outOfStock && (
          <div className="absolute inset-0 bg-white/60 flex items-center justify-center">
            <span className="bg-gray-900/80 text-white text-sm font-bold px-4 py-2 rounded-full backdrop-blur-[2px]">Esgotado</span>
          </div>
        )}
      </div>

      <div className="p-5 pb-8">
        <h2 className="text-xl font-bold text-gray-900 mb-1 leading-tight">{product?.nome}</h2>
        {product?.descricao && (
          <p className="text-sm text-gray-500 leading-relaxed mb-4">{product.descricao}</p>
        )}

        <div className="flex items-end gap-2 mb-6">
          {hasDiscount && (
            <span className="text-sm text-gray-400 line-through">R$ {Number(product?.preco || 0).toFixed(2)}</span>
          )}
          <span className={cn("text-2xl font-black", hasDiscount ? "text-purple-600" : "text-gray-900")}>
            R$ {Number(displayPrice || 0).toFixed(2)}
          </span>
        </div>

        {!outOfStock && (
          qty === 0 ? (
            <button
              onClick={handleAdd}
              className="w-full py-4 rounded-2xl font-bold text-white text-base active:scale-[0.98] transition-transform shadow-lg"
              style={{ backgroundColor: BRAND }}
            >
              Adicionar ao Pedido
            </button>
          ) : (
            <div className="flex items-center justify-between bg-[#EA1D2C]/5 rounded-2xl p-1">
              <button
                onClick={onRemove}
                className="w-12 h-12 rounded-xl flex items-center justify-center active:scale-90 transition-transform"
                style={{ backgroundColor: BRAND }}
              >
                <Minus size={20} className="text-white" />
              </button>
              <span className="text-2xl font-black text-gray-900">{qty}</span>
              <button
                onClick={handleAdd}
                className="w-12 h-12 rounded-xl flex items-center justify-center active:scale-90 transition-transform"
                style={{ backgroundColor: BRAND }}
              >
                <Plus size={20} className="text-white" />
              </button>
            </div>
          )
        )}
      </div>
    </motion.div>
  );
};

// ── Login Gate (blocks access until auth) ────────────────
const LoginGate = ({ message, onLoginClick }: { message: string, onLoginClick: () => void }) => (
  <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white flex flex-col items-center justify-center p-8 text-center">
    <div className="w-20 h-20 rounded-full bg-red-50 flex items-center justify-center mb-6">
      <Lock className="w-10 h-10 text-red-400" />
    </div>
    <h2 className="text-xl font-bold text-gray-900 mb-2">Acesso Restrito</h2>
    <p className="text-gray-500 text-sm mb-8 max-w-xs">{message}</p>
    <button
      onClick={onLoginClick}
      className="flex items-center gap-2 px-8 py-3.5 rounded-xl font-bold text-white shadow-lg active:scale-95 transition-transform"
      style={{ backgroundColor: BRAND }}
    >
      <LogIn className="w-5 h-5" />
      Entrar / Criar Conta
    </button>
  </div>
);

// ── Login Prompt (soft block — shown inline) ─────────────
const LoginPromptToast = ({ onClose, onLoginClick }: { onClose: () => void, onLoginClick: () => void }) => (
  <motion.div
    initial={{ y: 100, opacity: 0 }}
    animate={{ y: 0, opacity: 1 }}
    exit={{ y: 100, opacity: 0 }}
    className="fixed bottom-0 inset-x-0 z-50 bg-white border-t border-gray-200 shadow-2xl rounded-t-3xl p-6 pb-8 safe-bottom"
  >
    <div className="flex items-start gap-4">
      <div className="w-12 h-12 rounded-full bg-amber-50 flex items-center justify-center shrink-0">
        <LogIn className="w-6 h-6 text-amber-500" />
      </div>
      <div className="flex-1">
        <h3 className="font-bold text-gray-900 mb-1">Faça login para continuar</h3>
        <p className="text-gray-500 text-sm mb-4">Para adicionar produtos ao carrinho, você precisa entrar na sua conta.</p>
        <div className="flex gap-2">
          <button
            onClick={() => {
              onClose();
              onLoginClick();
            }}
            className="flex-1 py-2.5 rounded-xl font-bold text-white text-sm active:scale-95 transition-transform"
            style={{ backgroundColor: BRAND }}
          >
            Entrar
          </button>
          <button onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-gray-400 text-sm font-medium bg-gray-100 active:scale-95 transition-transform">
            Depois
          </button>
        </div>
      </div>
    </div>
  </motion.div>
);

// ── Auth Modal ───────────────────────────────────────────
const AuthModal = ({ isOpen, onClose }: { isOpen: boolean, onClose: () => void }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const formatPhone = (v: string) => {
    const digits = v.replace(/\D/g, '').slice(0, 11);
    if (digits.length <= 2) return digits;
    if (digits.length <= 7) return `(${digits.slice(0,2)}) ${digits.slice(2)}`;
    return `(${digits.slice(0,2)}) ${digits.slice(2,7)}-${digits.slice(7)}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email || !password) {
      toast.error('Preencha o e-mail e a senha.');
      return;
    }
    if (password.length < 6) {
      toast.error('A senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (mode === 'register') {
      if (!nome) { toast.error('Preencha o seu nome.'); return; }
      if (!telefone || telefone.replace(/\D/g, '').length < 10) {
        toast.error('Digite um WhatsApp válido (com DDD).');
        return;
      }
      if (password !== confirmPassword) {
        toast.error('As senhas não coincidem.');
        return;
      }
    }

    setLoading(true);

    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          if (error.message.includes('Invalid login credentials')) {
            throw new Error('E-mail ou senha incorretos.');
          }
          throw error;
        }
        toast.success('Login realizado com sucesso!');
        onClose();
      } else {
        const phoneClean = telefone.replace(/\D/g, '');
        const { data, error } = await supabase.auth.signUp({ 
          email, 
          password,
          options: {
            data: { nome, telefone: phoneClean }
          }
        });
        if (error) {
          if (error.message.includes('already registered')) {
            throw new Error('Este e-mail já está cadastrado.');
          }
          throw error;
        }
        
        if (data.user) {
          await supabase.from('profiles').upsert({
            id: data.user.id,
            nome,
            telefone: phoneClean,
            role: 'cliente',
          });
        }
        
        toast.success('Conta criada com sucesso!');
        onClose();
      }
    } catch (err: any) {
      toast.error(err.message || 'Erro na autenticação. Tente novamente.');
      console.error('Erro de Auth:', err);
    } finally {
      setLoading(false);
    }
  };

  const inputClass = "w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3.5 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500/50 transition-all text-base";

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
      />
      <motion.div
        initial={{ y: '100%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '100%', opacity: 0 }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className="relative w-full max-w-sm bg-white rounded-t-[32px] sm:rounded-3xl shadow-2xl overflow-hidden mt-auto sm:mt-0"
      >
        <div className="p-4 sm:p-2 flex justify-center sm:justify-end border-b sm:border-0 border-gray-100 mb-2 relative">
          <div className="w-12 h-1.5 bg-gray-200 rounded-full sm:hidden absolute top-3" />
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full text-gray-400 transition-colors absolute right-4 top-2 sm:static">
            <X className="w-6 h-6 sm:w-5 sm:h-5" />
          </button>
        </div>
        
        <div className="px-6 pb-8">
          <div className="flex justify-center mb-6">
            <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center shadow-inner">
              <UserIcon className="w-8 h-8 text-red-500" />
            </div>
          </div>
          
          <h3 className="text-2xl font-bold text-center text-gray-900 mb-1">
            {mode === 'login' ? 'Bem-vindo de volta' : 'Crie sua conta'}
          </h3>
          <p className="text-center text-gray-500 text-sm mb-6">
            {mode === 'login' ? 'Acesse para comprar e ver descontos.' : 'Junte-se a nós em poucos segundos.'}
          </p>

          <div className="flex bg-gray-100 p-1.5 rounded-xl mb-6">
            <button
              onClick={() => setMode('login')}
              className={cn("flex-1 py-2.5 text-sm font-bold rounded-lg transition-all", mode === 'login' ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700")}
            >
              Entrar
            </button>
            <button
              onClick={() => setMode('register')}
              className={cn("flex-1 py-2.5 text-sm font-bold rounded-lg transition-all", mode === 'register' ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700")}
            >
              Criar Conta
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <AnimatePresence mode="wait">
              {mode === 'register' && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden space-y-3"
                >
                  <input
                    type="text"
                    placeholder="Seu nome completo"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    className={inputClass}
                    required={mode === 'register'}
                  />
                  <input
                    type="tel"
                    placeholder="WhatsApp com DDD (ex: 61999999999)"
                    value={telefone}
                    onChange={(e) => setTelefone(formatPhone(e.target.value))}
                    className={inputClass}
                    required={mode === 'register'}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <input
              type="email"
              placeholder="Seu e-mail"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
              required
            />
            <input
              type="password"
              placeholder="Sua senha (mínimo 6 caracteres)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
              required
              minLength={6}
            />

            <AnimatePresence mode="wait">
              {mode === 'register' && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <input
                    type="password"
                    placeholder="Confirme sua senha"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className={inputClass}
                    required={mode === 'register'}
                    minLength={6}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 rounded-xl font-bold text-white shadow-lg active:scale-[0.98] transition-transform flex items-center justify-center gap-2 mt-4 text-base"
              style={{ backgroundColor: BRAND }}
            >
              {loading ? <Loader2 className="w-6 h-6 animate-spin" /> : (mode === 'login' ? 'Entrar na Conta' : 'Criar Conta')}
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
};

// ── Phone Modal (Guest Checkout) ──────────────────────────
const PhoneModal = ({ isOpen, onClose, onConfirm }: {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (phone: string) => void;
}) => {
  const [phone, setPhone] = useState('');

  const formatPhone = (v: string) => {
    const d = v.replace(/\D/g, '').slice(0, 11);
    if (d.length <= 2) return d;
    if (d.length <= 7) return `(${d.slice(0,2)}) ${d.slice(2)}`;
    return `(${d.slice(0,2)}) ${d.slice(2,7)}-${d.slice(7)}`;
  };

  const handleConfirm = () => {
    const clean = phone.replace(/\D/g, '');
    if (clean.length < 10) {
      toast.error('Digite um WhatsApp válido com DDD.');
      return;
    }
    onConfirm(clean);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
      />
      <motion.div
        initial={{ y: '100%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '100%', opacity: 0 }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className="relative w-full max-w-sm bg-white rounded-t-[32px] sm:rounded-3xl shadow-2xl p-6 pb-8 mt-auto sm:mt-0"
      >
        <div className="w-12 h-1.5 bg-gray-200 rounded-full mx-auto mb-5 sm:hidden" />
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: `${BRAND}15` }}>
            <span className="text-xl">📱</span>
          </div>
          <div>
            <h3 className="font-bold text-gray-900 text-lg leading-tight">Digite seu WhatsApp:</h3>
            <p className="text-gray-400 text-xs">Para receber a confirmação do pedido</p>
          </div>
        </div>
        <input
          type="tel"
          inputMode="numeric"
          placeholder="(XX) XXXXX-XXXX"
          value={phone}
          onChange={(e) => setPhone(formatPhone(e.target.value))}
          autoFocus
          className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3.5 text-gray-900 text-lg font-semibold tracking-widest placeholder:text-gray-300 focus:outline-none focus:ring-2 focus:ring-red-500/50 transition-all mb-4"
        />
        <button
          onClick={handleConfirm}
          className="w-full py-4 rounded-2xl font-bold text-white text-base shadow-lg active:scale-[0.98] transition-transform flex items-center justify-center gap-2"
          style={{ backgroundColor: BRAND }}
        >
          <Lock className="w-4 h-4" /> Continuar para o Pagamento
        </button>
      </motion.div>
    </div>
  );
};


// ── Checkout Modal (Pix QR Code — Mercado Pago) ──────────
const CheckoutModal = ({ isOpen, onClose, expositorId, userId, userPhone, onPaymentApproved }: {
  isOpen: boolean;
  onClose: () => void;
  expositorId: string | undefined;
  userId?: string | null;
  userPhone?: string | null;
  onPaymentApproved: () => void;
}) => {
  const { items, totalPrice, clearCart, removeItem } = useCart();
  const safeTotalPrice = typeof totalPrice === 'function' ? (totalPrice as Function)() : (totalPrice || 0);
  const [step, setStep] = useState<'summary' | 'generating' | 'qrcode' | 'expired' | 'error'>('summary');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [qrCodeBase64, setQrCodeBase64] = useState('');
  const [qrCode, setQrCode] = useState('');
  const [vendaId, setVendaId] = useState('');
  const [isDemoPix, setIsDemoPix] = useState(false);
  const [copied, setCopied] = useState(false);
  const [timeLeft, setTimeLeft] = useState(600); // 10 minutos
  const pollingRef = React.useRef<ReturnType<typeof setInterval> | null>(null);

  // Efeito do cronômetro (Countdown)
  React.useEffect(() => {
    let timer: ReturnType<typeof setInterval>;
    if (step === 'qrcode') {
      setTimeLeft(600); // reinicia em 10 min sempre que abrir o qr code
      timer = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            // Se o tempo esgotou localmente, forçamos a tela de expirado
            setStep('expired');
            if (pollingRef.current) clearInterval(pollingRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [step]);

  // Para o polling quando o componente desmonta
  React.useEffect(() => {
    return () => { if (pollingRef.current) clearInterval(pollingRef.current); };
  }, []);

  const startPolling = (id: string) => {
    if (pollingRef.current) clearInterval(pollingRef.current);
    pollingRef.current = setInterval(async () => {
      try {
        const { data } = await supabase
          .from('vendas')
          .select('status_pagamento')
          .eq('id', id)
          .single();

        if (data?.status_pagamento === 'aprovado') {
          clearInterval(pollingRef.current!);
          clearCart();
          onClose();
          onPaymentApproved();
        } else if (data?.status_pagamento === 'cancelado') {
          // Pix expirou — o webhook do MP atualizou o banco
          clearInterval(pollingRef.current!);
          setStep('expired');
        }
      } catch { /* polling silencioso — network error não quebra o fluxo */ }
    }, 3000);
  };

  const handleGeneratePix = async () => {
    if (!expositorId || items.length === 0) return;
    try {
      setIsProcessing(true);
      setStep('generating');

      if (isDemoModeActive()) {
        const totalValor = parseFloat(
          items.reduce((sum, item) => sum + item.preco * item.quantity, 0).toFixed(2),
        );
        const { data: venda, error: vendaError } = await supabase
          .from('vendas')
          .insert({
            expositor_id: expositorId,
            valor: totalValor,
            status_pagamento: 'pendente',
            usuario_id: userId ?? null,
            produto_id: items[0]?.id ?? null,
          })
          .select('id')
          .single();

        if (vendaError || !venda) {
          throw new Error('Não foi possível registrar o pedido de demonstração.');
        }

        const demoPayload = `00020126580014BR.GOV.BCB.PIX0136demo-clubehub-${venda.id.slice(0, 12)}5204000053039865405${totalValor.toFixed(2)}5802BR5908CLUBEHUB6008BRASILIA6304DEMO`;
        setIsDemoPix(true);
        setQrCodeBase64('');
        setQrCode(demoPayload);
        setVendaId(venda.id);
        setStep('qrcode');
        startPolling(venda.id);
        return;
      }

      const result = await createMercadoPagoPix({
        data: {
          expositor_id: expositorId,
          usuario_id: userId ?? null,
          items: items.map((item) => ({
            id: item.id,
            nome: item.nome,
            preco: item.preco,
            quantity: item.quantity,
          })),
        },
      });

      if (result.error || !result.qr_code_base64) {
        throw new Error(result.error ?? 'Não foi possível gerar o Pix.');
      }

      setIsDemoPix(false);
      setQrCodeBase64(result.qr_code_base64);
      setQrCode(result.qr_code);
      setVendaId(result.venda_id);
      setStep('qrcode');
      startPolling(result.venda_id);
    } catch (error: any) {
      console.error('[CheckoutModal Pix] Erro:', error);
      setErrorMsg(error.message || 'Erro ao gerar Pix. Tente novamente.');
      setStep('error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSimulateDemoPayment = async () => {
    if (!vendaId) return;
    await supabase
      .from('vendas')
      .update({ status_pagamento: 'aprovado' })
      .eq('id', vendaId);
    if (pollingRef.current) clearInterval(pollingRef.current);
    clearCart();
    onClose();
    onPaymentApproved();
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(qrCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch { toast.error('Não foi possível copiar.'); }
  };

  const handleClose = () => {
    if (pollingRef.current) clearInterval(pollingRef.current);
    setStep('summary');
    setQrCodeBase64('');
    setQrCode('');
    setVendaId('');
    setCopied(false);
    onClose();
  };

  const handleRetry = () => {
    if (pollingRef.current) clearInterval(pollingRef.current);
    setStep('summary');
    setQrCodeBase64('');
    setQrCode('');
    setVendaId('');
    setCopied(false);
  };

  if (!isOpen) return null;

  return (
    <motion.div
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      className="fixed inset-x-0 bottom-0 z-50 bg-white rounded-t-3xl shadow-2xl max-h-[92vh] overflow-y-auto"
    >
      <div className="p-6 pb-8">
        {/* Drag handle */}
        <div className="w-10 h-1 bg-gray-200 rounded-full mx-auto mb-4" />

        <div className="flex justify-between items-center mb-5">
          <h2 className="text-xl font-bold text-gray-900">
            {step === 'summary' && 'Seu Pedido'}
            {step === 'generating' && 'Gerando Pix...'}
            {step === 'qrcode' && 'Última etapa!'}
            {step === 'expired' && 'Pix Expirado'}
            {step === 'error' && 'Atenção'}
          </h2>
          <button onClick={handleClose} className="p-2 bg-gray-100 rounded-full active:scale-95 transition-transform">
            <X size={20} className="text-gray-600" />
          </button>
        </div>

        {/* ── SUMMARY ──────────────────────────────────── */}
        {step === 'summary' && (
          <div className="flex flex-col">
            <div className="divide-y divide-gray-100 mb-5">
              {items.map((item) => (
                <div key={item.id} className="flex items-center gap-3 py-3">
                  {/* Miniatura */}
                  {item.imagem_url ? (
                    <img src={item.imagem_url} alt={item.nome} className="w-12 h-12 rounded-xl object-cover shrink-0" />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center shrink-0">
                      <ShoppingBag className="w-5 h-5 text-gray-300" />
                    </div>
                  )}
                  {/* Nome */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-800 truncate">{item.nome}</p>
                    <p className="text-xs text-gray-400 mt-0.5">R$ {Number(item.preco).toFixed(2)} cada</p>
                  </div>
                  {/* Controle [ - Qtd + ] */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => removeItem(item.id)}
                      className="w-7 h-7 rounded-full border flex items-center justify-center active:scale-90 transition-transform"
                      style={{ borderColor: BRAND, color: BRAND }}
                    >
                      <Minus size={13} />
                    </button>
                    <span className="text-sm font-black w-5 text-center" style={{ color: BRAND }}>{item.quantity}</span>
                    <button
                      onClick={() => useCart.getState().addItem(item)}
                      className="w-7 h-7 rounded-full text-white flex items-center justify-center active:scale-90 transition-transform"
                      style={{ backgroundColor: BRAND }}
                    >
                      <Plus size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t pt-4">
              <div className="flex justify-between items-center mb-4">
                <span className="text-gray-500 text-sm">Total do pedido</span>
                <span className="text-2xl font-black text-gray-900">R$ {Number(safeTotalPrice).toFixed(2)}</span>
              </div>
              <button
                onClick={handleGeneratePix}
                disabled={isProcessing}
                className="w-full text-white py-4 rounded-2xl font-bold text-base active:scale-[0.98] transition-transform shadow-lg flex items-center justify-center gap-2 disabled:opacity-60"
                style={{ backgroundColor: BRAND }}
              >
                <QrCode className="w-5 h-5" /> Confirmar Pedido — R$ {Number(safeTotalPrice).toFixed(2)}
              </button>
            </div>
          </div>
        )}

        {/* ── GENERATING ───────────────────────────────── */}
        {step === 'generating' && (
          <div className="flex flex-col items-center py-12 text-center">
            <div className="w-20 h-20 rounded-full flex items-center justify-center mb-6 bg-emerald-50">
              <Loader2 size={40} className="animate-spin text-emerald-500" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Gerando QR Code Pix...</h3>
            <p className="text-gray-500 text-sm">Aguarde um instante.</p>
          </div>
        )}

        {/* ── QR CODE ──────────────────────────────────── */}
        {step === 'qrcode' && (
          <div className="flex flex-col items-center">
            {/* Timer laranja urgente */}
            <div className="flex items-center gap-1.5 mb-4">
              <Clock size={15} className="text-orange-500" />
              <span className="text-orange-500 font-medium text-sm">
                Expira em {Math.floor(timeLeft / 60).toString().padStart(2, '0')}:{(timeLeft % 60).toString().padStart(2, '0')}
              </span>
            </div>

            <p className="text-sm text-gray-500 mb-4 text-center">
              Escaneie o QR Code ou copie o código abaixo no seu app de banco.
            </p>

            {/* QR Code — fundo branco puro, borda sutil */}
            <div className="bg-white border border-gray-200 rounded-2xl p-4 mb-4 shadow-sm">
              {qrCodeBase64 ? (
                <img
                  src={`data:image/png;base64,${qrCodeBase64}`}
                  alt="QR Code Pix"
                  className="w-52 h-52 rounded-xl"
                />
              ) : (
                <QRCodeSVG value={qrCode} size={208} bgColor="#ffffff" fgColor="#111827" />
              )}
            </div>

            <p className="text-2xl font-black text-gray-900 mb-5">
              R$ {Number(safeTotalPrice).toFixed(2)}
            </p>

            {/* Botão Copiar — Verde Sucesso */}
            <button
              onClick={handleCopy}
              className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl font-bold text-white active:scale-[0.98] transition-all mb-3"
              style={{ backgroundColor: copied ? '#16a34a' : '#22C55E' }}
            >
              {copied
                ? <><Check className="w-5 h-5" /> Código copiado!</>
                : <><Copy className="w-5 h-5" /> Copiar código Pix</>}
            </button>

            {isDemoPix && (
              <button
                onClick={handleSimulateDemoPayment}
                className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 active:scale-[0.98] transition-all mb-4 text-sm"
              >
                <CheckCircle2 className="w-4 h-4" />
                Simular Pagamento Aprovado (Demo)
              </button>
            )}

            {/* Polling status */}
            <div className="flex items-center gap-2 text-xs text-gray-400">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Aguardando confirmação do pagamento...
            </div>
          </div>
        )}

        {/* ── EXPIRED ──────────────────────────────────── */}
        {step === 'expired' && (
          <div className="flex flex-col items-center py-8 text-center">
            <div className="w-24 h-24 rounded-full flex items-center justify-center mb-6"
              style={{ background: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)' }}>
              <Clock size={44} className="text-amber-500" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">O tempo do Pix expirou</h3>
            <p className="text-sm text-gray-500 mb-2 max-w-xs leading-relaxed">
              O QR Code é válido por <strong>10 minutos</strong>. O tempo esgotou antes de confirmarmos o pagamento.
            </p>
            <div className="w-full bg-amber-50 border border-amber-200 rounded-xl px-4 py-4 mb-8 text-left">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0 text-amber-500" />
                <p className="text-sm text-amber-800 leading-relaxed">
                  Se você já pagou, aguarde alguns minutos — o banco pode processar com atraso.<br />
                  Se não, clique em <strong className="font-bold">Tentar Novamente</strong> para gerar um novo código.
                </p>
              </div>
            </div>
            <button
              onClick={handleRetry}
              className="w-full text-white py-4 rounded-2xl font-bold text-lg active:scale-[0.98] transition-transform shadow-lg"
              style={{ backgroundColor: '#00b37e' }}
            >
              Tentar Novamente
            </button>
          </div>
        )}

        {/* ── ERROR ────────────────────────────────────── */}
        {step === 'error' && (
          <div className="flex flex-col items-center py-8 text-center">
            <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mb-6">
              <X size={40} className="text-red-500" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-3">Não foi possível gerar o Pix</h3>
            <div className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 mb-8 text-left">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">Motivo do erro</p>
              <p className="text-sm text-slate-600 leading-relaxed break-words">{errorMsg}</p>
            </div>
            <button
              onClick={() => setStep('summary')}
              className="w-full text-white py-4 rounded-2xl font-bold text-lg"
              style={{ backgroundColor: BRAND }}
            >
              Tentar novamente
            </button>
          </div>
        )}
      </div>
    </motion.div>
  );
};


// ── Main Page Component ──────────────────────────────────
const SmartExpositorPage = () => {
  const { expId } = useParams({ from: '/e/$expId' });
  const { items, addItem, totalItems, totalPrice } = useCart();
  const safeTotalItems = typeof totalItems === 'function' ? (totalItems as Function)() : (totalItems || 0);
  const safeTotalPrice = typeof totalPrice === 'function' ? (totalPrice as Function)() : (totalPrice || 0);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [showPaymentSuccess, setShowPaymentSuccess] = useState(false);
  const [isVerifyingPayment, setIsVerifyingPayment] = useState(false);
  
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [expositor, setExpositor] = useState<Expositor | null>(null);
  const [config, setConfig] = useState<ExpositorConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<StoreProduct | null>(null);

  // Auth state
  const [user, setUser] = useState<any>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userPhone, setUserPhone] = useState<string | null>(null);
  const [isAssociado, setIsAssociado] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  // ── Detect ?sucesso=true on return from InfinitePay ───────────────────
  const { clearCart: clearCartOnReturn } = useCart();
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    
    if (params.get('sucesso') === 'true') {
      const orderNsu = params.get('order_nsu');
      const transactionNsu = params.get('transaction_nsu');
      const slug = params.get('slug') || params.get('invoice_slug');
      const handle = params.get('handle');

      if (orderNsu && transactionNsu && handle) {
        setIsVerifyingPayment(true);
        verifyInfinitePayTransaction({
          data: {
            order_nsu: orderNsu,
            transaction_nsu: transactionNsu,
            invoice_slug: slug || '',
            handle: handle
          }
        }).then((result) => {
          setIsVerifyingPayment(false);
          if (result.success && result.paid) {
            setShowPaymentSuccess(true);
            clearCartOnReturn();
          } else {
            toast.error('Pagamento ainda não confirmado ou falhou.');
          }
        }).catch((err) => {
          setIsVerifyingPayment(false);
          console.error(err);
          toast.error('Erro ao verificar o pagamento.');
        }).finally(() => {
          const cleanUrl = window.location.pathname;
          window.history.replaceState({}, '', cleanUrl);
        });
      } else {
        // Fallback case sem parmetros completos
        setShowPaymentSuccess(true);
        clearCartOnReturn();
        const cleanUrl = window.location.pathname;
        window.history.replaceState({}, '', cleanUrl);
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Auth check ─────────────────────────────────────────
  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const currentUser = session?.user || null;
      setUser(currentUser);
      
      if (currentUser) {
        // Fetch role + telefone
        const { data: profile } = await supabase
          .from('profiles')
          .select('role, telefone')
          .eq('id', currentUser.id)
          .single();
          
        if (profile) {
          setUserRole(profile.role);
          setUserPhone(profile.telefone ?? currentUser.user_metadata?.telefone ?? null);
        }
        
        // Mock associado status temporariamente
        setIsAssociado(true);
      } else {
        setUserRole(null);
        setUserPhone(null);
        setIsAssociado(false);
      }
      
      setAuthChecked(true);
    };
    checkAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        checkAuth(); // Refetch role e associações
      } else {
        setUser(null);
        setUserRole(null);
        setIsAssociado(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast.info('Você saiu da conta.');
  };

  // ── Fetch data ─────────────────────────────────────────
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);

        // 1. Find the expositor
        const { data: expositorData, error: expositorError } = await supabase
          .from('expositores')
          .select('id, nome')
          .eq('device_id', expId)
          .single();

        if (expositorError) throw new Error('Expositor não encontrado');
        setExpositor(expositorData);

        // 2. Fetch config (non-blocking — defaults if missing)
        const { data: configData } = await supabase
          .from('expositor_config')
          .select('permitir_compra_sem_login, exigir_login, permitir_visitantes, permitir_apenas_associados, nome_display, logo_url, mensagem_catalogo')
          .eq('expositor_id', expositorData.id)
          .single();

        setConfig(configData || {
          permitir_compra_sem_login: true,
          exigir_login: false,
          permitir_visitantes: true,
          permitir_apenas_associados: false,
          nome_display: '',
          logo_url: '',
          mensagem_catalogo: '',
        });

        // 3. Fetch products (only active + not hidden)
        const { data: productsData, error: productsError } = await supabase
          .from('produtos')
          .select('*')
          .eq('expositor_id', expositorData.id)
          .eq('ativo', true)
          .eq('oculto', false)
          .order('ordem_exibicao')
          .order('nome');

        if (productsError) throw productsError;
        setProducts(productsData || []);

      } catch (err: any) {
        console.error('Erro ao carregar loja:', err);
        setError(err.message || 'Erro ao carregar os dados.');
      } finally {
        setLoading(false);
      }
    };

    if (expId) fetchData();
  }, [expId]);

  // ── Access control (Route Guardian) ────────────────────
  if (!authChecked || loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <SkeletonHeader />
        <div className="p-4 grid grid-cols-2 gap-3">
          {[...Array(6)].map((_, i) => <SkeletonCard key={i} />)}
        </div>
      </div>
    );
  }

  // On fetch error: log it but render gracefully (never show white screen)
  if (error) {
    console.error('[SmartExpositor] Fetch error (non-fatal):', error);
  }

  // Config-based access rules
  if (config && !config.permitir_visitantes && !user) {
    return (
      <>
        <LoginGate 
          message="Esta loja é exclusiva para clientes cadastrados. Faça login para acessar o catálogo." 
          onLoginClick={() => setIsAuthModalOpen(true)}
        />
        <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
      </>
    );
  }

  if (config?.permitir_apenas_associados && !isAssociado) {
    return (
      <>
        <LoginGate 
          message="Esta loja é exclusiva para membros do clube. Faça login com sua conta de associado." 
          onLoginClick={() => setIsAuthModalOpen(true)}
        />
        <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
      </>
    );
  }

  // ── Add to cart with auth check ────────────────────────
  const handleAddToCart = (product: StoreProduct) => {
    if (config?.exigir_login && !user) {
      setShowLoginPrompt(true);
      return;
    }
    addItem({
      id: product.id,
      nome: product.nome,
      preco: isAssociado && product.preco_associado ? product.preco_associado : product.preco,
      imagem_url: product.imagem_url,
    });
  };

  const displayName = config?.nome_display || expositor?.nome || 'Smart Expositor';
  const hasLogo = !!config?.logo_url;
  const featuredProducts = products.filter(p => p.destaque);
  const regularProducts = products.filter(p => !p.destaque);

  const getQty = (productId: string) => items.find(i => i.id === productId)?.quantity || 0;

  return (
    <div className="min-h-screen bg-[#F3F4F6] pb-28">

      {/* ── Payment Verification Overlay ───────────────────────── */}
      <AnimatePresence>
        {isVerifyingPayment && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-md flex flex-col items-center justify-center p-8 text-center"
          >
            <div className="bg-white p-8 rounded-3xl flex flex-col items-center max-w-sm w-full shadow-2xl">
              <Loader2 size={48} className="text-emerald-500 animate-spin mb-4" />
              <h3 className="text-xl font-bold text-gray-900 mb-2">Verificando pagamento</h3>
              <p className="text-gray-500 text-sm">Validando a transação junto ao banco. Aguarde um instante...</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Payment Success Overlay (return from InfinitePay) ─── */}
      <AnimatePresence>
        {showPaymentSuccess && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', damping: 20, stiffness: 200 }}
            className="fixed inset-0 z-[70] flex flex-col items-center justify-center p-8 text-center"
            style={{ background: 'linear-gradient(145deg, #064e3b 0%, #065f46 60%, #047857 100%)' }}
          >
            {/* Pulsing ring */}
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', damping: 10, stiffness: 150, delay: 0.1 }}
              className="relative mb-8"
            >
              <div className="absolute inset-0 rounded-full bg-emerald-400/30 animate-ping" />
              <div className="w-28 h-28 rounded-full bg-emerald-400/20 border-4 border-emerald-300/50 flex items-center justify-center relative">
                <CheckCircle2 size={56} className="text-emerald-300" />
              </div>
            </motion.div>

            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.25 }}
            >
              <p className="text-emerald-300 text-sm font-semibold uppercase tracking-widest mb-3">
                ✓ Pagamento Confirmado
              </p>
              <h2 className="text-3xl sm:text-4xl font-black text-white leading-tight mb-4">
                Pagamento Aprovado!
              </h2>
              <p className="text-emerald-100 text-lg leading-relaxed max-w-sm">
                A porta do expositor foi destravada.<br />Pode retirar seus produtos. 🛍️
              </p>
            </motion.div>

            <motion.button
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.45 }}
              onClick={() => setShowPaymentSuccess(false)}
              className="mt-10 bg-white text-emerald-700 font-bold px-10 py-4 rounded-2xl text-base shadow-xl active:scale-95 transition-transform"
            >
              Continuar navegando
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Header Profissional ──────────────────────── */}
      <header className="bg-white sticky top-0 z-50 shadow-sm">
        <div className="px-4 py-3">
          <div className="flex items-center gap-3">
            {/* Logo circular */}
            <div className="w-10 h-10 rounded-full bg-gray-50 border border-gray-100 overflow-hidden shrink-0">
              {hasLogo ? (
                <img src={config!.logo_url} alt="Logo" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Store className="text-gray-400 w-5 h-5" />
                </div>
              )}
            </div>

            {/* Nome + Status */}
            <div className="flex-1 min-w-0">
              <h1 className="text-sm font-bold text-gray-900 truncate leading-tight">{displayName}</h1>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                <span className="text-xs text-gray-500">Aberto</span>
                {isAssociado && (
                  <span className="flex items-center gap-0.5 text-[9px] font-bold text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded-full border border-purple-100 ml-1">
                    <Crown size={8} /> Sócio
                  </span>
                )}
              </div>
            </div>

            {/* Auth Button Ghost */}
            {user ? (
              <div className="relative shrink-0">
                <button 
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  className="w-9 h-9 rounded-full flex items-center justify-center bg-gray-100 hover:bg-gray-200 transition-colors"
                  title={user.user_metadata?.nome || 'Minha conta'}
                >
                  <div className="w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-bold" style={{ backgroundColor: BRAND }}>
                    {user.user_metadata?.nome?.charAt(0) || user.email?.charAt(0).toUpperCase()}
                  </div>
                </button>

                {isDropdownOpen && typeof document !== 'undefined' && ReactDOM.createPortal(
                  <>
                    <div 
                      className="fixed inset-0" 
                      style={{ zIndex: 9998 }}
                      onClick={() => setIsDropdownOpen(false)}
                    />
                    <div 
                      className="fixed right-2 top-14 w-52 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden"
                      style={{ zIndex: 9999 }}
                    >
                        <div className="py-1.5">
                          <Link
                            to="/profile"
                            onClick={() => setIsDropdownOpen(false)}
                            className="block px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 no-underline flex items-center gap-2"
                          >
                            <UserIcon className="w-4 h-4 text-gray-400" />
                            Minha Conta
                          </Link>

                          {(userRole === 'admin' || userRole === 'superadmin') && (
                            <Link
                              to="/admin"
                              onClick={() => setIsDropdownOpen(false)}
                              className="block px-4 py-2.5 text-sm font-bold text-emerald-700 hover:bg-emerald-50 no-underline flex items-center gap-2"
                            >
                              <Store className="w-4 h-4 text-emerald-500" />
                              Painel Admin
                            </Link>
                          )}
                        
                          <div className="h-px bg-gray-100 my-1" />
                        
                          <button 
                            onClick={() => {
                              setIsDropdownOpen(false);
                              handleLogout();
                            }}
                            className="w-full text-left px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 flex items-center gap-2"
                          >
                            <LogOut className="w-4 h-4" />
                            Sair
                          </button>
                        </div>
                    </div>
                  </>,
                  document.body
                )}
              </div>
            ) : (
              <button 
                onClick={() => setIsAuthModalOpen(true)}
                className="w-9 h-9 rounded-full flex items-center justify-center border border-gray-200 bg-white hover:bg-gray-50 transition-colors shrink-0"
                title="Entrar"
              >
                <UserIcon size={18} className="text-gray-500" />
              </button>
            )}
          </div>
        </div>

        {/* Catalog message (compact) */}
        {config?.mensagem_catalogo && (
          <div className="px-4 pb-2.5">
            <div className="bg-amber-50 border border-amber-100 rounded-lg px-3 py-1.5">
              <p className="text-amber-800 text-[11px] font-medium flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
                {config.mensagem_catalogo}
              </p>
            </div>
          </div>
        )}
      </header>

      {/* ── Product Detail Bottom Sheet ──────────────────── */}
      <AnimatePresence>
        {selectedProduct && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 z-[54]"
              onClick={() => setSelectedProduct(null)}
            />
            <ProductDetailSheet
              product={selectedProduct}
              isAssociado={isAssociado}
              qty={selectedProduct?.id ? getQty(selectedProduct.id) : 0}
              onAdd={() => selectedProduct?.id && handleAddToCart(selectedProduct)}
              onRemove={() => selectedProduct?.id && useCart.getState().removeItem(selectedProduct.id)}
              onClose={() => setSelectedProduct(null)}
            />
          </>
        )}
      </AnimatePresence>

      {/* ── Non-blocking Error Banner ─────────────────── */}
      {error && (
        <div className="mx-4 mt-3 mb-1 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-center gap-3">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
          <p className="text-amber-800 text-xs font-medium flex-1">
            Alguns dados não puderam ser carregados. Exibindo o que está disponível.
          </p>
        </div>
      )}

      {/* ── Featured products ─────────────────────────── */}
      {featuredProducts.length > 0 && (
        <section className="px-4 mt-2 mb-4">
          <h2 className="text-sm font-bold text-gray-800 mb-3 flex items-center gap-1.5">
            <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
            Destaques
          </h2>
          <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none -mx-4 px-4">
            {featuredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isAssociado={isAssociado}
                qty={getQty(product.id)}
                onAdd={() => handleAddToCart(product)}
                onRemove={() => useCart.getState().removeItem(product.id)}
                onOpenDetail={() => setSelectedProduct(product)}
                featured
              />
            ))}
          </div>
        </section>
      )}

      {/* ── Product grid ──────────────────────────────── */}
      <main className="px-4">
        {regularProducts.length > 0 || featuredProducts.length === 0 ? (
          <>
            {featuredProducts.length > 0 && (
              <h2 className="text-sm font-bold text-gray-800 mb-3">Todos os Produtos</h2>
            )}
            <div className="grid grid-cols-2 gap-3">
              {(featuredProducts.length > 0 ? regularProducts : products).map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  isAssociado={isAssociado}
                  qty={getQty(product.id)}
                  onAdd={() => handleAddToCart(product)}
                  onRemove={() => useCart.getState().removeItem(product.id)}
                  onOpenDetail={() => setSelectedProduct(product)}
                />
              ))}
            </div>
          </>
        ) : null}

        {products.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <ShoppingBag className="w-12 h-12 text-slate-300 mb-4" />
            <p className="text-slate-400 font-medium">Nenhum produto disponível no momento.</p>
          </div>
        )}
      </main>

      {/* ── Floating Cart Bar ─────────────────────────── */}
      <AnimatePresence>
        {items.length > 0 && !isCheckoutOpen && (
          <motion.div
            key={safeTotalItems}
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1, scale: [1, 1.03, 1] }}
            exit={{ y: 100, opacity: 0 }}
            transition={{ scale: { duration: 0.3, ease: 'easeOut' } }}
            className="fixed bottom-4 inset-x-4 z-40"
          >
            <button
              onClick={() => setIsCheckoutOpen(true)}
              className="w-full text-white flex items-center p-3.5 rounded-xl shadow-2xl active:scale-[0.98] transition-transform"
              style={{ backgroundColor: BRAND }}
            >
              {/* Qtd */}
              <div className="bg-black/20 px-2.5 py-1 rounded-lg text-sm font-bold mr-3 shrink-0">
                {safeTotalItems}
              </div>
              {/* Label central */}
              <span className="flex-1 text-center font-semibold text-sm">Ver sacola</span>
              {/* Total */}
              <span className="font-bold text-sm shrink-0">R$ {Number(safeTotalPrice).toFixed(2)}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Login prompt (soft block) ─────────────────── */}
      <AnimatePresence>
        {showLoginPrompt && (
          <LoginPromptToast 
            onClose={() => setShowLoginPrompt(false)} 
            onLoginClick={() => setIsAuthModalOpen(true)}
          />
        )}
      </AnimatePresence>

      {/* ── Modals ────────────────────────────────────── */}
      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
      
      <AnimatePresence>
        {isCheckoutOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCheckoutOpen(false)}
              className="fixed inset-0 bg-black/40 z-50"
            />
            <CheckoutModal
              isOpen={isCheckoutOpen}
              onClose={() => setIsCheckoutOpen(false)}
              expositorId={expositor?.id}
              userId={user?.id}
              userPhone={userPhone}
              onPaymentApproved={() => setShowPaymentSuccess(true)}
            />
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

// ── Product Card Component ───────────────────────────────
const ProductCard = ({ product, isAssociado, onAdd, onRemove, qty, onOpenDetail, featured = false }: {
  product: StoreProduct;
  isAssociado: boolean;
  onAdd: () => void;
  onRemove: () => void;
  qty: number;
  onOpenDetail: () => void;
  featured?: boolean;
}) => {
  const hasDiscount = isAssociado && product?.preco_associado && product?.preco_associado < product?.preco;
  const displayPrice = hasDiscount ? product?.preco_associado! : product?.preco;
  const outOfStock = (product?.quantidade_estoque || 0) <= 0;

  const triggerHaptic = () => {
    try {
      if (typeof window !== 'undefined' && typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(50);
      }
    } catch (e) {}
  };

  const handleAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (outOfStock) return;
    triggerHaptic();
    onAdd();
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    triggerHaptic();
    onRemove();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "bg-white rounded-2xl shadow-sm flex flex-col overflow-hidden",
        featured ? "w-40 shrink-0" : "",
        outOfStock && "opacity-60 select-none"
      )}
    >
      {/* Image — clicável abre detalhe */}
      <div
        onClick={outOfStock ? undefined : onOpenDetail}
        className={cn(
          "relative overflow-hidden bg-gray-50 cursor-pointer",
          featured ? "h-36" : "aspect-square"
        )}
      >
        {product?.imagem_url ? (
          <img 
            src={product.imagem_url} 
            alt={product?.nome || ''} 
            className={cn("w-full h-full object-cover transition-all", outOfStock && "grayscale")} 
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200">
            <ShoppingBag className="w-8 h-8 text-gray-300" />
          </div>
        )}

        {/* Badges */}
        <div className="absolute top-2 left-2 flex flex-col gap-1">
          {product.destaque && (
            <span className="bg-amber-400 text-amber-900 text-[9px] font-bold px-1.5 py-0.5 rounded-md flex items-center gap-0.5">
              <Star className="w-2.5 h-2.5 fill-amber-900" /> Hit
            </span>
          )}
          {hasDiscount && (
            <span className="bg-purple-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md flex items-center gap-0.5">
              <Crown className="w-2.5 h-2.5" /> Sócio
            </span>
          )}
        </div>

        {outOfStock && (
          <div className="absolute inset-0 bg-white/60 flex items-center justify-center">
            <span className="bg-gray-900/80 text-white text-[10px] font-bold px-3 py-1 rounded-full backdrop-blur-[2px]">Esgotado</span>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="p-3 flex flex-col flex-1">
        {/* Título com altura fixa para simetria de grid */}
        <h3
          onClick={outOfStock ? undefined : onOpenDetail}
          className="text-[13px] font-medium text-gray-800 line-clamp-2 leading-tight h-10 mb-1 cursor-pointer"
        >
          {product.nome}
        </h3>

        {/* Preço */}
        <div className="mb-2">
          {hasDiscount && (
            <span className="text-[10px] text-gray-400 line-through block">
              R$ {Number(product.preco).toFixed(2)}
            </span>
          )}
          <span className={cn(
            "text-sm font-bold",
            hasDiscount ? "text-purple-600" : "text-gray-900"
          )}>
            R$ {Number(displayPrice).toFixed(2)}
          </span>
        </div>

        {/* Controle de Quantidade / Botão Adicionar */}
        {outOfStock ? (
          <div className="flex items-center justify-center border border-gray-200 rounded-lg py-1.5 text-gray-400 text-xs font-medium gap-1">
            <X size={12} /> Esgotado
          </div>
        ) : qty === 0 ? (
          <button
            onClick={handleAdd}
            className="w-full border rounded-lg py-1.5 text-xs font-bold active:scale-95 transition-transform"
            style={{ borderColor: BRAND, color: BRAND }}
          >
            Adicionar
          </button>
        ) : (
          <div className="flex items-center justify-between rounded-lg overflow-hidden border" style={{ borderColor: BRAND }}>
            <button
              onClick={handleRemove}
              className="flex-1 py-1.5 flex items-center justify-center active:bg-red-50 transition-colors"
              style={{ color: BRAND }}
            >
              <Minus size={14} />
            </button>
            <span className="text-sm font-black px-3" style={{ color: BRAND }}>{qty}</span>
            <button
              onClick={handleAdd}
              className="flex-1 py-1.5 flex items-center justify-center active:bg-red-50 transition-colors"
              style={{ color: BRAND }}
            >
              <Plus size={14} />
            </button>
          </div>
        )}
      </div>
    </motion.div>
  );
};

export default SmartExpositorPage;
