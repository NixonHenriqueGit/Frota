import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Clock,
  DollarSign,
  FileSpreadsheet,
  FilterX,
  Layers,
  RotateCcw,
  Search,
  Timer,
  Truck,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import {
  BASELINE_OS_RECORDS,
  BusinessUnitKind,
  ExecutionKind,
  InteractiveOsRecord,
  PriorityKind,
} from '../data/manutencaoCorretivaBaseline';

const MONTH_ABBR = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const MONTH_FULL = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

function normalizeKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function parseBrNumber(raw: unknown): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  if (raw === null || raw === undefined) return 0;
  const str = String(raw).trim();
  if (!str) return 0;
  const cleaned = str.replace(/[R$\s]/g, '');
  if (cleaned.includes(',') && cleaned.includes('.')) {
    return Number(cleaned.replace(/\./g, '').replace(',', '.')) || 0;
  }
  if (cleaned.includes(',')) {
    return Number(cleaned.replace(',', '.')) || 0;
  }
  return Number(cleaned) || 0;
}

function parseDateValue(raw: unknown): Date | null {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) return raw;
  if (typeof raw === 'number' && raw > 25000 && raw < 70000) {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed) {
      return new Date(parsed.y, parsed.m - 1, parsed.d);
    }
  }
  const str = String(raw ?? '').trim();
  if (!str) return null;
  const br = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (br) {
    const d = Number(br[1]);
    const m = Number(br[2]) - 1;
    const y = Number(br[3].length === 2 ? `20${br[3]}` : br[3]);
    const dt = new Date(y, m, d);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  const iso = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) {
    const dt = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  return null;
}

function formatCurrencyFull(val: number): string {
  return val.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatCurrencyRounded(val: number): string {
  return `R$ ${Math.round(val).toLocaleString('pt-BR')}`;
}

function formatCompactK(val: number): string {
  if (val <= 0) return '';
  const k = val / 1000;
  return `${k.toFixed(1).replace('.', ',')}k`;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeDonutArc(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number
): string {
  const safeEnd = endAngle - startAngle >= 359.99 ? startAngle + 359.99 : endAngle;
  const startOuter = polarToCartesian(cx, cy, outerR, safeEnd);
  const endOuter = polarToCartesian(cx, cy, outerR, startAngle);
  const startInner = polarToCartesian(cx, cy, innerR, safeEnd);
  const endInner = polarToCartesian(cx, cy, innerR, startAngle);
  const largeArc = safeEnd - startAngle <= 180 ? '0' : '1';

  return [
    'M', startOuter.x, startOuter.y,
    'A', outerR, outerR, 0, largeArc, 0, endOuter.x, endOuter.y,
    'L', endInner.x, endInner.y,
    'A', innerR, innerR, 0, largeArc, 1, startInner.x, startInner.y,
    'Z',
  ].join(' ');
}

function classifyOsPurpose(explicitPurpose: string, fallbackText: string): string {
  const cleanExplicit = explicitPurpose.trim();
  if (cleanExplicit && cleanExplicit.length <= 36) {
    return cleanExplicit;
  }
  const source = `${cleanExplicit} ${fallbackText}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (/freio|lona|cuica|pneumat|valvula|abs|pastilha|disco de freio|tambor/.test(source)) {
    return 'Freios e Pneumática';
  }
  if (/eletric|bateria|alternador|chicote|farol|lanterna|arranque|ignicao|modulo|sensor/.test(source)) {
    return 'Sistema Elétrico';
  }
  if (/motor|arrefec|radiador|bomba d|oleo|turbina|injetor|cabecote|correia|filtro/.test(source)) {
    return 'Motor e Arrefecimento';
  }
  if (/suspen|mola|amortecedor|feixe|bucha|estabiliz/.test(source)) {
    return 'Suspensão e Molas';
  }
  if (/embreagem|cambio|transmiss|diferencial|cardan|atuador|marcha|eixo/.test(source)) {
    return 'Transmissão e Embreagem';
  }
  if (/bau|carrocer|porta|trava|assoalho|chassi|solda|funilaria|pintura|vidro|parabrisa|refriger/.test(source)) {
    return 'Carroceria e Baú';
  }
  if (/pneu|borrach|rodagem|roda|cubo|alinhamento|balanceamento|camara/.test(source)) {
    return 'Pneus e Rodagem';
  }
  if (/direcao|hidraulic|mangueira|bomba hidr|terminal|caixa de direcao/.test(source)) {
    return 'Direção e Hidráulica';
  }
  return cleanExplicit ? `${cleanExplicit.slice(0, 32)}...` : 'Outros Serviços';
}

function parseSpreadsheetToOsRecords(rawRows: Record<string, unknown>[]): InteractiveOsRecord[] {
  const osMap = new Map<
    string,
    {
      osNumber: string;
      emissaoOs: string;
      monthIdx: number;
      execution: ExecutionKind;
      supplier: string;
      plate: string;
      businessUnit: BusinessUnitKind;
      priority: PriorityKind;
      purpose: string;
      servicesCount: number;
      cost: number;
      delayDays: number;
      summary: string;
    }
  >();
  const serviceDedup = new Set<string>();

  rawRows.forEach((row, idx) => {
    const normMap = new Map<string, unknown>();
    Object.entries(row).forEach(([k, v]) => {
      normMap.set(normalizeKey(k), v);
    });

    const pick = (...candidates: string[]): unknown => {
      for (const key of candidates) {
        const val = normMap.get(normalizeKey(key));
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          return val;
        }
      }
      return '';
    };

    const pickStr = (...candidates: string[]): string => {
      const val = pick(...candidates);
      if (val instanceof Date) {
        const dd = String(val.getDate()).padStart(2, '0');
        const mm = String(val.getMonth() + 1).padStart(2, '0');
        const yyyy = val.getFullYear();
        return `${dd}/${mm}/${yyyy}`;
      }
      return String(val ?? '').trim();
    };

    const osNumber = pickStr('Número da OS', 'Numero da OS', 'OS', 'numeroOs') || `OS-${idx + 1}`;
    const rawDate = pick('Emissão da OS', 'Emissao OS', 'Data Emissão', 'emissaoOs');
    const parsedDate = parseDateValue(rawDate);
    const emissaoOs = parsedDate
      ? `${String(parsedDate.getDate()).padStart(2, '0')}/${String(parsedDate.getMonth() + 1).padStart(2, '0')}/${parsedDate.getFullYear()}`
      : pickStr('Emissão da OS', 'Emissao OS', 'Data Emissão', 'emissaoOs') || '01/01/2026';
    const monthIdx = parsedDate ? parsedDate.getMonth() : 0;

    const plate = (pickStr('Placa', 'placa') || 'SEM PLACA').toUpperCase();
    const rawExec = pickStr('Tipo de Execução', 'Execução', 'tipoExecucao').toLowerCase();
    const execution: ExecutionKind = rawExec.includes('intern') ? 'Interna' : 'Externa';

    const rawUnit = pickStr('Unidade de Negócio', 'Unidade Negocio', 'unidadeNegocio').toLowerCase();
    const businessUnit: BusinessUnitKind = rawUnit.includes('puxad')
      ? 'Puxada'
      : rawUnit.includes('vend')
        ? 'Vendas'
        : rawUnit.includes('armaz')
          ? 'Armazém'
          : 'Entrega';

    const rawPrio = pickStr('Prioridade', 'prioridade').toLowerCase();
    const priority: PriorityKind =
      rawPrio.includes('urgen') || rawPrio.includes('emerg') || rawPrio.includes('crit')
        ? 'Urgente'
        : rawPrio.includes('alt')
          ? 'Alta'
          : 'Normal';

    const supplier =
      pickStr('Fornecedor', 'fornecedor') ||
      (execution === 'Interna' ? 'Oficina Interna' : 'Fornecedor não informado');

    const delayDays = Math.max(0, Math.round(parseBrNumber(pick('Dias em Atraso', 'Atraso', 'diasEmAtraso'))));
    const seq = pickStr('Sequência', 'Sequencia', 'sequencia');
    const numSrv = pickStr('Número Serviço', 'numeroServico');
    const srvName = pickStr('Serviço', 'Servico', 'servico');
    const prodSrv = pickStr('Produto / Serviço', 'Produto/Serviço', 'produtoServico');
    const explicitPurpose = pickStr(
      'Finalidade',
      'Finalidade da OS',
      'Motivo',
      'Motivo da OS',
      'Sistema',
      'Grupo de Serviço',
      'Tipo de Serviço',
      'Categoria',
      'Componente',
      'componente'
    );
    const purpose = classifyOsPurpose(
      explicitPurpose,
      `${srvName} ${prodSrv} ${pickStr('Observação', 'Observacao', 'Descrição', 'Descricao')}`
    );
    const rawCost = pick('Valor Total', 'valorTotal');
    const cost = Math.max(0, parseBrNumber(rawCost));

    if (!osMap.has(osNumber)) {
      osMap.set(osNumber, {
        osNumber,
        emissaoOs,
        monthIdx,
        execution,
        supplier,
        plate,
        businessUnit,
        priority,
        purpose,
        servicesCount: 0,
        cost: 0,
        delayDays,
        summary: srvName || prodSrv || explicitPurpose || 'Manutenção corretiva',
      });
    }

    const osEntry = osMap.get(osNumber)!;
    if (delayDays > osEntry.delayDays) osEntry.delayDays = delayDays;
    if (osEntry.supplier === 'Fornecedor não informado' && supplier) osEntry.supplier = supplier;
    if (osEntry.purpose === 'Outros Serviços' && purpose !== 'Outros Serviços') {
      osEntry.purpose = purpose;
    }

    const svcKey = `${osNumber}::${seq}::${numSrv}::${srvName}::${prodSrv}::${cost}`;
    if (!serviceDedup.has(svcKey)) {
      serviceDedup.add(svcKey);
      osEntry.servicesCount += 1;
      osEntry.cost = Math.round((osEntry.cost + cost) * 100) / 100;
    }
  });

  return Array.from(osMap.values()).map((entry, idx) => ({
    id: `imp-os-${idx + 1}`,
    ...entry,
    servicesCount: Math.max(1, entry.servicesCount),
    monthLabel: MONTH_ABBR[entry.monthIdx] || 'Jan',
  }));
}

interface FilterState {
  monthIdx: number | null;
  execution: ExecutionKind | null;
  supplier: string | null;
  vehicle: string | null;
  businessUnit: BusinessUnitKind | null;
  priority: PriorityKind | null;
  purpose: string | null;
  onlyDelayed: boolean;
}

const EMPTY_FILTERS: FilterState = {
  monthIdx: null,
  execution: null,
  supplier: null,
  vehicle: null,
  businessUnit: null,
  priority: null,
  purpose: null,
  onlyDelayed: false,
};

function applyFilters(
  records: InteractiveOsRecord[],
  filters: FilterState,
  omit?: keyof FilterState
): InteractiveOsRecord[] {
  return records.filter((r) => {
    if (omit !== 'monthIdx' && filters.monthIdx !== null && r.monthIdx !== filters.monthIdx) {
      return false;
    }
    if (omit !== 'execution' && filters.execution !== null && r.execution !== filters.execution) {
      return false;
    }
    if (omit !== 'supplier' && filters.supplier !== null && r.supplier !== filters.supplier) {
      return false;
    }
    if (omit !== 'vehicle' && filters.vehicle !== null && r.plate !== filters.vehicle) {
      return false;
    }
    if (
      omit !== 'businessUnit' &&
      filters.businessUnit !== null &&
      r.businessUnit !== filters.businessUnit
    ) {
      return false;
    }
    if (omit !== 'priority' && filters.priority !== null && r.priority !== filters.priority) {
      return false;
    }
    if (omit !== 'purpose' && filters.purpose !== null && r.purpose !== filters.purpose) {
      return false;
    }
    if (omit !== 'onlyDelayed' && filters.onlyDelayed && r.delayDays <= 0) {
      return false;
    }
    return true;
  });
}

interface ManutencoesSistemaFrotaViewProps {
  readOnly?: boolean;
  onReadOnlyBlocked?: () => void;
}

export const ManutencoesSistemaFrotaView: React.FC<ManutencoesSistemaFrotaViewProps> = ({
  readOnly = false,
  onReadOnlyBlocked,
}) => {
  const [importedRecords, setImportedRecords] = useState<InteractiveOsRecord[] | null>(null);
  const [importedFileName, setImportedFileName] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [showTableModal, setShowTableModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);

  const sourceRecords = importedRecords ?? BASELINE_OS_RECORDS;

  const hasActiveFilters =
    filters.monthIdx !== null ||
    filters.execution !== null ||
    filters.supplier !== null ||
    filters.vehicle !== null ||
    filters.businessUnit !== null ||
    filters.priority !== null ||
    filters.purpose !== null ||
    filters.onlyDelayed;

  const activeRecords = useMemo(
    () => applyFilters(sourceRecords, filters),
    [sourceRecords, filters]
  );

  const monthSlots = useMemo(() => {
    if (!importedRecords) {
      return [0, 1, 2, 3, 4, 5, 6, 7];
    }
    const indices = sourceRecords.map((r) => r.monthIdx);
    const minM = indices.length > 0 ? Math.min(...indices) : 0;
    const maxM = indices.length > 0 ? Math.max(...indices) : 7;
    const list: number[] = [];
    for (let m = minM; m <= maxM; m += 1) list.push(m);
    return list;
  }, [importedRecords, sourceRecords]);

  // 1. Top KPI strip metrics
  const kpi = useMemo(() => {
    const totalOs = activeRecords.length;
    const executedServices = activeRecords.reduce((s, r) => s + r.servicesCount, 0);
    const totalCost = activeRecords.reduce((s, r) => s + r.cost, 0);
    const vehiclesCount = new Set(activeRecords.map((r) => r.plate)).size;
    const delayed = activeRecords.filter((r) => r.delayDays > 0);
    const delayedOsCount = delayed.length;
    const delayedOsPct = totalOs > 0 ? Math.round((delayedOsCount / totalOs) * 100) : 0;
    const avgDelayDays =
      delayedOsCount > 0
        ? Math.round(delayed.reduce((s, r) => s + r.delayDays, 0) / delayedOsCount)
        : 0;
    return {
      totalOs,
      executedServices,
      totalCost,
      vehiclesCount,
      delayedOsCount,
      delayedOsPct,
      avgDelayDays,
    };
  }, [activeRecords]);

  // 2. Monthly bars
  const monthlyStats = useMemo(() => {
    const base = applyFilters(sourceRecords, filters, 'monthIdx');
    const items = monthSlots.map((mIdx) => {
      const subset = base.filter((r) => r.monthIdx === mIdx);
      return {
        monthIdx: mIdx,
        label: MONTH_ABBR[mIdx] || 'Mês',
        osCount: subset.length,
        cost: subset.reduce((s, r) => s + r.cost, 0),
      };
    });
    const maxOs = Math.max(...items.map((x) => x.osCount), 1);
    const maxCost = Math.max(...items.map((x) => x.cost), 1);
    return { items, maxOs, maxCost };
  }, [sourceRecords, filters, monthSlots]);

  // 3. Execution donut
  const executionStats = useMemo(() => {
    const base = applyFilters(sourceRecords, filters, 'execution');
    const externalOs = base.filter((r) => r.execution === 'Externa').length;
    const internalOs = base.filter((r) => r.execution === 'Interna').length;
    const total = externalOs + internalOs;
    const safeTotal = Math.max(total, 1);
    const internalPct = total > 0 ? Math.round((internalOs / safeTotal) * 100) : 0;
    const externalPct = total > 0 ? 100 - internalPct : 0;
    const internalAngle = total > 0 ? (internalOs / safeTotal) * 360 : 0;
    const centerCount = filters.execution !== null ? activeRecords.length : total;
    return {
      externalOs,
      internalOs,
      total,
      centerCount,
      internalPct,
      externalPct,
      internalAngle,
    };
  }, [sourceRecords, filters, activeRecords.length]);

  // 4. Top 6 Suppliers
  const supplierStats = useMemo(() => {
    const base = applyFilters(sourceRecords, filters, 'supplier');
    const map = new Map<string, number>();
    base.forEach((r) => {
      if (r.cost > 0 || filters.monthIdx !== null || filters.execution !== null) {
        map.set(r.supplier, (map.get(r.supplier) || 0) + r.cost);
      }
    });
    const items = Array.from(map.entries())
      .map(([name, cost]) => ({ name, cost }))
      .filter((x) => x.cost > 0)
      .sort((a, b) => b.cost - a.cost)
      .slice(0, 6);
    const maxCost = Math.max(...items.map((i) => i.cost), 1);
    return { items, maxCost };
  }, [sourceRecords, filters]);

  // 5. Top 6 Vehicles
  const vehicleStats = useMemo(() => {
    const base = applyFilters(sourceRecords, filters, 'vehicle');
    const map = new Map<string, number>();
    base.forEach((r) => {
      if (r.cost > 0) {
        map.set(r.plate, (map.get(r.plate) || 0) + r.cost);
      }
    });
    const items = Array.from(map.entries())
      .map(([name, cost]) => ({ name, cost }))
      .sort((a, b) => b.cost - a.cost)
      .slice(0, 6);
    const maxCost = Math.max(...items.map((i) => i.cost), 1);
    return { items, maxCost };
  }, [sourceRecords, filters]);

  // 6. Business Units
  const businessUnitStats = useMemo(() => {
    const base = applyFilters(sourceRecords, filters, 'businessUnit');
    const order: BusinessUnitKind[] = ['Entrega', 'Puxada', 'Vendas', 'Armazém'];
    const items = order.map((name) => ({
      name,
      count: base.filter((r) => r.businessUnit === name).length,
    }));
    const maxCount = Math.max(...items.map((i) => i.count), 1);
    return { items, maxCount };
  }, [sourceRecords, filters]);

  // 7. Priority profile
  const priorityStats = useMemo(() => {
    const base = applyFilters(sourceRecords, filters, 'priority');
    const normal = base.filter((r) => r.priority === 'Normal').length;
    const alta = base.filter((r) => r.priority === 'Alta').length;
    const urgente = base.filter((r) => r.priority === 'Urgente').length;
    const total = Math.max(normal + alta + urgente, 1);
    const normalPct = (normal / total) * 100;
    const altaPct = (alta / total) * 100;
    const urgentePct = Math.max(0, 100 - normalPct - altaPct);
    return { normal, alta, urgente, total: normal + alta + urgente, normalPct, altaPct, urgentePct };
  }, [sourceRecords, filters]);

  // 8. Purpose (Finalidade da OS)
  const purposeStats = useMemo(() => {
    const base = applyFilters(sourceRecords, filters, 'purpose');
    const map = new Map<string, { count: number; cost: number }>();
    base.forEach((r) => {
      const prev = map.get(r.purpose) ?? { count: 0, cost: 0 };
      prev.count += 1;
      prev.cost += r.cost;
      map.set(r.purpose, prev);
    });
    const totalOs = base.length;
    const items = Array.from(map.entries())
      .map(([name, val]) => ({
        name,
        count: val.count,
        cost: val.cost,
        pct: totalOs > 0 ? Math.round((val.count / totalOs) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count || b.cost - a.cost);
    const maxCount = Math.max(...items.map((i) => i.count), 1);
    return { items, maxCount, totalOs };
  }, [sourceRecords, filters]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (readOnly) {
      e.target.value = '';
      onReadOnlyBlocked?.();
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    setImportError(null);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      if (!firstSheet) {
        throw new Error('Planilha vazia.');
      }

      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, {
        defval: '',
      });

      if (rawRows.length === 0) {
        throw new Error('Nenhum registro encontrado na planilha.');
      }

      const parsedOs = parseSpreadsheetToOsRecords(rawRows);
      setImportedRecords(parsedOs);
      setImportedFileName(file.name);
      setFilters(EMPTY_FILTERS);
    } catch (err) {
      setImportError(
        err instanceof Error
          ? err.message
          : 'Não foi possível ler a planilha. Verifique o formato (.xlsx, .xls ou .csv).'
      );
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  const toggleMonth = (mIdx: number) =>
    setFilters((prev) => ({
      ...prev,
      monthIdx: prev.monthIdx === mIdx ? null : mIdx,
    }));

  const toggleExecution = (exec: ExecutionKind) =>
    setFilters((prev) => ({
      ...prev,
      execution: prev.execution === exec ? null : exec,
    }));

  const toggleSupplier = (name: string) =>
    setFilters((prev) => ({
      ...prev,
      supplier: prev.supplier === name ? null : name,
    }));

  const toggleVehicle = (plate: string) =>
    setFilters((prev) => ({
      ...prev,
      vehicle: prev.vehicle === plate ? null : plate,
    }));

  const toggleBusinessUnit = (unit: BusinessUnitKind) =>
    setFilters((prev) => ({
      ...prev,
      businessUnit: prev.businessUnit === unit ? null : unit,
    }));

  const togglePriority = (prio: PriorityKind) =>
    setFilters((prev) => ({
      ...prev,
      priority: prev.priority === prio ? null : prio,
    }));

  const togglePurpose = (purpose: string) =>
    setFilters((prev) => ({
      ...prev,
      purpose: prev.purpose === purpose ? null : purpose,
    }));

  const internalMidPos = polarToCartesian(110, 110, 68, executionStats.internalAngle / 2);
  const externalMidPos = polarToCartesian(
    110,
    110,
    68,
    executionStats.internalAngle + (360 - executionStats.internalAngle) / 2
  );

  const subtitle = importedFileName
    ? `Distribuidora de Bebidas Pau Brasil Brejo · ${importedFileName}`
    : filters.monthIdx !== null
      ? `Distribuidora de Bebidas Pau Brasil Brejo · ${MONTH_FULL[filters.monthIdx]} de 2026`
      : 'Distribuidora de Bebidas Pau Brasil Brejo · Janeiro a Agosto de 2026';

  const sourceNote = importedFileName
    ? `Fonte: ${importedFileName} · OS e serviços deduplicados; custo = soma de "Valor Total" dos serviços.`
    : 'Fonte: Manutenção_corretiva_Janeiro_a_Agosto.xlsx · OS e serviços deduplicados; custo = soma de "Valor Total" dos serviços (ago/26 sem despesas lançadas).';

  const filteredModalRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeRecords;
    return activeRecords.filter(
      (r) =>
        r.osNumber.toLowerCase().includes(q) ||
        r.plate.toLowerCase().includes(q) ||
        r.supplier.toLowerCase().includes(q) ||
        r.purpose.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q)
    );
  }, [activeRecords, searchQuery]);

  return (
    <div className="space-y-4 pb-4">
      {/* Platform Header Card */}
      <section className="bg-white rounded-2xl border border-slate-200/90 px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#06295A]">
              2.1.2.3 — Manutenção Corretiva da Frota
            </h2>
            <p className="text-xs text-black mt-0.5">
              {subtitle} · Clique em qualquer gráfico ou cartão para filtrar dinamicamente
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => setFilters(EMPTY_FILTERS)}
                className="h-9 px-3 rounded-xl border border-blue-200 bg-blue-50 text-[#0B3C7D] hover:bg-blue-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FilterX className="w-3.5 h-3.5" />
                <span>Limpar</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowTableModal(true)}
              className="h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#06295A] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#1565D8]" />
              <span>Ver OS ({activeRecords.length})</span>
            </button>

            {importedRecords && (
              <button
                type="button"
                onClick={() => {
                  setImportedRecords(null);
                  setImportedFileName(null);
                  setImportError(null);
                  setFilters(EMPTY_FILTERS);
                }}
                className="h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#1565D8]" />
                <span>Jan–Ago/2026</span>
              </button>
            )}

            {!readOnly && (
              <label className="h-9 px-4 rounded-xl bg-[#0B3C7D] hover:bg-[#06295A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5" />
                <span>{importing ? 'Importando...' : 'Importar Planilha (.xlsx)'}</span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            )}
          </div>
        </div>

        {/* Active Cross-Filter Chips */}
        {hasActiveFilters && (
          <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-slate-500">
              Filtros ativos ({activeRecords.length} de {sourceRecords.length} OS):
            </span>

            {filters.monthIdx !== null && (
              <button
                type="button"
                onClick={() => setFilters((p) => ({ ...p, monthIdx: null }))}
                className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 font-semibold text-[#06295A] hover:bg-blue-100 cursor-pointer"
              >
                Mês: {MONTH_FULL[filters.monthIdx]} ×
              </button>
            )}

            {filters.execution !== null && (
              <button
                type="button"
                onClick={() => setFilters((p) => ({ ...p, execution: null }))}
                className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 font-semibold text-[#06295A] hover:bg-blue-100 cursor-pointer"
              >
                Execução: {filters.execution} ×
              </button>
            )}

            {filters.supplier !== null && (
              <button
                type="button"
                onClick={() => setFilters((p) => ({ ...p, supplier: null }))}
                className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 font-semibold text-[#06295A] hover:bg-blue-100 cursor-pointer"
              >
                Fornecedor: {filters.supplier} ×
              </button>
            )}

            {filters.vehicle !== null && (
              <button
                type="button"
                onClick={() => setFilters((p) => ({ ...p, vehicle: null }))}
                className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 font-semibold text-[#06295A] hover:bg-blue-100 cursor-pointer"
              >
                Veículo: {filters.vehicle} ×
              </button>
            )}

            {filters.businessUnit !== null && (
              <button
                type="button"
                onClick={() => setFilters((p) => ({ ...p, businessUnit: null }))}
                className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 font-semibold text-[#06295A] hover:bg-blue-100 cursor-pointer"
              >
                Unidade: {filters.businessUnit} ×
              </button>
            )}

            {filters.priority !== null && (
              <button
                type="button"
                onClick={() => setFilters((p) => ({ ...p, priority: null }))}
                className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 font-semibold text-[#06295A] hover:bg-blue-100 cursor-pointer"
              >
                Prioridade: {filters.priority} ×
              </button>
            )}

            {filters.purpose !== null && (
              <button
                type="button"
                onClick={() => setFilters((p) => ({ ...p, purpose: null }))}
                className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 font-semibold text-[#06295A] hover:bg-blue-100 cursor-pointer"
              >
                Finalidade: {filters.purpose} ×
              </button>
            )}

            {filters.onlyDelayed && (
              <button
                type="button"
                onClick={() => setFilters((p) => ({ ...p, onlyDelayed: false }))}
                className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 font-semibold text-[#06295A] hover:bg-blue-100 cursor-pointer"
              >
                Apenas OS com atraso ×
              </button>
            )}
          </div>
        )}

        {importError && (
          <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-2.5 text-xs font-semibold text-[#06295A] flex items-center justify-between gap-2">
            <span>{importError}</span>
            <button
              type="button"
              onClick={() => setImportError(null)}
              className="text-[#1565D8] hover:text-[#06295A] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </section>

      {/* 6 Executive KPIs — Corporate Blue Gradient Cards */}
      <section
        aria-label="Indicadores principais de manutenção corretiva"
        className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3"
      >
        <div className="rounded-2xl bg-gradient-to-br from-[#072B5E] via-[#0B3C7D] to-[#1565D8] text-white border border-[#1B4A94]/60 p-4 shadow-[0_6px_20px_rgba(11,60,125,0.22)] flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-100 truncate">
              Ordens de serviço
            </span>
            <div className="w-7 h-7 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center text-sky-200 shrink-0">
              <Wrench className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="font-display text-2xl font-black text-white font-mono-tabular leading-none">
            {kpi.totalOs.toLocaleString('pt-BR')}
          </div>
          <div className="text-[11px] font-medium text-blue-100/80">
            de {sourceRecords.length} OS no período
          </div>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-[#072B5E] via-[#0B3C7D] to-[#1565D8] text-white border border-[#1B4A94]/60 p-4 shadow-[0_6px_20px_rgba(11,60,125,0.22)] flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-100 truncate">
              Serviços executados
            </span>
            <div className="w-7 h-7 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center text-sky-200 shrink-0">
              <Layers className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="font-display text-2xl font-black text-white font-mono-tabular leading-none">
            {kpi.executedServices.toLocaleString('pt-BR')}
          </div>
          <div className="text-[11px] font-medium text-blue-100/80">
            itens deduplicados
          </div>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-[#072B5E] via-[#0B3C7D] to-[#1565D8] text-white border border-[#1B4A94]/60 p-4 shadow-[0_6px_20px_rgba(11,60,125,0.22)] flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-100 truncate">
              Custo total
            </span>
            <div className="w-7 h-7 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center text-sky-200 shrink-0">
              <DollarSign className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="font-display text-xl sm:text-[1.28rem] font-black text-white font-mono-tabular leading-none whitespace-nowrap">
            {formatCurrencyFull(kpi.totalCost)}
          </div>
          <div className="text-[11px] font-medium text-blue-100/80">
            soma de Valor Total
          </div>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-[#072B5E] via-[#0B3C7D] to-[#1565D8] text-white border border-[#1B4A94]/60 p-4 shadow-[0_6px_20px_rgba(11,60,125,0.22)] flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-100 truncate">
              Veículos atendidos
            </span>
            <div className="w-7 h-7 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center text-sky-200 shrink-0">
              <Truck className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="font-display text-2xl font-black text-white font-mono-tabular leading-none">
            {kpi.vehiclesCount.toLocaleString('pt-BR')}
          </div>
          <div className="text-[11px] font-medium text-blue-100/80">
            placas distintas
          </div>
        </div>

        <button
          type="button"
          onClick={() => setFilters((p) => ({ ...p, onlyDelayed: !p.onlyDelayed }))}
          title="Clique para filtrar apenas OS com atraso"
          className={`rounded-2xl bg-gradient-to-br from-[#072B5E] via-[#0B3C7D] to-[#1565D8] text-white text-left border p-4 shadow-[0_6px_20px_rgba(11,60,125,0.22)] hover:brightness-110 transition-all cursor-pointer flex flex-col justify-between gap-2 ${
            filters.onlyDelayed
              ? 'border-[#38BDF8] ring-2 ring-[#38BDF8] brightness-110'
              : 'border-[#1B4A94]/60'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5 w-full">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-100 truncate">
              OS com atraso
            </span>
            <div className="w-7 h-7 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center text-sky-200 shrink-0">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="font-display text-2xl font-black text-white font-mono-tabular leading-none whitespace-nowrap">
            {kpi.delayedOsCount}{' '}
            <span className="text-sm font-bold text-sky-200">({kpi.delayedOsPct}%)</span>
          </div>
          <div className="text-[11px] font-medium text-blue-100/80">
            {filters.onlyDelayed ? 'Filtro ativo (clique p/ sair)' : 'Clique para filtrar'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilters((p) => ({ ...p, onlyDelayed: !p.onlyDelayed }))}
          title="Clique para filtrar apenas OS com atraso"
          className={`rounded-2xl bg-gradient-to-br from-[#072B5E] via-[#0B3C7D] to-[#1565D8] text-white text-left border p-4 shadow-[0_6px_20px_rgba(11,60,125,0.22)] hover:brightness-110 transition-all cursor-pointer flex flex-col justify-between gap-2 ${
            filters.onlyDelayed
              ? 'border-[#38BDF8] ring-2 ring-[#38BDF8] brightness-110'
              : 'border-[#1B4A94]/60'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5 w-full">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-100 truncate">
              Atraso médio
            </span>
            <div className="w-7 h-7 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center text-sky-200 shrink-0">
              <Timer className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="font-display text-2xl font-black text-white font-mono-tabular leading-none whitespace-nowrap">
            {kpi.avgDelayDays} dias
          </div>
          <div className="text-[11px] font-medium text-blue-100/80">
            entre OS atrasadas
          </div>
        </button>
      </section>

      {/* Middle Row: 3 Interactive Blue Chart Cards */}
      <section
        aria-label="Evolução mensal e execução das ordens de serviço"
        className="grid grid-cols-1 lg:grid-cols-3 gap-4"
      >
        {/* Chart 1: OS abertas por mês */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[#06295A]">
                OS ABERTAS POR MÊS
              </h3>
              {filters.monthIdx !== null && (
                <span className="text-[11px] font-bold text-[#1565D8]">
                  {MONTH_FULL[filters.monthIdx]}
                </span>
              )}
            </div>
            <span className="text-[11px] font-medium text-slate-500">
              Clique na barra para filtrar o mês
            </span>
          </div>

          <div className="mt-4 flex-1 flex items-end justify-between gap-2 h-52 pt-7 px-1">
            {monthlyStats.items.map((item) => {
              const isSelected = filters.monthIdx === item.monthIdx;
              const isDimmed = filters.monthIdx !== null && !isSelected;
              const barHeightPx =
                item.osCount > 0
                  ? Math.max(10, Math.round((item.osCount / monthlyStats.maxOs) * 140))
                  : 0;
              return (
                <button
                  key={item.monthIdx}
                  type="button"
                  onClick={() => toggleMonth(item.monthIdx)}
                  title={`Filtrar ${MONTH_FULL[item.monthIdx]}: ${item.osCount} OS`}
                  className={`flex-1 flex flex-col items-center justify-end h-full min-w-0 group cursor-pointer transition-opacity duration-150 focus-visible:outline-none ${
                    isDimmed ? 'opacity-30 hover:opacity-80' : 'opacity-100'
                  }`}
                >
                  {item.osCount > 0 && (
                    <span className="font-mono-tabular text-[11px] font-bold text-[#06295A] mb-1 leading-none">
                      {item.osCount}
                    </span>
                  )}
                  <div
                    className={`w-full max-w-[30px] rounded-t-lg transition-all duration-150 ${
                      isSelected
                        ? 'ring-2 ring-blue-300 ring-offset-1'
                        : 'group-hover:brightness-110'
                    }`}
                    style={{
                      height: `${barHeightPx}px`,
                      background: 'linear-gradient(180deg, #1565D8 0%, #06295A 100%)',
                    }}
                  />
                  <span
                    className={`text-[11px] font-semibold mt-2 leading-none px-1.5 py-0.5 rounded ${
                      isSelected
                        ? 'bg-[#0B3C7D] text-white'
                        : 'text-slate-500 group-hover:text-[#06295A]'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Chart 2: Custo por mês de emissão (R$) */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[#06295A]">
                CUSTO POR MÊS DE EMISSÃO (R$)
              </h3>
              {filters.monthIdx !== null && (
                <span className="text-[11px] font-bold text-[#1565D8]">
                  {MONTH_FULL[filters.monthIdx]}
                </span>
              )}
            </div>
            <span className="text-[11px] font-medium text-slate-500">
              Soma de Valor Total · Clique na barra para filtrar
            </span>
          </div>

          <div className="mt-4 flex-1 flex items-end justify-between gap-2 h-52 pt-7 px-1">
            {monthlyStats.items.map((item) => {
              const isSelected = filters.monthIdx === item.monthIdx;
              const isDimmed = filters.monthIdx !== null && !isSelected;
              const barHeightPx =
                item.cost > 0
                  ? Math.max(6, Math.round((item.cost / monthlyStats.maxCost) * 140))
                  : 0;
              const labelText = formatCompactK(item.cost);
              return (
                <button
                  key={item.monthIdx}
                  type="button"
                  onClick={() => toggleMonth(item.monthIdx)}
                  title={`Filtrar ${MONTH_FULL[item.monthIdx]}: ${formatCurrencyFull(item.cost)}`}
                  className={`flex-1 flex flex-col items-center justify-end h-full min-w-0 group cursor-pointer transition-opacity duration-150 focus-visible:outline-none ${
                    isDimmed ? 'opacity-30 hover:opacity-80' : 'opacity-100'
                  }`}
                >
                  {labelText && (
                    <span className="font-mono-tabular text-[10.5px] font-bold text-[#06295A] mb-1 leading-none whitespace-nowrap">
                      {labelText}
                    </span>
                  )}
                  <div
                    className={`w-full max-w-[30px] rounded-t-lg transition-all duration-150 ${
                      isSelected
                        ? 'ring-2 ring-sky-300 ring-offset-1'
                        : 'group-hover:brightness-110'
                    }`}
                    style={{
                      height: `${barHeightPx}px`,
                      background: 'linear-gradient(180deg, #60A5FA 0%, #1565D8 100%)',
                    }}
                  />
                  <span
                    className={`text-[11px] font-semibold mt-2 leading-none px-1.5 py-0.5 rounded ${
                      isSelected
                        ? 'bg-[#1565D8] text-white'
                        : 'text-slate-500 group-hover:text-[#06295A]'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Chart 3: Execução das OS (All-Blue Donut) */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-[#06295A]">
                EXECUÇÃO DAS OS
              </h3>
              <span className="text-[11px] font-medium text-slate-500">
                Clique em Externa ou Interna para filtrar
              </span>
            </div>
            {filters.execution !== null && (
              <span className="text-[11px] font-bold text-[#1565D8]">
                {filters.execution}
              </span>
            )}
          </div>

          <div className="flex-1 flex flex-col items-center justify-center pt-2">
            <div className="w-44 h-44 sm:w-48 sm:h-48">
              <svg viewBox="0 0 220 220" className="w-full h-full">
                {executionStats.total === 0 ? (
                  <circle
                    cx="110"
                    cy="110"
                    r="68"
                    fill="none"
                    stroke="#E2E8F0"
                    strokeWidth="34"
                  />
                ) : (
                  <>
                    {executionStats.internalAngle > 0 && (
                      <path
                        d={describeDonutArc(
                          110,
                          110,
                          filters.execution === 'Interna' ? 89 : 86,
                          51,
                          0,
                          executionStats.internalAngle
                        )}
                        fill="#3B82F6"
                        stroke="#FFFFFF"
                        strokeWidth="2.5"
                        opacity={
                          filters.execution === null || filters.execution === 'Interna'
                            ? 1
                            : 0.28
                        }
                        className="cursor-pointer transition-all duration-150 hover:brightness-110"
                        onClick={() => toggleExecution('Interna')}
                      >
                        <title>{`Interna: ${executionStats.internalOs} OS (${executionStats.internalPct}%)`}</title>
                      </path>
                    )}

                    {360 - executionStats.internalAngle > 0 && (
                      <path
                        d={describeDonutArc(
                          110,
                          110,
                          filters.execution === 'Externa' ? 89 : 86,
                          51,
                          executionStats.internalAngle,
                          360
                        )}
                        fill="#0B3C7D"
                        stroke="#FFFFFF"
                        strokeWidth="2.5"
                        opacity={
                          filters.execution === null || filters.execution === 'Externa'
                            ? 1
                            : 0.28
                        }
                        className="cursor-pointer transition-all duration-150 hover:brightness-110"
                        onClick={() => toggleExecution('Externa')}
                      >
                        <title>{`Externa: ${executionStats.externalOs} OS (${executionStats.externalPct}%)`}</title>
                      </path>
                    )}

                    {executionStats.internalPct >= 8 && (
                      <text
                        x={internalMidPos.x}
                        y={internalMidPos.y}
                        textAnchor="middle"
                        dominantBaseline="central"
                        className="fill-white text-[13px] font-bold font-mono-tabular pointer-events-none"
                        opacity={
                          filters.execution === null || filters.execution === 'Interna'
                            ? 1
                            : 0.35
                        }
                      >
                        {executionStats.internalPct}%
                      </text>
                    )}

                    {executionStats.externalPct >= 8 && (
                      <text
                        x={externalMidPos.x}
                        y={externalMidPos.y}
                        textAnchor="middle"
                        dominantBaseline="central"
                        className="fill-white text-[13px] font-bold font-mono-tabular pointer-events-none"
                        opacity={
                          filters.execution === null || filters.execution === 'Externa'
                            ? 1
                            : 0.35
                        }
                      >
                        {executionStats.externalPct}%
                      </text>
                    )}
                  </>
                )}

                <text
                  x="110"
                  y="104"
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="fill-[#06295A] text-[22px] font-extrabold font-mono-tabular"
                >
                  {executionStats.centerCount}
                </text>
                <text
                  x="110"
                  y="124"
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="fill-[#64748B] text-[12px] font-medium"
                >
                  OS
                </text>
              </svg>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-center gap-3 text-xs font-semibold text-slate-700">
              <button
                type="button"
                onClick={() => toggleExecution('Externa')}
                className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                  filters.execution === 'Externa'
                    ? 'bg-blue-50 text-[#06295A] font-bold ring-1 ring-blue-300'
                    : filters.execution === 'Interna'
                      ? 'opacity-45 hover:opacity-100'
                      : 'hover:bg-slate-100'
                }`}
              >
                <span className="w-3.5 h-2 rounded-[2px] bg-[#0B3C7D] inline-block" />
                <span>Externa ({executionStats.externalOs})</span>
              </button>

              <button
                type="button"
                onClick={() => toggleExecution('Interna')}
                className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                  filters.execution === 'Interna'
                    ? 'bg-blue-50 text-[#1565D8] font-bold ring-1 ring-blue-300'
                    : filters.execution === 'Externa'
                      ? 'opacity-45 hover:opacity-100'
                      : 'hover:bg-slate-100'
                }`}
              >
                <span className="w-3.5 h-2 rounded-[2px] bg-[#3B82F6] inline-block" />
                <span>Interna ({executionStats.internalOs})</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Row: Top Suppliers, Top Vehicles & Order Profile (All Blue & Interactive) */}
      <section
        aria-label="Ranking de custos e perfil das ordens de serviço"
        className="grid grid-cols-1 lg:grid-cols-3 gap-4"
      >
        {/* Card 1: Top 6 fornecedores por custo */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col">
          <div className="mb-3">
            <h3 className="font-display text-sm font-bold text-[#06295A]">
              TOP 6 FORNECEDORES POR CUSTO
            </h3>
            <span className="text-[11px] font-medium text-slate-500">
              Clique em um fornecedor para filtrar
            </span>
          </div>

          {supplierStats.items.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-400 py-8">
              Sem despesas lançadas para o filtro selecionado
            </div>
          ) : (
            <div className="space-y-2.5 flex-1 flex flex-col justify-center">
              {supplierStats.items.map((sup) => {
                const isSelected = filters.supplier === sup.name;
                const isDimmed = filters.supplier !== null && !isSelected;
                const widthPct = Math.max(
                  6,
                  Math.round((sup.cost / supplierStats.maxCost) * 68)
                );
                return (
                  <button
                    key={sup.name}
                    type="button"
                    onClick={() => toggleSupplier(sup.name)}
                    title={`Filtrar fornecedor ${sup.name}: ${formatCurrencyFull(sup.cost)}`}
                    className={`w-full flex items-center gap-2.5 px-1.5 py-1 rounded-lg transition-all cursor-pointer text-left ${
                      isSelected
                        ? 'bg-blue-50/90 ring-1 ring-blue-300'
                        : isDimmed
                          ? 'opacity-30 hover:opacity-80'
                          : 'hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className="w-28 sm:w-32 text-right text-xs text-slate-600 font-medium truncate shrink-0"
                      title={sup.name}
                    >
                      {sup.name}
                    </span>
                    <div className="flex-1 flex items-center gap-2 min-w-0">
                      <div
                        className="h-5 rounded-r-md transition-all duration-150"
                        style={{
                          width: `${widthPct}%`,
                          background: 'linear-gradient(90deg, #0B3C7D 0%, #1565D8 100%)',
                        }}
                      />
                      <span className="font-mono-tabular text-xs font-bold text-[#06295A] whitespace-nowrap shrink-0">
                        {formatCurrencyRounded(sup.cost)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Card 2: Top 6 veículos por custo */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col">
          <div className="mb-3">
            <h3 className="font-display text-sm font-bold text-[#06295A]">
              TOP 6 VEÍCULOS POR CUSTO
            </h3>
            <span className="text-[11px] font-medium text-slate-500">
              Clique em uma placa para filtrar
            </span>
          </div>

          {vehicleStats.items.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-400 py-8">
              Sem despesas lançadas para o filtro selecionado
            </div>
          ) : (
            <div className="space-y-2.5 flex-1 flex flex-col justify-center">
              {vehicleStats.items.map((veh) => {
                const isSelected = filters.vehicle === veh.name;
                const isDimmed = filters.vehicle !== null && !isSelected;
                const widthPct = Math.max(
                  6,
                  Math.round((veh.cost / vehicleStats.maxCost) * 68)
                );
                return (
                  <button
                    key={veh.name}
                    type="button"
                    onClick={() => toggleVehicle(veh.name)}
                    title={`Filtrar veículo ${veh.name}: ${formatCurrencyFull(veh.cost)}`}
                    className={`w-full flex items-center gap-2.5 px-1.5 py-1 rounded-lg transition-all cursor-pointer text-left ${
                      isSelected
                        ? 'bg-blue-50/90 ring-1 ring-blue-300'
                        : isDimmed
                          ? 'opacity-30 hover:opacity-80'
                          : 'hover:bg-slate-50'
                    }`}
                  >
                    <span className="w-20 sm:w-24 text-right font-mono-tabular text-xs text-slate-700 font-semibold shrink-0">
                      {veh.name}
                    </span>
                    <div className="flex-1 flex items-center gap-2 min-w-0">
                      <div
                        className="h-5 rounded-r-md transition-all duration-150"
                        style={{
                          width: `${widthPct}%`,
                          background: 'linear-gradient(90deg, #1565D8 0%, #60A5FA 100%)',
                        }}
                      />
                      <span className="font-mono-tabular text-xs font-bold text-[#06295A] whitespace-nowrap shrink-0">
                        {formatCurrencyRounded(veh.cost)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Card 3: Perfil das ordens */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col justify-between">
          <div>
            <h3 className="font-display text-sm font-bold text-[#06295A]">
              PERFIL DAS ORDENS
            </h3>
            <div className="text-[11px] font-medium text-slate-500 mt-0.5 mb-2.5">
              Por unidade de negócio (OS) · Clique para filtrar
            </div>

            <div className="space-y-2">
              {businessUnitStats.items.map((bu) => {
                const isSelected = filters.businessUnit === bu.name;
                const isDimmed = filters.businessUnit !== null && !isSelected;
                const widthPct =
                  bu.count > 0
                    ? Math.max(3, Math.round((bu.count / businessUnitStats.maxCount) * 82))
                    : 0;
                return (
                  <button
                    key={bu.name}
                    type="button"
                    onClick={() => toggleBusinessUnit(bu.name)}
                    title={`Filtrar ${bu.name}: ${bu.count} OS`}
                    className={`w-full flex items-center gap-2.5 px-1.5 py-1 rounded-lg transition-all cursor-pointer text-left ${
                      isSelected
                        ? 'bg-blue-50/90 ring-1 ring-blue-300'
                        : isDimmed
                          ? 'opacity-30 hover:opacity-80'
                          : 'hover:bg-slate-50'
                    }`}
                  >
                    <span className="w-16 text-right text-xs text-slate-600 font-medium shrink-0">
                      {bu.name}
                    </span>
                    <div className="flex-1 flex items-center gap-2 min-w-0">
                      <div
                        className="h-4 rounded-r-md transition-all duration-150"
                        style={{
                          width: `${widthPct}%`,
                          background: 'linear-gradient(90deg, #0B3C7D 0%, #3B82F6 100%)',
                        }}
                      />
                      <span className="font-mono-tabular text-xs font-bold text-[#06295A] whitespace-nowrap shrink-0">
                        {bu.count}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5">
            <div className="text-[11px] font-medium text-slate-500 mb-2">
              Por prioridade (OS) · Clique para filtrar
            </div>

            <div className="w-full h-12 rounded-lg overflow-hidden flex bg-slate-100">
              {priorityStats.normal > 0 && (
                <button
                  type="button"
                  onClick={() => togglePriority('Normal')}
                  className={`bg-[#06295A] flex flex-col items-center justify-center text-white leading-tight px-1 overflow-hidden transition-opacity cursor-pointer ${
                    filters.priority !== null && filters.priority !== 'Normal'
                      ? 'opacity-30 hover:opacity-80'
                      : 'hover:brightness-110'
                  }`}
                  style={{ width: `${priorityStats.normalPct}%` }}
                  title={`Filtrar Normal: ${priorityStats.normal} OS`}
                >
                  {priorityStats.normalPct >= 14 && (
                    <>
                      <span className="text-[11px] font-bold">Normal</span>
                      <span className="font-mono-tabular text-[11px] font-bold">
                        {priorityStats.normal}
                      </span>
                    </>
                  )}
                </button>
              )}

              {priorityStats.alta > 0 && (
                <button
                  type="button"
                  onClick={() => togglePriority('Alta')}
                  className={`bg-[#1565D8] flex flex-col items-center justify-center text-white leading-tight px-1 overflow-hidden transition-opacity cursor-pointer ${
                    filters.priority !== null && filters.priority !== 'Alta'
                      ? 'opacity-30 hover:opacity-80'
                      : 'hover:brightness-110'
                  }`}
                  style={{ width: `${priorityStats.altaPct}%` }}
                  title={`Filtrar Alta: ${priorityStats.alta} OS`}
                >
                  {priorityStats.altaPct >= 14 && (
                    <>
                      <span className="text-[11px] font-bold">Alta</span>
                      <span className="font-mono-tabular text-[11px] font-bold">
                        {priorityStats.alta}
                      </span>
                    </>
                  )}
                </button>
              )}

              {priorityStats.urgente > 0 && (
                <button
                  type="button"
                  onClick={() => togglePriority('Urgente')}
                  className={`bg-[#60A5FA] transition-opacity cursor-pointer ${
                    filters.priority !== null && filters.priority !== 'Urgente'
                      ? 'opacity-30 hover:opacity-80'
                      : 'hover:brightness-105'
                  }`}
                  style={{ width: `${priorityStats.urgentePct}%` }}
                  title={`Filtrar Urgente: ${priorityStats.urgente} OS`}
                />
              )}
            </div>

            <div className="mt-2 flex items-center justify-end">
              <button
                type="button"
                onClick={() => togglePriority('Urgente')}
                className={`font-mono-tabular text-xs font-bold px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                  filters.priority === 'Urgente'
                    ? 'bg-blue-100 text-[#06295A] ring-1 ring-blue-300'
                    : 'text-[#1565D8] hover:bg-blue-50'
                }`}
              >
                Urgente: {priorityStats.urgente}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Final Interactive Card: Finalidade da OS */}
      <section aria-label="Finalidade das ordens de serviço">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
            <div>
              <h3 className="font-display text-sm font-bold text-[#06295A]">
                FINALIDADE DA OS
              </h3>
              <span className="text-[11px] font-medium text-slate-500">
                Para qual finalidade / sistema a ordem de serviço foi aberta · Clique em uma finalidade para filtrar
              </span>
            </div>

            <div className="flex items-center gap-2">
              {filters.purpose !== null && (
                <button
                  type="button"
                  onClick={() => setFilters((p) => ({ ...p, purpose: null }))}
                  className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-[11px] font-bold text-[#0B3C7D] hover:bg-blue-100 cursor-pointer"
                >
                  {filters.purpose} ×
                </button>
              )}
              <span className="text-[11px] font-semibold text-[#0B3C7D] bg-[#EEF4FC] px-2.5 py-1 rounded-lg font-mono-tabular">
                {purposeStats.items.length} finalidades · {purposeStats.totalOs} OS
              </span>
            </div>
          </div>

          {purposeStats.items.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Nenhuma finalidade registrada para o filtro selecionado
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2.5">
              {purposeStats.items.map((item) => {
                const isSelected = filters.purpose === item.name;
                const isDimmed = filters.purpose !== null && !isSelected;
                const widthPct = Math.max(
                  4,
                  Math.round((item.count / purposeStats.maxCount) * 100)
                );
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => togglePurpose(item.name)}
                    title={`Filtrar finalidade ${item.name}: ${item.count} OS (${item.pct}%) · ${formatCurrencyFull(item.cost)}`}
                    className={`w-full flex flex-col gap-1.5 px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-blue-50/90 border-blue-300 ring-1 ring-blue-300'
                        : isDimmed
                          ? 'border-slate-100 opacity-35 hover:opacity-85 hover:border-slate-200'
                          : 'border-slate-100 hover:bg-slate-50/90 hover:border-blue-200/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="text-xs font-bold text-[#06295A] truncate">
                        {item.name}
                      </span>
                      <div className="flex items-center gap-2 shrink-0 font-mono-tabular">
                        <span className="text-xs font-bold text-[#0B3C7D]">
                          {item.count} OS ({item.pct}%)
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500">
                          · {formatCurrencyRounded(item.cost)}
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-200"
                        style={{
                          width: `${widthPct}%`,
                          background: 'linear-gradient(90deg, #072B5E 0%, #1565D8 100%)',
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Source Footer */}
      <footer className="text-[11px] text-slate-500 px-1">
        {sourceNote}
      </footer>

      {/* OS Breakdown Modal */}
      {showTableModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-6xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-gradient-to-r from-[#072B5E] via-[#0B3C7D] to-[#1256BA] text-white flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold">
                  Ordens de Serviço Filtradas ({filteredModalRecords.length})
                </h3>
                <p className="text-xs text-blue-100/90">
                  {importedFileName || 'Janeiro a Agosto de 2026'}
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="relative w-60 sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar OS, placa, finalidade, fornecedor..."
                    className="w-full h-9 pl-9 pr-3 rounded-lg bg-white text-xs text-[#06295A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowTableModal(false)}
                  aria-label="Fechar tabela"
                  className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto">
              <table className="w-full text-left text-xs whitespace-nowrap border-collapse">
                <thead className="bg-[#EEF4FC] text-[#06295A] sticky top-0 font-bold border-b border-blue-200/80">
                  <tr>
                    <th className="py-2.5 px-3">Nº OS</th>
                    <th className="py-2.5 px-3">Emissão</th>
                    <th className="py-2.5 px-3">Placa</th>
                    <th className="py-2.5 px-3">Execução</th>
                    <th className="py-2.5 px-3">Unidade</th>
                    <th className="py-2.5 px-3">Finalidade</th>
                    <th className="py-2.5 px-3">Fornecedor</th>
                    <th className="py-2.5 px-3 text-center">Serviços</th>
                    <th className="py-2.5 px-3 text-right">Valor Total</th>
                    <th className="py-2.5 px-3">Prioridade</th>
                    <th className="py-2.5 px-3 text-right">Atraso</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredModalRecords.slice(0, 500).map((r) => (
                    <tr key={r.id} className="hover:bg-blue-50/40">
                      <td className="py-2 px-3 font-bold text-[#06295A] font-mono-tabular">
                        {r.osNumber}
                      </td>
                      <td className="py-2 px-3 font-mono-tabular text-slate-600">{r.emissaoOs}</td>
                      <td className="py-2 px-3 font-mono-tabular font-semibold text-[#0B3C7D]">
                        {r.plate}
                      </td>
                      <td className="py-2 px-3 text-slate-700">{r.execution}</td>
                      <td className="py-2 px-3 text-slate-700">{r.businessUnit}</td>
                      <td className="py-2 px-3 font-semibold text-[#06295A]">{r.purpose}</td>
                      <td className="py-2 px-3 text-slate-700">{r.supplier}</td>
                      <td className="py-2 px-3 text-center font-mono-tabular">{r.servicesCount}</td>
                      <td className="py-2 px-3 text-right font-mono-tabular font-bold text-[#0B3C7D]">
                        {formatCurrencyFull(r.cost)}
                      </td>
                      <td className="py-2 px-3 text-slate-700">{r.priority}</td>
                      <td className="py-2 px-3 text-right font-mono-tabular text-slate-600">
                        {r.delayDays > 0 ? `${r.delayDays} d` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
