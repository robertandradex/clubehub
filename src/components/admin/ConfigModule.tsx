import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Loader2,
  ShieldCheck,
  Gift,
  Palette,
  Settings2,
  Cpu,
  Users,
  Save,
  Upload,
  Camera,
  Trash2,
  Construction,
  ImageIcon,
  Unlock,
  CheckCircle2,
  XCircle,
  X,
  QrCode,
  Download,
  Printer,
  MapPin,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useAdminStore } from '@/store/useAdminStore';
import QRCode from 'react-qr-code';
import { printQRCodePDV } from '@/lib/qrPrint';

interface ExpositorConfig {
  id?: string;
  expositor_id: string;
  // Regras de compra
  permitir_compra_sem_login: boolean;
  exigir_login: boolean;
  permitir_visitantes: boolean;
  permitir_apenas_associados: boolean;
  // Benefícios
  programa_associados_ativo: boolean;
  precos_especiais_ativos: boolean;
  desconto_associado_pct: number;
  cashback_ativo: boolean;
  // Pagamentos
  infinitepay_handle: string;
  // Identidade
  nome_display: string;
  logo_url: string;
  texto_institucional: string;
  mensagem_catalogo: string;
  // Operacional
  horario_funcionamento: string;
  limite_compra_por_usuario: number;
  tempo_abertura_porta_seg: number;
  alerta_estoque_baixo: boolean;
  estoque_minimo_alerta: number;
}

const defaultConfig: Omit<ExpositorConfig, 'expositor_id'> = {
  permitir_compra_sem_login: true,
  exigir_login: false,
  permitir_visitantes: true,
  permitir_apenas_associados: false,
  programa_associados_ativo: false,
  precos_especiais_ativos: false,
  desconto_associado_pct: 0,
  cashback_ativo: false,
  infinitepay_handle: '',
  nome_display: '',
  logo_url: '',
  texto_institucional: '',
  mensagem_catalogo: '',
  horario_funcionamento: '',
  limite_compra_por_usuario: 0,
  tempo_abertura_porta_seg: 10,
  alerta_estoque_baixo: true,
  estoque_minimo_alerta: 3,
};

type TabKey = 'regras' | 'beneficios' | 'identidade' | 'operacional' | 'integracoes';

const tabs: { key: TabKey; label: string; icon: React.ElementType }[] = [
  { key: 'regras', label: 'Regras de Compra', icon: ShieldCheck },
  { key: 'beneficios', label: 'Benefícios', icon: Gift },
  { key: 'identidade', label: 'Identidade', icon: Palette },
  { key: 'operacional', label: 'Operacional', icon: Settings2 },
  { key: 'integracoes', label: 'Integrações', icon: Cpu },
];

// ── Storage helpers for expositor images ──────────────────
const IMG_BUCKET = 'expositores';

const getStoragePath = (publicUrl: string): string | null => {
  if (!publicUrl) return null;
  const marker = `/storage/v1/object/public/${IMG_BUCKET}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  return publicUrl.substring(idx + marker.length);
};

const uploadExpositorImage = async (file: File, prefix: string): Promise<string> => {
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const fileName = `${prefix}_${crypto.randomUUID()}.${ext}`;

  const { error } = await supabase.storage
    .from(IMG_BUCKET)
    .upload(fileName, file, { cacheControl: '3600', upsert: false });

  if (error) throw error;

  const { data } = supabase.storage.from(IMG_BUCKET).getPublicUrl(fileName);
  return data.publicUrl;
};

const deleteExpositorImage = async (publicUrl: string) => {
  const path = getStoragePath(publicUrl);
  if (!path) return;
  await supabase.storage.from(IMG_BUCKET).remove([path]);
};

// ── Component ────────────────────────────────────────────
const ConfigModule = () => {
  const [activeTab, setActiveTab] = useState<TabKey>('regras');
  const [config, setConfig] = useState<ExpositorConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isOpening, setIsOpening] = useState(false);
  const [selectedMachineId, setSelectedMachineId] = useState<string>('');
  const [statusModal, setStatusModal] = useState<{
    isOpen: boolean;
    type: 'success' | 'error';
    message: string;
  }>({ isOpen: false, type: 'success', message: '' });

  const [qrModalOpen, setQrModalOpen] = useState(false);
  const qrRef = useRef<HTMLDivElement>(null);

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const selectedExpositorId = useAdminStore((s) => s.selectedExpositorId);
  const userRole = useAdminStore((s) => s.userRole);
  const userExpositorId = useAdminStore((s) => s.userExpositorId);
  const expositores = useAdminStore((s) => s.expositores);
  const isRestricted = userRole === 'admin';
  const effectiveExpositorId = isRestricted ? userExpositorId : selectedExpositorId;

  const filteredExpositores = isRestricted 
    ? expositores.filter(e => e.id === userExpositorId) 
    : expositores;

  // ── Fetch config ───────────────────────────────────────
  const fetchConfig = async () => {
    if (!effectiveExpositorId) {
      setConfig(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('expositor_config')
        .select('*')
        .eq('expositor_id', effectiveExpositorId)
        .single();

      if (error && error.code === 'PGRST116') {
        setConfig({ ...defaultConfig, expositor_id: effectiveExpositorId });
      } else if (error) {
        throw error;
      } else {
        setConfig(data);
      }
    } catch (error: any) {
      toast.error('Erro ao carregar configurações: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Reset image state when expositor changes
    setLogoFile(null);
    setLogoPreview(null);
    fetchConfig();
  }, [effectiveExpositorId]);

  // ── Save (upsert) ─────────────────────────────────────
  const handleSave = async () => {
    if (!config || !effectiveExpositorId) return;

    try {
      setSaving(true);
      let finalLogoUrl = config.logo_url || '';

      // Upload logo if changed
      if (logoFile) {
        try {
          finalLogoUrl = await uploadExpositorImage(logoFile, 'logo');
          // Cleanup old
          if (config.logo_url) {
            deleteExpositorImage(config.logo_url).catch(console.warn);
          }
        } catch (err: any) {
          toast.error('Erro no upload do logo: ' + err.message);
          setSaving(false);
          return;
        }
      }

      const { id, ...payload } = config;

      const { error } = await supabase
        .from('expositor_config')
        .upsert(
          { ...payload, logo_url: finalLogoUrl, expositor_id: effectiveExpositorId },
          { onConflict: 'expositor_id' }
        );

      if (error) throw error;
      toast.success('Configurações salvas!');
      setLogoFile(null);
      setLogoPreview(null);
      fetchConfig();
    } catch (error: any) {
      toast.error('Erro ao salvar: ' + error.message);
    } finally {
      setSaving(false);
    }
  };

  // ── Remote Open (IoT Webhook Trigger) ─────────────────
  const handleRemoteOpen = async () => {
    if (!selectedMachineId) return;
    try {
      setIsOpening(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user?.id) {
        toast.error('Sessão inválida. Faça login novamente.');
        return;
      }

      const { error } = await supabase.from('vendas').insert({
        valor: 0.00,
        status_pagamento: 'pendente',
        expositor_id: selectedMachineId,
        usuario_id: session.user.id
      });
      if (error) throw error;
      
      setStatusModal({
        isOpen: true,
        type: 'success',
        message: 'Comando enviado com sucesso! A porta do expositor foi libertada.'
      });
    } catch (err: any) {
      setStatusModal({
        isOpen: true,
        type: 'error',
        message: 'Falha ao enviar o comando. Por favor, tente novamente.'
      });
    } finally {
      setIsOpening(false);
    }
  };

  // ── QR Code Handlers ───────────────────────────────
  const currentExpositor = expositores.find(e => e.id === effectiveExpositorId);
  const qrUrl = currentExpositor
    ? `${window.location.origin}/e/${currentExpositor.device_id}`
    : '';

  const handleDownloadQR = () => {
    if (!qrRef.current || !currentExpositor) return;
    const svg = qrRef.current.querySelector('svg');
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    const padding = 32;
    const size = 256;
    canvas.width = size + padding * 2;
    canvas.height = size + padding * 2 + 48;
    img.onload = () => {
      if (!ctx) return;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, padding, padding, size, size);
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(currentExpositor.nome, canvas.width / 2, size + padding + 28);
      const link = document.createElement('a');
      link.download = `qrcode-${currentExpositor.device_id}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
  };

  const handlePrintQR = () => {
    if (!qrRef.current || !currentExpositor) return;
    const svg = qrRef.current.querySelector('svg');
    if (!svg) return;
    printQRCodePDV(svg, { nome: currentExpositor.nome, device_id: currentExpositor.device_id });
  };

  // ── Helpers ────────────────────────────────────────────
  const updateConfig = (field: keyof ExpositorConfig, value: any) => {
    setConfig((prev) => prev ? { ...prev, [field]: value } : prev);
  };

  // 🎚️ Gangorra: Mutual exclusion for purchase rules
  const updatePurchaseRule = (field: keyof ExpositorConfig, value: boolean) => {
    setConfig((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, [field]: value };

      if (field === 'exigir_login' && value === true) {
        // Exigir login → desliga "sem login" e "visitantes"
        updated.permitir_compra_sem_login = false;
        updated.permitir_visitantes = false;
      }

      if (field === 'permitir_compra_sem_login' && value === true) {
        // Permitir sem login → desliga "exigir login"
        updated.exigir_login = false;
      }

      if (field === 'permitir_visitantes' && value === true) {
        // Se permite visitantes, não pode exigir login
        // (visitantes por definição não têm conta)
      }

      if (field === 'permitir_apenas_associados' && value === true) {
        // Apenas associados → força login obrigatório
        updated.exigir_login = true;
        updated.permitir_compra_sem_login = false;
        updated.permitir_visitantes = false;
      }

      return updated;
    });
  };

  const handleFileSelect = (
    e: React.ChangeEvent<HTMLInputElement>,
    setFile: (f: File | null) => void,
    setPreview: (p: string | null) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Selecione um arquivo de imagem (JPG, PNG, WebP)');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('A imagem deve ter no máximo 5MB');
      return;
    }
    setFile(file);
    setPreview(URL.createObjectURL(file));
  };

  const inputClass =
    'w-full bg-[#0F172A] border border-slate-700 rounded-xl px-4 py-2.5 text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all';

  const ToggleSwitch = ({ field, label, desc, onChange }: {
    field: keyof ExpositorConfig;
    label: string;
    desc: string;
    onChange?: (value: boolean) => void;
  }) => (
    <label className="flex items-center justify-between cursor-pointer group py-2">
      <div>
        <p className="text-sm text-slate-300 group-hover:text-white transition-colors">{label}</p>
        <p className="text-[11px] text-slate-600">{desc}</p>
      </div>
      <div
        onClick={() => {
          const newVal = !config?.[field];
          if (onChange) {
            onChange(newVal as boolean);
          } else {
            updateConfig(field, newVal);
          }
        }}
        className={cn(
          "w-10 h-6 rounded-full relative transition-colors cursor-pointer shrink-0",
          config?.[field] ? "bg-blue-600" : "bg-slate-700"
        )}
      >
        <div className={cn(
          "absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform",
          config?.[field] ? "translate-x-[18px]" : "translate-x-0.5"
        )} />
      </div>
    </label>
  );

  // ── Image Dropzone component ───────────────────────────
  const ImageDropzone = ({ label, currentUrl, preview, inputRef, onFileSelect, onClear }: {
    label: string;
    currentUrl: string | null | undefined;
    preview: string | null;
    inputRef: React.RefObject<HTMLInputElement | null>;
    onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
    onClear: () => void;
  }) => {
    const displaySrc = preview || currentUrl;

    return (
      <div>
        <label className="block text-sm font-medium text-slate-400 mb-2">{label}</label>
        <input ref={inputRef} type="file" accept="image/*" onChange={onFileSelect} className="hidden" />

        {displaySrc ? (
          <div className="relative group">
            <div className={cn(
              "rounded-xl overflow-hidden border-2 border-slate-700 bg-[#0F172A]",
              label.includes('Logo') ? "w-32 h-32" : "w-full aspect-[3/1]"
            )}>
              <img src={displaySrc} alt={label} className="w-full h-full object-cover" />
            </div>
            <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity rounded-xl flex items-center justify-center gap-2">
              <button type="button" onClick={() => inputRef.current?.click()}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs rounded-lg font-medium transition-colors flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5" /> Trocar
              </button>
              <button type="button" onClick={onClear}
                className="px-3 py-1.5 bg-red-600/80 hover:bg-red-500 text-white text-xs rounded-lg font-medium transition-colors flex items-center gap-1.5">
                <Trash2 className="w-3.5 h-3.5" /> Remover
              </button>
            </div>
            {preview && (
              <div className="absolute bottom-1.5 left-1.5 bg-blue-600/90 text-white text-[10px] font-medium px-2 py-0.5 rounded-md backdrop-blur-sm">
                ✨ Nova imagem
              </div>
            )}
          </div>
        ) : (
          <div
            onClick={() => inputRef.current?.click()}
            className={cn(
              "border-2 border-dashed border-slate-700 hover:border-blue-500/50 rounded-xl flex flex-col items-center justify-center cursor-pointer transition-all hover:bg-blue-500/5 group/drop",
              label.includes('Logo') ? "w-32 h-32" : "w-full py-8"
            )}
          >
            <Upload className="w-5 h-5 text-slate-600 group-hover/drop:text-blue-400 transition-colors mb-1.5" />
            <p className="text-xs text-slate-500 group-hover/drop:text-slate-400 transition-colors">
              {label.includes('Logo') ? 'Selecionar logo' : 'Selecionar imagem de capa'}
            </p>
          </div>
        )}
      </div>
    );
  };

  // ── No expositor selected ──────────────────────────────
  if (!effectiveExpositorId) {
    return (
      <div className="flex flex-col items-center justify-center h-[50vh] text-slate-500">
        <Settings2 className="w-12 h-12 mb-4 opacity-20" />
        <p>Selecione uma máquina na barra lateral para ver suas configurações.</p>
      </div>
    );
  }

  const expositorName = expositores.find((e) => e.id === effectiveExpositorId)?.nome || 'Expositor';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-slate-400 text-sm">
            Configurações de <span className="text-white font-medium">{expositorName}</span>
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving || loading}
          className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white px-6 py-2.5 rounded-xl font-medium transition-colors shadow-lg shadow-blue-900/20 shrink-0"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Salvar Configurações
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all",
              activeTab === key
                ? "bg-blue-600/20 text-blue-400 border border-blue-500/30"
                : "text-slate-500 hover:text-slate-300 hover:bg-slate-800/50 border border-transparent"
            )}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-blue-500 opacity-50" />
        </div>
      ) : config ? (
        <div className="bg-[#1E293B] rounded-2xl border border-slate-700 shadow-xl p-6">

          {/* ── Regras de Compra (with gangorra logic) ──── */}
          {activeTab === 'regras' && (
            <div className="space-y-1 divide-y divide-slate-700/50">
              <ToggleSwitch
                field="permitir_compra_sem_login"
                label="Permitir compra sem login"
                desc="Qualquer pessoa pode comprar escaneando o QR Code"
                onChange={(val) => updatePurchaseRule('permitir_compra_sem_login', val)}
              />
              <ToggleSwitch
                field="exigir_login"
                label="Exigir login para comprar"
                desc="O cliente precisa se autenticar antes do checkout"
                onChange={(val) => updatePurchaseRule('exigir_login', val)}
              />
              <ToggleSwitch
                field="permitir_visitantes"
                label="Permitir visitantes"
                desc="Pessoas sem conta podem visualizar o catálogo"
                onChange={(val) => updatePurchaseRule('permitir_visitantes', val)}
              />
              <ToggleSwitch
                field="permitir_apenas_associados"
                label="Apenas associados podem comprar"
                desc="Restringe compras a membros do clube"
                onChange={(val) => updatePurchaseRule('permitir_apenas_associados', val)}
              />
            </div>
          )}

          {/* ── Benefícios ────────────────────────────── */}
          {activeTab === 'beneficios' && (
            <div className="space-y-4">
              <div className="space-y-1 divide-y divide-slate-700/50">
                <ToggleSwitch field="programa_associados_ativo" label="Ativar programa de associados" desc="Habilita o sistema de clube/grêmio para este expositor" />
                <ToggleSwitch field="precos_especiais_ativos" label="Ativar preços especiais" desc="Associados verão preços diferenciados nos produtos" />
                <ToggleSwitch field="cashback_ativo" label="Ativar cashback" desc="Associados acumulam crédito nas compras (em breve)" />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">
                  Percentual de desconto para associados (%)
                </label>
                <input
                  type="number" min="0" max="100" step="1"
                  value={config.desconto_associado_pct}
                  onChange={(e) => updateConfig('desconto_associado_pct', parseFloat(e.target.value) || 0)}
                  className={cn(inputClass, 'max-w-[200px]')}
                />
              </div>
            </div>
          )}

          {/* ── Identidade (with image upload) ─────────── */}
          {activeTab === 'identidade' && (
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">Nome de exibição</label>
                <input type="text" value={config.nome_display || ''} onChange={(e) => updateConfig('nome_display', e.target.value)}
                  placeholder="Ex: Smart Café - Centro" className={inputClass} />
              </div>

              <div className="flex justify-center mb-6">
                <ImageDropzone
                  label="Logo do Expositor"
                  currentUrl={config.logo_url}
                  preview={logoPreview}
                  inputRef={logoInputRef}
                  onFileSelect={(e) => handleFileSelect(e, setLogoFile, setLogoPreview)}
                  onClear={() => {
                    setLogoFile(null);
                    setLogoPreview(null);
                    updateConfig('logo_url', '');
                    if (logoInputRef.current) logoInputRef.current.value = '';
                  }}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">Texto institucional</label>
                <textarea value={config.texto_institucional || ''} onChange={(e) => updateConfig('texto_institucional', e.target.value)}
                  placeholder="Sobre este expositor..." rows={3} className={cn(inputClass, 'resize-none')} />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">Mensagem do catálogo</label>
                <input type="text" value={config.mensagem_catalogo || ''} onChange={(e) => updateConfig('mensagem_catalogo', e.target.value)}
                  placeholder="Ex: Confira as promoções do dia!" className={inputClass} />
              </div>
            </div>
          )}

          {/* ── Operacional (Em Construção) ────────────── */}
          {activeTab === 'operacional' && (
            <div className="relative">
              {/* Content (blurred behind overlay) */}
              <div className="space-y-4 opacity-30 pointer-events-none select-none blur-[2px]">
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1">Horário de funcionamento</label>
                  <input type="text" value={config.horario_funcionamento || ''} readOnly
                    placeholder="Ex: Seg-Sex 08:00–18:00" className={inputClass} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1">Limite de compras por usuário</label>
                    <input type="number" value={config.limite_compra_por_usuario} readOnly className={inputClass} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1">Tempo de abertura da porta (seg)</label>
                    <input type="number" value={config.tempo_abertura_porta_seg} readOnly className={inputClass} />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1">Estoque mínimo para alerta</label>
                  <input type="number" value={config.estoque_minimo_alerta} readOnly className={cn(inputClass, 'max-w-[200px]')} />
                </div>
              </div>

              {/* Overlay */}
              <div className="absolute inset-0 flex flex-col items-center justify-center rounded-xl">
                <div className="bg-[#0F172A]/80 backdrop-blur-sm border border-slate-700/50 rounded-2xl px-8 py-6 text-center shadow-2xl">
                  <Construction className="w-10 h-10 text-amber-400 mx-auto mb-3" />
                  <h3 className="text-lg font-bold text-white mb-1">🚧 Em Construção</h3>
                  <p className="text-slate-400 text-sm max-w-xs">
                    As configurações operacionais e de hardware estarão disponíveis em breve.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ── Integrações ───────────────────────────── */}
          {activeTab === 'integracoes' && (
            <div className="space-y-4">
              <div className="bg-[#0F172A] border border-slate-700/50 rounded-xl p-4 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Informações do hardware</p>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-400">Expositor ID</span>
                  <span className="text-white font-mono text-xs">{effectiveExpositorId}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-400">Nome</span>
                  <span className="text-white font-medium">{expositorName}</span>
                </div>
              </div>

              <div className="bg-[#0F172A] border border-red-500/20 rounded-xl p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-white">Controle de Hardware</h3>
                  <p className="text-xs text-slate-400 mt-1">Ações de intervenção manual direta no expositor físico.</p>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1">Selecione o Expositor Alvo</label>
                  <select
                    value={selectedMachineId}
                    onChange={(e) => setSelectedMachineId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Selecione uma máquina...</option>
                    {filteredExpositores.map((exp) => (
                      <option key={exp.id} value={exp.id}>{exp.nome}</option>
                    ))}
                  </select>
                </div>

                <button
                  onClick={handleRemoteOpen}
                  disabled={isOpening || !selectedMachineId}
                  className="w-full sm:w-auto bg-red-600/90 hover:bg-red-500 disabled:opacity-50 text-white font-medium px-5 py-2.5 rounded-xl transition-colors shadow-lg shadow-red-900/20 flex items-center justify-center gap-2"
                >
                  {isOpening ? <Loader2 className="w-4 h-4 animate-spin" /> : <Unlock className="w-4 h-4" />}
                  {isOpening ? 'Enviando comando...' : 'Abrir Expositor Remotamente'}
                </button>
              </div>

              <div className="bg-[#0F172A] border border-slate-700/50 rounded-xl p-6 text-center">
                <Cpu className="w-10 h-10 text-slate-700 mx-auto mb-3" />
                <p className="text-slate-500 text-sm">
                  Logs de comunicação MQTT, status do hardware e histórico de comandos estarão disponíveis em breve.
                </p>
              </div>

              {/* ── InfiniteTag / Pagamentos ────────────── */}
              <div className="bg-[#0F172A] border border-indigo-500/20 rounded-xl p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <span className="text-lg">💳</span>
                    Recebimento via InfinitePay
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Informe sua InfiniteTag para que os clientes paguem diretamente na sua conta.
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1">InfiniteTag (handle)</label>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400 text-sm font-mono">@</span>
                    <input
                      type="text"
                      value={config?.infinitepay_handle || ''}
                      onChange={(e) => updateConfig('infinitepay_handle', e.target.value.replace('@', '').trim())}
                      placeholder="seuhandle"
                      className={inputClass}
                    />
                  </div>
                  <p className="text-xs text-slate-600 mt-1.5">Ex: se sua tag é @joaopadaria, insira apenas <span className="font-mono text-slate-500">joaopadaria</span></p>
                </div>
                {config?.infinitepay_handle && (
                  <div className="flex items-center gap-2 text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-3 py-2">
                    <span>✓</span>
                    <span>Configurado. Clientes pagarão para <strong>@{config.infinitepay_handle}</strong></span>
                  </div>
                )}
              </div>

              {/* QR Code Card */}
              {currentExpositor && (
                <div className="bg-[#0F172A] border border-emerald-500/20 rounded-xl p-5 space-y-4">
                  <div>
                    <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                      <QrCode className="w-4 h-4 text-emerald-400" />
                      QR Code do Expositor
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">Imprima e cole no móvel para os clientes escanearem.</p>
                  </div>
                  <button
                    onClick={() => setQrModalOpen(true)}
                    className="flex items-center gap-2 bg-emerald-600/90 hover:bg-emerald-500 text-white font-medium px-5 py-2.5 rounded-xl transition-colors shadow-lg shadow-emerald-900/20"
                  >
                    <QrCode className="w-4 h-4" />
                    Gerar QR Code
                  </button>
                </div>
              )}
            </div>
          )}

        </div>
      ) : null}

      {/* ── QR Code Modal ──────────────────────────────────────── */}
      {qrModalOpen && currentExpositor && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-[#1E293B] border border-slate-700 rounded-3xl p-6 w-full max-w-sm shadow-2xl relative animate-in fade-in zoom-in duration-200">
            <button
              onClick={() => setQrModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="flex flex-col items-center gap-4">
              <div className="text-center">
                <p className="font-semibold text-white">{currentExpositor.nome}</p>
                <p className="text-slate-400 text-xs mt-0.5 font-mono">{currentExpositor.device_id}</p>
              </div>
              <div ref={qrRef} className="bg-white p-4 rounded-2xl shadow-lg">
                <QRCode
                  value={qrUrl}
                  size={200}
                  bgColor="#ffffff"
                  fgColor="#111827"
                  level="M"
                />
              </div>
              <p className="text-center text-slate-500 text-[11px] break-all px-2">{qrUrl}</p>
              <div className="flex gap-3 w-full">
                <button
                  onClick={handleDownloadQR}
                  className="flex-1 flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white py-2.5 rounded-xl font-medium transition-colors text-sm shadow-lg shadow-blue-900/20"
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

      {/* ── Status Modal ────────────────────────────────────────── */}
      {statusModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-[#1E293B] border border-slate-700 rounded-2xl p-6 w-full max-w-sm shadow-2xl relative animate-in fade-in zoom-in duration-200">
            <button 
              onClick={() => setStatusModal({ ...statusModal, isOpen: false })}
              className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="flex flex-col items-center text-center mt-2">
              {statusModal.type === 'success' ? (
                <div className="w-16 h-16 rounded-full bg-emerald-500/10 flex items-center justify-center mb-4">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500" />
                </div>
              ) : (
                <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mb-4">
                  <XCircle className="w-8 h-8 text-red-500" />
                </div>
              )}
              <h3 className="text-xl font-bold text-white mb-2">
                {statusModal.type === 'success' ? 'Sucesso!' : 'Atenção'}
              </h3>
              <p className="text-slate-300 text-sm mb-6">
                {statusModal.message}
              </p>
              <button
                onClick={() => setStatusModal({ ...statusModal, isOpen: false })}
                className={cn(
                  "w-full py-3 rounded-xl font-bold text-white transition-all shadow-lg active:scale-95",
                  statusModal.type === 'success' 
                    ? "bg-emerald-600 hover:bg-emerald-500 shadow-emerald-900/20" 
                    : "bg-red-600 hover:bg-red-500 shadow-red-900/20"
                )}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ConfigModule;
