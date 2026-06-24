import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Plus,
  Pencil,
  Monitor,
  Loader2,
  X,
  Wifi,
  WifiOff,
  MapPin,
  UserRound,
  QrCode,
  Download,
  Printer,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useAdminStore } from '@/store/useAdminStore';
import QRCode from 'react-qr-code';

interface ExpositorRow {
  id: string;
  nome: string;
  device_id: string;
  status: string;
  localizacao: string | null;
  responsavel: string | null;
  observacoes: string | null;
  created_at: string;
}

interface FormState {
  nome: string;
  device_id: string;
  status: string;
  localizacao: string;
  responsavel: string;
  observacoes: string;
}

const emptyForm: FormState = {
  nome: '',
  device_id: '',
  status: 'ativo',
  localizacao: '',
  responsavel: '',
  observacoes: '',
};

const ExpositoresModule = () => {
  const [expositores, setExpositores] = useState<ExpositorRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpositor, setEditingExpositor] = useState<ExpositorRow | null>(null);
  const [qrExpositor, setQrExpositor] = useState<ExpositorRow | null>(null);
  const qrRef = useRef<HTMLDivElement>(null);
  const refreshExpositores = useAdminStore((s) => s.refreshExpositores);

  const [formData, setFormData] = useState<FormState>(emptyForm);

  // ── Fetch ──────────────────────────────────────────────
  const fetchExpositores = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('expositores')
        .select('*')
        .order('nome');

      if (error) throw error;
      setExpositores(data || []);
    } catch (error: any) {
      toast.error('Erro ao carregar máquinas: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpositores();
  }, []);

  // ── Modal Open ─────────────────────────────────────────
  const handleOpenModal = (expositor: ExpositorRow | null = null) => {
    if (expositor) {
      setEditingExpositor(expositor);
      setFormData({
        nome: expositor.nome,
        device_id: expositor.device_id,
        status: expositor.status || 'ativo',
        localizacao: expositor.localizacao || '',
        responsavel: expositor.responsavel || '',
        observacoes: expositor.observacoes || '',
      });
    } else {
      setEditingExpositor(null);
      setFormData(emptyForm);
    }
    setIsModalOpen(true);
  };

  // ── Save (Insert / Update) ─────────────────────────────
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);

      if (editingExpositor) {
        // UPDATE – device_id is immutable after creation
        const { error } = await supabase
          .from('expositores')
          .update({
            nome: formData.nome,
            status: formData.status,
            localizacao: formData.localizacao || null,
            responsavel: formData.responsavel || null,
            observacoes: formData.observacoes || null,
          })
          .eq('id', editingExpositor.id);

        if (error) throw error;
        toast.success('Máquina atualizada com sucesso!');
      } else {
        // INSERT
        const { error } = await supabase
          .from('expositores')
          .insert([{
            nome: formData.nome,
            device_id: formData.device_id,
            status: formData.status,
            localizacao: formData.localizacao || null,
            responsavel: formData.responsavel || null,
            observacoes: formData.observacoes || null,
          }]);

        if (error) throw error;
        toast.success('Máquina criada com sucesso!');
      }

      setIsModalOpen(false);
      // Refresh both the local table and the global Context Switcher
      fetchExpositores();
      refreshExpositores();
    } catch (error: any) {
      toast.error('Erro ao salvar máquina: ' + error.message);
    } finally {
      setSaving(false);
    }
  };

  // ── QR Code download ───────────────────────────────────
  const handleDownloadQR = () => {
    if (!qrRef.current || !qrExpositor) return;
    const svg = qrRef.current.querySelector('svg');
    if (!svg) return;

    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    const padding = 32;
    const size = 256;

    canvas.width = size + padding * 2;
    canvas.height = size + padding * 2 + 48; // extra for label

    img.onload = () => {
      if (!ctx) return;
      // White background
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      // QR image
      ctx.drawImage(img, padding, padding, size, size);
      // Label
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(qrExpositor.nome, canvas.width / 2, size + padding + 28);

      const link = document.createElement('a');
      link.download = `qrcode-${qrExpositor.device_id}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };

    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
  };

  const handlePrintQR = () => {
    if (!qrRef.current || !qrExpositor) return;
    const svg = qrRef.current.querySelector('svg');
    if (!svg) return;

    const svgData = new XMLSerializer().serializeToString(svg);
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <html>
        <head>
          <title>QR Code - ${qrExpositor.nome}</title>
          <style>
            body { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; margin: 0; font-family: sans-serif; }
            h2 { margin-top: 16px; font-size: 20px; color: #111827; }
            p { color: #6b7280; font-size: 13px; margin: 4px 0; }
          </style>
        </head>
        <body>
          ${svgData}
          <h2>${qrExpositor.nome}</h2>
          <p>${qrExpositor.localizacao || ''}</p>
          <script>window.onload = () => { window.print(); window.close(); }<\/script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  // ── Helper: update a single form field ─────────────────
  const setField = (field: keyof FormState, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  // ── Input class (reused) ───────────────────────────────
  const inputClass =
    'w-full bg-[#0F172A] border border-slate-700 rounded-xl px-4 py-2.5 text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all';

  const qrUrl = qrExpositor
    ? `${window.location.origin}/e/${qrExpositor.device_id}`
    : '';

  return (
    <div className="space-y-6">
      {/* ── Header + Create Button ─────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-slate-400 text-sm">
          Cadastre e gerencie suas máquinas expositoras.
        </p>
        <button
          onClick={() => handleOpenModal(null)}
          className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-6 py-2.5 rounded-xl font-medium transition-colors shadow-lg shadow-blue-900/20 shrink-0"
        >
          <Plus className="w-4 h-4" />
          Nova Máquina
        </button>
      </div>

      {/* ── Table ──────────────────────────────────────── */}
      <div className="bg-[#1E293B] rounded-2xl border border-slate-700 shadow-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[700px]">
            <thead>
              <tr className="bg-slate-800/50 text-slate-400 text-xs md:text-sm uppercase tracking-wider">
                <th className="px-4 md:px-6 py-3 md:py-4 font-semibold">Nome</th>
                <th className="px-4 md:px-6 py-3 md:py-4 font-semibold">Device ID</th>
                <th className="px-4 md:px-6 py-3 md:py-4 font-semibold">Localização</th>
                <th className="px-4 md:px-6 py-3 md:py-4 font-semibold">Responsável</th>
                <th className="px-4 md:px-6 py-3 md:py-4 font-semibold">Status</th>
                <th className="px-4 md:px-6 py-3 md:py-4 font-semibold text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/50 text-slate-300">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-500 opacity-50" />
                    <p className="mt-2 text-slate-500">Carregando máquinas...</p>
                  </td>
                </tr>
              ) : expositores.length > 0 ? (
                expositores.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-800/30 transition-colors">
                    {/* Nome */}
                    <td className="px-4 md:px-6 py-3 md:py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center shrink-0">
                          <Monitor className="w-4 h-4 text-purple-400" />
                        </div>
                        <span className="font-medium text-white">{exp.nome}</span>
                      </div>
                    </td>

                    {/* Device ID */}
                    <td className="px-4 md:px-6 py-3 md:py-4">
                      <span className="font-mono text-sm text-slate-400 bg-slate-800 px-2.5 py-1 rounded-lg">
                        {exp.device_id}
                      </span>
                    </td>

                    {/* Localização */}
                    <td className="px-4 md:px-6 py-3 md:py-4">
                      {exp.localizacao ? (
                        <div className="flex items-center gap-1.5 text-sm text-slate-300">
                          <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <span className="line-clamp-1">{exp.localizacao}</span>
                        </div>
                      ) : (
                        <span className="text-slate-600 text-sm">—</span>
                      )}
                    </td>

                    {/* Responsável */}
                    <td className="px-4 md:px-6 py-3 md:py-4">
                      {exp.responsavel ? (
                        <div className="flex items-center gap-1.5 text-sm text-slate-300">
                          <UserRound className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <span className="line-clamp-1">{exp.responsavel}</span>
                        </div>
                      ) : (
                        <span className="text-slate-600 text-sm">—</span>
                      )}
                    </td>

                    {/* Status */}
                    <td className="px-4 md:px-6 py-3 md:py-4">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border whitespace-nowrap',
                          exp.status === 'ativo'
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : 'bg-red-500/10 text-red-400 border-red-500/20',
                        )}
                      >
                        {exp.status === 'ativo' ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                        {exp.status === 'ativo' ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>

                    {/* Ações */}
                    <td className="px-4 md:px-6 py-3 md:py-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => setQrExpositor(exp)}
                          className="p-2 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-emerald-400 transition-colors"
                          title="Gerar QR Code"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleOpenModal(exp)}
                          className="p-2 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-blue-400 transition-colors"
                          title="Editar máquina"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                    Nenhuma máquina cadastrada. Clique em "Nova Máquina" para começar.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── QR Code Modal ──────────────────────────────── */}
      {qrExpositor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            onClick={() => setQrExpositor(null)}
          />
          <div className="relative w-full max-w-sm bg-[#1E293B] border border-slate-700 rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            {/* Header */}
            <div className="p-6 border-b border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-emerald-400" />
                <h3 className="text-lg font-bold text-white">QR Code do Expositor</h3>
              </div>
              <button
                onClick={() => setQrExpositor(null)}
                className="p-2 hover:bg-slate-800 rounded-full text-slate-400 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 flex flex-col items-center gap-5">
              <div>
                <p className="text-center text-white font-semibold">{qrExpositor.nome}</p>
                {qrExpositor.localizacao && (
                  <p className="text-center text-slate-400 text-xs mt-0.5 flex items-center justify-center gap-1">
                    <MapPin className="w-3 h-3" /> {qrExpositor.localizacao}
                  </p>
                )}
              </div>

              {/* QR Code */}
              <div ref={qrRef} className="bg-white p-4 rounded-2xl shadow-lg">
                <QRCode
                  value={qrUrl}
                  size={200}
                  bgColor="#ffffff"
                  fgColor="#111827"
                  level="M"
                />
              </div>

              <p className="text-center text-slate-500 text-[11px] break-all px-2">
                {qrUrl}
              </p>

              {/* Action Buttons */}
              <div className="flex gap-3 w-full">
                <button
                  onClick={handleDownloadQR}
                  className="flex-1 flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white py-2.5 rounded-xl font-medium transition-colors shadow-lg shadow-blue-900/20 text-sm"
                >
                  <Download className="w-4 h-4" />
                  Baixar PNG
                </button>
                <button
                  onClick={handlePrintQR}
                  className="flex-1 flex items-center justify-center gap-2 bg-slate-700 hover:bg-slate-600 text-white py-2.5 rounded-xl font-medium transition-colors text-sm"
                >
                  <Printer className="w-4 h-4" />
                  Imprimir
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal (Create / Edit) ──────────────────────── */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            onClick={() => setIsModalOpen(false)}
          />
          <div className="relative w-full max-w-lg max-h-[90vh] bg-[#1E293B] border border-slate-700 rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200 flex flex-col">
            {/* Header */}
            <div className="p-6 border-b border-slate-700 flex items-center justify-between shrink-0">
              <h3 className="text-xl font-bold text-white">
                {editingExpositor ? 'Editar Máquina' : 'Nova Máquina'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 hover:bg-slate-800 rounded-full text-slate-400 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form (scrollable) */}
            <form onSubmit={handleSave} className="p-6 space-y-4 overflow-y-auto flex-1">
              {/* Nome */}
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">
                  Nome da Máquina
                </label>
                <input
                  required
                  type="text"
                  value={formData.nome}
                  onChange={(e) => setField('nome', e.target.value)}
                  placeholder="Ex: Expositor 001"
                  className={inputClass}
                />
              </div>

              {/* Device ID */}
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">
                  Device ID
                  {editingExpositor && (
                    <span className="ml-2 text-xs text-amber-400 font-normal">
                      (não editável após criação)
                    </span>
                  )}
                </label>
                <input
                  required
                  type="text"
                  value={formData.device_id}
                  onChange={(e) => setField('device_id', e.target.value)}
                  placeholder="Ex: exp002"
                  disabled={!!editingExpositor}
                  className={cn(
                    inputClass,
                    editingExpositor && 'opacity-50 cursor-not-allowed',
                  )}
                />
              </div>

              {/* Status */}
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">
                  Status
                </label>
                <select
                  required
                  value={formData.status}
                  onChange={(e) => setField('status', e.target.value)}
                  className={cn(inputClass, 'appearance-none')}
                >
                  <option value="ativo">✅ Ativo</option>
                  <option value="inativo">❌ Inativo</option>
                </select>
              </div>

              {/* Localização */}
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">
                  Localização
                </label>
                <input
                  type="text"
                  value={formData.localizacao}
                  onChange={(e) => setField('localizacao', e.target.value)}
                  placeholder="Ex: Academia SmartFit, Setor Sul"
                  className={inputClass}
                />
              </div>

              {/* Responsável */}
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">
                  Responsável
                </label>
                <input
                  type="text"
                  value={formData.responsavel}
                  onChange={(e) => setField('responsavel', e.target.value)}
                  placeholder="Ex: João Silva"
                  className={inputClass}
                />
              </div>

              {/* Observações */}
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">
                  Observações
                </label>
                <textarea
                  value={formData.observacoes}
                  onChange={(e) => setField('observacoes', e.target.value)}
                  placeholder="Notas internas sobre esta máquina..."
                  rows={3}
                  className={cn(inputClass, 'resize-none')}
                />
              </div>

              {/* Actions */}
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
                  disabled={saving}
                  className="flex-1 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium transition-colors shadow-lg shadow-blue-900/20 flex items-center justify-center gap-2"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Salvando...
                    </>
                  ) : editingExpositor ? (
                    'Salvar Alterações'
                  ) : (
                    'Criar Máquina'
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

export default ExpositoresModule;
