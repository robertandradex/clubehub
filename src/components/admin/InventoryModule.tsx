import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Loader2,
  Package,
  Plus,
  Minus,
  Search,
  ImageIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useAdminStore } from '@/store/useAdminStore';

interface Produto {
  id: string;
  nome: string;
  preco: number;
  quantidade_estoque: number;
  imagem_url: string;
  expositor_id: string;
  expositores?: { nome: string };
}

const InventoryModule = () => {
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [adjusting, setAdjusting] = useState<string | null>(null);

  const selectedExpositorId = useAdminStore((s) => s.selectedExpositorId);
  const userRole = useAdminStore((s) => s.userRole);
  const userExpositorId = useAdminStore((s) => s.userExpositorId);
  const isRestricted = userRole === 'admin';
  const effectiveExpositorId = isRestricted ? userExpositorId : selectedExpositorId;

  // ── Fetch ──────────────────────────────────────────────
  const fetchInventory = async () => {
    try {
      setLoading(true);
      let query = supabase
        .from('produtos')
        .select('id, nome, preco, quantidade_estoque, imagem_url, expositor_id, expositores(nome)')
        .order('nome');

      if (effectiveExpositorId) {
        query = query.eq('expositor_id', effectiveExpositorId);
      }

      const { data, error } = await query;
      if (error) throw error;
      setProdutos(data || []);
    } catch (error: any) {
      toast.error('Erro ao carregar estoque: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventory();
  }, [effectiveExpositorId]);

  // ── Adjust stock ───────────────────────────────────────
  const adjustStock = async (productId: string, delta: number) => {
    const product = produtos.find((p) => p.id === productId);
    if (!product) return;

    const newQty = Math.max(0, product.quantidade_estoque + delta);

    try {
      setAdjusting(productId);
      const { error } = await supabase
        .from('produtos')
        .update({ quantidade_estoque: newQty })
        .eq('id', productId);

      if (error) throw error;

      // Optimistic update
      setProdutos((prev) =>
        prev.map((p) => p.id === productId ? { ...p, quantidade_estoque: newQty } : p)
      );
    } catch (error: any) {
      toast.error('Erro ao ajustar estoque: ' + error.message);
    } finally {
      setAdjusting(null);
    }
  };

  // ── Filter ─────────────────────────────────────────────
  const filtered = search
    ? produtos.filter((p) => p.nome.toLowerCase().includes(search.toLowerCase()))
    : produtos;

  // Stock status helpers
  const getStockStatus = (qty: number) => {
    if (qty === 0) return { label: 'Esgotado', color: 'text-red-400', bg: 'bg-red-500', ring: 'ring-red-500/20' };
    if (qty <= 3) return { label: 'Crítico', color: 'text-amber-400', bg: 'bg-amber-500', ring: 'ring-amber-500/20' };
    if (qty <= 10) return { label: 'Baixo', color: 'text-yellow-400', bg: 'bg-yellow-500', ring: 'ring-yellow-500/20' };
    return { label: 'OK', color: 'text-emerald-400', bg: 'bg-emerald-500', ring: 'ring-emerald-500/20' };
  };

  return (
    <div className="space-y-6">
      {/* ── Header ────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-slate-400 text-sm">
          Gerencie as quantidades de produtos em estoque.
        </p>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar produto..."
            className="w-full bg-[#1E293B] border border-slate-700 rounded-xl py-2 pl-10 pr-4 text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all text-sm"
          />
        </div>
      </div>

      {/* ── Stock summary cards ───────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total', value: produtos.length, color: 'text-blue-400' },
          { label: 'Em estoque', value: produtos.filter((p) => p.quantidade_estoque > 0).length, color: 'text-emerald-400' },
          { label: 'Estoque baixo', value: produtos.filter((p) => p.quantidade_estoque > 0 && p.quantidade_estoque <= 3).length, color: 'text-amber-400' },
          { label: 'Esgotados', value: produtos.filter((p) => p.quantidade_estoque === 0).length, color: 'text-red-400' },
        ].map((stat) => (
          <div key={stat.label} className="bg-[#1E293B] border border-slate-700 rounded-xl px-4 py-3">
            <p className="text-[11px] text-slate-500 uppercase tracking-wider font-semibold">{stat.label}</p>
            <p className={cn("text-2xl font-bold mt-0.5", stat.color)}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* ── Product list ──────────────────────────────── */}
      <div className="bg-[#1E293B] rounded-2xl border border-slate-700 shadow-xl overflow-hidden">
        {loading ? (
          <div className="px-6 py-12 text-center">
            <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-500 opacity-50" />
            <p className="mt-2 text-slate-500">Carregando estoque...</p>
          </div>
        ) : filtered.length > 0 ? (
          <div className="divide-y divide-slate-700/50">
            {filtered.map((produto) => {
              const status = getStockStatus(produto.quantidade_estoque);
              const isAdj = adjusting === produto.id;

              return (
                <div key={produto.id} className="flex items-center gap-4 px-4 md:px-6 py-4 hover:bg-slate-800/30 transition-colors">
                  {/* Product image + name */}
                  <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 overflow-hidden shrink-0">
                    {produto.imagem_url ? (
                      <img src={produto.imagem_url} alt={produto.nome} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <ImageIcon className="w-4 h-4 text-slate-600" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-white truncate text-sm">{produto.nome}</p>
                    {!isRestricted && produto.expositores?.nome && (
                      <p className="text-[11px] text-slate-600 truncate">{produto.expositores.nome}</p>
                    )}
                  </div>

                  {/* Stock status badge */}
                  <div className={cn(
                    "hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border",
                    status.color,
                    `${status.ring} border-current/20`,
                  )}>
                    <span className={cn("w-1.5 h-1.5 rounded-full", status.bg)} />
                    {status.label}
                  </div>

                  {/* Quantity adjuster */}
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => adjustStock(produto.id, -1)}
                      disabled={isAdj || produto.quantidade_estoque === 0}
                      className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-red-500/20 hover:text-red-400 text-slate-400 flex items-center justify-center transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                      title="Remover 1 unidade"
                    >
                      <Minus className="w-4 h-4" />
                    </button>

                    <div className={cn(
                      "w-14 h-8 rounded-lg flex items-center justify-center font-mono text-sm font-bold",
                      produto.quantidade_estoque === 0 ? "bg-red-500/10 text-red-400" :
                      produto.quantidade_estoque <= 3 ? "bg-amber-500/10 text-amber-400" :
                      "bg-slate-800 text-white"
                    )}>
                      {isAdj ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        produto.quantidade_estoque
                      )}
                    </div>

                    <button
                      onClick={() => adjustStock(produto.id, 1)}
                      disabled={isAdj}
                      className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-emerald-500/20 hover:text-emerald-400 text-slate-400 flex items-center justify-center transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                      title="Adicionar 1 unidade"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="px-6 py-12 text-center">
            <Package className="w-10 h-10 text-slate-700 mx-auto mb-3" />
            <p className="text-slate-500">
              {search ? 'Nenhum produto encontrado para essa busca.' : 'Nenhum produto cadastrado. Crie produtos no módulo "Produtos".'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default InventoryModule;