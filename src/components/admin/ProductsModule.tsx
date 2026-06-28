import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  X,
  Star,
  Eye,
  EyeOff,
  ImageIcon,
  Tag,
  Upload,
  Camera,
  GripVertical,
  Minus,
  Construction,
  Package,
} from 'lucide-react';
import { Reorder } from 'framer-motion';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useAdminStore } from '@/store/useAdminStore';

interface Produto {
  id: string;
  nome: string;
  preco: number;
  preco_associado: number | null;
  quantidade_estoque: number;
  imagem_url: string;
  expositor_id: string;
  categoria_id: string | null;
  ativo: boolean;
  destaque: boolean;
  exclusivo_associado: boolean;
  oculto: boolean;
  ordem_exibicao: number;
  descricao: string | null;
  expositores?: { nome: string };
  categorias?: { nome: string } | null;
}

interface Categoria {
  id: string;
  nome: string;
}

interface FormState {
  nome: string;
  preco: string;
  preco_associado: string;
  expositor_id: string;
  categoria_id: string;
  ativo: boolean;
  destaque: boolean;
  exclusivo_associado: boolean;
  oculto: boolean;
  ordem_exibicao: string;
  descricao: string;
}

const emptyForm: FormState = {
  nome: '',
  preco: '',
  preco_associado: '',
  expositor_id: '',
  categoria_id: '',
  ativo: true,
  destaque: false,
  exclusivo_associado: false,
  oculto: false,
  ordem_exibicao: '0',
  descricao: '',
};

// ── Storage helpers ──────────────────────────────────────
const BUCKET = 'produtos';

/** Extracts the storage path from a full Supabase public URL */
const getStoragePath = (publicUrl: string): string | null => {
  if (!publicUrl) return null;
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  return publicUrl.substring(idx + marker.length);
};

/** Uploads a file to the `produtos` bucket and returns the public URL */
const uploadImage = async (file: File): Promise<string> => {
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const fileName = `${crypto.randomUUID()}.${ext}`;

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(fileName, file, { cacheControl: '3600', upsert: false });

  if (error) throw error;

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(fileName);
  return data.publicUrl;
};

/** Deletes a file from the `produtos` bucket by its public URL */
const deleteImage = async (publicUrl: string) => {
  const path = getStoragePath(publicUrl);
  if (!path) return;
  await supabase.storage.from(BUCKET).remove([path]);
};

// ── Component ────────────────────────────────────────────
const ProductsModule = () => {
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Produto | null>(null);
  const [formData, setFormData] = useState<FormState>(emptyForm);

  // Image state
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedExpositorId = useAdminStore((s) => s.selectedExpositorId);
  const userRole = useAdminStore((s) => s.userRole);
  const userExpositorId = useAdminStore((s) => s.userExpositorId);
  const expositores = useAdminStore((s) => s.expositores);
  const isRestricted = userRole === 'admin';
  const effectiveExpositorId = isRestricted ? userExpositorId : selectedExpositorId;

  // ── Fetch ──────────────────────────────────────────────
  const fetchProducts = async () => {
    try {
      setLoading(true);
      let query = supabase
        .from('produtos')
        .select('*, expositores(nome), categorias(nome)')
        .order('ordem_exibicao')
        .order('nome');

      if (effectiveExpositorId) {
        query = query.eq('expositor_id', effectiveExpositorId);
      }

      const { data, error } = await query;
      if (error) throw error;
      setProdutos(data || []);
    } catch (error: any) {
      toast.error('Erro ao carregar produtos: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategorias = async () => {
    try {
      let query = supabase.from('categorias').select('id, nome').order('ordem');
      if (effectiveExpositorId) {
        query = query.eq('expositor_id', effectiveExpositorId);
      }
      const { data } = await query;
      setCategorias(data || []);
    } catch (error) {
      console.error('Erro ao buscar categorias:', error);
    }
  };

  useEffect(() => {
    fetchProducts();
    fetchCategorias();
  }, [effectiveExpositorId]);

  // ── Image handling ─────────────────────────────────────
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error('Selecione um arquivo de imagem (JPG, PNG, WebP)');
      return;
    }

    // Validate size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('A imagem deve ter no máximo 5MB');
      return;
    }

    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file || !file.type.startsWith('image/')) {
      toast.error('Solte um arquivo de imagem válido');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('A imagem deve ter no máximo 5MB');
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const clearImage = () => {
    setImageFile(null);
    setImagePreview(null);
    setExistingImageUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // ── Modal ──────────────────────────────────────────────
  const handleOpenModal = (product: Produto | null = null) => {
    // Reset image state
    setImageFile(null);
    setImagePreview(null);

    if (product) {
      setEditingProduct(product);
      setExistingImageUrl(product.imagem_url || null);
      setFormData({
        nome: product.nome,
        preco: product.preco.toString(),
        preco_associado: product.preco_associado?.toString() || '',
        expositor_id: product.expositor_id,
        categoria_id: product.categoria_id || '',
        ativo: product.ativo ?? true,
        destaque: product.destaque ?? false,
        exclusivo_associado: product.exclusivo_associado ?? false,
        oculto: product.oculto ?? false,
        ordem_exibicao: (product.ordem_exibicao ?? 0).toString(),
        descricao: product.descricao || '',
      });
    } else {
      setEditingProduct(null);
      setExistingImageUrl(null);
      const defaultExpId = isRestricted && userExpositorId
        ? userExpositorId
        : effectiveExpositorId || (expositores.length > 0 ? expositores[0].id : '');
      setFormData({ ...emptyForm, expositor_id: defaultExpId });
    }
    setIsModalOpen(true);
  };

  // ── Save ───────────────────────────────────────────────
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    // 🛡️ Pre-flight validation
    const resolvedExpositorId = isRestricted && userExpositorId
      ? userExpositorId
      : formData.expositor_id;

    if (!resolvedExpositorId) {
      toast.error('Erro: Nenhuma máquina selecionada. Selecione um expositor.');
      console.error('[ProductsModule] expositor_id está vazio.', {
        isRestricted,
        userExpositorId,
        formExpositorId: formData.expositor_id,
        effectiveExpositorId,
      });
      return;
    }

    if (!formData.nome.trim()) {
      toast.error('O nome do produto é obrigatório.');
      return;
    }

    if (!formData.preco || parseFloat(formData.preco) <= 0) {
      toast.error('O preço deve ser maior que zero.');
      return;
    }

    try {
      setSaving(true);

      // 1. Handle image upload (isolated try/catch)
      let finalImageUrl = existingImageUrl || '';

      if (imageFile) {
        try {
          console.log('[ProductsModule] Iniciando upload da imagem...', {
            fileName: imageFile.name,
            size: imageFile.size,
            type: imageFile.type,
          });
          finalImageUrl = await uploadImage(imageFile);
          console.log('[ProductsModule] Upload concluído:', finalImageUrl);
        } catch (uploadError: any) {
          console.error('[ProductsModule] FALHA no upload da imagem:', uploadError);
          toast.error(`Erro no upload da imagem: ${uploadError.message || 'Verifique as permissões do bucket.'}`);
          setSaving(false);
          return;
        }

        // 🧹 Cleanup old image (non-blocking)
        if (editingProduct?.imagem_url && editingProduct.imagem_url !== finalImageUrl) {
          deleteImage(editingProduct.imagem_url).catch((cleanupErr) => {
            console.warn('[ProductsModule] Falha ao limpar imagem antiga (não crítico):', cleanupErr);
          });
        }
      }

      // 2. Build payload
      const payload = {
        nome: formData.nome.trim(),
        preco: parseFloat(formData.preco),
        preco_associado: formData.preco_associado ? parseFloat(formData.preco_associado) : null,
        imagem_url: finalImageUrl,
        expositor_id: resolvedExpositorId,
        categoria_id: formData.categoria_id || null,
        ativo: formData.ativo,
        destaque: formData.destaque,
        exclusivo_associado: formData.exclusivo_associado,
        oculto: formData.oculto,
        ordem_exibicao: parseInt(formData.ordem_exibicao) || 0,
        descricao: formData.descricao?.trim() || null,
      };

      console.log('[ProductsModule] Payload para o banco:', payload);

      // 3. Save to database
      if (editingProduct) {
        const { error } = await supabase.from('produtos').update(payload).eq('id', editingProduct.id);
        if (error) {
          console.error('[ProductsModule] FALHA no UPDATE:', error);
          throw error;
        }
        toast.success('Produto atualizado!');
      } else {
        const { error } = await supabase.from('produtos').insert([{ ...payload, quantidade_estoque: 0 }]);
        if (error) {
          console.error('[ProductsModule] FALHA no INSERT:', error);
          throw error;
        }
        toast.success('Produto criado!');
      }

      setIsModalOpen(false);
      fetchProducts();
    } catch (error: any) {
      console.error('[ProductsModule] Erro geral no handleSave:', error);
      toast.error(`Erro ao salvar produto: ${error.message || 'Erro desconhecido'}`);
    } finally {
      setSaving(false);
    }
  };

  // ── Delete ─────────────────────────────────────────────
  const handleDelete = async (product: Produto) => {
    if (!confirm('Excluir este produto permanentemente?')) return;
    try {
      // Delete image from storage
      if (product.imagem_url) {
        await deleteImage(product.imagem_url).catch(console.warn);
      }

      const { error } = await supabase.from('produtos').delete().eq('id', product.id);
      if (error) throw error;
      toast.success('Produto excluído!');
      fetchProducts();
    } catch (error: any) {
      toast.error('Erro ao excluir: ' + error.message);
    }
  };

  // ── Estoque & Ordem ────────────────────────────────────
  const updateStock = async (produto: Produto, delta: number) => {
    const newStock = Math.max(0, produto.quantidade_estoque + delta);
    if (newStock === produto.quantidade_estoque) return;
    
    // Atualização otimista
    setProdutos((prev) => prev.map(p => p.id === produto.id ? { ...p, quantidade_estoque: newStock } : p));
    
    try {
      const { error } = await supabase.from('produtos').update({ quantidade_estoque: newStock }).eq('id', produto.id);
      if (error) throw error;
    } catch (error: any) {
      toast.error('Erro ao atualizar estoque: ' + error.message);
      fetchProducts(); // reverte em caso de erro
    }
  };

  const handleReorder = async (newOrder: Produto[]) => {
    setProdutos(newOrder); // Otimista
    
    try {
      const updates = newOrder.map((p, index) => ({
        id: p.id,
        ordem_exibicao: index
      }));

      await Promise.all(
        updates.map(u => 
          supabase.from('produtos').update({ ordem_exibicao: u.ordem_exibicao }).eq('id', u.id)
        )
      );
    } catch (error: any) {
      toast.error('Erro ao reordenar: ' + error.message);
      fetchProducts();
    }
  };

  // ── Toggle helpers ─────────────────────────────────────
  const toggleField = async (id: string, field: string, currentValue: boolean) => {
    try {
      const { error } = await supabase.from('produtos').update({ [field]: !currentValue }).eq('id', id);
      if (error) throw error;
      fetchProducts();
    } catch (error: any) {
      toast.error('Erro ao atualizar: ' + error.message);
    }
  };

  const setField = (field: keyof FormState, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const inputClass =
    'w-full bg-[#0F172A] border border-slate-700 rounded-xl px-4 py-2.5 text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all';

  // What to show as current image in the dropzone
  const displayPreview = imagePreview || existingImageUrl;

  return (
    <div className="space-y-6">
      {/* ── Header ────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-slate-400 text-sm">
          Gerencie o catálogo de produtos visível na vitrine.
        </p>
        <button
          onClick={() => handleOpenModal(null)}
          className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-6 py-2.5 rounded-xl font-medium transition-colors shadow-lg shadow-blue-900/20 shrink-0"
        >
          <Plus className="w-4 h-4" />
          Novo Produto
        </button>
      </div>

      {/* ── Table ─────────────────────────────────────── */}
      <div className="bg-[#1E293B] rounded-2xl border border-slate-700 shadow-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-full md:min-w-[800px]">
            <thead className="hidden md:table-header-group">
              <tr className="bg-slate-800/50 text-slate-400 text-xs md:text-sm uppercase tracking-wider">
                <th className="px-4 md:px-6 py-3 md:py-4 font-semibold w-8">#</th>
                <th className="px-4 md:px-6 py-3 md:py-4 font-semibold">Produto</th>
                <th className="px-4 md:px-6 py-3 md:py-4 font-semibold">Preço</th>
                <th className="px-4 md:px-6 py-3 md:py-4 font-semibold">Associado</th>
                <th className="px-4 md:px-6 py-3 md:py-4 font-semibold">Categoria</th>
                <th className="px-4 md:px-6 py-3 md:py-4 font-semibold text-center">Em Estoque</th>
                <th className="px-4 md:px-6 py-3 md:py-4 font-semibold text-center">Status</th>
                <th className="px-4 md:px-6 py-3 md:py-4 font-semibold text-right">Ações</th>
              </tr>
            </thead>
            <Reorder.Group as="tbody" values={produtos} onReorder={handleReorder} className="block md:table-row-group divide-y md:divide-y divide-slate-700/50 text-slate-300 p-2 md:p-0">
              {loading ? (
                [1, 2, 3, 4, 5].map(i => (
                  <tr key={i} className="animate-pulse bg-[#1E293B] block md:table-row border-b border-slate-700/50 md:border-none mb-4 md:mb-0">
                    <td className="hidden md:table-cell px-6 py-4"><div className="w-4 h-4 bg-slate-700 rounded" /></td>
                    <td className="flex justify-between items-center md:table-cell px-3 md:px-6 py-3 md:py-4 border-b border-slate-700/50 md:border-none">
                      <div className="flex items-center gap-3 w-full">
                        <div className="w-10 h-10 rounded-xl bg-slate-700 shrink-0 hidden md:block" />
                        <div className="space-y-2 w-full">
                          <div className="h-4 w-1/2 bg-slate-700 rounded" />
                          <div className="h-3 w-1/3 bg-slate-700/50 rounded hidden md:block" />
                        </div>
                      </div>
                    </td>
                    <td className="hidden md:table-cell px-6 py-4"><div className="h-4 w-16 bg-slate-700 rounded" /></td>
                    <td className="hidden md:table-cell px-6 py-4"><div className="h-4 w-16 bg-slate-700 rounded" /></td>
                    <td className="hidden md:table-cell px-6 py-4"><div className="h-4 w-20 bg-slate-700 rounded" /></td>
                    <td className="hidden md:table-cell px-6 py-4"><div className="h-6 w-24 bg-slate-700 rounded-md" /></td>
                    <td className="hidden md:table-cell px-6 py-4"><div className="h-6 w-16 bg-slate-700 rounded" /></td>
                    <td className="hidden md:table-cell px-6 py-4"><div className="h-8 w-16 bg-slate-700 rounded ml-auto" /></td>
                  </tr>
                ))
              ) : produtos.length > 0 ? (
                produtos.map((p) => (
                  <Reorder.Item as="tr" value={p} key={p.id} className={cn("block md:table-row bg-[#1E293B] hover:bg-slate-800/30 transition-colors mb-4 md:mb-0 border border-slate-700 md:border-none rounded-xl md:rounded-none shadow-sm md:shadow-none overflow-hidden", !p.ativo && "opacity-50")}>
                    <td className="flex justify-between items-center md:table-cell px-3 md:px-6 py-2 md:py-4 border-b border-slate-700/50 md:border-none">
                      <span className="md:hidden text-[10px] text-slate-500 font-bold uppercase tracking-wider">Ordem</span>
                      <div className="flex items-center gap-2">
                        <GripVertical className="w-4 h-4 text-slate-600 cursor-grab active:cursor-grabbing hover:text-white transition-colors shrink-0" />
                        <span className="text-slate-600 text-xs font-mono">{p.ordem_exibicao}</span>
                      </div>
                    </td>
                    <td className="flex justify-between items-center md:table-cell px-3 md:px-6 py-2 md:py-4 border-b border-slate-700/50 md:border-none">
                      <span className="md:hidden text-[10px] text-slate-500 font-bold uppercase tracking-wider">Produto</span>
                      <div className="flex items-center gap-3 text-right md:text-left justify-end md:justify-start">
                        <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 overflow-hidden shrink-0 hidden md:flex items-center justify-center">
                          {p.imagem_url ? (
                            <img src={p.imagem_url} alt={p.nome} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-800 to-slate-700/50">
                              <Package className="w-4 h-4 text-slate-600 opacity-50" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 justify-end md:justify-start">
                            <span className="font-medium text-white truncate max-w-[150px] md:max-w-none">{p.nome}</span>
                            {p.destaque && <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0" />}
                          </div>
                          {p.descricao && (
                            <p className="text-xs text-slate-500 truncate max-w-[150px] md:max-w-[200px] text-right md:text-left">{p.descricao}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="flex justify-between items-center md:table-cell px-3 md:px-6 py-2 md:py-4 border-b border-slate-700/50 md:border-none">
                      <span className="md:hidden text-[10px] text-slate-500 font-bold uppercase tracking-wider">Preço</span>
                      <span className="font-mono text-emerald-400 text-sm">
                        R$ {p.preco.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </span>
                    </td>
                    <td className="flex justify-between items-center md:table-cell px-3 md:px-6 py-2 md:py-4 border-b border-slate-700/50 md:border-none">
                      <span className="md:hidden text-[10px] text-slate-500 font-bold uppercase tracking-wider">Associado</span>
                      {p.preco_associado ? (
                        <span className="font-mono text-purple-400 text-sm">
                          R$ {p.preco_associado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                      ) : (
                        <span className="text-slate-600 text-xs">—</span>
                      )}
                    </td>
                    <td className="hidden md:table-cell px-4 md:px-6 py-3 md:py-4 border-b border-slate-700/50 md:border-none">
                      {p.categorias?.nome ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-500/10 text-blue-400 border border-blue-500/20">
                          <Tag className="w-2.5 h-2.5" />
                          {p.categorias.nome}
                        </span>
                      ) : (
                        <span className="text-slate-600 text-xs">—</span>
                      )}
                    </td>
                    <td className="flex justify-between items-center md:table-cell px-3 md:px-6 py-2 md:py-4 border-b border-slate-700/50 md:border-none">
                      <span className="md:hidden text-[10px] text-slate-500 font-bold uppercase tracking-wider">Estoque</span>
                      <div className="flex items-center justify-center md:justify-start gap-3">
                        <button 
                          onClick={() => updateStock(p, -1)}
                          className="w-6 h-6 flex items-center justify-center rounded-md bg-slate-700 hover:bg-slate-600 text-white transition-colors"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="font-mono text-sm w-6 text-center">{p.quantidade_estoque}</span>
                        <button 
                          onClick={() => updateStock(p, 1)}
                          className="w-6 h-6 flex items-center justify-center rounded-md bg-slate-700 hover:bg-slate-600 text-white transition-colors"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                    <td className="flex justify-between items-center md:table-cell px-3 md:px-6 py-2 md:py-4 bg-slate-800/20 md:bg-transparent">
                      <span className="md:hidden text-[10px] text-slate-500 font-bold uppercase tracking-wider">Ações</span>
                      <div className="flex items-center justify-end md:justify-center gap-2">
                        <button
                          onClick={() => toggleField(p.id, 'ativo', p.ativo)}
                          className={cn(
                            "p-1.5 rounded-lg transition-colors",
                            p.ativo ? "text-emerald-400 hover:bg-emerald-500/10" : "text-slate-600 hover:bg-slate-700"
                          )}
                          title={p.ativo ? 'Ativo — clique para desativar' : 'Inativo — clique para ativar'}
                        >
                          {p.ativo ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={() => toggleField(p.id, 'destaque', p.destaque)}
                          className={cn(
                            "p-1.5 rounded-lg transition-colors",
                            p.destaque ? "text-amber-400 hover:bg-amber-500/10" : "text-slate-600 hover:bg-slate-700"
                          )}
                          title={p.destaque ? 'Destaque — clique para remover' : 'Clique para destacar'}
                        >
                          <Star className={cn("w-4 h-4", p.destaque && "fill-amber-400")} />
                        </button>
                        
                        <div className="md:hidden w-px h-4 bg-slate-700 mx-1"></div>
                        <button onClick={() => handleOpenModal(p)} className="md:hidden p-1.5 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-blue-400 transition-colors" title="Editar"><Pencil className="w-4 h-4" /></button>
                        <button onClick={() => handleDelete(p)} className="md:hidden p-1.5 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-red-400 transition-colors" title="Excluir"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </td>
                    <td className="hidden md:table-cell px-4 md:px-6 py-3 md:py-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleOpenModal(p)}
                          className="p-2 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-blue-400 transition-colors"
                          title="Editar"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(p)}
                          className="p-2 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-red-400 transition-colors"
                          title="Excluir"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </Reorder.Item>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="px-6 py-16 text-center">
                    <div className="flex flex-col items-center justify-center">
                      <div className="w-16 h-16 bg-slate-800/50 rounded-full flex items-center justify-center mb-4">
                        <Package className="w-8 h-8 text-slate-500" />
                      </div>
                      <p className="text-slate-400 font-medium">Nenhum produto cadastrado.</p>
                      <p className="text-slate-500 text-sm mt-1">Clique em "Novo Produto" para começar.</p>
                    </div>
                  </td>
                </tr>
              )}
            </Reorder.Group>
          </table>
        </div>
      </div>

      {/* ── Modal ─────────────────────────────────────── */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setIsModalOpen(false)} />
          <div className="relative w-full max-w-lg max-h-[90vh] bg-[#1E293B] border border-slate-700 rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200 flex flex-col">
            {/* Header */}
            <div className="p-6 border-b border-slate-700 flex items-center justify-between shrink-0">
              <h3 className="text-xl font-bold text-white">
                {editingProduct ? 'Editar Produto' : 'Novo Produto'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-800 rounded-full text-slate-400 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSave} className="p-6 space-y-4 overflow-y-auto flex-1">
              {/* Nome */}
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">Nome do Produto</label>
                <input
                  required type="text" value={formData.nome}
                  onChange={(e) => setField('nome', e.target.value)}
                  placeholder="Ex: Coca-Cola 350ml" className={inputClass}
                />
              </div>

              {/* ── Image Dropzone ─────────────────────── */}
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-2">Foto do Produto</label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileSelect}
                  className="hidden"
                />

                {displayPreview ? (
                  // Preview state
                  <div className="relative group">
                    <div className="w-full aspect-[4/3] rounded-xl overflow-hidden border-2 border-slate-700 bg-[#0F172A]">
                      <img
                        src={displayPreview}
                        alt="Preview"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    {/* Overlay controls */}
                    <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity rounded-xl flex items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm rounded-lg font-medium transition-colors flex items-center gap-2"
                      >
                        <Camera className="w-4 h-4" />
                        Trocar foto
                      </button>
                      <button
                        type="button"
                        onClick={clearImage}
                        className="px-4 py-2 bg-red-600/80 hover:bg-red-500 text-white text-sm rounded-lg font-medium transition-colors flex items-center gap-2"
                      >
                        <Trash2 className="w-4 h-4" />
                        Remover
                      </button>
                    </div>
                    {imageFile && (
                      <div className="absolute bottom-2 left-2 bg-blue-600/90 text-white text-[10px] font-medium px-2 py-0.5 rounded-md backdrop-blur-sm">
                        ✨ Nova foto selecionada
                      </div>
                    )}
                  </div>
                ) : (
                  // Empty dropzone
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleDrop}
                    className="w-full border-2 border-dashed border-slate-700 hover:border-blue-500/50 rounded-xl p-8 flex flex-col items-center justify-center cursor-pointer transition-all hover:bg-blue-500/5 group"
                  >
                    <div className="w-14 h-14 rounded-full bg-slate-800 group-hover:bg-blue-600/20 flex items-center justify-center mb-3 transition-colors">
                      <Upload className="w-6 h-6 text-slate-500 group-hover:text-blue-400 transition-colors" />
                    </div>
                    <p className="text-sm text-slate-400 group-hover:text-slate-300 transition-colors font-medium">
                      Clique para selecionar ou arraste a foto
                    </p>
                    <p className="text-[11px] text-slate-600 mt-1">
                      JPG, PNG ou WebP • Máximo 5MB
                    </p>
                  </div>
                )}
              </div>

              {/* Preços */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1">Preço (R$)</label>
                  <input
                    required type="number" step="0.01" value={formData.preco}
                    onChange={(e) => setField('preco', e.target.value)}
                    placeholder="0,00" className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1">
                    Preço Associado
                    <span className="text-purple-400 ml-1 text-[10px]">opcional</span>
                  </label>
                  <input
                    type="number" step="0.01" value={formData.preco_associado}
                    onChange={(e) => setField('preco_associado', e.target.value)}
                    placeholder="—" className={inputClass}
                  />
                </div>
              </div>

              {/* Descrição */}
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">Descrição</label>
                <textarea
                  value={formData.descricao}
                  onChange={(e) => setField('descricao', e.target.value)}
                  placeholder="Breve descrição do produto..."
                  rows={2} className={cn(inputClass, 'resize-none')}
                />
              </div>

              {/* Categoria + Ordem */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1">Categoria</label>
                  <select
                    value={formData.categoria_id}
                    onChange={(e) => setField('categoria_id', e.target.value)}
                    className={cn(inputClass, 'appearance-none')}
                  >
                    <option value="">Sem categoria</option>
                    {categorias.map((cat) => (
                      <option key={cat.id} value={cat.id}>{cat.nome}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1">Ordem</label>
                  <input
                    type="number" value={formData.ordem_exibicao}
                    onChange={(e) => setField('ordem_exibicao', e.target.value)}
                    placeholder="0" className={inputClass}
                  />
                </div>
              </div>

              {/* Expositor (superadmin only) */}
              {!isRestricted && (
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1">Expositor / Máquina</label>
                  <select
                    required value={formData.expositor_id}
                    onChange={(e) => setField('expositor_id', e.target.value)}
                    className={cn(inputClass, 'appearance-none')}
                  >
                    <option value="" disabled>Selecione uma máquina</option>
                    {expositores.map((exp) => (
                      <option key={exp.id} value={exp.id}>{exp.nome}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Toggles */}
              <div className="bg-[#0F172A] border border-slate-700/50 rounded-xl p-4 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Visibilidade</p>
                {[
                  { key: 'ativo', label: 'Produto ativo', desc: 'Visível na vitrine do cliente' },
                  { key: 'destaque', label: 'Destaque', desc: 'Aparece com estrela no catálogo' },
                  { key: 'exclusivo_associado', label: 'Exclusivo para associados', desc: 'Apenas membros do clube podem comprar' },
                  { key: 'oculto', label: 'Oculto', desc: 'Não aparece na vitrine, mas ainda existe' },
                ].map(({ key, label, desc }) => (
                  <label key={key} className="flex items-center justify-between cursor-pointer group">
                    <div>
                      <p className="text-sm text-slate-300 group-hover:text-white transition-colors">{label}</p>
                      <p className="text-[11px] text-slate-600">{desc}</p>
                    </div>
                    <div
                      onClick={() => setField(key as keyof FormState, !formData[key as keyof FormState])}
                      className={cn(
                        "w-10 h-6 rounded-full relative transition-colors cursor-pointer shrink-0",
                        formData[key as keyof FormState] ? "bg-blue-600" : "bg-slate-700"
                      )}
                    >
                      <div className={cn(
                        "absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform",
                        formData[key as keyof FormState] ? "translate-x-[18px]" : "translate-x-0.5"
                      )} />
                    </div>
                  </label>
                ))}
              </div>

              {/* Actions */}
              <div className="pt-4 flex gap-3">
                <button type="button" onClick={() => setIsModalOpen(false)}
                  className="flex-1 px-6 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium transition-colors">
                  Cancelar
                </button>
                <button type="submit" disabled={saving}
                  className="flex-1 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium transition-colors shadow-lg shadow-blue-900/20 flex items-center justify-center gap-2">
                  {saving ? (
                    <><Loader2 className="w-4 h-4 animate-spin" />Salvando...</>
                  ) : editingProduct ? 'Salvar Alterações' : 'Criar Produto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductsModule;
