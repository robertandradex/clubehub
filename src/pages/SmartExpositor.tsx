import React, { useState, useEffect } from 'react';
import { useParams } from '@tanstack/react-router';
import { Star, CheckCircle2, Plus, ShoppingBag, X, QrCode } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useCart, Product } from '@/store/useCart';
import { cn } from '@/lib/utils';

const IFOOD_RED = "#EA1D2C";

const MOCK_PRODUCTS: Product[] = [
  { id: '1', name: 'Coca-Cola 350ml', price: 5.50, image: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=400&q=80' },
  { id: '2', name: 'Red Bull 250ml', price: 12.00, image: 'https://images.unsplash.com/photo-1622543925917-763c34d1538c?w=400&q=80' },
  { id: '3', name: 'Batata Pringles', price: 15.90, image: 'https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=400&q=80' },
  { id: '4', name: 'Chocolate Milka', price: 18.50, image: 'https://images.unsplash.com/photo-1548907040-4baa42d10919?w=400&q=80' },
  { id: '5', name: 'Água Mineral 500ml', price: 3.00, image: 'https://images.unsplash.com/photo-1523362628745-0c100150b504?w=400&q=80' },
  { id: '6', name: 'Cerveja Heineken', price: 8.50, image: 'https://images.unsplash.com/photo-1618885472179-5e474019f2a9?w=400&q=80' },
];

const CheckoutModal = ({ isOpen, onClose }: { isOpen: boolean, onClose: () => void }) => {
  const { items, totalPrice, clearCart } = useCart();
  const [step, setStep] = useState<'summary' | 'pix' | 'success'>('summary');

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
                    <span className="text-gray-700">{item.name}</span>
                  </div>
                  <span className="text-gray-900 font-medium">
                    R$ {(item.price * item.quantity).toFixed(2)}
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
              onClick={() => setStep('success')}
              className="w-full border-2 border-[#EA1D2C] text-[#EA1D2C] py-4 rounded-xl font-bold text-lg active:scale-95 transition-transform"
            >
              Simular Pagamento Aprovado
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

  return (
    <div className="min-h-screen bg-white pb-24">
      {/* Header Premium */}
      <header className="relative">
        {/* Banner Cover */}
        <div 
          className="h-32 w-full bg-gradient-to-r from-[#EA1D2C] to-[#ff4d5a]"
          style={{ backgroundImage: `linear-gradient(45deg, ${IFOOD_RED} 0%, #ff4d5a 100%)` }}
        />
        
        <div className="px-6 pb-4">
          <div className="relative -mt-12 mb-4 flex items-end gap-4">
            {/* Store Photo Overlapping */}
            <div className="relative">
              <div className="w-24 h-24 bg-white rounded-2xl p-1 shadow-lg border border-gray-100 overflow-hidden">
                <div className="w-full h-full bg-red-50 rounded-xl flex items-center justify-center">
                  <ShoppingBag style={{ color: IFOOD_RED }} size={36} />
                </div>
              </div>
            </div>
            
            {/* Status Tags beside photo */}
            <div className="flex flex-col gap-2 pb-1">
              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1 text-[10px] font-bold text-green-600 bg-green-50 px-2 py-0.5 rounded-full border border-green-100">
                  <CheckCircle2 size={10} /> Aberto
                </span>
                <span className="flex items-center gap-1 text-[10px] font-bold text-yellow-600 bg-yellow-50 px-2 py-0.5 rounded-full border border-yellow-100">
                  <Star size={10} fill="currentColor" /> 4.9
                </span>
              </div>
            </div>
          </div>

          {/* Title and ID */}
          <div>
            <h1 className="text-xl font-extrabold text-gray-900 tracking-tight">
              Smart Expositor
              <span className="ml-2 font-normal text-gray-400 text-sm">#{expId || 'exp001'}</span>
            </h1>
          </div>
        </div>
        
        {/* Bottom Border */}
        <div className="h-px bg-gray-100 mx-6 mt-2" />
      </header>

      {/* Grid de Produtos */}
      <main className="p-4 grid grid-cols-2 gap-4">
        {MOCK_PRODUCTS.map((product) => (
          <motion.div
            key={product.id}
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-2xl p-3 shadow-sm border border-gray-100 flex flex-col"
          >
            <div className="aspect-square rounded-xl overflow-hidden mb-3 bg-gray-50">
              <img src={product.image} alt={product.name} className="w-full h-full object-cover" />
            </div>
            <h3 className="text-sm font-medium text-gray-700 mb-1 line-clamp-1">{product.name}</h3>
            <div className="mt-auto flex justify-between items-center">
              <span className="text-sm font-bold text-gray-900">R$ {product.price.toFixed(2)}</span>
              <button
                onClick={() => addItem(product)}
                className="w-8 h-8 bg-[#EA1D2C] text-white rounded-full flex items-center justify-center shadow-md active:scale-90 transition-transform"
              >
                <Plus size={18} />
              </button>
            </div>
          </motion.div>
        ))}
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
            <CheckoutModal isOpen={isCheckoutOpen} onClose={() => setIsCheckoutOpen(false)} />
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SmartExpositorPage;
