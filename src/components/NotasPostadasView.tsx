import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertTriangle,
  BellRing,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  NOTAS_POSTADAS_STORAGE_KEY,
  NOTAS_POSTADAS_UPDATED_EVENT,
  NotaPostadaRecord,
  TipoNotaGd,
  getLocalTodayDateKey,
  getVencimentoAlertInfo,
  summarizeNotasPostadasDue,
} from '../utils/notasPostadasAlert';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface ParsedGdFields {
  num?: string;
  emi?: string;
  val?: string;
  forn?: string;
  ven?: string;
}

interface LogItem {
  id: string;
  kind: 'ok' | 'warn';
  message: string;
}

interface NotasPostadasViewProps {
  records?: NotaPostadaRecord[];
  aliases?: Record<string, string>;
  onCreateRecord?: (record: NotaPostadaRecord) => void;
  onTogglePaidRecord?: (id: string) => void;
  onDeleteRecord?: (id: string) => void;
  onSaveAlias?: (fullName: string, alias: string) => void;
  readOnly?: boolean;
  onReadOnlyBlocked?: () => void;
}

type AlertFilterMode = 'todas' | 'urgentes' | 'proximas' | 'pagas';

const STORAGE_KEY = NOTAS_POSTADAS_STORAGE_KEY;
const ALIAS_PREFIX = 'alias3:';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function safeGetStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

function fmtVal(s: string): string {
  let n = String(s).replace(/[^\d,.]/g, '');
  if (n.includes(',')) n = n.replace(/\./g, '').replace(',', '.');
  const x = parseFloat(n);
  if (Number.isNaN(x)) return '';
  return x.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function brToIso(d: string): string {
  const m = d.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
}

function formatIsoToBr(iso: string): string {
  if (!iso || iso.length < 10) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

function shortName(n: string): string {
  const w = n
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((x) => x);
  const kw = /COMERCIO|DISTRIBUIDORA|INDUSTRIA|PECAS|AUTOMOTIV|MATERIAIS|SERVICOS|TRANSPORTES/;
  const corp = /^(LTDA|ME|EPP|EIRELI|SA|S)$/;
  let a = w[0] || '';
  let b = w[1] || '';
  if (!b && a.length > 12) {
    const i = a.search(kw);
    if (i > 0) {
      const kwMatch = a.slice(i).match(kw);
      b = kwMatch ? kwMatch[0] : '';
      a = a.slice(0, i);
    }
  }
  if (corp.test(b)) b = '';
  return (b ? `${a}_${b}` : a).slice(0, 28);
}

function sanitizeFornForGd(value: string): string {
  return value
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^A-Z0-9_]/g, '')
    .replace(/_+/g, '_');
}

async function pdfText(file: File): Promise<string> {
  const loadingTask = pdfjsLib.getDocument({ data: await file.arrayBuffer() });
  const pdf = await loadingTask.promise;
  let t = '';
  try {
    for (let i = 1; i <= Math.min(pdf.numPages, 3); i++) {
      const page = await pdf.getPage(i);
      const c = await page.getTextContent();
      t +=
        c.items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' ') + ' ';
    }
  } finally {
    void loadingTask.destroy();
  }
  return t.replace(/\s+/g, ' ');
}

function fatorToDate(f: string): string {
  const num = Number(f);
  if (!Number.isFinite(num) || num < 1000) return '';
  const d = new Date(Date.UTC(1997, 9, 7) + num * 864e5);
  const lim = Date.UTC(2025, 1, 22);
  while (d.getTime() < lim) d.setTime(d.getTime() + 9000 * 864e5);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

function parseNota(t: string): ParsedGdFields {
  const r: ParsedGdFields = {};
  let m: RegExpMatchArray | null;
  const ch = t.replace(/\s+/g, '').match(/\d{44}/);
  if (ch) {
    r.num = ch[0].slice(25, 34).replace(/^0+/, '');
    r.emi = `20${ch[0].slice(2, 4)}-${ch[0].slice(4, 6)}-01`;
  }
  if (!r.num) {
    m =
      t.match(/N[º°o]\.?\s*:?\s*([\d.]{3,13})/i) ||
      t.match(/N[ÚU]MERO\D{0,12}([\d.]{3,13})/i);
    if (m) r.num = m[1].replace(/\./g, '').replace(/^0+/, '');
  }
  m =
    t.match(/DATA (?:DA |DE )?EMISS[ÃA]O\D{0,25}(\d{2}\/\d{2}\/\d{4})/i) ||
    t.match(/(\d{2}\/\d{2}\/\d{4})/);
  if (m) r.emi = brToIso(m[1]);
  m = t.match(/VALOR TOTAL DA NOTA\D{0,15}([\d.]+,\d{2})/i);
  if (m) {
    r.val = m[1];
  } else {
    const v = (t.match(/\d{1,3}(?:\.\d{3})*,\d{2}/g) || []).sort(
      (a, b) =>
        parseFloat(b.replace(/\./g, '').replace(',', '.')) -
        parseFloat(a.replace(/\./g, '').replace(',', '.'))
    );
    if (v[0]) r.val = v[0];
  }
  m =
    t.match(/RECEBEMOS DE (.+?) OS PRODUTOS/i) ||
    t.match(/Raz[ãa]o Social[:\s]+(.+?)(?: CNPJ| Endere)/i);
  if (m) r.forn = m[1].trim();
  return r;
}

function parseXml(s: string): ParsedGdFields {
  const d = new DOMParser().parseFromString(s, 'text/xml');
  const g = (tag: string) => d.getElementsByTagName(tag)[0]?.textContent || '';
  const e = d.getElementsByTagName('emit')[0];
  const nome = e?.getElementsByTagName('xNome')[0]?.textContent || '';
  const dh = g('dhEmi') || g('dEmi');
  const vnf = g('vNF');
  return {
    num: g('nNF').replace(/^0+/, ''),
    emi: dh.slice(0, 10),
    val: vnf ? Number(vnf).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '',
    forn: nome,
  };
}

function parseBoleto(t: string): ParsedGdFields {
  const r: ParsedGdFields = {};
  let m = t.match(/Vencimento\D{0,30}(\d{2}\/\d{2}\/\d{4})/i);
  if (m) r.ven = brToIso(m[1]);
  m = t.match(/Data (?:do Documento|de Emiss[ãa]o)\D{0,20}(\d{2}\/\d{2}\/\d{4})/i);
  if (m) r.emi = brToIso(m[1]);
  m = t.match(/(?:N[uú]mero|N[º°o]\.?) ?(?:do )?Documento\D{0,10}([\d.]{3,13})/i);
  if (m) r.num = m[1].replace(/\./g, '').replace(/^0+/, '');
  m = t.match(
    /(\d{5}[.\s]?\d{5})\s+(\d{5}[.\s]?\d{6})\s+(\d{5}[.\s]?\d{6})\s+\d\s+(\d{14})/
  );
  if (m) {
    if (!r.ven) r.ven = fatorToDate(m[4].slice(0, 4));
    r.val = (parseInt(m[4].slice(4), 10) / 100).toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
    });
  }
  if (!r.val) {
    m = t.match(/(?:Valor do Documento|Valor Cobrado)\D{0,20}([\d.]+,\d{2})/i);
    if (m) r.val = m[1];
  }
  return r;
}

export const NotasPostadasView: React.FC<NotasPostadasViewProps> = ({
  records: remoteNotas,
  aliases: remoteAliases,
  onCreateRecord,
  onTogglePaidRecord,
  onDeleteRecord,
  onSaveAlias,
  readOnly = false,
  onReadOnlyBlocked,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tipo, setTipo] = useState<TipoNotaGd>('NFC');
  const [num, setNum] = useState('');
  const [emi, setEmi] = useState('');
  const [forn, setForn] = useState('');
  const [val, setVal] = useState('');
  const [ven, setVen] = useState('');
  const [fullName, setFullName] = useState('');

  const [dragActive, setDragActive] = useState(false);
  const [processingFiles, setProcessingFiles] = useState(false);
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [localSavedNotas, setLocalSavedNotas] = useState<NotaPostadaRecord[]>(() => {
    const raw = safeGetStorage(STORAGE_KEY);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as NotaPostadaRecord[]) : [];
    } catch {
      return [];
    }
  });
  const savedNotas = remoteNotas ?? localSavedNotas;
  const [searchQuery, setSearchQuery] = useState('');
  const [alertFilter, setAlertFilter] = useState<AlertFilterMode>('todas');
  const [todayKey, setTodayKey] = useState<string>(() => getLocalTodayDateKey());

  useEffect(() => {
    const refreshDay = () => {
      const next = getLocalTodayDateKey();
      setTodayKey((prev) => (prev === next ? prev : next));
    };
    const intervalId = window.setInterval(refreshDay, 60000);
    window.addEventListener('visibilitychange', refreshDay);
    window.addEventListener('focus', refreshDay);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('visibilitychange', refreshDay);
      window.removeEventListener('focus', refreshDay);
    };
  }, []);

  useEffect(() => {
    safeSetStorage(STORAGE_KEY, JSON.stringify(savedNotas));
    window.dispatchEvent(new CustomEvent(NOTAS_POSTADAS_UPDATED_EVENT));
  }, [savedNotas]);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 4000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const cleanForn = useMemo(() => sanitizeFornForGd(forn), [forn]);

  useEffect(() => {
    if (fullName && cleanForn) {
      safeSetStorage(`${ALIAS_PREFIX}${fullName}`, cleanForn);
      onSaveAlias?.(fullName, cleanForn);
    }
  }, [fullName, cleanForn, onSaveAlias]);

  const generatedNames = useMemo(() => {
    const cleanNum = num.replace(/\D/g, '');
    const cleanVal = val.replace(/[^\d.,]/g, '');
    const mm = emi ? `${emi.slice(5, 7)}${emi.slice(0, 4)}` : 'MMAAAA';
    const base = `${tipo}_${cleanNum || 'NUMERO'}_${mm}_${cleanForn || 'FORNECEDOR'}_${cleanVal || 'VALOR'}`;
    const venStr = ven
      ? `${ven.slice(8, 10)}${ven.slice(5, 7)}${ven.slice(0, 4)}`
      : 'DDMMAAAA';
    return {
      nota: base,
      boleto: `${venStr}_BOL_${base}`,
    };
  }, [tipo, num, emi, cleanForn, val, ven]);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1200);
  };

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setProcessingFiles(true);
    const nextLogs: LogItem[] = [];
    let draftNum = num;
    let draftEmi = emi;
    let draftVal = val;
    let draftForn = forn;
    let draftVen = ven;
    let draftFullName = fullName;

    const applyNotaFields = (r: ParsedGdFields) => {
      if (r.num) draftNum = r.num;
      if (r.emi) draftEmi = r.emi;
      if (r.val && !draftVal) draftVal = fmtVal(r.val);
      if (r.forn) {
        draftFullName = r.forn;
        const alias = remoteAliases?.[r.forn] ?? safeGetStorage(`${ALIAS_PREFIX}${r.forn}`);
        draftForn = alias || shortName(r.forn);
      }
      if (r.ven) draftVen = r.ven;
    };

    for (let idx = 0; idx < files.length; idx++) {
      const f = files[idx];
      try {
        if (/\.xml$/i.test(f.name)) {
          const parsed = parseXml(await f.text());
          applyNotaFields(parsed);
          nextLogs.push({
            id: `${f.name}-${idx}`,
            kind: 'ok',
            message: `✓ ${f.name}: nota (XML)`,
          });
          continue;
        }

        const t = await pdfText(f);
        if (t.length < 30) {
          nextLogs.push({
            id: `${f.name}-${idx}`,
            kind: 'warn',
            message: `⚠ ${f.name}: PDF sem texto (escaneado). Preencha os campos manualmente.`,
          });
          continue;
        }

        const isBoleto =
          /linha digit[áa]vel|benefici[áa]rio|cedente/i.test(t) &&
          /vencimento/i.test(t) &&
          !/DANFE/i.test(t);

        if (isBoleto) {
          const b = parseBoleto(t);
          if (b.ven) draftVen = b.ven;
          if (b.emi && !draftEmi) draftEmi = b.emi;
          if (b.num && !draftNum) draftNum = b.num;
          if (b.val && !draftVal) draftVal = fmtVal(b.val);
          nextLogs.push({
            id: `${f.name}-${idx}`,
            kind: 'ok',
            message: `✓ ${f.name}: boleto`,
          });
        } else {
          applyNotaFields(parseNota(t));
          nextLogs.push({
            id: `${f.name}-${idx}`,
            kind: 'ok',
            message: `✓ ${f.name}: nota`,
          });
        }
      } catch {
        nextLogs.push({
          id: `${f.name}-${idx}`,
          kind: 'warn',
          message: `⚠ ${f.name}: não consegui ler.`,
        });
      }
    }

    setNum(draftNum);
    setEmi(draftEmi);
    setVal(draftVal);
    setForn(draftForn);
    setVen(draftVen);
    setFullName(draftFullName);
    setLogs(nextLogs);
    setProcessingFiles(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClearFields = () => {
    setTipo('NFC');
    setNum('');
    setEmi('');
    setForn('');
    setVal('');
    setVen('');
    setFullName('');
    setLogs([]);
  };

  const handleRegisterPostedNote = () => {
    if (readOnly) {
      onReadOnlyBlocked?.();
      return;
    }
    const record: NotaPostadaRecord = {
      id: `np-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      tipo,
      numero: num.replace(/\D/g, '') || 'S/N',
      emissao: emi,
      fornecedor: cleanForn || 'FORNECEDOR',
      valor: fmtVal(val) || val || '0,00',
      vencimento: ven,
      nomeNota: generatedNames.nota,
      nomeBoleto: generatedNames.boleto,
      createdAtIso: new Date().toISOString(),
    };
    if (onCreateRecord) {
      onCreateRecord(record);
    } else {
      setLocalSavedNotas((prev) => [record, ...prev]);
    }
    setFeedback('Nota registrada na lista de Notas Postadas.');
  };

  const handleTogglePaid = (id: string) => {
    if (readOnly) {
      onReadOnlyBlocked?.();
      return;
    }
    if (onTogglePaidRecord) {
      onTogglePaidRecord(id);
      return;
    }
    setLocalSavedNotas((prev) =>
      prev.map((item) => (item.id === id ? { ...item, pago: !item.pago } : item))
    );
  };

  const handleDeleteSaved = (id: string) => {
    if (readOnly) {
      onReadOnlyBlocked?.();
      return;
    }
    if (onDeleteRecord) {
      onDeleteRecord(id);
      return;
    }
    setLocalSavedNotas((prev) => prev.filter((item) => item.id !== id));
  };

  const nowRefDate = useMemo(() => {
    const [y, m, d] = todayKey.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  }, [todayKey]);

  const dueSummary = useMemo(
    () => summarizeNotasPostadasDue(savedNotas, nowRefDate),
    [savedNotas, nowRefDate]
  );

  const draftVenAlert = useMemo(
    () => (ven ? getVencimentoAlertInfo(ven, false, nowRefDate) : null),
    [ven, nowRefDate]
  );

  const filteredNotas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return savedNotas.filter((n) => {
      const info = getVencimentoAlertInfo(n.vencimento, Boolean(n.pago), nowRefDate);
      if (alertFilter === 'urgentes' && info.status !== 'due-today' && info.status !== 'overdue') {
        return false;
      }
      if (alertFilter === 'proximas' && info.status !== 'due-soon' && info.status !== 'due-today') {
        return false;
      }
      if (alertFilter === 'pagas' && info.status !== 'paid') {
        return false;
      }
      if (!q) return true;
      return (
        n.fornecedor.toLowerCase().includes(q) ||
        n.numero.toLowerCase().includes(q) ||
        n.nomeNota.toLowerCase().includes(q) ||
        n.nomeBoleto.toLowerCase().includes(q) ||
        info.label.toLowerCase().includes(q)
      );
    });
  }, [savedNotas, searchQuery, alertFilter, nowRefDate]);

  return (
    <div className="space-y-4 pb-6">
      {/* Alertas de Vencimento (Hoje / Vencidas / Próximas) */}
      {(dueSummary.dueTodayCount > 0 || dueSummary.overdueCount > 0 || dueSummary.dueSoonCount > 0) && (
        <div className="space-y-2.5">
          {dueSummary.dueTodayCount > 0 && (
            <div
              role="alert"
              className="rounded-2xl border-2 border-amber-400 bg-amber-50 px-4 py-3.5 shadow-xs flex flex-col gap-2.5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-start sm:items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                    <BellRing className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-amber-950">
                      Aviso de Vencimento: {dueSummary.dueTodayCount}{' '}
                      {dueSummary.dueTodayCount === 1
                        ? 'nota vence hoje e está para vencer!'
                        : 'notas vencem hoje e estão para vencer!'}
                    </p>
                    <p className="text-xs text-amber-900/90">
                      Confira o pagamento hoje ({formatIsoToBr(todayKey)}) para evitar atrasos.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAlertFilter((prev) => (prev === 'urgentes' ? 'todas' : 'urgentes'))}
                  className="self-start sm:self-auto px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
                >
                  {alertFilter === 'urgentes' ? 'Mostrar todas' : 'Filtrar urgentes'}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {dueSummary.dueTodayItems.map((item) => (
                  <div
                    key={item.id}
                    className="inline-flex items-center gap-2 rounded-lg bg-white border border-amber-300 px-2.5 py-1.5 text-xs text-amber-950"
                  >
                    <span className="font-bold">{item.fornecedor}</span>
                    <span className="font-mono-tabular text-amber-800">
                      {item.tipo} {item.numero}
                    </span>
                    <span className="font-mono-tabular font-semibold">R$ {item.valor}</span>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => handleTogglePaid(item.id)}
                        className="ml-1 px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Marcar pago
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {dueSummary.overdueCount > 0 && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
            >
              <div className="flex items-start sm:items-center gap-2.5">
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5 sm:mt-0" />
                <div className="text-xs text-rose-900">
                  <span className="font-bold">
                    {dueSummary.overdueCount}{' '}
                    {dueSummary.overdueCount === 1
                      ? 'nota vencida sem baixa de pagamento:'
                      : 'notas vencidas sem baixa de pagamento:'}
                  </span>{' '}
                  {dueSummary.overdueItems
                    .slice(0, 4)
                    .map((item) => `${item.fornecedor} (${item.tipo} ${item.numero} · R$ ${item.valor})`)
                    .join(' · ')}
                  {dueSummary.overdueCount > 4 ? ` (+${dueSummary.overdueCount - 4})` : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAlertFilter('urgentes')}
                className="self-start sm:self-auto px-3 py-1.5 rounded-lg border border-rose-300 bg-white hover:bg-rose-100 text-rose-800 text-xs font-semibold transition-colors cursor-pointer shrink-0"
              >
                Ver vencidas
              </button>
            </div>
          )}

          {dueSummary.dueSoonCount > 0 && dueSummary.dueTodayCount === 0 && (
            <div className="rounded-xl border border-blue-200 bg-[#EEF4FC] px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-[#012499]">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[#0231cc] shrink-0" />
                <span>
                  <strong>{dueSummary.dueSoonCount}</strong>{' '}
                  {dueSummary.dueSoonCount === 1
                    ? 'nota vence nos próximos 3 dias.'
                    : 'notas vencem nos próximos 3 dias.'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAlertFilter('proximas')}
                className="px-2.5 py-1 rounded-lg bg-white border border-blue-200 hover:bg-blue-50 font-semibold text-[#012499] cursor-pointer shrink-0"
              >
                Ver próximas
              </button>
            </div>
          )}
        </div>
      )}

      {/* Cabeçalho e Dropzone Nomenclatura GD */}
      <section className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3.5 border-b border-slate-100">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#012499]">
              Nomenclatura GD · Notas Postadas
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Arraste a nota (PDF ou XML) e o boleto (PDF). Os campos são preenchidos sozinhos; confira e copie os nomes padronizados.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClearFields}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors cursor-pointer self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Limpar campos</span>
          </button>
        </div>

        {/* Dropzone */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragEnter={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setDragActive(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            if (e.dataTransfer.files?.length) {
              void handleFiles(e.dataTransfer.files);
            }
          }}
          className={`rounded-xl border-2 border-dashed px-4 py-7 text-center transition-colors cursor-pointer ${
            dragActive
              ? 'border-[#0231cc] bg-[#EEF4FC]'
              : 'border-[#2455F5]/60 bg-[#F8FAFD] hover:bg-[#EEF4FC]/60'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.xml"
            onChange={(e) => {
              if (e.target.files?.length) {
                void handleFiles(e.target.files);
              }
            }}
            className="hidden"
          />
          <Upload className="w-7 h-7 text-[#0231cc] mx-auto mb-2" />
          <p className="text-sm font-semibold text-[#012499]">
            {processingFiles
              ? 'Lendo arquivos...'
              : 'Arraste os arquivos aqui ou clique para escolher (PDF ou XML)'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Aceita múltiplos arquivos simultaneamente (ex.: NF-e em PDF/XML + Boleto em PDF)
          </p>
        </div>

        {logs.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 space-y-1 text-xs">
            {logs.map((item) => (
              <div
                key={item.id}
                className={
                  item.kind === 'warn'
                    ? 'font-semibold text-amber-800'
                    : 'font-medium text-emerald-800'
                }
              >
                {item.message}
              </div>
            ))}
          </div>
        )}

        {/* Campos editáveis */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <div>
            <label
              htmlFor="gd-tipo"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Tipo
            </label>
            <select
              id="gd-tipo"
              value={tipo}
              onChange={(e) => setTipo(e.target.value as TipoNotaGd)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2455F5]/30 focus:border-[#2455F5]"
            >
              <option value="NFC">NFC</option>
              <option value="NFS">NFS</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="gd-num"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Número da nota
            </label>
            <input
              id="gd-num"
              type="text"
              inputMode="numeric"
              value={num}
              onChange={(e) => setNum(e.target.value)}
              placeholder="Ex.: 12345"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono-tabular text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2455F5]/30 focus:border-[#2455F5]"
            />
          </div>

          <div>
            <label
              htmlFor="gd-emi"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Emissão da nota
            </label>
            <input
              id="gd-emi"
              type="date"
              value={emi}
              onChange={(e) => setEmi(e.target.value)}
              className={`w-full h-10 px-3 rounded-lg border bg-white text-sm font-mono-tabular text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2455F5]/30 focus:border-[#2455F5] ${
                emi ? 'border-slate-300' : 'border-rose-400'
              }`}
            />
          </div>

          <div>
            <label
              htmlFor="gd-forn"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Fornecedor (como no GD)
            </label>
            <input
              id="gd-forn"
              type="text"
              value={forn}
              onChange={(e) => setForn(e.target.value)}
              placeholder="Ex.: AUTO_PECAS"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2455F5]/30 focus:border-[#2455F5]"
            />
          </div>

          <div>
            <label
              htmlFor="gd-val"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Valor
            </label>
            <input
              id="gd-val"
              type="text"
              value={val}
              onChange={(e) => setVal(e.target.value)}
              onBlur={() => {
                const formatted = fmtVal(val);
                if (formatted) setVal(formatted);
              }}
              placeholder="1.215,28"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono-tabular text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2455F5]/30 focus:border-[#2455F5]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label
                htmlFor="gd-ven"
                className="block text-xs font-semibold text-slate-700"
              >
                Vencimento do boleto (se houver)
              </label>
              {draftVenAlert && (
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-bold ${draftVenAlert.badgeClass}`}
                >
                  {draftVenAlert.label}
                </span>
              )}
            </div>
            <input
              id="gd-ven"
              type="date"
              value={ven}
              onChange={(e) => setVen(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono-tabular text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2455F5]/30 focus:border-[#2455F5]"
            />
          </div>
        </div>

        {/* Resultados padronizados (NOTA e BOLETO) */}
        <div className="rounded-xl border border-blue-200/80 bg-[#F8FAFD] p-4 space-y-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#012499] mb-1">
              NOTA
            </div>
            <div className="flex items-center gap-2">
              <code className="flex-1 overflow-x-auto whitespace-nowrap px-3 py-2.5 rounded-lg bg-white border border-slate-200 font-mono-tabular text-xs sm:text-sm font-semibold text-slate-900">
                {generatedNames.nota}
              </code>
              <button
                type="button"
                onClick={() => void handleCopy('out-nota', generatedNames.nota)}
                className="shrink-0 inline-flex items-center gap-1.5 px-3.5 h-10 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
              >
                {copiedKey === 'out-nota' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Copiado ✓</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#012499] mb-1">
              BOLETO
            </div>
            <div className="flex items-center gap-2">
              <code className="flex-1 overflow-x-auto whitespace-nowrap px-3 py-2.5 rounded-lg bg-white border border-slate-200 font-mono-tabular text-xs sm:text-sm font-semibold text-slate-900">
                {generatedNames.boleto}
              </code>
              <button
                type="button"
                onClick={() => void handleCopy('out-boleto', generatedNames.boleto)}
                className="shrink-0 inline-flex items-center gap-1.5 px-3.5 h-10 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
              >
                {copiedKey === 'out-boleto' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Copiado ✓</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70">
            <span className="text-[11px] text-slate-500">
              {fullName
                ? `Razão social detectada: ${fullName} (apelido salvo automaticamente para este fornecedor)`
                : 'Dica: ao editar o nome do fornecedor após importar, o sistema memoriza o apelido para próximas notas.'}
            </span>

            {!readOnly && (
              <button
                type="button"
                onClick={handleRegisterPostedNote}
                className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-[#0231cc] hover:bg-[#012499] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Registrar em Notas Postadas</span>
              </button>
            )}
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}
      </section>

      {/* Histórico de Notas Postadas */}
      <section className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Receipt className="w-4 h-4 text-[#0231cc]" />
            <h3 className="font-display text-sm sm:text-base font-bold text-[#012499]">
              Notas Postadas Registradas ({filteredNotas.length})
            </h3>
            {dueSummary.urgentCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-amber-300 bg-amber-100 text-[11px] font-bold text-amber-900">
                <BellRing className="w-3 h-3" />
                {dueSummary.dueTodayCount > 0
                  ? `${dueSummary.dueTodayCount} vence(m) hoje`
                  : `${dueSummary.overdueCount} vencida(s)`}
              </span>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="inline-flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
              {(
                [
                  { id: 'todas', label: 'Todas' },
                  { id: 'urgentes', label: `Hoje/Vencidas (${dueSummary.urgentCount})` },
                  { id: 'proximas', label: `Próx. 3d (${dueSummary.dueSoonCount + dueSummary.dueTodayCount})` },
                  { id: 'pagas', label: 'Pagas' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAlertFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    alertFilter === tab.id
                      ? 'bg-[#0231cc] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filtrar por fornecedor, nº ou alerta..."
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2455F5]/30 focus:border-[#2455F5]"
              />
            </div>
          </div>
        </div>

        {filteredNotas.length === 0 ? (
          <div className="py-10 text-center space-y-2 border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
            <FileText className="w-7 h-7 text-[#2455F5]/60 mx-auto" />
            <p className="text-xs font-semibold text-[#012499]">
              {savedNotas.length === 0
                ? 'Nenhuma nota registrada nesta lista ainda'
                : 'Nenhuma nota corresponde ao filtro selecionado'}
            </p>
            <p className="text-[11px] text-slate-500 max-w-md mx-auto">
              {savedNotas.length === 0
                ? 'Preencha ou importe uma nota acima e clique em "Registrar em Notas Postadas" para manter o histórico rápido de postagens.'
                : 'Ajuste a busca ou selecione "Todas" para visualizar todos os registros.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full min-w-[1060px] text-left border-collapse text-xs">
              <thead className="bg-[#EEF4FC] text-[#012499] font-bold border-b border-blue-200/80">
                <tr>
                  <th className="py-2.5 px-3">Tipo / Nº</th>
                  <th className="py-2.5 px-3">Emissão</th>
                  <th className="py-2.5 px-3">Fornecedor</th>
                  <th className="py-2.5 px-3">Valor</th>
                  <th className="py-2.5 px-3">Vencimento</th>
                  <th className="py-2.5 px-3">Alerta (Dias)</th>
                  <th className="py-2.5 px-3">Nomenclatura NOTA</th>
                  <th className="py-2.5 px-3">Nomenclatura BOLETO</th>
                  <th className="py-2.5 px-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredNotas.map((item) => {
                  const alertInfo = getVencimentoAlertInfo(
                    item.vencimento,
                    Boolean(item.pago),
                    nowRefDate
                  );
                  return (
                    <tr
                      key={item.id}
                      className={`hover:bg-blue-50/35 align-middle ${alertInfo.rowClass}`}
                    >
                      <td className="py-2.5 px-3 whitespace-nowrap font-mono-tabular font-bold text-[#012499]">
                        {item.tipo} · {item.numero}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-mono-tabular text-slate-700">
                        {formatIsoToBr(item.emissao)}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">
                        {item.fornecedor}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-mono-tabular font-semibold text-slate-900">
                        R$ {item.valor}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-mono-tabular text-slate-700">
                        {formatIsoToBr(item.vencimento)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${alertInfo.badgeClass}`}
                        >
                          {alertInfo.status === 'due-today' && <BellRing className="w-3 h-3 shrink-0" />}
                          {alertInfo.status === 'overdue' && <AlertTriangle className="w-3 h-3 shrink-0" />}
                          {alertInfo.status === 'paid' && <CheckCircle2 className="w-3 h-3 shrink-0" />}
                          <span>{alertInfo.label}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <code className="max-w-[180px] truncate text-[11px] font-mono-tabular bg-slate-50 border border-slate-200 rounded px-2 py-1 text-slate-800">
                            {item.nomeNota}
                          </code>
                          <button
                            type="button"
                            onClick={() => void handleCopy(`n-${item.id}`, item.nomeNota)}
                            title="Copiar nome da NOTA"
                            className="p-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer shrink-0"
                          >
                            {copiedKey === `n-${item.id}` ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <code className="max-w-[200px] truncate text-[11px] font-mono-tabular bg-slate-50 border border-slate-200 rounded px-2 py-1 text-slate-800">
                            {item.nomeBoleto}
                          </code>
                          <button
                            type="button"
                            onClick={() => void handleCopy(`b-${item.id}`, item.nomeBoleto)}
                            title="Copiar nome do BOLETO"
                            className="p-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer shrink-0"
                          >
                            {copiedKey === `b-${item.id}` ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        {!readOnly && (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleTogglePaid(item.id)}
                              title={item.pago ? 'Desmarcar pagamento' : 'Marcar como pago'}
                              className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                                item.pago
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                  : 'border-slate-200 bg-white text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300'
                              }`}
                            >
                              {item.pago ? 'Pago ✓' : 'Dar baixa'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSaved(item.id)}
                              title="Remover registro"
                              className="p-1.5 rounded-lg border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
