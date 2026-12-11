import {
  Timestamp,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  OperationType,
  SHARED_WORKSPACE_ID,
  db,
  handleFirestoreError,
} from '../firebase';
import {
  SocorroCategoria,
  SocorroEmRotaDraft,
  SocorroEmRotaRecord,
} from '../types/fleet';
import { sanitizeFirestoreId } from '../utils/fleetSpreadsheet';
import { getLocalIsoDate } from '../utils/agendaAlerts';

export const SOCORRO_ROTA_LOCAL_STORAGE_KEY = 'pb_socorros_rota_v1';

export const SOCORRO_CATEGORIAS: SocorroCategoria[] = [
  'Mecânica',
  'Elétrica',
  'Pneus',
  'Outros',
];

export const SOCORRO_DEFEITOS_SUGERIDOS: string[] = [
  'Pane no Motor',
  'Bateria',
  'Pane Elétrica',
  'Vazamento de Ar / Freios',
  'Pneu Furado / Estourado',
  'Embreagem / Câmbio',
  'Sistema de Arrefecimento',
  'Combustível / Injeção',
  'Alternador / Partida',
  'Suspensão / Molas',
];

export const SOCORRO_SLA_META_MINUTOS = 120; // Meta de 2h

const VALID_CATEGORIAS = new Set<SocorroCategoria>(SOCORRO_CATEGORIAS);
const utf8Encoder = new TextEncoder();

function clampStr(val: unknown, maxBytes: number, fallback = ''): string {
  const raw = typeof val === 'string' ? val : val == null ? fallback : String(val);
  if (raw.length === 0 || maxBytes <= 0) return fallback;
  if (utf8Encoder.encode(raw).length <= maxBytes) return raw;
  let end = raw.length;
  while (end > 0 && utf8Encoder.encode(raw.slice(0, end)).length > maxBytes) {
    end -= Math.max(1, Math.floor(end * 0.1));
    if (end > 0 && utf8Encoder.encode(raw.slice(0, end)).length <= maxBytes) {
      while (end < raw.length && utf8Encoder.encode(raw.slice(0, end + 1)).length <= maxBytes) {
        end += 1;
      }
      break;
    }
  }
  return raw.slice(0, Math.max(0, end)) || fallback;
}

function clampNonEmpty(val: unknown, maxBytes: number, fallback: string): string {
  const cleaned = typeof val === 'string' ? val.trim() : val == null ? '' : String(val).trim();
  return clampStr(cleaned || fallback, maxBytes, fallback);
}

function clampNonNegNumber(val: unknown, max: number, roundInt = false): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return 0;
  const clamped = Math.min(n, max);
  return roundInt ? Math.round(clamped) : Math.round(clamped * 100) / 100;
}

export function formatMinutesAsDuration(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours <= 0) return `${mins}min`;
  return `${hours}h ${String(mins).padStart(2, '0')}min`;
}

export function formatCurrencyBrl(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function loadLocalSocorrosRota(): SocorroEmRotaRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SOCORRO_ROTA_LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item): SocorroEmRotaRecord | null => {
        if (!item || typeof item !== 'object') return null;
        const row = item as Record<string, unknown>;
        const id = String(row.id ?? '');
        if (!id) return null;
        return {
          id,
          ownerId: String(row.ownerId ?? SHARED_WORKSPACE_ID),
          vehicleId: String(row.vehicleId ?? ''),
          plate: String(row.plate ?? '').toUpperCase(),
          fleetNumber: String(row.fleetNumber ?? ''),
          vehicleModel: String(row.vehicleModel ?? ''),
          region: String(row.region ?? 'Distribuição'),
          driverName: String(row.driverName ?? ''),
          occurredDate:
            typeof row.occurredDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(row.occurredDate)
              ? row.occurredDate
              : getLocalIsoDate(),
          categoria: VALID_CATEGORIAS.has(row.categoria as SocorroCategoria)
            ? (row.categoria as SocorroCategoria)
            : 'Mecânica',
          defeito: String(row.defeito ?? ''),
          causaRaiz: String(row.causaRaiz ?? ''),
          chegadaMinutos: clampNonNegNumber(row.chegadaMinutos, 10000, true),
          atendimentoMinutos: clampNonNegNumber(row.atendimentoMinutos, 10000, true),
          custoTotal: clampNonNegNumber(row.custoTotal, 10000000),
          distanciaKm: clampNonNegNumber(row.distanciaKm, 100000),
          volumeDevolvidoHl: clampNonNegNumber(row.volumeDevolvidoHl, 100000),
          clientesNaoAtendidos: clampNonNegNumber(row.clientesNaoAtendidos, 10000, true),
          observacoes: String(row.observacoes ?? ''),
          createdAtIso: typeof row.createdAtIso === 'string' ? row.createdAtIso : undefined,
          updatedAtIso: typeof row.updatedAtIso === 'string' ? row.updatedAtIso : undefined,
        };
      })
      .filter((r): r is SocorroEmRotaRecord => Boolean(r));
  } catch {
    return [];
  }
}

export function saveLocalSocorrosRota(list: SocorroEmRotaRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOCORRO_ROTA_LOCAL_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

export function sanitizeSocorroRotaForFirestore(
  id: string,
  draft: SocorroEmRotaDraft,
  ownerId = SHARED_WORKSPACE_ID,
  createdAt?: unknown
): Record<string, unknown> {
  const safeId = sanitizeFirestoreId(id);
  const categoria: SocorroCategoria = VALID_CATEGORIAS.has(draft.categoria)
    ? draft.categoria
    : 'Mecânica';
  const occurredDate = /^\d{4}-\d{2}-\d{2}$/.test((draft.occurredDate || '').trim())
    ? draft.occurredDate.trim()
    : getLocalIsoDate();

  return {
    id: safeId,
    ownerId,
    vehicleId: sanitizeFirestoreId(draft.vehicleId || safeId),
    plate: clampNonEmpty((draft.plate || '').toUpperCase(), 20, 'SEM-PLACA'),
    fleetNumber: clampStr((draft.fleetNumber || '').trim(), 40, ''),
    vehicleModel: clampStr((draft.vehicleModel || '').trim(), 160, ''),
    region: clampNonEmpty(draft.region, 80, 'Distribuição'),
    driverName: clampNonEmpty(draft.driverName, 120, 'Motorista não informado'),
    occurredDate,
    categoria,
    defeito: clampNonEmpty(draft.defeito, 200, 'Ocorrência em rota'),
    causaRaiz: clampNonEmpty(draft.causaRaiz || draft.defeito, 200, 'Não especificada'),
    chegadaMinutos: clampNonNegNumber(draft.chegadaMinutos, 10000, true),
    atendimentoMinutos: clampNonNegNumber(draft.atendimentoMinutos, 10000, true),
    custoTotal: clampNonNegNumber(draft.custoTotal, 10000000),
    distanciaKm: clampNonNegNumber(draft.distanciaKm, 100000),
    volumeDevolvidoHl: clampNonNegNumber(draft.volumeDevolvidoHl, 100000),
    clientesNaoAtendidos: clampNonNegNumber(draft.clientesNaoAtendidos, 10000, true),
    observacoes: clampStr((draft.observacoes || '').trim(), 1200, ''),
    createdAt: createdAt ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function mapDocToSocorroRota(data: Record<string, unknown>): SocorroEmRotaRecord {
  const createdTs = data.createdAt instanceof Timestamp ? data.createdAt.toDate() : null;
  const updatedTs = data.updatedAt instanceof Timestamp ? data.updatedAt.toDate() : null;
  const categoria = VALID_CATEGORIAS.has(data.categoria as SocorroCategoria)
    ? (data.categoria as SocorroCategoria)
    : 'Mecânica';

  return {
    id: String(data.id ?? ''),
    ownerId: String(data.ownerId ?? SHARED_WORKSPACE_ID),
    vehicleId: String(data.vehicleId ?? ''),
    plate: String(data.plate ?? '').toUpperCase(),
    fleetNumber: String(data.fleetNumber ?? ''),
    vehicleModel: String(data.vehicleModel ?? ''),
    region: String(data.region ?? 'Distribuição'),
    driverName: String(data.driverName ?? ''),
    occurredDate: String(data.occurredDate ?? getLocalIsoDate()),
    categoria,
    defeito: String(data.defeito ?? ''),
    causaRaiz: String(data.causaRaiz ?? ''),
    chegadaMinutos: clampNonNegNumber(data.chegadaMinutos, 10000, true),
    atendimentoMinutos: clampNonNegNumber(data.atendimentoMinutos, 10000, true),
    custoTotal: clampNonNegNumber(data.custoTotal, 10000000),
    distanciaKm: clampNonNegNumber(data.distanciaKm, 100000),
    volumeDevolvidoHl: clampNonNegNumber(data.volumeDevolvidoHl, 100000),
    clientesNaoAtendidos: clampNonNegNumber(data.clientesNaoAtendidos, 10000, true),
    observacoes: String(data.observacoes ?? ''),
    createdAtIso: createdTs ? createdTs.toISOString() : undefined,
    updatedAtIso: updatedTs ? updatedTs.toISOString() : undefined,
  };
}

export async function saveSocorroRotaInFirestore(
  draft: SocorroEmRotaDraft,
  ownerId = SHARED_WORKSPACE_ID
): Promise<SocorroEmRotaRecord> {
  const newId = sanitizeFirestoreId(
    `soc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  );
  const path = `socorros_rota/${newId}`;
  const payload = sanitizeSocorroRotaForFirestore(newId, draft, ownerId);
  try {
    await setDoc(doc(db, 'socorros_rota', newId), payload);
    return {
      id: newId,
      ownerId,
      vehicleId: String(payload.vehicleId),
      plate: String(payload.plate),
      fleetNumber: String(payload.fleetNumber),
      vehicleModel: String(payload.vehicleModel),
      region: String(payload.region),
      driverName: String(payload.driverName),
      occurredDate: String(payload.occurredDate),
      categoria: payload.categoria as SocorroCategoria,
      defeito: String(payload.defeito),
      causaRaiz: String(payload.causaRaiz),
      chegadaMinutos: Number(payload.chegadaMinutos),
      atendimentoMinutos: Number(payload.atendimentoMinutos),
      custoTotal: Number(payload.custoTotal),
      distanciaKm: Number(payload.distanciaKm),
      volumeDevolvidoHl: Number(payload.volumeDevolvidoHl),
      clientesNaoAtendidos: Number(payload.clientesNaoAtendidos),
      observacoes: String(payload.observacoes),
      createdAtIso: new Date().toISOString(),
      updatedAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSocorroRotaInFirestore(
  id: string,
  draft: SocorroEmRotaDraft,
  ownerId = SHARED_WORKSPACE_ID
): Promise<void> {
  const safeId = sanitizeFirestoreId(id);
  const path = `socorros_rota/${safeId}`;
  try {
    const full = sanitizeSocorroRotaForFirestore(safeId, draft, ownerId, 'preserve');
    const { id: _id, ownerId: _ownerId, createdAt: _createdAt, ...updatable } = full;
    await updateDoc(doc(db, 'socorros_rota', safeId), updatable);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSocorroRotaInFirestore(id: string): Promise<void> {
  const safeId = sanitizeFirestoreId(id);
  const path = `socorros_rota/${safeId}`;
  try {
    await deleteDoc(doc(db, 'socorros_rota', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
