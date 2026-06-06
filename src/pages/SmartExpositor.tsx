import React, { useState, useEffect } from 'react';
import { useParams } from '@tanstack/react-router';
import { Star, CheckCircle2, Plus, ShoppingBag, X, QrCode } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useCart, Product } from '@/store/useCart';
import { cn } from '@/lib/utils';
import { supabase } from '@/lib/supabase';

const IFOOD_RED = "#EA1D2C";

const SkeletonCard = () => (
  <div className="bg-white rounded-2xl p-3 shadow-sm border border-gray-100 flex flex-col animate-pulse">
    <div className="aspect-square rounded-xl overflow-hidden mb-3 bg-gray-200" />
    <div className="h-4 bg-gray-200 rounded w-3/4 mb-2" />
    <div className="mt-auto flex justify-between items-center">
      <div className="h-4 bg-gray-200 rounded w-1/4" />
      <div className="w-8 h-8 bg-gray-200 rounded-full" />
    </div>
  </div>
);


const CheckoutModal = ({ isOpen, onClose, expositorId }: { isOpen: boolean, onClose: () => void, expositorId: string | undefined }) => {
  const { items, totalPrice, clearCart } = useCart();
  const [step, setStep] = useState<'summary' | 'pix' | 'success'>('summary');
  const [isProcessing, setIsProcessing] = useState(false);

  const handleSimulatePayment = async () => {
    if (!expositorId || items.length === 0) return;

    try {
      setIsProcessing(true);

      // 1. Preparar os registros para inserção
      // Para CADA unidade de produto, criamos um registro separado
      const salesToInsert: any[] = [];
      items.forEach(item => {
        for (let i = 0; i < item.quantity; i++) {
          salesToInsert.push({
            expositor_id: expositorId,
            produto_id: item.id,
            valor: item.preco,
            status_pagamento: 'pendente'
          });
        }
      });

      // REGISTRO NA TABELA VENDAS (INSERT)
      const { data: insertedData, error: insertError } = await supabase
        .from('vendas')
        .insert(salesToInsert)
        .select();

      if (insertError) throw insertError;

      // 2. SIMULAÇÃO DO WEBHOOK (UPDATE para 'pago')
      if (insertedData && insertedData.length > 0) {
        const idsToUpdate = insertedData.map(sale => sale.id);
        
        const { error: updateError } = await supabase
          .from('vendas')
          .update({ status_pagamento: 'pago' })
          .in('id', idsToUpdate);

        if (updateError) throw updateError;
      }

      // 3. UX DE SUCESSO
      setStep('success');
    } catch (error: any) {
      console.error('Erro ao processar venda:', error);
      alert(`Erro ao processar pagamento: ${error.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <motion.div
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      className="fixed inset-x-0 bottom-0 z-50 bg-white rounded-t-3xl shadow-2xl max-h-[90vh] overflow-y-auto"
    >
      <div className="p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold text-gray-800">
            {step === 'summary' && 'Sua Sacola'}
            {step === 'pix' && 'Pagamento PIX'}
            {step === 'success' && 'Sucesso!'}
          </h2>
          <button onClick={onClose} className="p-2 bg-gray-100 rounded-full">
            <X size={20} className="text-gray-600" />
          </button>
        </div>

        {step === 'summary' && (
          <div className="flex flex-col">
            <div className="space-y-4 mb-8">
              {items.map((item) => (
                <div key={item.id} className="flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    <span style={{ color: '#EA1D2C' }} className="font-bold">{item.quantity}x</span>
                    <span className="text-gray-700">{item.nome}</span>
                  </div>
                  <span className="text-gray-900 font-medium">
                    R$ {(item.preco * item.quantity).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
            
            <div className="border-t pt-4 mb-6">
              <div className="flex justify-between items-center mb-6">
                <span className="text-gray-600">Total</span>
                <span className="text-2xl font-bold text-gray-900">R$ {totalPrice().toFixed(2)}</span>
              </div>
              <button
                onClick={() => setStep('pix')}
                className="w-full bg-[#EA1D2C] text-white py-4 rounded-xl font-bold text-lg active:scale-95 transition-transform"
              >
                Pagar com PIX
              </button>
            </div>
          </div>
        )}

        {step === 'pix' && (
          <div className="flex flex-col items-center py-4">
            <div className="bg-gray-100 p-4 rounded-2xl mb-6">
              <QrCode size={200} className="text-gray-800" />
            </div>
            <p className="text-center text-gray-600 mb-8">
              Escaneie o código acima para pagar
            </p>
            <button
              onClick={handleSimulatePayment}
              disabled={isProcessing}
              className={cn(
                "w-full py-4 rounded-xl font-bold text-lg active:scale-95 transition-all flex items-center justify-center",
                isProcessing 
                  ? "bg-gray-100 text-gray-400 cursor-not-allowed" 
                  : "border-2 border-[#EA1D2C] text-[#EA1D2C]"
              )}
            >
              {isProcessing ? (
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
                  Processando...
                </div>
              ) : "Simular Pagamento Aprovado"}
            </button>
          </div>
        )}

        {step === 'success' && (
          <div className="flex flex-col items-center py-8 text-center">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-6">
              <CheckCircle2 size={48} className="text-green-600" />
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-2">Sucesso!</h3>
            <p className="text-gray-600 mb-8 text-lg">A porta destravou. Pode retirar seus produtos.</p>
            <button
              onClick={() => {
                clearCart();
                onClose();
              }}
              className="w-full bg-[#EA1D2C] text-white py-4 rounded-xl font-bold text-lg"
            >
              Concluir
            </button>
          </div>
        )}
      </div>
    </motion.div>
  );
};

const SmartExpositorPage = () => {
  const { expId } = useParams({ from: '/e/$expId' });
  const { items, addItem, totalItems, totalPrice } = useCart();
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [expositor, setExpositor] = useState<{ id: string, nome: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);
        
        console.log('Buscando expositor para o device_id:', expId);
        // 1. BUSCAR A MÁQUINA
        const { data: expositorData, error: expositorError } = await supabase
          .from('expositores')
          .select('id, nome')
          .eq('device_id', expId)
          .single();

        if (expositorError) {
          console.error('Erro ao buscar expositor:', expositorError);
          throw new Error(`Expositor não encontrado: ${expositorError.message}`);
        }
        
        console.log('Expositor encontrado:', expositorData);
        setExpositor(expositorData);

        // 2. BUSCAR OS PRODUTOS
        if (expositorData) {
          console.log('Buscando produtos para o expositor_id:', expositorData.id);
          const { data: productsData, error: productsError } = await supabase
            .from('produtos')
            .select('*')
            .eq('expositor_id', expositorData.id)
            .order('nome');

          if (productsError) {
            console.error('Erro ao buscar produtos:', productsError);
            throw productsError;
          }
          
          console.log('Produtos encontrados:', productsData);
          setProducts(productsData || []);
        }
      } catch (err: any) {
        console.error('Erro fatal no fetch:', err);
        setError(err.message || 'Ocorreu um erro ao carregar os dados.');
      } finally {
        setLoading(false);
      }
    };

    if (expId) {
      fetchData();
    }
  }, [expId]);

  return (
    <div className="min-h-screen bg-white pb-24">
      {/* Header Minimalista Clean */}
      <header className="px-6 pt-8 pb-6 border-b border-gray-100">
        <div className="flex items-center gap-4">
          {/* Logo arredondada discreta */}
          <div className="w-16 h-16 bg-gray-50 rounded-2xl flex items-center justify-center border border-gray-100 shadow-sm">
            <ShoppingBag style={{ color: IFOOD_RED }} size={28} />
          </div>
          
          <div className="flex flex-col gap-1.5">
            {/* Título e ID */}
            <h1 className="text-xl font-bold text-gray-900 tracking-tight flex items-center gap-2">
              {expositor?.nome || 'Smart Expositor'}
              <span className="text-sm font-normal text-gray-400">#{expId || 'exp001'}</span>
            </h1>
            
            {/* Tags alinhadas em linha */}
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1 text-[11px] font-bold text-green-700 bg-green-50 px-2 py-0.5 rounded-md border border-green-100/50">
                <CheckCircle2 size={12} /> Aberto
              </span>
              <span className="flex items-center gap-1 text-[11px] font-bold text-yellow-700 bg-yellow-50 px-2 py-0.5 rounded-md border border-yellow-100/50">
                ★ 4.9
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Grid de Produtos */}
      <main className="p-4">
        {loading ? (
          <div className="grid grid-cols-2 gap-4">
            {[...Array(6)].map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-20 text-center px-6">
            <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mb-4">
              <X className="text-red-500" size={32} />
            </div>
            <h3 className="text-gray-900 font-bold mb-2">Erro ao carregar</h3>
            <p className="text-red-500 text-sm">{error}</p>
          </div>
        ) : products?.length > 0 ? (
          <div className="grid grid-cols-2 gap-4">
            {products.map((product) => (
              <motion.div
                key={product.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-2xl p-3 shadow-sm border border-gray-100 flex flex-col"
              >
                <div className="aspect-square rounded-xl overflow-hidden mb-3 bg-gray-50">
                  <img src={product.imagem_url} alt={product.nome} className="w-full h-full object-cover" />
                </div>
                <h3 className="text-sm font-medium text-gray-700 mb-1 line-clamp-1">{product.nome}</h3>
                <div className="mt-auto flex justify-between items-center">
                  <span className="text-sm font-bold text-gray-900">R$ {Number(product.preco).toFixed(2)}</span>
                  <button
                    onClick={() => addItem(product)}
                    className="w-8 h-8 bg-[#EA1D2C] text-white rounded-full flex items-center justify-center shadow-md active:scale-90 transition-transform"
                  >
                    <Plus size={18} />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-center px-6">
            <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
              <ShoppingBag className="text-gray-300" size={32} />
            </div>
            <p className="text-gray-500 font-medium">Nenhum produto disponível no momento.</p>
          </div>
        )}
      </main>

      {/* Floating Cart Bar */}
      <AnimatePresence>
        {items.length > 0 && !isCheckoutOpen && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-6 inset-x-4 z-40"
          >
            <button
              onClick={() => setIsCheckoutOpen(true)}
              className="w-full bg-[#EA1D2C] text-white flex items-center justify-between p-4 rounded-xl shadow-xl active:scale-95 transition-transform"
            >
              <div className="flex items-center gap-3">
                <div className="bg-white/20 px-2 py-1 rounded-md text-sm font-bold">
                  {totalItems()}
                </div>
                <span className="font-bold">Ver Sacola</span>
              </div>
              <span className="font-bold">R$ {totalPrice().toFixed(2)}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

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
            />
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SmartExpositorPage;
