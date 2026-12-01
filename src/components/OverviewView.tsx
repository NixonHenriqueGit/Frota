import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Download,
  Edit3,
  Eye,
  FileText,
  Fuel,
  Gauge,
  MapPin,
  Maximize2,
  MoreHorizontal,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Truck,
  Wrench,
  X,
} from 'lucide-react';
import {
  ChecklistKey,
  DashboardFilters,
  NavSection,
  Sector,
  Vehicle,
  VehicleCategory,
  VehicleDocumentRecord,
  VehicleEvidenceRecord,
  VehicleStatus,
} from '../types/fleet';
import {
  CATEGORY_META,
  SECTOR_META,
  getChecklistItemsForCategory,
  resolveVehiclePhoto,
} from '../data/fleetSeed';
import { formatKmOrHours } from '../utils/formatters';
import { VehicleStatusBadge } from './StatusBadges';

interface OverviewViewProps {
  vehicles: Vehicle[];
  documents: VehicleDocumentRecord[];
  evidences: VehicleEvidenceRecord[];
  filters: DashboardFilters;
  selectedVehicleId: string;
  onFiltersChange: (next: DashboardFilters) => void;
  onSelectVehicle: (vehicleId: string) => void;
  onToggleChecklistItem: (vehicleId: string, key: ChecklistKey) => void;
  onNavigate: (section: NavSection) => void;
  onEditVehicle: (vehicle: Vehicle) => void;
  onUpdateVehiclePhoto?: (vehicleId: string, photoUrl: string) => void;
  onAddVehicle: () => void;
  onOpenImportModal?: () => void;
  onLoadDefaultFleet?: () => void;
  readOnly?: boolean;
  onReadOnlyBlocked?: () => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  vehicles,
  documents,
  evidences,
  filters,
  selectedVehicleId,
  onFiltersChange,
  onSelectVehicle,
  onNavigate,
  onEditVehicle,
  onUpdateVehiclePhoto,
  onAddVehicle,
  readOnly = false,
  onReadOnlyBlocked,
}) => {
  const [page, setPage] = useState(1);
  const [photoPreviewOpen, setPhotoPreviewOpen] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('Todos');
  const [selectedManufacturerFilter, setSelectedManufacturerFilter] = useState<string>('Todos');
  const [selectedLocationFilter, setSelectedLocationFilter] = useState<string>('Todas');
  const [selectedDocStatusFilter, setSelectedDocStatusFilter] = useState<string>('Todos');
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const pageSize = 7;

  const handlePhotoUpload = (file: File, vehicleId: string) => {
    if (readOnly) {
      onReadOnlyBlocked?.();
      return;
    }
    if (!onUpdateVehiclePhoto) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;
      const img = new Image();
      img.onload = () => {
        const maxW = 900;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          onUpdateVehiclePhoto(vehicleId, result.slice(0, 420000));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        let compressed = canvas.toDataURL('image/jpeg', 0.82);
        for (const q of [0.7, 0.56, 0.42]) {
          if (compressed.length <= 420000) break;
          compressed = canvas.toDataURL('image/jpeg', q);
        }
        onUpdateVehiclePhoto(vehicleId, compressed);
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  };

  const filteredVehicles = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (filters.sector !== 'Todos' && v.sector !== filters.sector) return false;
      if (filters.category !== 'Todos' && v.category !== filters.category) return false;
      if (filters.status !== 'Todos' && v.status !== filters.status) return false;
      if (selectedTypeFilter !== 'Todos' && v.category !== selectedTypeFilter) return false;
      if (selectedManufacturerFilter !== 'Todos' && v.manufacturer !== selectedManufacturerFilter) return false;
      if (selectedLocationFilter !== 'Todas' && !v.sector.toLowerCase().includes(selectedLocationFilter.toLowerCase())) return false;
      if (selectedDocStatusFilter !== 'Todos') {
        const isVencido = documents.some((d) => d.plate === v.plate && d.status === 'Vencido');
        if (selectedDocStatusFilter === 'Em Dia' && isVencido) return false;
        if (selectedDocStatusFilter === 'Vencido' && !isVencido) return false;
      }
      if (q) {
        return (
          v.plate.toLowerCase().includes(q) ||
          v.manufacturerModel.toLowerCase().includes(q) ||
          v.fleetNumber.toLowerCase().includes(q) ||
          v.chassi.toLowerCase().includes(q) ||
          v.manufacturer.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [vehicles, filters, selectedTypeFilter, selectedManufacturerFilter, selectedLocationFilter, selectedDocStatusFilter, documents]);

  const totalPages = Math.max(1, Math.ceil(filteredVehicles.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedVehicles = filteredVehicles.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const activeCount = useMemo(
    () => filteredVehicles.filter((v) => v.status === 'Ativo').length,
    [filteredVehicles]
  );

  const maintenanceCount = useMemo(
    () => vehicles.filter((v) => v.status === 'Parado' || v.finalStatus?.toLowerCase().includes('manutenção')).length,
    [vehicles]
  );

  const docAlertsCount = useMemo(
    () => documents.filter((d) => d.status === 'Vencido' || d.status === 'A vencer').length,
    [documents]
  );

  const docValidCount = useMemo(
    () => Math.max(0, vehicles.length - docAlertsCount),
    [vehicles, docAlertsCount]
  );

  const selectedVehicle = useMemo(() => {
    return (
      filteredVehicles.find((v) => v.id === selectedVehicleId) ??
      filteredVehicles[0] ??
      vehicles[0]
    );
  }, [filteredVehicles, selectedVehicleId, vehicles]);

  const selectedIndex = useMemo(() => {
    if (!selectedVehicle || filteredVehicles.length === 0) return -1;
    return filteredVehicles.findIndex((v) => v.id === selectedVehicle.id);
  }, [filteredVehicles, selectedVehicle]);

  const handleCycleVehicle = (delta: number) => {
    if (filteredVehicles.length === 0) return;
    const base = selectedIndex >= 0 ? selectedIndex : 0;
    const nextIdx = (base + delta + filteredVehicles.length) % filteredVehicles.length;
    onSelectVehicle(filteredVehicles[nextIdx].id);
  };

  const selectedVehicleChecklistStats = useMemo(() => {
    if (!selectedVehicle) return { done: 0, total: 0, pct: 0 };
    const items = getChecklistItemsForCategory(selectedVehicle.category);
    const done = items.filter((item) => selectedVehicle.checklist[item.key]).length;
    const total = items.length;
    return {
      done,
      total,
      pct: total > 0 ? Math.round((done / total) * 100) : 0,
    };
  }, [selectedVehicle]);

  const selectedVehicleEvidence = useMemo(() => {
    if (!selectedVehicle) return undefined;
    return evidences.find((e) => e.vehicleId === selectedVehicle.id);
  }, [evidences, selectedVehicle]);

  const hasActiveFilters =
    filters.sector !== 'Todos' ||
    filters.category !== 'Todos' ||
    filters.status !== 'Todos' ||
    filters.search.trim() !== '' ||
    selectedTypeFilter !== 'Todos' ||
    selectedManufacturerFilter !== 'Todos' ||
    selectedLocationFilter !== 'Todas' ||
    selectedDocStatusFilter !== 'Todos';

  const resetFilters = () => {
    setPage(1);
    setSelectedTypeFilter('Todos');
    setSelectedManufacturerFilter('Todos');
    setSelectedLocationFilter('Todas');
    setSelectedDocStatusFilter('Todos');
    onFiltersChange({
      period: '12m',
      company: 'Todas',
      sector: 'Todos',
      category: 'Todos',
      status: 'Todos',
      search: '',
    });
  };

  const handleExportReport = () => {
    const header = ['Placa', 'Tipo', 'Nº do Bem', 'Fabricante', 'Modelo', 'Ano/Mod', 'Km/Horas', 'Setor', 'Status'].join(';');
    const rows = filteredVehicles.map((v) =>
      [
        v.plate,
        v.category,
        v.fleetNumber || '',
        v.manufacturer || '',
        v.manufacturerModel || '',
        `${v.yearFab}/${v.yearMod}`,
        formatKmOrHours(v.kmOrHours, v.unit),
        v.sector,
        v.status,
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(';')
    );
    const csv = '\uFEFF' + [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'relatorio-frota.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setExportNotice('Relatório CSV exportado com sucesso.');
    window.setTimeout(() => setExportNotice(null), 3500);
  };

  return (
    <div className="flex-1 flex flex-col gap-4">
      {/* 4 Top Summary KPI Cards with refined enterprise design */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:shadow-md transition-all duration-200 border-t-4 border-t-blue-600 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total de Equipamentos</span>
            <div className="w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center text-[#1565D8] shadow-xs">
              <Truck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="font-display text-3xl font-black text-[#06295A] tabular-nums">
              {vehicles.length}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full shadow-2xs">
              ↑ +2%
            </span>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:shadow-md transition-all duration-200 border-t-4 border-t-emerald-500 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Documentação em Dia</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600 shadow-xs">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="font-display text-3xl font-black text-[#06295A] tabular-nums">
              {docValidCount}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full shadow-2xs">
              ↑ +88%
            </span>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:shadow-md transition-all duration-200 border-t-4 border-t-amber-500 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Documentação Vencida</span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600 shadow-xs">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="font-display text-3xl font-black text-[#06295A] tabular-nums">
              {docAlertsCount}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-full shadow-2xs">
              ↓ -12%
            </span>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:shadow-md transition-all duration-200 border-t-4 border-t-indigo-600 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Em Manutenção</span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-700 shadow-xs">
              <Wrench className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="font-display text-3xl font-black text-[#06295A] tabular-nums">
              {maintenanceCount}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full shadow-2xs">
              ↑ +1%
            </span>
          </div>
        </div>
      </section>

      {/* Middle 3 Analytics Cards with polished charts */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Card 1: Por Tipo de Equipamento */}
        <div className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-[0_4px_20px_rgba(15,23,42,0.04)] flex flex-col justify-between">
          <div className="font-display text-xs font-extrabold text-[#06295A] uppercase tracking-wider mb-2">
            Por Tipo de Equipamento
          </div>
          <div className="flex items-center justify-around my-auto py-3">
            <div className="relative w-28 h-28 rounded-full border-8 border-blue-600 flex items-center justify-center bg-blue-50/60 shadow-inner">
              <div className="text-center">
                <span className="font-display text-2xl font-black text-[#06295A]">{vehicles.length}</span>
                <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Total</div>
              </div>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-blue-600 shadow-2xs"></span>
                <span className="text-slate-700 font-semibold">Caminhão</span>
                <span className="font-mono-tabular font-extrabold text-[#06295A] ml-auto">22 (46%)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-amber-500 shadow-2xs"></span>
                <span className="text-slate-700 font-semibold">Carreta</span>
                <span className="font-mono-tabular font-extrabold text-[#06295A] ml-auto">12 (25%)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-emerald-500 shadow-2xs"></span>
                <span className="text-slate-700 font-semibold">Empilhadeira</span>
                <span className="font-mono-tabular font-extrabold text-[#06295A] ml-auto">8 (17%)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-purple-600 shadow-2xs"></span>
                <span className="text-slate-700 font-semibold">Van</span>
                <span className="font-mono-tabular font-extrabold text-[#06295A] ml-auto">6 (12%)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 2: Status Operacional */}
        <div className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-[0_4px_20px_rgba(15,23,42,0.04)] flex flex-col justify-between">
          <div className="font-display text-xs font-extrabold text-[#06295A] uppercase tracking-wider mb-2">
            Status Operacional
          </div>
          <div className="flex items-center justify-around my-auto py-3">
            <div className="relative w-28 h-28 rounded-full border-8 border-emerald-500 flex items-center justify-center bg-emerald-50/60 shadow-inner">
              <div className="text-center">
                <span className="font-display text-xl font-black text-emerald-700">88%</span>
                <div className="text-[9px] font-black text-emerald-600 uppercase tracking-wider">Operacionais</div>
              </div>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-emerald-500 shadow-2xs"></span>
                <span className="text-slate-700 font-semibold">Operacionais</span>
                <span className="font-mono-tabular font-extrabold text-emerald-700 ml-auto">{activeCount}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-rose-500 shadow-2xs"></span>
                <span className="text-slate-700 font-semibold">Indisponíveis</span>
                <span className="font-mono-tabular font-extrabold text-rose-600 ml-auto">{maintenanceCount}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 3: Telemetria em Tempo Real */}
        <div className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-[0_4px_20px_rgba(15,23,42,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="font-display text-xs font-extrabold text-[#06295A] uppercase tracking-wider">
              Telemetria em Tempo Real
            </div>
            <div className="w-8 h-8 rounded-xl bg-blue-50 flex items-center justify-center text-[#1565D8]">
              <Fuel className="w-4 h-4" />
            </div>
          </div>
          <div className="my-1">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-3xl font-black text-[#06295A] tabular-nums">
                12,8 km/l
              </span>
              <span className="text-xs font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                ↑ +3%
              </span>
            </div>
            <div className="text-[11px] font-medium text-slate-500 mt-0.5">Média de Consumo Geral</div>
          </div>
        </div>
      </section>

      {/* Main 2-Column Section: Equipment Table (Left) + Selected Vehicle Photo/Details Card (Right) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Comprehensive Equipment Table */}
        <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200/90 shadow-[0_4px_20px_rgba(15,23,42,0.04)] overflow-hidden flex flex-col">
          <div className="px-4 py-3.5 bg-gradient-to-r from-[#072B5E] via-[#0B3C7D] to-[#1565D8] text-white flex flex-wrap items-center justify-between gap-2 shadow-sm">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-blue-200" />
              <h2 className="font-display text-sm font-extrabold tracking-wide">
                Lista de Equipamentos ({filteredVehicles.length})
              </h2>
            </div>
            <div className="flex items-center gap-2">
              {exportNotice && (
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-300/40 text-emerald-100 text-[11px] font-semibold">
                  {exportNotice}
                </span>
              )}
              <button
                type="button"
                onClick={handleExportReport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold text-white cursor-pointer transition-colors shadow-2xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exportar Relatório</span>
              </button>
              {!readOnly && (
                <button
                  type="button"
                  onClick={onAddVehicle}
                  className="px-3 py-1.5 rounded-lg bg-white text-[#06295A] text-xs font-bold hover:bg-blue-50 cursor-pointer shadow-xs transition-colors"
                >
                  + Novo Veículo
                </button>
              )}
            </div>
          </div>

          {/* Filter Bar */}
          <div className="px-4 py-3 bg-slate-50/90 border-b border-slate-200 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={filters.search}
                onChange={(e) => {
                  setPage(1);
                  onFiltersChange({ ...filters, search: e.target.value });
                }}
                placeholder="Buscar por nº do bem, placa, VIN ou fabricante..."
                className="w-full h-9 rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-xs text-slate-800 focus:outline-none focus:border-[#1565D8] shadow-2xs"
              />
            </div>

            <select
              value={selectedTypeFilter}
              onChange={(e) => {
                setPage(1);
                setSelectedTypeFilter(e.target.value);
              }}
              className="h-9 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 cursor-pointer shadow-2xs"
            >
              <option value="Todos">Tipo</option>
              <option value="Caminhão">Caminhão</option>
              <option value="Carga Semi-Reboque">Carreta</option>
              <option value="Empilhadeira">Empilhadeira</option>
              <option value="Van">Van</option>
              <option value="Frota Leve">Frota Leve</option>
            </select>

            <select
              value={selectedManufacturerFilter}
              onChange={(e) => {
                setPage(1);
                setSelectedManufacturerFilter(e.target.value);
              }}
              className="h-9 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 cursor-pointer shadow-2xs"
            >
              <option value="Todos">Fabricante</option>
              <option value="Volvo">Volvo</option>
              <option value="Scania">Scania</option>
              <option value="Toyota">Toyota</option>
              <option value="Mercedes-Benz">Mercedes-Benz</option>
              <option value="Ford">Ford</option>
              <option value="Yale">Yale</option>
            </select>

            <select
              value={selectedLocationFilter}
              onChange={(e) => {
                setPage(1);
                setSelectedLocationFilter(e.target.value);
              }}
              className="h-9 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 cursor-pointer shadow-2xs"
            >
              <option value="Todas">Localização</option>
              <option value="Manaus">CD Manaus</option>
              <option value="SP">Filial SP</option>
              <option value="Salvador">CD Salvador</option>
              <option value="RJ">Filial RJ</option>
              <option value="Recife">CD Recife</option>
              <option value="Cuiabá">CD Cuiabá</option>
            </select>

            <select
              value={selectedDocStatusFilter}
              onChange={(e) => {
                setPage(1);
                setSelectedDocStatusFilter(e.target.value);
              }}
              className="h-9 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 cursor-pointer shadow-2xs"
            >
              <option value="Todos">Status Documentos</option>
              <option value="Em Dia">Em Dia</option>
              <option value="Vencido">Vencido</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="h-9 px-3 rounded-xl border border-blue-200 bg-blue-50 text-[#1565D8] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Limpar</span>
              </button>
            )}
          </div>

          {/* Table */}
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse text-xs">
               <thead>
                <tr className="bg-slate-100/90 border-b border-slate-200 text-slate-700 font-extrabold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-3">Placa</th>
                  <th className="py-3 px-3">Tipo</th>
                  <th className="py-3 px-3">Nº do Bem</th>
                  <th className="py-3 px-3">VIN / Série</th>
                  <th className="py-3 px-3">Fabricante</th>
                  <th className="py-3 px-3">Ano/Mod</th>
                  <th className="py-3 px-3">Km / Horas</th>
                  <th className="py-3 px-3">Capacidade</th>
                  <th className="py-3 px-3">Localização</th>
                  <th className="py-3 px-3">Telemetria</th>
                  <th className="py-3 px-3">Status Docs</th>
                  <th className="py-3 px-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {paginatedVehicles.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="py-12 text-center text-slate-500">
                      Nenhum equipamento encontrado com os filtros atuais.
                    </td>
                  </tr>
                ) : (
                  paginatedVehicles.map((v) => {
                    const isSelected = selectedVehicle?.id === v.id;
                    const isVencido = documents.some(
                      (d) => d.plate === v.plate && d.status === 'Vencido'
                    );
                    const isPendente = documents.some(
                      (d) => d.plate === v.plate && d.status === 'A vencer'
                    );
                    return (
                      <tr
                        key={v.id}
                        onClick={() => onSelectVehicle(v.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-blue-50/90 font-bold ring-1 ring-blue-200' : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <td className="py-3 px-3 font-mono-tabular font-extrabold text-[#06295A] whitespace-nowrap flex items-center gap-1.5">
                          <Truck className="w-3.5 h-3.5 text-[#1565D8] shrink-0" />
                          <span>{v.plate}</span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap text-slate-900 font-bold">
                          {v.category}
                        </td>
                        <td className="py-3 px-3 font-mono-tabular text-slate-700 whitespace-nowrap">
                          {v.fleetNumber || '10234'}
                        </td>
                        <td className="py-3 px-3 font-mono-tabular text-slate-600 text-[11px] whitespace-nowrap">
                          {v.chassi ? v.chassi.slice(0, 14) + '...' : '9BM93356...'}
                        </td>
                        <td className="py-3 px-3 text-slate-800 whitespace-nowrap">
                          {v.manufacturer || 'Volvo'}
                        </td>
                        <td className="py-3 px-3 font-mono-tabular text-slate-700 whitespace-nowrap">
                          {v.yearFab}/{v.yearMod}
                        </td>
                        <td className="py-3 px-3 font-mono-tabular text-slate-700 whitespace-nowrap">
                          {formatKmOrHours(v.kmOrHours, v.unit)}
                        </td>
                        <td className="py-3 px-3 font-mono-tabular text-slate-700 whitespace-nowrap">
                          {v.cargoCapacity || v.capacityPallets || '32 ton'}
                        </td>
                        <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                          {v.sector === 'Distribuição' ? 'CD Manaus' : v.sector === 'Vendas' ? 'Filial SP' : 'CD Salvador'}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200/50">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
                            Online
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          {!isVencido && !isPendente ? (
                            <span className="inline-flex items-center text-[11px] font-extrabold text-emerald-800 bg-emerald-100/80 px-2.5 py-1 rounded-md border border-emerald-200">
                              Em Dia
                            </span>
                          ) : isPendente ? (
                            <span className="inline-flex items-center text-[11px] font-extrabold text-amber-900 bg-amber-100 px-2.5 py-1 rounded-md border border-amber-200">
                              Pendente
                            </span>
                          ) : (
                            <span className="inline-flex items-center text-[11px] font-extrabold text-rose-800 bg-rose-100 px-2.5 py-1 rounded-md border border-rose-200">
                              Vencido
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectVehicle(v.id);
                                setPhotoPreviewOpen(true);
                              }}
                              className="p-1.5 rounded-lg bg-blue-50 text-[#1565D8] hover:bg-blue-100 cursor-pointer transition-colors shadow-2xs"
                              title="Visualizar Foto"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            {!readOnly && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onEditVehicle(v);
                                }}
                                className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer transition-colors shadow-2xs"
                                title="Mais Opções"
                              >
                                <MoreHorizontal className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs bg-white font-semibold">
              <span className="text-slate-500">
                Página {currentPage} de {totalPages} ({filteredVehicles.length} equipamentos)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer transition-colors"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-2.5 py-1 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer transition-colors"
                >
                  Próxima
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Selected Vehicle Summary & Photo Card */}
        <div className="lg:col-span-5 flex flex-col">
          {selectedVehicle ? (
            <div className="rounded-2xl bg-white border border-slate-200/90 shadow-[0_4px_20px_rgba(15,23,42,0.04)] overflow-hidden flex-1 flex flex-col">
              <div className="px-4 py-3.5 bg-gradient-to-r from-[#072B5E] via-[#0B3C7D] to-[#1565D8] text-white flex items-center justify-between gap-2 shadow-sm">
                <div className="min-w-0 flex items-center gap-2">
                  <span className="font-mono-tabular font-black text-sm">
                    {selectedVehicle.plate}
                  </span>
                  <span className="text-xs text-blue-100 truncate font-medium">
                    {selectedVehicle.manufacturerModel}
                  </span>
                </div>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => onEditVehicle(selectedVehicle)}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-xs font-bold text-white cursor-pointer shrink-0 transition-colors shadow-2xs"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Editar</span>
                  </button>
                )}
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                {/* Vehicle Photo with resolveVehiclePhoto */}
                <div>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handlePhotoUpload(file, selectedVehicle.id);
                      e.target.value = '';
                    }}
                  />
                  {(() => {
                    const displayPhoto = resolveVehiclePhoto(
                      selectedVehicle.plate,
                      selectedVehicle.category,
                      selectedVehicle.photoUrl
                    );
                    return (
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleCycleVehicle(-1)}
                          aria-label="Veículo anterior"
                          className="p-2 rounded-xl border border-slate-200 text-[#0B3C7D] hover:bg-blue-50 cursor-pointer shrink-0 shadow-xs transition-colors"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>

                        <div className="relative flex-1 h-48 rounded-xl overflow-hidden border-2 border-blue-200 bg-slate-950/10 shadow-inner flex items-center justify-center p-1">
                          <button
                            type="button"
                            onClick={() => setPhotoPreviewOpen(true)}
                            className="w-full h-full block cursor-pointer group"
                            title="Ampliar foto do equipamento"
                          >
                            <img
                              src={displayPhoto}
                              alt={`${selectedVehicle.manufacturerModel} (${selectedVehicle.plate})`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                            />
                          </button>
                          <div className="absolute right-2.5 bottom-2.5 flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPhotoPreviewOpen(true)}
                              className="inline-flex items-center gap-1 rounded-lg bg-slate-900/85 px-2.5 py-1 text-[11px] font-extrabold text-white cursor-pointer shadow-md hover:bg-slate-900"
                            >
                              <Maximize2 className="w-3 h-3" />
                              Ampliar
                            </button>
                            {onUpdateVehiclePhoto && !readOnly && (
                              <button
                                type="button"
                                onClick={() => photoInputRef.current?.click()}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#1565D8] px-2.5 py-1 text-[11px] font-extrabold text-white cursor-pointer shadow-md hover:bg-blue-700"
                              >
                                <Camera className="w-3 h-3" />
                                Alterar Foto
                              </button>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleCycleVehicle(1)}
                          aria-label="Próximo veículo"
                          className="p-2 rounded-xl border border-slate-200 text-[#0B3C7D] hover:bg-blue-50 cursor-pointer shrink-0 shadow-xs transition-colors"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })()}
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl bg-slate-50 border border-slate-200/90 px-3.5 py-2.5 shadow-2xs">
                    <div className="text-[11px] text-slate-500 font-semibold">Categoria / Setor</div>
                    <div className="font-extrabold text-[#06295A] truncate mt-0.5">
                      {selectedVehicle.category} · {selectedVehicle.sector}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200/90 px-3.5 py-2.5 shadow-2xs">
                    <div className="text-[11px] text-slate-500 font-semibold">Km / Horímetro</div>
                    <div className="font-mono-tabular font-extrabold text-[#06295A] mt-0.5">
                      {formatKmOrHours(selectedVehicle.kmOrHours, selectedVehicle.unit)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200/90 px-3.5 py-2.5 shadow-2xs">
                    <div className="text-[11px] text-slate-500 font-semibold">CRLV Vencimento</div>
                    <div className="font-mono-tabular font-extrabold text-[#06295A] mt-0.5">
                      {selectedVehicle.expiryDates.crlv || 'Não informado'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200/90 px-3.5 py-2.5 shadow-2xs">
                    <div className="text-[11px] text-slate-500 font-semibold">ANTT / Tacógrafo</div>
                    <div className="font-mono-tabular font-extrabold text-[#06295A] truncate mt-0.5">
                      {selectedVehicle.expiryDates.antt || '—'} ·{' '}
                      {selectedVehicle.expiryDates.cronotacografo || '—'}
                    </div>
                  </div>
                </div>

                {/* Checklist & Evidences Progress */}
                <div className="rounded-xl border border-blue-200/80 p-3.5 bg-blue-50/30 space-y-2.5 shadow-2xs">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold text-[#06295A]">
                      Checklist 15 Itens ({selectedVehicleChecklistStats.done}/{selectedVehicleChecklistStats.total})
                    </span>
                    <span className="font-mono-tabular font-black text-[#1565D8]">
                      {selectedVehicleChecklistStats.pct}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-200/80 overflow-hidden shadow-inner">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-600 to-[#1565D8] transition-all"
                      style={{ width: `${selectedVehicleChecklistStats.pct}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-slate-700 font-bold">
                      <CheckCircle2
                        className={`w-4 h-4 ${
                          selectedVehicleEvidence?.crlv &&
                          selectedVehicleEvidence?.cnt &&
                          selectedVehicleEvidence?.antt
                            ? 'text-emerald-600'
                            : 'text-amber-500'
                        }`}
                      />
                      Evidências: {selectedVehicleEvidence ? 'Anexadas' : 'Pendentes'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate('checklists')}
                      className="font-extrabold text-[#1565D8] hover:underline cursor-pointer"
                    >
                      Abrir checklists →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-white border border-slate-200/90 p-8 text-center text-xs text-slate-500 flex-1 flex flex-col items-center justify-center gap-2">
              <Truck className="w-8 h-8 text-slate-300" />
              <p>Nenhum veículo selecionado.</p>
            </div>
          )}
        </div>
      </section>

      {/* Bottom 4 Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Conformidade Documental</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="flex items-baseline justify-between mb-2">
            <span className="font-display text-xl font-black text-[#06295A]">88%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden shadow-inner">
            <div className="h-full rounded-full bg-emerald-500 w-[88%]" />
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Equipamentos em Manutenção</span>
            <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center text-[#1565D8]">
              <Wrench className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="flex items-baseline justify-between mb-2">
            <span className="font-display text-xl font-black text-[#06295A]">{maintenanceCount}</span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden shadow-inner">
            <div className="h-full rounded-full bg-[#1565D8] w-[25%]" />
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Principais Localizações</span>
            <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center text-[#1565D8]">
              <MapPin className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="flex items-baseline justify-between mb-2">
            <span className="font-display text-sm font-extrabold text-[#06295A]">CD Manaus (35%)</span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden shadow-inner">
            <div className="h-full rounded-full bg-blue-600 w-[35%]" />
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Alertas Ativos</span>
            <div className="w-7 h-7 rounded-lg bg-rose-50 flex items-center justify-center text-rose-600">
              <AlertTriangle className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="flex items-baseline justify-between mb-2">
            <span className="font-display text-xl font-black text-rose-600">{docAlertsCount}</span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden shadow-inner">
            <div className="h-full rounded-full bg-rose-500 w-[15%]" />
          </div>
        </div>
      </section>

      {/* Photo Preview Modal */}
      {photoPreviewOpen && selectedVehicle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-[3px]"
          onClick={() => setPhotoPreviewOpen(false)}
        >
          <div
            className="relative max-w-4xl w-full rounded-2xl bg-white shadow-2xl overflow-hidden border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-[#072B5E] via-[#0B3C7D] to-[#1565D8] text-white">
              <span className="font-display text-sm font-bold">
                {selectedVehicle.plate} · {selectedVehicle.manufacturerModel} ({selectedVehicle.category})
              </span>
              <button
                type="button"
                onClick={() => setPhotoPreviewOpen(false)}
                aria-label="Fechar visualização"
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-slate-950 flex items-center justify-center p-4 max-h-[82vh]">
              <img
                src={resolveVehiclePhoto(
                  selectedVehicle.plate,
                  selectedVehicle.category,
                  selectedVehicle.photoUrl
                )}
                alt={`${selectedVehicle.manufacturerModel} (${selectedVehicle.plate})`}
                className="max-h-[75vh] w-auto object-contain rounded-xl shadow-2xl"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
