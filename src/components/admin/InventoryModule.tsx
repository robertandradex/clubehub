import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { 
  Plus, 
  Pencil, 
  Trash2, 
  Package, 
  Search,
  Loader2,
  X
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
  expositores?: {
    nome: string;
  };
}

interface Expositor {
  id: string;
  nome: string;
}

const InventoryModule = () => {
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [expositores, setExpositores] = useState<Expositor[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const selectedExpositorId = useAdminStore((s) => s.selectedExpositorId);
  const userRole = useAdminStore((s) => s.userRole);
  const userExpositorId = useAdminStore((s) => s.userExpositorId);
  const isRestrictedAdmin = userRole === 'admin';
  const [editingProduct, setEditingProduct] = useState<Produto | null>(null);
  
  // Form state
  const [formData, setFormData] = useState({
    nome: '',
    preco: '',
    quantidade_estoque: '',
    imagem_url: '',
    expositor_id: ''
  });

  const fetchInventory = async () => {
    try {
      setLoading(true);
      let query = supabase
        .from('produtos')
        .select('*, expositores(nome)')
        .order('nome');

      if (selectedExpositorId) {
        query = query.eq('expositor_id', selectedExpositorId);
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

  const fetchExpositores = async () => {
    try {
      const { data, error } = await supabase
        .from('expositores')
        .select('id, nome')
        .order('nome');
      
      if (error) throw error;
      setExpositores(data || []);
    } catch (error: any) {
      console.error('Erro ao buscar expositores:', error);
    }
  };

  useEffect(() => {
    fetchInventory();
    fetchExpositores();
  }, [selectedExpositorId]);

  const handleOpenModal = (product: Produto | null = null) => {
    if (product) {
      setEditingProduct(product);
      setFormData({
        nome: product.nome,
        preco: product.preco.toString(),
        quantidade_estoque: product.quantidade_estoque.toString(),
        imagem_url: product.imagem_url,
        expositor_id: product.expositor_id
      });
    } else {
      setEditingProduct(null);
      setFormData({
        nome: '',
        preco: '',
        quantidade_estoque: '',
        imagem_url: '',
        expositor_id: isRestrictedAdmin && userExpositorId
          ? userExpositorId
          : selectedExpositorId || (expositores.length > 0 ? expositores[0].id : '')
      });
    }
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        nome: formData.nome,
        preco: parseFloat(formData.preco),
        quantidade_estoque: parseInt(formData.quantidade_estoque),
        imagem_url: formData.imagem_url,
        // 🔒 Admin (franqueado): always force their own expositor_id
        expositor_id: isRestrictedAdmin && userExpositorId ? userExpositorId : formData.expositor_id
      };

      if (editingProduct) {
        const { error } = await supabase
          .from('produtos')
          .update(payload)
          .eq('id', editingProduct.id);
        
        if (error) throw error;
        toast.success('Produto atualizado com sucesso!');
      } else {
        const { error } = await supabase
          .from('produtos')
          .insert([payload]);
        
        if (error) throw error;
        toast.success('Produto criado com sucesso!');
      }

      setIsModalOpen(false);
      fetchInventory();
    } catch (error: any) {
      toast.error('Erro ao salvar produto: ' + error.message);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir este produto?')) return;
    
    try {
      const { error } = await supabase
        .from('produtos')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
      toast.success('Produto excluído!');
      fetchInventory();
    } catch (error: any) {
      toast.error('Erro ao excluir: ' + error.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input 
            type="text" 
            placeholder="Buscar produtos..." 
            className="w-full bg-[#1E293B] border border-slate-700 rounded-xl py-2 pl-10 pr-4 text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
          />
        </div>
        <button 
          onClick={() => handleOpenModal()}
          className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-6 py-2 rounded-xl font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          Novo Produto
        </button>
      </div>

      <div className="bg-[#1E293B] rounded-2xl border border-slate-700 shadow-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-800/50 text-slate-400 text-sm uppercase tracking-wider">
                <th className="px-6 py-4 font-semibold">Produto</th>
                <th className="px-6 py-4 font-semibold">Preço</th>
                <th className="px-6 py-4 font-semibold">Estoque</th>
                <th className="px-6 py-4 font-semibold">Máquina</th>
                <th className="px-6 py-4 font-semibold text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/50 text-slate-300">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center">
                    <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-500 opacity-50" />
                    <p className="mt-2 text-slate-500">Carregando estoque...</p>
                  </td>
                </tr>
              ) : produtos.length > 0 ? (
                produtos.map((produto) => (
                  <tr key={produto.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 overflow-hidden flex-shrink-0">
                          {produto.imagem_url ? (
                            <img src={produto.imagem_url} alt={produto.nome} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-slate-600">
                              <Package className="w-5 h-5" />
                            </div>
                          )}
                        </div>
                        <span className="font-medium text-white">{produto.nome}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="font-mono text-emerald-400">
                        R$ {produto.preco.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <span className={cn(
                          "w-2 h-2 rounded-full",
                          produto.quantidade_estoque > 5 ? "bg-emerald-500" : produto.quantidade_estoque > 0 ? "bg-amber-500" : "bg-red-500"
                        )} />
                        {produto.quantidade_estoque} unidades
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-slate-400 text-sm">
                        {produto.expositores?.nome || 'N/A'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button 
                          onClick={() => handleOpenModal(produto)}
                          className="p-2 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-blue-400 transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => handleDelete(produto.id)}
                          className="p-2 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-red-400 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                    Nenhum produto cadastrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setIsModalOpen(false)} />
          <div className="relative w-full max-w-lg bg-[#1E293B] border border-slate-700 rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-6 border-b border-slate-700 flex items-center justify-between">
              <h3 className="text-xl font-bold text-white">
                {editingProduct ? 'Editar Produto' : 'Novo Produto'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-800 rounded-full text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">Nome do Produto</label>
                <input 
                  required
                  type="text"
                  value={formData.nome}
                  onChange={(e) => setFormData({...formData, nome: e.target.value})}
                  placeholder="Ex: Coca-Cola 350ml"
                  className="w-full bg-[#0F172A] border border-slate-700 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1">Preço (R$)</label>
                  <input 
                    required
                    type="number"
                    step="0.01"
                    value={formData.preco}
                    onChange={(e) => setFormData({...formData, preco: e.target.value})}
                    placeholder="0,00"
                    className="w-full bg-[#0F172A] border border-slate-700 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1">Quantidade</label>
                  <input 
                    required
                    type="number"
                    value={formData.quantidade_estoque}
                    onChange={(e) => setFormData({...formData, quantidade_estoque: e.target.value})}
                    placeholder="0"
                    className="w-full bg-[#0F172A] border border-slate-700 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">URL da Imagem</label>
                <input 
                  required
                  type="url"
                  value={formData.imagem_url}
                  onChange={(e) => setFormData({...formData, imagem_url: e.target.value})}
                  placeholder="https://exemplo.com/imagem.png"
                  className="w-full bg-[#0F172A] border border-slate-700 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                />
              </div>

              {/* Expositor / Máquina — hidden for admin franqueados (auto-forced) */}
              {!isRestrictedAdmin && (
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">Expositor / Máquina</label>
                <select 
                  required
                  value={formData.expositor_id}
                  onChange={(e) => setFormData({...formData, expositor_id: e.target.value})}
                  className="w-full bg-[#0F172A] border border-slate-700 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 appearance-none"
                >
                  <option value="" disabled>Selecione uma máquina</option>
                  {expositores.map(exp => (
                    <option key={exp.id} value={exp.id}>{exp.nome}</option>
                  ))}
                </select>
              </div>
              )}

              <div className="pt-4 flex gap-3">
                <button 
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 px-6 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  className="flex-1 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium transition-colors shadow-lg shadow-blue-900/20"
                >
                  {editingProduct ? 'Salvar Alterações' : 'Criar Produto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default InventoryModule;