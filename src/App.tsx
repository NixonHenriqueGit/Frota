/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { BellRing, Lock, X } from 'lucide-react';
import {
  AgendaDemandaConclusaoRecord,
  AgendaDemandaDiariaDraft,
  AgendaDemandaDiariaRecord,
  AgendaEventoDraft,
  AgendaEventoRecord,
  ChecklistKey,
  ComplianceCheckRecord,
  DashboardFilters,
  DocumentStatus,
  FocoClienteDraft,
  FocoClienteRecord,
  LegalizedDocumentRecord,
  ManutencaoSolicitacaoDraft,
  ManutencaoSolicitacaoRecord,
  ManutencaoSolicitacaoStatus,
  NavSection,
  PlanoAcaoRecord,
  SocorroEmRotaDraft,
  SocorroEmRotaRecord,
  Vehicle,
  VehicleDocumentRecord,
} from './types/fleet';
import { getChecklistItemsForCategory, resolveVehiclePhoto } from './data/fleetSeed';
import {
  OperationType,
  SHARED_WORKSPACE_ID,
  db,
  handleFirestoreError,
} from './firebase';
import {
  ComplianceCheckFirestoreDoc,
  DocumentFirestoreDoc,
  EvidenceFirestoreDoc,
  LegalizedDocFirestoreDoc,
  VehicleFirestoreDoc,
  addComplianceChecksInFirestore,
  addDocumentInFirestore,
  addLegalizedDocInFirestore,
  buildCollectionQuery,
  clearAllFleetInFirestore,
  deleteComplianceCheckInFirestore,
  deleteLegalizedDocInFirestore,
  deleteVehicleBundle,
  importFleetToFirestore,
  loadDefaultFleetToFirestore,
  mapDocToComplianceCheck,
  mapDocToVehicle,
  mapDocToVehicleDocument,
  mapDocToVehicleEvidence,
  reassembleLegalizedDocs,
  saveVehicleBundle,
  saveVehiclePhotoInFirestore,
  setVehicleLockStatusInFirestore,
  toggleEvidenceFieldInFirestore,
  toggleVehicleStatusInFirestore,
  updateComplianceCheckInFirestore,
  updateDocumentInFirestore,
  updateLegalizedDocInFirestore,
  updateVehicleChecklistInFirestore,
  upsertFleetMeta,
} from './services/fleetFirestore';
import { PauBrasilTreeMark, Sidebar } from './components/Sidebar';
import { HeaderBar } from './components/HeaderBar';
import { OverviewView } from './components/OverviewView';
import { FleetRegistryView } from './components/FleetRegistryView';
import { DocumentsView } from './components/DocumentsView';
import { EvidencesView } from './components/EvidencesView';
import { ChecklistsView } from './components/ChecklistsView';
import { LegalizedDocumentsView } from './components/LegalizedDocumentsView';
import { ProcessGuaranteeView } from './components/ProcessGuaranteeView';
import { SanitaryLaudoView } from './components/SanitaryLaudoView';
import { Bloco1HubView } from './components/Bloco1HubView';
import { Bloco2HubView } from './components/Bloco2HubView';
import { PlanoAcaoView } from './components/PlanoAcaoView';
import { NotasPostadasView } from './components/NotasPostadasView';
import { AgendaView } from './components/AgendaView';
import { DailyDemandsView } from './components/DailyDemandsView';
import { ManutencoesView } from './components/ManutencoesView';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  NOTAS_POSTADAS_STORAGE_KEY,
  NOTAS_POSTADAS_UPDATED_EVENT,
  NotasPostadasDueSummary,
  getNotasPostadasDueSummary,
} from './utils/notasPostadasAlert';
import {
  AGENDA_DISMISSED_KEY,
  AGENDA_SOUND_PREF_KEY,
  formatTimeRangeLabel,
  getLocalIsoDate,
  parseEventDateTime,
  playSoftAgendaChime,
  summarizeAgendaAlerts,
} from './utils/agendaAlerts';
import {
  deleteAgendaEventoInFirestore,
  loadLocalAgendaEventos,
  mapDocToAgendaEvento,
  saveAgendaEventoInFirestore,
  saveLocalAgendaEventos,
  updateAgendaEventoInFirestore,
} from './services/agendaFirestore';
import {
  buildTodayDailyVirtualEventos,
  createDailyDemandRecord,
  loadLocalDailyDemands,
  loadLocalDailyHistory,
  saveLocalDailyDemands,
  saveLocalDailyHistory,
} from './services/dailyDemandsStorage';
import {
  createManutencaoRecord,
  loadLocalManutencoes,
  saveLocalManutencoes,
} from './services/manutencoesStorage';
import { mapDocToPlanoAcao } from './services/planosAcaoFirestore';
import { ComplianceCheckView } from './components/ComplianceCheckView';
import { EquipmentStandardsView } from './components/EquipmentStandardsView';
import { PoliticaInventarioView } from './components/PoliticaInventarioView';
import { IcIvPecasView } from './components/IcIvPecasView';
import { VisualStandardsView } from './components/VisualStandardsView';
import { QualitySafetyRequirementsView } from './components/QualitySafetyRequirementsView';
import { ProblemStratificationView } from './components/ProblemStratificationView';
import { QualityIvView } from './components/QualityIvView';
import { RepairIvView } from './components/RepairIvView';
import { DtoView } from './components/DtoView';
import { ManutencoesSistemaFrotaView } from './components/ManutencoesSistemaFrotaView';
import { PastaPPreventivaView } from './components/PastaPPreventivaView';
import { PlanoManutencaoDigitalView } from './components/PlanoManutencaoDigitalView';
import { SocorroEmRotaView } from './components/SocorroEmRotaView';
import { FocoClienteView } from './components/FocoClienteView';
import {
  deleteSocorroRotaInFirestore,
  loadLocalSocorrosRota,
  mapDocToSocorroRota,
  saveLocalSocorrosRota,
  saveSocorroRotaInFirestore,
  updateSocorroRotaInFirestore,
} from './services/socorroRotaFirestore';
import {
  createFocoClienteRecord,
  loadLocalFocoClienteRecords,
  saveLocalFocoClienteRecords,
} from './services/focoClienteStorage';
import { DocumentConformityView } from './components/DocumentConformityView';
import { OutOfStandardActionPlanView } from './components/OutOfStandardActionPlanView';
import { UpdatedAssetChecklistView } from './components/UpdatedAssetChecklistView';
import { WasteOilTireView } from './components/WasteOilTireView';
import { SAFETY_CHECK_SEED_ROWS } from './data/safetyCheckSeed';
import { collectStratifiedProblems } from './data/problemStratification';
import { computeQualityIvAnalysis } from './data/qualityIv';
import { computeRepairIvAnalysis } from './data/repairIv';
import { parseDtoRecords } from './data/dtoChecklist';
import { parseUpdatedAssetCatalog } from './data/updatedAssetChecklist';
import { VehicleModal } from './components/VehicleModal';
import { ImportFleetModal } from './components/ImportFleetModal';
import { LoginScreen } from './components/LoginScreen';
import { UserSettingsModal, RegisteredUser } from './components/UserSettingsModal';
import {
  LockVehiclePayload,
  UnlockVehiclePayload,
  VehicleBlockView,
} from './components/VehicleBlockView';
import {
  parseVehicleBlockRecords,
  serializeVehicleBlockNotes,
} from './data/vehicleBlock';

function nowTimestamp(): string {
  const d = new Date();
  const datePart = d.toLocaleDateString('pt-BR');
  const timePart = d.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${datePart} ${timePart}`;
}

const REGISTERED_USERS_STORAGE_KEY = 'pb_registered_users_v1';
const DEFAULT_MASTER_USER: RegisteredUser = {
  matricula: 'G1009',
  senha: 'Frota01',
  name: 'Gestor Frota',
  role: 'usuario',
  isSystemDefault: true,
};

function loadRegisteredUsers(): RegisteredUser[] {
  try {
    const raw = window.localStorage.getItem(REGISTERED_USERS_STORAGE_KEY);
    if (!raw) return [DEFAULT_MASTER_USER];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [DEFAULT_MASTER_USER];
    const valid = parsed.filter(
      (u): u is RegisteredUser =>
        Boolean(u) &&
        typeof u.matricula === 'string' &&
        typeof u.senha === 'string' &&
        (u.role === 'usuario' || u.role === 'visita') &&
        typeof u.name === 'string'
    );
    const withoutMaster = valid.filter(
      (u) => u.matricula.trim().toUpperCase() !== DEFAULT_MASTER_USER.matricula
    );
    return [DEFAULT_MASTER_USER, ...withoutMaster];
  } catch {
    return [DEFAULT_MASTER_USER];
  }
}

export default function App() {
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [rawVehicles, setRawVehicles] = useState<VehicleFirestoreDoc[]>([]);
  const [documents, setDocuments] = useState<DocumentFirestoreDoc[]>([]);
  const [evidences, setEvidences] = useState<EvidenceFirestoreDoc[]>([]);
  const [legalizedDocs, setLegalizedDocs] = useState<LegalizedDocFirestoreDoc[]>([]);
  const [complianceChecks, setComplianceChecks] = useState<ComplianceCheckFirestoreDoc[]>([]);
  const [planosAcao, setPlanosAcao] = useState<PlanoAcaoRecord[]>([]);
  const [planosAcaoError, setPlanosAcaoError] = useState<string | null>(null);
  const [remotePhotoByVehicleId, setRemotePhotoByVehicleId] = useState<Record<string, string>>({});
  const [lastUpdated, setLastUpdated] = useState<string>(() => nowTimestamp());
  const [firestoreLoaded, setFirestoreLoaded] = useState(false);

  const [activeSection, setActiveSection] = useState<NavSection>('bloco-1');
  const [bloco1Group, setBloco1Group] = useState<'1.1' | '1.2' | '1.3' | '1.4' | null>(null);
  const [bloco2Group, setBloco2Group] = useState<'2.1' | '2.2' | '2.3' | '2.4' | '2.5' | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  const [filters, setFilters] = useState<DashboardFilters>({
    period: '12m',
    company: 'Todas',
    sector: 'Todos',
    category: 'Todos',
    status: 'Todos',
    search: '',
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [sessionBaseRole, setSessionBaseRole] = useState<'usuario' | 'visita'>('usuario');
  const [currentUserRole, setCurrentUserRole] = useState<'usuario' | 'visita'>('usuario');
  const [currentUserName, setCurrentUserName] = useState<string>(DEFAULT_MASTER_USER.name);
  const [currentUserMatricula, setCurrentUserMatricula] = useState<string>(
    DEFAULT_MASTER_USER.matricula
  );
  const [registeredUsers, setRegisteredUsers] = useState<RegisteredUser[]>(loadRegisteredUsers);
  const [readOnlyNotice, setReadOnlyNotice] = useState<string | null>(null);
  const [notasDueSummary, setNotasDueSummary] = useState<NotasPostadasDueSummary>(() =>
    getNotasPostadasDueSummary()
  );
  const [dismissedDueBanner, setDismissedDueBanner] = useState(false);

  const [agendaEventos, setAgendaEventos] = useState<AgendaEventoRecord[]>(() =>
    loadLocalAgendaEventos()
  );
  const [dailyDemands, setDailyDemands] = useState<AgendaDemandaDiariaRecord[]>(() =>
    loadLocalDailyDemands()
  );
  const [dailyHistory, setDailyHistory] = useState<AgendaDemandaConclusaoRecord[]>(() =>
    loadLocalDailyHistory()
  );
  const [manutencoes, setManutencoes] = useState<ManutencaoSolicitacaoRecord[]>(() =>
    loadLocalManutencoes()
  );
  const [socorrosRota, setSocorrosRota] = useState<SocorroEmRotaRecord[]>(() =>
    loadLocalSocorrosRota()
  );
  const [focoClienteRecords, setFocoClienteRecords] = useState<FocoClienteRecord[]>(() =>
    loadLocalFocoClienteRecords()
  );
  const [socorrosFirestoreNotice, setSocorrosFirestoreNotice] = useState<string | null>(null);
  const [agendaFirestoreNotice, setAgendaFirestoreNotice] = useState<string | null>(null);
  const [agendaNowMs, setAgendaNowMs] = useState<number>(() => Date.now());
  const [agendaSoundEnabled, setAgendaSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(AGENDA_SOUND_PREF_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [dismissedAgendaSigs, setDismissedAgendaSigs] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(AGENDA_DISMISSED_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? (parsed as string[]) : [];
    } catch {
      return [];
    }
  });

  const metaInitCheckedRef = useRef(false);
  const seenAgendaAlertSigsRef = useRef<Set<string>>(new Set());
  const agendaInitialTickRef = useRef(false);

  if (fatalError) {
    throw fatalError;
  }

  const captureAsyncError = useCallback((err: unknown) => {
    setFatalError(err instanceof Error ? err : new Error(String(err)));
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        REGISTERED_USERS_STORAGE_KEY,
        JSON.stringify(registeredUsers)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [registeredUsers]);

  useEffect(() => {
    if (!readOnlyNotice) return;
    const timer = window.setTimeout(() => setReadOnlyNotice(null), 3500);
    return () => window.clearTimeout(timer);
  }, [readOnlyNotice]);

  useEffect(() => {
    const syncNotasAlerts = () => {
      setNotasDueSummary(getNotasPostadasDueSummary());
    };
    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key === NOTAS_POSTADAS_STORAGE_KEY) {
        syncNotasAlerts();
      }
    };
    const intervalId = window.setInterval(syncNotasAlerts, 60000);
    window.addEventListener(NOTAS_POSTADAS_UPDATED_EVENT, syncNotasAlerts);
    window.addEventListener('storage', handleStorage);
    window.addEventListener('visibilitychange', syncNotasAlerts);
    window.addEventListener('focus', syncNotasAlerts);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener(NOTAS_POSTADAS_UPDATED_EVENT, syncNotasAlerts);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('visibilitychange', syncNotasAlerts);
      window.removeEventListener('focus', syncNotasAlerts);
    };
  }, []);

  useEffect(() => {
    const tickClock = () => setAgendaNowMs(Date.now());
    const intervalId = window.setInterval(tickClock, 15000);
    window.addEventListener('visibilitychange', tickClock);
    window.addEventListener('focus', tickClock);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('visibilitychange', tickClock);
      window.removeEventListener('focus', tickClock);
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(AGENDA_SOUND_PREF_KEY, String(agendaSoundEnabled));
    } catch {
      // Ignore storage error
    }
  }, [agendaSoundEnabled]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        AGENDA_DISMISSED_KEY,
        JSON.stringify(dismissedAgendaSigs.slice(-60))
      );
    } catch {
      // Ignore storage error
    }
  }, [dismissedAgendaSigs]);

  const guardWrite = useCallback((): boolean => {
    if (currentUserRole === 'visita') {
      setReadOnlyNotice('Modo Visita: somente leitura. Alterações não são permitidas.');
      return false;
    }
    return true;
  }, [currentUserRole]);

  useEffect(() => {
    let active = true;

    let vehiclesReady = false;
    let docsReady = false;
    let evsReady = false;
    let photosReady = false;
    let legalizedReady = false;
    let complianceReady = false;
    let coreTimeoutId: number | null = null;

    const unlockUi = () => {
      if (active) {
        setFirestoreLoaded(true);
      }
    };

    const hardFallbackTimeoutId = window.setTimeout(unlockUi, 4500);

    const checkAllLoaded = async () => {
      if (!active) return;

      if (vehiclesReady && docsReady && evsReady && complianceReady && coreTimeoutId === null) {
        coreTimeoutId = window.setTimeout(unlockUi, 1200);
      }

      if (
        !vehiclesReady ||
        !docsReady ||
        !evsReady ||
        !photosReady ||
        !legalizedReady ||
        !complianceReady
      ) {
        return;
      }
      window.clearTimeout(hardFallbackTimeoutId);
      if (coreTimeoutId !== null) {
        window.clearTimeout(coreTimeoutId);
      }
      setFirestoreLoaded(true);

      if (metaInitCheckedRef.current) return;
      metaInitCheckedRef.current = true;

      try {
        const metaSnap = await getDoc(doc(db, 'fleetMeta', SHARED_WORKSPACE_ID));
        if (!active) return;
        if (!metaSnap.exists()) {
          await upsertFleetMeta(SHARED_WORKSPACE_ID, nowTimestamp(), true);
        }
      } catch (err) {
        if (active) {
          captureAsyncError(err);
        }
      }
    };

    const handleListenerError = (
      error: unknown,
      operationType: OperationType,
      path: string
    ) => {
      try {
        handleFirestoreError(error, operationType, path);
      } catch (wrapped) {
        if (active) {
          captureAsyncError(wrapped);
        }
      }
    };

    const unsubVehicles = onSnapshot(
      buildCollectionQuery('vehicles'),
      (snapshot) => {
        if (!active) return;
        try {
          const list = snapshot.docs.map((d) =>
            mapDocToVehicle(d.data() as Record<string, unknown>)
          );
          list.sort((a, b) => String(a.plate ?? '').localeCompare(String(b.plate ?? '')));
          setRawVehicles(list);
        } catch (err) {
          console.error('Erro ao processar veículos:', err);
        } finally {
          vehiclesReady = true;
          void checkAllLoaded();
        }
      },
      (error) => handleListenerError(error, OperationType.LIST, 'vehicles')
    );

    const unsubDocs = onSnapshot(
      buildCollectionQuery('documents'),
      (snapshot) => {
        if (!active) return;
        try {
          const list = snapshot.docs.map((d) =>
            mapDocToVehicleDocument(d.data() as Record<string, unknown>)
          );
          setDocuments(list);
        } catch (err) {
          console.error('Erro ao processar documentos:', err);
        } finally {
          docsReady = true;
          void checkAllLoaded();
        }
      },
      (error) => handleListenerError(error, OperationType.LIST, 'documents')
    );

    const unsubEvs = onSnapshot(
      buildCollectionQuery('evidences'),
      (snapshot) => {
        if (!active) return;
        try {
          const list = snapshot.docs.map((d) =>
            mapDocToVehicleEvidence(d.data() as Record<string, unknown>)
          );
          setEvidences(list);
        } catch (err) {
          console.error('Erro ao processar evidências:', err);
        } finally {
          evsReady = true;
          void checkAllLoaded();
        }
      },
      (error) => handleListenerError(error, OperationType.LIST, 'evidences')
    );

    const unsubPhotos = onSnapshot(
      buildCollectionQuery('vehiclePhotos'),
      (snapshot) => {
        if (!active) return;
        try {
          const nextMap: Record<string, string> = {};
          snapshot.docs.forEach((docSnap) => {
            const data = docSnap.data() as { vehicleId?: string; dataUrl?: string };
            if (typeof data?.dataUrl === 'string' && data.dataUrl) {
              nextMap[data.vehicleId || docSnap.id] = data.dataUrl;
            }
          });
          setRemotePhotoByVehicleId(nextMap);
        } catch (err) {
          console.error('Erro ao processar fotos da frota:', err);
        } finally {
          photosReady = true;
          void checkAllLoaded();
        }
      },
      (error) => handleListenerError(error, OperationType.LIST, 'vehiclePhotos')
    );

    const unsubLegalized = onSnapshot(
      buildCollectionQuery('legalizedDocs'),
      (snapshot) => {
        if (!active) return;
        try {
          const list = reassembleLegalizedDocs(
            snapshot.docs.map((d) => d.data() as Record<string, unknown>)
          );
          setLegalizedDocs(list);
        } catch (err) {
          console.error('Erro ao processar documentos legalizados:', err);
        } finally {
          legalizedReady = true;
          void checkAllLoaded();
        }
      },
      (error) => handleListenerError(error, OperationType.LIST, 'legalizedDocs')
    );

    const unsubCompliance = onSnapshot(
      buildCollectionQuery('complianceChecks'),
      (snapshot) => {
        if (!active) return;
        try {
          const list = snapshot.docs.map((d) =>
            mapDocToComplianceCheck(d.data() as Record<string, unknown>)
          );
          list.sort((a, b) => String(a.plate ?? '').localeCompare(String(b.plate ?? '')));
          setComplianceChecks(list);
        } catch (err) {
          console.error('Erro ao processar check de conformidade:', err);
        } finally {
          complianceReady = true;
          void checkAllLoaded();
        }
      },
      (error) => handleListenerError(error, OperationType.LIST, 'complianceChecks')
    );

    const unsubMeta = onSnapshot(
      doc(db, 'fleetMeta', SHARED_WORKSPACE_ID),
      (snapshot) => {
        if (!active || !snapshot.exists()) return;
        const data = snapshot.data() as { lastUpdatedDisplay?: string };
        if (data?.lastUpdatedDisplay) {
          setLastUpdated(data.lastUpdatedDisplay);
        }
      },
      (error) =>
        handleListenerError(
          error,
          OperationType.GET,
          `fleetMeta/${SHARED_WORKSPACE_ID}`
        )
    );

    const unsubPlanosAcao = onSnapshot(
      buildCollectionQuery('planos_acao'),
      (snapshot) => {
        if (!active) return;
        const list = snapshot.docs.map((d) =>
          mapDocToPlanoAcao(d.data() as Record<string, unknown>)
        );
        list.sort((a, b) =>
          (b.createdAtIso ?? b.dataInicio).localeCompare(a.createdAtIso ?? a.dataInicio)
        );
        setPlanosAcao(list);
        setPlanosAcaoError(null);
      },
      (error) => {
        if (!active) return;
        const msg = error instanceof Error ? error.message : String(error);
        setPlanosAcaoError(
          msg.toLowerCase().includes('permission')
            ? 'Permissão pendente no Firestore para a coleção "planos_acao". Publique as regras atualizadas em firestore.rules para salvar e listar planos.'
            : `Não foi possível carregar os planos de ação: ${msg}`
        );
      }
    );

    const unsubAgendaEventos = onSnapshot(
      buildCollectionQuery('agenda_eventos'),
      (snapshot) => {
        if (!active) return;
        const list = snapshot.docs.map((d) =>
          mapDocToAgendaEvento(d.data() as Record<string, unknown>)
        );
        list.sort((a, b) => `${a.data}T${a.hora}`.localeCompare(`${b.data}T${b.hora}`));
        setAgendaEventos(list);
        saveLocalAgendaEventos(list);
        setAgendaFirestoreNotice(null);
      },
      (error) => {
        if (!active) return;
        const msg = error instanceof Error ? error.message : String(error);
        if (msg.toLowerCase().includes('permission')) {
          setAgendaFirestoreNotice(
            'Agenda salva localmente neste navegador (para sincronizar em nuvem entre dispositivos, publique as regras atualizadas de firestore.rules).'
          );
        } else {
          setAgendaFirestoreNotice(
            `Sincronização em nuvem temporariamente indisponível (${msg}). Os compromissos continuam salvos localmente.`
          );
        }
      }
    );

    const unsubSocorrosRota = onSnapshot(
      buildCollectionQuery('socorros_rota'),
      (snapshot) => {
        if (!active) return;
        const list = snapshot.docs.map((d) =>
          mapDocToSocorroRota(d.data() as Record<string, unknown>)
        );
        list.sort((a, b) => b.occurredDate.localeCompare(a.occurredDate));
        setSocorrosRota(list);
        saveLocalSocorrosRota(list);
        setSocorrosFirestoreNotice(null);
      },
      (error) => {
        if (!active) return;
        const msg = error instanceof Error ? error.message : String(error);
        if (msg.toLowerCase().includes('permission')) {
          setSocorrosFirestoreNotice(
            'Registros de socorro em rota salvos localmente neste navegador (publique as regras atualizadas de firestore.rules para sincronizar na nuvem).'
          );
        } else {
          setSocorrosFirestoreNotice(
            `Sincronização em nuvem temporariamente indisponível (${msg}). Os atendimentos continuam salvos localmente.`
          );
        }
      }
    );

    return () => {
      active = false;
      window.clearTimeout(hardFallbackTimeoutId);
      if (coreTimeoutId !== null) {
        window.clearTimeout(coreTimeoutId);
      }
      unsubVehicles();
      unsubDocs();
      unsubEvs();
      unsubPhotos();
      unsubLegalized();
      unsubCompliance();
      unsubMeta();
      unsubPlanosAcao();
      unsubAgendaEventos();
      unsubSocorrosRota();
    };
  }, [captureAsyncError]);

  const legalized111Docs = useMemo(
    () =>
      legalizedDocs.filter(
        (d) =>
          d.folder !== 'LAUDO DE VIGILÂNCIA SANITÁRIA' &&
          d.folder !== 'PADRÕES DE EQUIPAMENTOS' &&
          d.folder !== 'PADRÕES VISUAIS' &&
          d.folder !== 'CHECK DE SEGURANÇA' &&
          d.folder !== 'BLITZ DE ENTREGA' &&
          d.folder !== 'BLITZ DE PUXADA' &&
          d.folder !== 'BLITZ EMPILHADEIRA' &&
          d.folder !== 'CAMINHÕES' &&
          d.folder !== 'PUXADA' &&
          d.folder !== 'MELHORIA PROGRESSIVA' &&
          d.folder !== 'ESTRATIFICAÇÃO PROBLEMAS' &&
          d.folder !== 'DTO' &&
          d.folder !== 'POLÍTICA DE PEÇAS E REPOSIÇÕES' &&
          d.folder !== 'IC IV PEÇAS' &&
          d.folder !== 'PADRÃO MANUTENÇÃO CORRETIVA' &&
          d.folder !== 'PADRÃO MANUTENÇÃO PREVENTIVA' &&
          d.folder !== 'PADRÃO SOCORRO EM ROTA' &&
          d.folder !== 'BLOQUEIO DOCUMENTAL' &&
          d.folder !== 'CONFORMIDADE DOCUMENTAL' &&
          d.folder !== 'PLANO FORA DO PADRÃO' &&
          d.folder !== 'CHECKLIST ATIVOS'
      ),
    [legalizedDocs]
  );

  const bloqueioDocs = useMemo(
    () => legalizedDocs.filter((d) => d.folder === 'BLOQUEIO DOCUMENTAL'),
    [legalizedDocs]
  );

  const conformidadeDocs = useMemo(
    () => legalizedDocs.filter((d) => d.folder === 'CONFORMIDADE DOCUMENTAL'),
    [legalizedDocs]
  );

  const planoForaPadraoDocs = useMemo(
    () => legalizedDocs.filter((d) => d.folder === 'PLANO FORA DO PADRÃO'),
    [legalizedDocs]
  );

  const parsedBlockRecords = useMemo(
    () => parseVehicleBlockRecords(bloqueioDocs),
    [bloqueioDocs]
  );

  const sanitaryLaudoDocs = useMemo(
    () => legalizedDocs.filter((d) => d.folder === 'LAUDO DE VIGILÂNCIA SANITÁRIA'),
    [legalizedDocs]
  );

  const equipmentStandardDocs = useMemo(
    () => legalizedDocs.filter((d) => d.folder === 'PADRÕES DE EQUIPAMENTOS'),
    [legalizedDocs]
  );

  const visualStandardDocs = useMemo(
    () => legalizedDocs.filter((d) => d.folder === 'PADRÕES VISUAIS'),
    [legalizedDocs]
  );

  const safetyCheckDocs = useMemo(
    () => legalizedDocs.filter((d) => d.folder === 'CHECK DE SEGURANÇA'),
    [legalizedDocs]
  );

  const blitzEntregaDocs = useMemo(
    () => legalizedDocs.filter((d) => d.folder === 'BLITZ DE ENTREGA'),
    [legalizedDocs]
  );

  const blitzPuxadaDocs = useMemo(
    () => legalizedDocs.filter((d) => d.folder === 'BLITZ DE PUXADA'),
    [legalizedDocs]
  );

  const blitzEmpilhadeiraDocs = useMemo(
    () => legalizedDocs.filter((d) => d.folder === 'BLITZ EMPILHADEIRA'),
    [legalizedDocs]
  );

  const caminhoesDocs = useMemo(
    () => legalizedDocs.filter((d) => d.folder === 'CAMINHÕES'),
    [legalizedDocs]
  );

  const puxadaCheckDocs = useMemo(
    () => legalizedDocs.filter((d) => d.folder === 'PUXADA'),
    [legalizedDocs]
  );

  const melhoriaProgressivaDocs = useMemo(
    () => legalizedDocs.filter((d) => d.folder === 'MELHORIA PROGRESSIVA'),
    [legalizedDocs]
  );

  const estratificacaoDocs = useMemo(
    () => legalizedDocs.filter((d) => d.folder === 'ESTRATIFICAÇÃO PROBLEMAS'),
    [legalizedDocs]
  );

  const checklistAtivosDocs = useMemo(
    () => legalizedDocs.filter((d) => d.folder === 'CHECKLIST ATIVOS'),
    [legalizedDocs]
  );

  const updatedAssetChecklistCount = useMemo(
    () =>
      parseUpdatedAssetCatalog(checklistAtivosDocs).filter((item) => item.active !== false)
        .length,
    [checklistAtivosDocs]
  );

  const dtoDocs = useMemo(
    () => legalizedDocs.filter((d) => d.folder === 'DTO'),
    [legalizedDocs]
  );

  const politicaPecasDocs = useMemo(
    () => legalizedDocs.filter((d) => d.folder === 'POLÍTICA DE PEÇAS E REPOSIÇÕES'),
    [legalizedDocs]
  );

  const icIvPecasDocs = useMemo(
    () => legalizedDocs.filter((d) => d.folder === 'IC IV PEÇAS'),
    [legalizedDocs]
  );

  const padraoManutencaoCorretivaDocs = useMemo(
    () => legalizedDocs.filter((d) => d.folder === 'PADRÃO MANUTENÇÃO CORRETIVA'),
    [legalizedDocs]
  );

  const padraoManutencaoPreventivaDocs = useMemo(
    () => legalizedDocs.filter((d) => d.folder === 'PADRÃO MANUTENÇÃO PREVENTIVA'),
    [legalizedDocs]
  );

  const padraoSocorroRotaDocs = useMemo(
    () => legalizedDocs.filter((d) => d.folder === 'PADRÃO SOCORRO EM ROTA'),
    [legalizedDocs]
  );

  const dtoCount = useMemo(() => parseDtoRecords(dtoDocs).length, [dtoDocs]);

  const vehicles: VehicleFirestoreDoc[] = useMemo(() => {
    return rawVehicles.map((v) => {
      const customPhoto = remotePhotoByVehicleId[v.id];
      return {
        ...v,
        photoUrl: resolveVehiclePhoto(v.plate, v.category, customPhoto || v.photoUrl),
      };
    });
  }, [rawVehicles, remotePhotoByVehicleId]);

  const problemStratificationCount = useMemo(
    () =>
      collectStratifiedProblems({
        vehicles,
        blitzEntregaDocs,
        blitzPuxadaDocs,
        blitzEmpilhadeiraDocs,
        caminhoesDocs,
        puxadaCheckDocs,
        estratificacaoDocs,
        includeHistoricalBase: true,
      }).length,
    [
      vehicles,
      blitzEntregaDocs,
      blitzPuxadaDocs,
      blitzEmpilhadeiraDocs,
      caminhoesDocs,
      puxadaCheckDocs,
      estratificacaoDocs,
    ]
  );

  const qualityIvPct = useMemo(
    () =>
      computeQualityIvAnalysis({
        vehicles,
        complianceChecks,
        safetyCheckDocs,
        visualStandardDocs,
        blitzEntregaDocs,
        blitzPuxadaDocs,
        blitzEmpilhadeiraDocs,
        caminhoesDocs,
        puxadaCheckDocs,
        estratificacaoDocs,
      }).ivScorePct,
    [
      vehicles,
      complianceChecks,
      safetyCheckDocs,
      visualStandardDocs,
      blitzEntregaDocs,
      blitzPuxadaDocs,
      blitzEmpilhadeiraDocs,
      caminhoesDocs,
      puxadaCheckDocs,
      estratificacaoDocs,
    ]
  );

  const repairIvPct = useMemo(
    () =>
      computeRepairIvAnalysis({
        vehicles,
        blitzEntregaDocs,
        blitzPuxadaDocs,
        blitzEmpilhadeiraDocs,
        caminhoesDocs,
        puxadaCheckDocs,
        estratificacaoDocs,
      }).ivReparoPct,
    [
      vehicles,
      blitzEntregaDocs,
      blitzPuxadaDocs,
      blitzEmpilhadeiraDocs,
      caminhoesDocs,
      puxadaCheckDocs,
      estratificacaoDocs,
    ]
  );

  useEffect(() => {
    if (vehicles.length === 0) {
      if (selectedVehicleId !== '') setSelectedVehicleId('');
      return;
    }
    const stillExists = vehicles.some((v) => v.id === selectedVehicleId);
    if (!stillExists) {
      setSelectedVehicleId(vehicles[0].id);
    }
  }, [vehicles, selectedVehicleId]);

  const handleSaveVehicle = (vehicle: Vehicle, isEdit: boolean) => {
    if (!guardWrite()) return;
    const ts = nowTimestamp();
    setLastUpdated(ts);
    const existingVeh = rawVehicles.find((v) => v.id === vehicle.id);
    const existingEv = evidences.find((e) => e.vehicleId === vehicle.id);
    if (!isEdit) {
      setSelectedVehicleId(vehicle.id);
    }

    void saveVehicleBundle(
      vehicle,
      SHARED_WORKSPACE_ID,
      isEdit,
      existingVeh,
      documents,
      existingEv,
      ts
    ).catch(captureAsyncError);
  };

  const handleImportVehicles = (imported: Vehicle[], mode: 'merge' | 'replace') => {
    if (!guardWrite()) return;
    const ts = nowTimestamp();
    setLastUpdated(ts);

    void importFleetToFirestore(
      imported,
      mode,
      SHARED_WORKSPACE_ID,
      rawVehicles,
      documents,
      evidences,
      ts
    )
      .then((firstId) => {
        if (firstId && (mode === 'replace' || !selectedVehicleId)) {
          setSelectedVehicleId(firstId);
        }
      })
      .catch(captureAsyncError);
  };

  const handleDeleteVehicle = (vehicleId: string) => {
    if (!guardWrite()) return;
    const ts = nowTimestamp();
    setLastUpdated(ts);
    const hasEv = evidences.some((e) => e.vehicleId === vehicleId);
    const hasPhoto = Boolean(remotePhotoByVehicleId[vehicleId]);

    void deleteVehicleBundle(
      vehicleId,
      documents,
      hasEv,
      hasPhoto,
      SHARED_WORKSPACE_ID,
      ts
    ).catch(captureAsyncError);
  };

  const handleToggleVehicleStatus = (vehicleId: string) => {
    if (!guardWrite()) return;
    const target = rawVehicles.find((v) => v.id === vehicleId);
    if (!target) return;
    if (target.status === 'Parado') {
      const activeBlock = parsedBlockRecords.find(
        (b) =>
          b.blockStatus === 'Bloqueado' &&
          (b.vehicleId === target.id ||
            b.plate.toUpperCase() === target.plate.toUpperCase())
      );
      if (activeBlock) {
        setReadOnlyNotice(
          `Veículo ${target.plate} bloqueado por ${activeBlock.docType} (${activeBlock.reason}). Regularize na aba Bloqueio de Veículos.`
        );
        return;
      }
    }
    const ts = nowTimestamp();
    setLastUpdated(ts);

    void toggleVehicleStatusInFirestore(target, SHARED_WORKSPACE_ID, ts).catch(captureAsyncError);
  };

  const handleLockVehicle = ({
    record,
    vehicle,
    reason,
    docType,
  }: LockVehiclePayload) => {
    if (!guardWrite()) return;
    const ts = nowTimestamp();
    setLastUpdated(ts);
    const target = rawVehicles.find((v) => v.id === vehicle.id);

    void addLegalizedDocInFirestore(record, SHARED_WORKSPACE_ID, ts).catch(captureAsyncError);
    if (target) {
      void setVehicleLockStatusInFirestore(
        target,
        true,
        `Bloqueado (${reason}: ${docType})`,
        SHARED_WORKSPACE_ID,
        ts
      ).catch(captureAsyncError);
    }
  };

  const handleUnlockVehicle = ({
    block,
    existingDoc,
    regularizedNotes,
    regularizedAt,
    newExpiryDate,
    fileName,
    fileType,
    fileSize,
    fileDataUrl,
  }: UnlockVehiclePayload) => {
    if (!guardWrite()) return;
    const ts = nowTimestamp();
    setLastUpdated(ts);

    const updatedNotes = serializeVehicleBlockNotes({
      blockStatus: 'Regularizado',
      reason: block.reason,
      docType: block.docType,
      protocol: block.protocol,
      responsible: block.responsible,
      observation: block.observation,
      regularizedAt,
      regularizedNotes,
      vehicleId: block.vehicleId,
    });

    const patch: Partial<LegalizedDocumentRecord> = {
      notes: updatedNotes,
      expiryDate: newExpiryDate ?? existingDoc.expiryDate,
    };
    if (fileDataUrl) {
      patch.fileName = fileName;
      patch.fileType = fileType;
      patch.fileSize = fileSize;
      patch.fileDataUrl = fileDataUrl;
    }

    const existingLegalized = legalizedDocs.find((d) => d.id === existingDoc.id);
    if (existingLegalized) {
      void updateLegalizedDocInFirestore(
        existingLegalized,
        patch,
        SHARED_WORKSPACE_ID,
        ts
      ).catch(captureAsyncError);
    }

    // Update matching expired/expiring VehicleDocumentRecord if found
    const matchingDocRecord = documents.find(
      (d) =>
        d.plate.toUpperCase() === block.plate.toUpperCase() &&
        d.type.toLowerCase() === block.docType.toLowerCase() &&
        d.status !== 'Regular'
    );
    if (matchingDocRecord) {
      void updateDocumentInFirestore(
        matchingDocRecord.id,
        'Regular',
        newExpiryDate || matchingDocRecord.expiryDate,
        SHARED_WORKSPACE_ID,
        ts
      ).catch(captureAsyncError);
    }

    const remainingActive = parsedBlockRecords.find(
      (b) =>
        b.id !== block.id &&
        b.blockStatus === 'Bloqueado' &&
        (b.vehicleId === block.vehicleId ||
          b.plate.toUpperCase() === block.plate.toUpperCase())
    );
    const target = rawVehicles.find(
      (v) =>
        v.id === block.vehicleId ||
        v.plate.toUpperCase() === block.plate.toUpperCase()
    );
    if (target) {
      if (remainingActive) {
        void setVehicleLockStatusInFirestore(
          target,
          true,
          `Bloqueado (${remainingActive.reason}: ${remainingActive.docType})`,
          SHARED_WORKSPACE_ID,
          ts
        ).catch(captureAsyncError);
      } else {
        void setVehicleLockStatusInFirestore(
          target,
          false,
          'Ativo',
          SHARED_WORKSPACE_ID,
          ts
        ).catch(captureAsyncError);
      }
    }
  };

  const handleDeleteBlockRecord = (block: {
    id: string;
    vehicleId: string;
    plate: string;
    blockStatus: 'Bloqueado' | 'Regularizado';
  }) => {
    if (!guardWrite()) return;
    const ts = nowTimestamp();
    setLastUpdated(ts);
    const existing = legalizedDocs.find((d) => d.id === block.id);
    void deleteLegalizedDocInFirestore(
      block.id,
      SHARED_WORKSPACE_ID,
      ts,
      existing?.rawFileDataUrl
    ).catch(captureAsyncError);

    if (block.blockStatus === 'Bloqueado') {
      const remainingActive = parsedBlockRecords.find(
        (b) =>
          b.id !== block.id &&
          b.blockStatus === 'Bloqueado' &&
          (b.vehicleId === block.vehicleId ||
            b.plate.toUpperCase() === block.plate.toUpperCase())
      );
      const target = rawVehicles.find(
        (v) =>
          v.id === block.vehicleId ||
          v.plate.toUpperCase() === block.plate.toUpperCase()
      );
      if (target && !remainingActive) {
        void setVehicleLockStatusInFirestore(
          target,
          false,
          'Ativo',
          SHARED_WORKSPACE_ID,
          ts
        ).catch(captureAsyncError);
      }
    }
  };

  const handleUpdateVehiclePhoto = (vehicleId: string, photoUrl: string) => {
    if (!guardWrite()) return;
    const target = rawVehicles.find((v) => v.id === vehicleId);
    if (!target || !photoUrl.startsWith('data:')) return;
    const ts = nowTimestamp();
    setLastUpdated(ts);

    void saveVehiclePhotoInFirestore(target, photoUrl, SHARED_WORKSPACE_ID, ts).catch(
      captureAsyncError
    );
  };

  const handleToggleChecklistItem = (vehicleId: string, key: ChecklistKey) => {
    if (!guardWrite()) return;
    const target = rawVehicles.find((v) => v.id === vehicleId);
    if (!target) return;
    const ts = nowTimestamp();
    setLastUpdated(ts);
    const nextChecklist = {
      ...target.checklist,
      [key]: !target.checklist[key],
    };

    void updateVehicleChecklistInFirestore(target, nextChecklist, SHARED_WORKSPACE_ID, ts).catch(
      captureAsyncError
    );
  };

  const handleMarkAllChecklist = (vehicleId: string, value: boolean) => {
    if (!guardWrite()) return;
    const target = rawVehicles.find((v) => v.id === vehicleId);
    if (!target) return;
    const ts = nowTimestamp();
    setLastUpdated(ts);
    const nextChecklist = {
      ...target.checklist,
      ...Object.fromEntries(
        getChecklistItemsForCategory(target.category).map((item) => [item.key, value])
      ),
    } as Vehicle['checklist'];

    void updateVehicleChecklistInFirestore(target, nextChecklist, SHARED_WORKSPACE_ID, ts).catch(
      captureAsyncError
    );
  };

  const handleUpdateDocument = (
    docId: string,
    status: DocumentStatus,
    expiryDate: string
  ) => {
    if (!guardWrite()) return;
    const ts = nowTimestamp();
    setLastUpdated(ts);

    void updateDocumentInFirestore(docId, status, expiryDate, SHARED_WORKSPACE_ID, ts).catch(
      captureAsyncError
    );
  };

  const handleAddDocument = (docRecord: VehicleDocumentRecord) => {
    if (!guardWrite()) return;
    const ts = nowTimestamp();
    setLastUpdated(ts);
    const targetVehicle = rawVehicles.find((v) => v.id === docRecord.vehicleId);
    const docOwnerId = targetVehicle?.ownerId || SHARED_WORKSPACE_ID;

    void addDocumentInFirestore(docRecord, docOwnerId, ts).catch(captureAsyncError);
  };

  const handleToggleEvidenceField = (
    vehicleId: string,
    field: 'crlv' | 'cnt' | 'antt',
    fileName?: string
  ) => {
    if (!guardWrite()) return;
    const target = evidences.find((e) => e.vehicleId === vehicleId);
    if (!target) return;
    const ts = nowTimestamp();
    setLastUpdated(ts);

    void toggleEvidenceFieldInFirestore(target, field, fileName, SHARED_WORKSPACE_ID, ts).catch(
      captureAsyncError
    );
  };

  const handleClearAllData = () => {
    if (!guardWrite()) return;
    const ts = nowTimestamp();
    setLastUpdated(ts);
    setSelectedVehicleId('');

    void clearAllFleetInFirestore(
      SHARED_WORKSPACE_ID,
      rawVehicles.map((v) => v.id),
      documents.map((d) => d.id),
      evidences.map((e) => e.vehicleId),
      ts,
      true
    ).catch(captureAsyncError);
  };

  const handleLoadDefaultFleet = () => {
    if (!guardWrite()) return;
    const ts = nowTimestamp();
    setLastUpdated(ts);

    void loadDefaultFleetToFirestore(
      SHARED_WORKSPACE_ID,
      ts,
      rawVehicles,
      documents,
      evidences
    ).catch(captureAsyncError);
  };

  const handleUpdateLegalizedDoc = (id: string, patch: Partial<LegalizedDocumentRecord>) => {
    if (!guardWrite()) return;
    const ts = nowTimestamp();
    setLastUpdated(ts);
    const existing = legalizedDocs.find((d) => d.id === id);
    if (!existing) return;

    void updateLegalizedDocInFirestore(existing, patch, SHARED_WORKSPACE_ID, ts).catch(
      captureAsyncError
    );
  };

  const handleAddLegalizedDocs = (items: LegalizedDocumentRecord[]) => {
    if (!guardWrite()) return;
    const baseName = (name: string) =>
      name
        .replace(/\.[^.]+$/, '')
        .trim()
        .toLowerCase();

    const remainingToAdd: LegalizedDocumentRecord[] = [];
    for (const item of items) {
      const pendingMatch = legalizedDocs.find(
        (existing) =>
          existing.folder === item.folder &&
          !existing.fileDataUrl &&
          baseName(existing.fileName) === baseName(item.fileName)
      );
      if (pendingMatch) {
        handleUpdateLegalizedDoc(pendingMatch.id, {
          fileName: item.fileName,
          fileType: item.fileType,
          fileSize: item.fileSize,
          fileDataUrl: item.fileDataUrl,
          uploadedAt: item.uploadedAt,
          notes:
            pendingMatch.notes.includes('clique em Anexar') ? item.notes : pendingMatch.notes,
        });
      } else {
        remainingToAdd.push(item);
      }
    }

    if (remainingToAdd.length === 0) return;

    const ts = nowTimestamp();
    setLastUpdated(ts);

    for (const item of remainingToAdd) {
      void addLegalizedDocInFirestore(item, SHARED_WORKSPACE_ID, ts).catch(captureAsyncError);
    }
  };

  const handleDeleteLegalizedDoc = (id: string) => {
    if (!guardWrite()) return;
    const ts = nowTimestamp();
    setLastUpdated(ts);
    const existing = legalizedDocs.find((d) => d.id === id);

    void deleteLegalizedDocInFirestore(
      id,
      SHARED_WORKSPACE_ID,
      ts,
      existing?.rawFileDataUrl
    ).catch(captureAsyncError);
  };

  const handleAddComplianceChecks = (items: ComplianceCheckRecord[]) => {
    if (!guardWrite()) return;
    if (items.length === 0) return;
    const ts = nowTimestamp();
    setLastUpdated(ts);

    void addComplianceChecksInFirestore(items, SHARED_WORKSPACE_ID, ts).catch(captureAsyncError);
  };

  const handleUpdateComplianceCheck = (
    id: string,
    patch: Partial<ComplianceCheckRecord>
  ) => {
    if (!guardWrite()) return;
    const existing = complianceChecks.find((r) => r.id === id);
    if (!existing) return;
    const ts = nowTimestamp();
    setLastUpdated(ts);

    void updateComplianceCheckInFirestore(existing, patch, SHARED_WORKSPACE_ID, ts).catch(
      captureAsyncError
    );
  };

  const handleDeleteComplianceCheck = (id: string) => {
    if (!guardWrite()) return;
    const ts = nowTimestamp();
    setLastUpdated(ts);

    void deleteComplianceCheckInFirestore(id, SHARED_WORKSPACE_ID, ts).catch(captureAsyncError);
  };

  const handleAddUser = (user: RegisteredUser) => {
    if (!guardWrite()) return;
    setRegisteredUsers((prev) => [...prev, user]);
  };

  const handleDeleteUser = (matricula: string) => {
    if (!guardWrite()) return;
    setRegisteredUsers((prev) =>
      prev.filter(
        (u) =>
          u.isSystemDefault ||
          u.matricula.trim().toUpperCase() !== matricula.trim().toUpperCase()
      )
    );
  };

  const handleSwitchRole = (
    role: 'usuario' | 'visita',
    name?: string,
    matricula?: string
  ) => {
    if (sessionBaseRole !== 'usuario') return;
    setCurrentUserRole(role);
    if (name) setCurrentUserName(name);
    if (matricula) setCurrentUserMatricula(matricula);
    if (role === 'visita') {
      setModalOpen(false);
      setImportModalOpen(false);
    }
  };

  const agendaOnlyAlertsSummary = useMemo(
    () => summarizeAgendaAlerts(agendaEventos, agendaNowMs),
    [agendaEventos, agendaNowMs]
  );

  const dailyOnlyAlertsSummary = useMemo(() => {
    const virtualDailyEventos = buildTodayDailyVirtualEventos(dailyDemands, agendaNowMs);
    return summarizeAgendaAlerts(virtualDailyEventos, agendaNowMs);
  }, [dailyDemands, agendaNowMs]);

  const dailyPendingTodayCount = useMemo(() => {
    const todayIso = getLocalIsoDate(new Date(agendaNowMs));
    return dailyDemands.filter((d) => !d.completedDates.includes(todayIso)).length;
  }, [dailyDemands, agendaNowMs]);

  const agendaAlertsSummary = useMemo(() => {
    const virtualDailyEventos = buildTodayDailyVirtualEventos(dailyDemands, agendaNowMs);
    return summarizeAgendaAlerts([...agendaEventos, ...virtualDailyEventos], agendaNowMs);
  }, [agendaEventos, dailyDemands, agendaNowMs]);

  const visibleAgendaBannerAlerts = useMemo(
    () =>
      agendaAlertsSummary.activeAlerts.filter(
        ({ evaluation }) =>
          evaluation.alertSignature && !dismissedAgendaSigs.includes(evaluation.alertSignature)
      ),
    [agendaAlertsSummary.activeAlerts, dismissedAgendaSigs]
  );

  useEffect(() => {
    const activeSigs = agendaAlertsSummary.activeAlerts
      .map((item) => item.evaluation.alertSignature)
      .filter((sig): sig is string => Boolean(sig));

    if (!agendaInitialTickRef.current) {
      agendaInitialTickRef.current = true;
      activeSigs.forEach((sig) => seenAgendaAlertSigsRef.current.add(sig));
      return;
    }

    let hasNewTrigger = false;
    for (const sig of activeSigs) {
      if (!seenAgendaAlertSigsRef.current.has(sig)) {
        seenAgendaAlertSigsRef.current.add(sig);
        hasNewTrigger = true;
      }
    }

    if (hasNewTrigger && isLoggedIn && agendaSoundEnabled) {
      playSoftAgendaChime();
    }
  }, [agendaAlertsSummary.activeAlerts, isLoggedIn, agendaSoundEnabled]);

  const handleCreateAgendaEvento = async (draft: AgendaEventoDraft) => {
    if (!guardWrite()) return;
    const optimisticId = `ag-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const nowIso = new Date().toISOString();
    const localRecord: AgendaEventoRecord = {
      ...draft,
      id: optimisticId,
      ownerId: SHARED_WORKSPACE_ID,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };

    try {
      const saved = await saveAgendaEventoInFirestore(draft, SHARED_WORKSPACE_ID);
      setAgendaEventos((prev) => {
        const exists = prev.some((e) => e.id === saved.id);
        const next = exists ? prev : [...prev, saved];
        next.sort((a, b) => `${a.data}T${a.hora}`.localeCompare(`${b.data}T${b.hora}`));
        saveLocalAgendaEventos(next);
        return next;
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.toLowerCase().includes('permission')) {
        setAgendaEventos((prev) => {
          const next = [...prev, localRecord];
          next.sort((a, b) => `${a.data}T${a.hora}`.localeCompare(`${b.data}T${b.hora}`));
          saveLocalAgendaEventos(next);
          return next;
        });
        setAgendaFirestoreNotice(
          'Compromisso salvo localmente neste navegador (publique firestore.rules para sincronizar na nuvem).'
        );
        return;
      }
      throw error;
    }
  };

  const handleUpdateAgendaEvento = async (id: string, draft: AgendaEventoDraft) => {
    if (!guardWrite()) return;
    setAgendaEventos((prev) => {
      const next = prev.map((item) =>
        item.id === id
          ? { ...item, ...draft, updatedAtIso: new Date().toISOString() }
          : item
      );
      next.sort((a, b) => `${a.data}T${a.hora}`.localeCompare(`${b.data}T${b.hora}`));
      saveLocalAgendaEventos(next);
      return next;
    });

    try {
      await updateAgendaEventoInFirestore(id, draft, SHARED_WORKSPACE_ID);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.toLowerCase().includes('permission')) {
        setAgendaFirestoreNotice(
          'Alteração salva localmente neste navegador (publique firestore.rules para sincronizar na nuvem).'
        );
        return;
      }
      throw error;
    }
  };

  const handleDeleteAgendaEvento = async (id: string) => {
    if (!guardWrite()) return;
    setAgendaEventos((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveLocalAgendaEventos(next);
      return next;
    });

    try {
      await deleteAgendaEventoInFirestore(id);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.toLowerCase().includes('permission')) {
        return;
      }
      throw error;
    }
  };

  const handleCreateDailyDemand = (draft: AgendaDemandaDiariaDraft) => {
    if (!guardWrite()) return;
    const record = createDailyDemandRecord(draft);
    setDailyDemands((prev) => {
      const next = [...prev, record].sort((a, b) => a.hora.localeCompare(b.hora));
      saveLocalDailyDemands(next);
      return next;
    });
  };

  const handleUpdateDailyDemand = (id: string, draft: AgendaDemandaDiariaDraft) => {
    if (!guardWrite()) return;
    const nowIso = new Date().toISOString();
    const validHoraFim =
      draft.horaFim && draft.horaFim >= draft.hora ? draft.horaFim : draft.hora;
    setDailyDemands((prev) => {
      const next = prev
        .map((item) =>
          item.id === id
            ? {
                ...item,
                titulo: draft.titulo.trim() || item.titulo,
                descricao: draft.descricao.trim(),
                hora: draft.hora,
                horaFim: validHoraFim,
                alertasAntesMinutos: draft.alertasAntesMinutos,
                categoria: draft.categoria,
                updatedAtIso: nowIso,
              }
            : item
        )
        .sort((a, b) => a.hora.localeCompare(b.hora));
      saveLocalDailyDemands(next);
      return next;
    });
  };

  const handleDeleteDailyDemand = (id: string) => {
    if (!guardWrite()) return;
    setDailyDemands((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveLocalDailyDemands(next);
      return next;
    });
  };

  const handleToggleDailyDemandToday = (demand: AgendaDemandaDiariaRecord) => {
    if (!guardWrite()) return;
    const nowDate = new Date();
    const todayIso = getLocalIsoDate(new Date(agendaNowMs));
    const alreadyDoneToday = demand.completedDates.includes(todayIso);
    const nowIso = nowDate.toISOString();
    const endTime = demand.horaFim && demand.horaFim >= demand.hora ? demand.horaFim : demand.hora;
    const endDt = parseEventDateTime(todayIso, endTime);
    const withinInterval = endDt ? nowDate.getTime() <= endDt.getTime() : true;

    setDailyDemands((prev) => {
      const next = prev.map((item) => {
        if (item.id !== demand.id) return item;
        const completedDates = alreadyDoneToday
          ? item.completedDates.filter((d) => d !== todayIso)
          : Array.from(new Set([...item.completedDates, todayIso])).sort();
        return {
          ...item,
          completedDates,
          updatedAtIso: nowIso,
        };
      });
      saveLocalDailyDemands(next);
      return next;
    });

    const historyEntryId = `${demand.id}:${todayIso}`;
    setDailyHistory((prev) => {
      const next = alreadyDoneToday
        ? prev.filter((h) => h.id !== historyEntryId)
        : [
            {
              id: historyEntryId,
              demandId: demand.id,
              titulo: demand.titulo,
              descricao: demand.descricao,
              categoria: demand.categoria,
              horaProgramada: formatTimeRangeLabel(demand.hora, endTime),
              horaInicioProgramada: demand.hora,
              horaFimProgramada: endTime,
              withinInterval,
              dateIso: todayIso,
              completedAtIso: nowIso,
            },
            ...prev.filter((h) => h.id !== historyEntryId),
          ];
      saveLocalDailyHistory(next);
      return next;
    });
  };

  const handleDeleteDailyHistoryItem = (historyId: string) => {
    if (!guardWrite()) return;
    setDailyHistory((prev) => {
      const next = prev.filter((h) => h.id !== historyId);
      saveLocalDailyHistory(next);
      return next;
    });
  };

  const manutencoesPendingCount = useMemo(
    () => manutencoes.filter((m) => m.status !== 'Concluída').length,
    [manutencoes]
  );

  const handleCreateManutencao = (draft: ManutencaoSolicitacaoDraft) => {
    if (!guardWrite()) return;
    const created = createManutencaoRecord(draft);
    setManutencoes((prev) => {
      const next = [created, ...prev];
      saveLocalManutencoes(next);
      return next;
    });
  };

  const handleUpdateManutencao = (id: string, draft: ManutencaoSolicitacaoDraft) => {
    if (!guardWrite()) return;
    const nowIso = new Date().toISOString();
    setManutencoes((prev) => {
      const next = prev.map((item) =>
        item.id === id
          ? {
              ...item,
              ...draft,
              updatedAtIso: nowIso,
            }
          : item
      );
      saveLocalManutencoes(next);
      return next;
    });
  };

  const handleDeleteManutencao = (id: string) => {
    if (!guardWrite()) return;
    setManutencoes((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveLocalManutencoes(next);
      return next;
    });
  };

  const handleChangeManutencaoStatus = (
    id: string,
    nextStatus: ManutencaoSolicitacaoStatus
  ) => {
    if (!guardWrite()) return;
    const nowIso = new Date().toISOString();
    setManutencoes((prev) => {
      const next = prev.map((item) =>
        item.id === id
          ? {
              ...item,
              status: nextStatus,
              updatedAtIso: nowIso,
              completedAtIso: nextStatus === 'Concluída' ? nowIso : undefined,
            }
          : item
      );
      saveLocalManutencoes(next);
      return next;
    });
  };

  const handleCreateSocorroRota = async (draft: SocorroEmRotaDraft) => {
    if (!guardWrite()) return;
    const optimisticId = `soc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const nowIso = new Date().toISOString();
    const localRecord: SocorroEmRotaRecord = {
      ...draft,
      id: optimisticId,
      ownerId: SHARED_WORKSPACE_ID,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };

    try {
      const saved = await saveSocorroRotaInFirestore(draft, SHARED_WORKSPACE_ID);
      setSocorrosRota((prev) => {
        const exists = prev.some((r) => r.id === saved.id);
        const next = exists ? prev : [saved, ...prev];
        next.sort((a, b) => b.occurredDate.localeCompare(a.occurredDate));
        saveLocalSocorrosRota(next);
        return next;
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.toLowerCase().includes('permission')) {
        setSocorrosRota((prev) => {
          const next = [localRecord, ...prev];
          next.sort((a, b) => b.occurredDate.localeCompare(a.occurredDate));
          saveLocalSocorrosRota(next);
          return next;
        });
        setSocorrosFirestoreNotice(
          'Atendimento salvo localmente neste navegador (publique firestore.rules para sincronizar na nuvem).'
        );
        return;
      }
      throw error;
    }
  };

  const handleUpdateSocorroRota = async (id: string, draft: SocorroEmRotaDraft) => {
    if (!guardWrite()) return;
    setSocorrosRota((prev) => {
      const next = prev
        .map((item) =>
          item.id === id
            ? { ...item, ...draft, updatedAtIso: new Date().toISOString() }
            : item
        )
        .sort((a, b) => b.occurredDate.localeCompare(a.occurredDate));
      saveLocalSocorrosRota(next);
      return next;
    });

    try {
      await updateSocorroRotaInFirestore(id, draft, SHARED_WORKSPACE_ID);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.toLowerCase().includes('permission')) {
        setSocorrosFirestoreNotice(
          'Alteração salva localmente neste navegador (publique firestore.rules para sincronizar na nuvem).'
        );
        return;
      }
      throw error;
    }
  };

  const handleDeleteSocorroRota = async (id: string) => {
    if (!guardWrite()) return;
    setSocorrosRota((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveLocalSocorrosRota(next);
      return next;
    });

    try {
      await deleteSocorroRotaInFirestore(id);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.toLowerCase().includes('permission')) {
        return;
      }
      throw error;
    }
  };

  const handleCreateFocoCliente = (draft: FocoClienteDraft) => {
    if (!guardWrite()) return;
    const created = createFocoClienteRecord(draft);
    setFocoClienteRecords((prev) => {
      const next = [created, ...prev];
      saveLocalFocoClienteRecords(next);
      return next;
    });
  };

  const handleUpdateFocoCliente = (id: string, draft: FocoClienteDraft) => {
    if (!guardWrite()) return;
    const nowIso = new Date().toISOString();
    setFocoClienteRecords((prev) => {
      const next = prev.map((item) =>
        item.id === id
          ? {
              ...item,
              ...draft,
              updatedAtIso: nowIso,
            }
          : item
      );
      saveLocalFocoClienteRecords(next);
      return next;
    });
  };

  const handleDeleteFocoCliente = (id: string) => {
    if (!guardWrite()) return;
    setFocoClienteRecords((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveLocalFocoClienteRecords(next);
      return next;
    });
  };

  const handleLogout = () => {
    setSettingsModalOpen(false);
    setModalOpen(false);
    setImportModalOpen(false);
    setIsLoggedIn(false);
  };

  if (!isLoggedIn) {
    return (
      <LoginScreen
        users={registeredUsers}
        onLogin={(user) => {
          setSessionBaseRole(user.role);
          setCurrentUserRole(user.role);
          setCurrentUserName(user.name);
          setCurrentUserMatricula(user.matricula);
          setSettingsModalOpen(false);
          setReadOnlyNotice(null);
          setIsLoggedIn(true);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex bg-[#EEF3F9] text-slate-900">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={(sec) => {
          if (sec === 'bloco-1') setBloco1Group(null);
          if (sec === 'bloco-2') setBloco2Group(null);
          setActiveSection(sec);
        }}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onLogout={handleLogout}
        onOpenSettings={() => setSettingsModalOpen(true)}
        notasAlertCount={{
          dueToday: notasDueSummary.dueTodayCount,
          overdue: notasDueSummary.overdueCount,
        }}
        agendaAlertCount={{
          active: agendaOnlyAlertsSummary.activeCount,
          overdue: agendaOnlyAlertsSummary.overdueCount,
        }}
        dailyAlertCount={{
          pendingToday: dailyPendingTodayCount,
          urgent: dailyOnlyAlertsSummary.activeCount + dailyOnlyAlertsSummary.overdueCount,
        }}
        manutencoesPendingCount={manutencoesPendingCount}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <HeaderBar
          activeSection={activeSection}
          lastUpdated={lastUpdated}
          onSelectSection={setActiveSection}
          onToggleMenu={() => setMobileMenuOpen(true)}
          userRole={currentUserRole}
        />

        <main className="flex-1 flex flex-col px-4 py-2.5 sm:px-5 sm:py-2.5 w-full">
          {firestoreLoaded &&
            visibleAgendaBannerAlerts.length > 0 &&
            activeSection !== 'agenda' &&
            activeSection !== 'demandas-diarias' && (
              <div
                role="alert"
                className="mb-3 rounded-xl border-2 border-amber-400 bg-amber-50 px-4 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 shadow-xs no-print"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
                    <BellRing className="w-4 h-4" />
                  </div>
                  <div className="text-xs text-amber-950 min-w-0">
                    <span className="font-bold">
                      Agenda e Demandas ({visibleAgendaBannerAlerts.length}{' '}
                      {visibleAgendaBannerAlerts.length === 1 ? 'alerta ativo' : 'alertas ativos'}):
                    </span>{' '}
                    <span className="text-amber-900">
                      {visibleAgendaBannerAlerts
                        .slice(0, 2)
                        .map(
                          ({ evento, evaluation }) =>
                            `${evento.titulo} (${evento.hora} · ${evaluation.countdownLabel})`
                        )
                        .join(' | ')}
                      {visibleAgendaBannerAlerts.length > 2
                        ? ` +${visibleAgendaBannerAlerts.length - 2}`
                        : ''}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-end sm:self-auto">
                  {visibleAgendaBannerAlerts.some(({ evento }) => !evento.id.startsWith('daily:')) && (
                    <button
                      type="button"
                      onClick={() => setActiveSection('agenda')}
                      className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Abrir Agenda
                    </button>
                  )}
                  {visibleAgendaBannerAlerts.some(({ evento }) => evento.id.startsWith('daily:')) && (
                    <button
                      type="button"
                      onClick={() => setActiveSection('demandas-diarias')}
                      className="px-3 py-1.5 rounded-lg bg-[#0231cc] hover:bg-[#012499] text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Abrir Demandas Diárias
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const sigs = visibleAgendaBannerAlerts
                        .map((item) => item.evaluation.alertSignature)
                        .filter((s): s is string => Boolean(s));
                      setDismissedAgendaSigs((prev) => Array.from(new Set([...prev, ...sigs])));
                    }}
                    aria-label="Silenciar alertas atuais"
                    className="p-1.5 rounded-lg text-amber-800 hover:bg-amber-200/70 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          {firestoreLoaded &&
            notasDueSummary.dueTodayCount > 0 &&
            activeSection !== 'notas-postadas' &&
            !dismissedDueBanner && (
              <div
                role="alert"
                className="mb-3 rounded-xl border-2 border-amber-400 bg-amber-50 px-4 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 shadow-xs no-print"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
                    <BellRing className="w-4 h-4" />
                  </div>
                  <div className="text-xs text-amber-950 min-w-0">
                    <span className="font-bold">
                      Alerta de Vencimento: {notasDueSummary.dueTodayCount}{' '}
                      {notasDueSummary.dueTodayCount === 1
                        ? 'nota vence hoje e está para vencer!'
                        : 'notas vencem hoje e estão para vencer!'}
                    </span>{' '}
                    <span className="text-amber-900">
                      (
                      {notasDueSummary.dueTodayItems
                        .slice(0, 3)
                        .map((n) => `${n.fornecedor} · ${n.tipo} ${n.numero} · R$ ${n.valor}`)
                        .join(' | ')}
                      {notasDueSummary.dueTodayCount > 3
                        ? ` +${notasDueSummary.dueTodayCount - 3}`
                        : ''}
                      )
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setActiveSection('notas-postadas')}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Abrir Notas Postadas
                  </button>
                  <button
                    type="button"
                    onClick={() => setDismissedDueBanner(true)}
                    aria-label="Dispensar aviso"
                    className="p-1.5 rounded-lg text-amber-800 hover:bg-amber-200/70 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          {!firestoreLoaded ? (
            <div className="flex-1 flex flex-col items-center justify-center rounded-2xl bg-white border border-slate-200/90 p-10 min-h-[360px] text-center shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="relative w-24 h-24 flex items-center justify-center mb-4">
                <div className="absolute inset-0 rounded-full border-[3.5px] border-blue-100" />
                <div className="absolute inset-0 rounded-full border-[3.5px] border-[#2455F5] border-t-transparent animate-spin" />
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#0231cc] via-[#0231cc] to-[#2455F5] flex items-center justify-center shadow-[0_6px_18px_rgba(2,49,204,0.28)]">
                  <PauBrasilTreeMark className="w-9 h-9 drop-shadow-sm" />
                </div>
              </div>
              <div className="text-sm tracking-[0.16em] text-[#0231cc] leading-none">
                <span className="font-light">PAU</span>
                <span className="font-extrabold">BRASIL</span>
              </div>
              <p className="text-xs font-medium text-slate-500 mt-2">
                Carregando dados do banco de dados...
              </p>
            </div>
          ) : (
            <>
              {activeSection === 'bloco-1' && (
                <Bloco1HubView
                  onSelectSection={setActiveSection}
                  vehiclesCount={vehicles.length}
                  complianceCount={complianceChecks.length}
                  visualStandardsCount={visualStandardDocs.length}
                  safetyChecksCount={
                    safetyCheckDocs.length > 0
                      ? safetyCheckDocs.length
                      : SAFETY_CHECK_SEED_ROWS.length
                  }
                  outOfStandardPlanCount={planoForaPadraoDocs.length}
                  progressiveImprovementCount={melhoriaProgressivaDocs.length}
                  problemStratificationCount={problemStratificationCount}
                  updatedAssetChecklistCount={updatedAssetChecklistCount}
                  qualityIvPct={qualityIvPct}
                  repairIvPct={repairIvPct}
                  dtoCount={dtoCount}
                  activeGroup={bloco1Group}
                  onSelectGroup={setBloco1Group}
                />
              )}

              {activeSection === 'bloco-2' && (
                <Bloco2HubView
                  onSelectSection={setActiveSection}
                  activeGroup={bloco2Group}
                  onSelectGroup={setBloco2Group}
                />
              )}

              {activeSection === 'plano-acao' && (
                <PlanoAcaoView
                  planos={planosAcao}
                  vehicles={vehicles}
                  firestoreError={planosAcaoError}
                  readOnly={currentUserRole === 'visita'}
                  onReadOnlyBlocked={() => {
                    guardWrite();
                  }}
                />
              )}

              {activeSection === 'notas-postadas' && (
                <NotasPostadasView
                  readOnly={currentUserRole === 'visita'}
                  onReadOnlyBlocked={() => {
                    guardWrite();
                  }}
                />
              )}

              {activeSection === 'agenda' && (
                <AgendaView
                  eventos={agendaEventos}
                  nowMs={agendaNowMs}
                  soundEnabled={agendaSoundEnabled}
                  onToggleSound={() => setAgendaSoundEnabled((prev) => !prev)}
                  onCreateEvento={handleCreateAgendaEvento}
                  onUpdateEvento={handleUpdateAgendaEvento}
                  onDeleteEvento={handleDeleteAgendaEvento}
                  firestoreNotice={agendaFirestoreNotice}
                  readOnly={currentUserRole === 'visita'}
                  onReadOnlyBlocked={() => {
                    guardWrite();
                  }}
                />
              )}

              {activeSection === 'demandas-diarias' && (
                <DailyDemandsView
                  dailyDemands={dailyDemands}
                  dailyHistory={dailyHistory}
                  nowMs={agendaNowMs}
                  soundEnabled={agendaSoundEnabled}
                  onToggleSound={() => setAgendaSoundEnabled((prev) => !prev)}
                  onCreateDailyDemand={handleCreateDailyDemand}
                  onUpdateDailyDemand={handleUpdateDailyDemand}
                  onDeleteDailyDemand={handleDeleteDailyDemand}
                  onToggleDailyDemandToday={handleToggleDailyDemandToday}
                  onDeleteDailyHistoryItem={handleDeleteDailyHistoryItem}
                  readOnly={currentUserRole === 'visita'}
                  onReadOnlyBlocked={() => {
                    guardWrite();
                  }}
                />
              )}

              {activeSection === 'manutencoes' && (
                <ManutencoesView
                  vehicles={vehicles}
                  manutencoes={manutencoes}
                  onCreateManutencao={handleCreateManutencao}
                  onUpdateManutencao={handleUpdateManutencao}
                  onDeleteManutencao={handleDeleteManutencao}
                  onChangeStatus={handleChangeManutencaoStatus}
                  readOnly={currentUserRole === 'visita'}
                  onReadOnlyBlocked={() => {
                    guardWrite();
                  }}
                />
              )}

              {activeSection === 'documentos-legalizados' && (
                <LegalizedDocumentsView
                  records={legalized111Docs}
                  vehicles={vehicles}
                  onAddRecords={handleAddLegalizedDocs}
                  onUpdateRecord={handleUpdateLegalizedDoc}
                  onDeleteRecord={handleDeleteLegalizedDoc}
                />
              )}

              {activeSection === 'processo-garantia' && (
                <ProcessGuaranteeView />
              )}

              {activeSection === 'laudo-vigilancia' && (
                <SanitaryLaudoView
                  records={sanitaryLaudoDocs}
                  vehicles={vehicles}
                  onAddRecords={handleAddLegalizedDocs}
                  onUpdateRecord={handleUpdateLegalizedDoc}
                  onDeleteRecord={handleDeleteLegalizedDoc}
                />
              )}

              {activeSection === 'check-conformidade' && (
                <ComplianceCheckView
                  records={complianceChecks}
                  vehicles={vehicles}
                  onAddRecords={handleAddComplianceChecks}
                  onUpdateRecord={handleUpdateComplianceCheck}
                  onDeleteRecord={handleDeleteComplianceCheck}
                />
              )}

              {activeSection === 'padroes-equipamentos' && (
                <EquipmentStandardsView
                  records={equipmentStandardDocs}
                  onAddRecords={handleAddLegalizedDocs}
                  onUpdateRecord={handleUpdateLegalizedDoc}
                  onDeleteRecord={handleDeleteLegalizedDoc}
                />
              )}

              {activeSection === 'padroes-visuais' && (
                <VisualStandardsView
                  records={visualStandardDocs}
                  vehicles={vehicles}
                  onAddRecords={handleAddLegalizedDocs}
                  onUpdateRecord={handleUpdateLegalizedDoc}
                  onDeleteRecord={handleDeleteLegalizedDoc}
                />
              )}

              {activeSection === 'lista-requisitos' && (
                <QualitySafetyRequirementsView
                  records={safetyCheckDocs}
                  blitzRecords={blitzEntregaDocs}
                  blitzPuxadaRecords={blitzPuxadaDocs}
                  blitzEmpilhadeiraRecords={blitzEmpilhadeiraDocs}
                  caminhoesRecords={caminhoesDocs}
                  puxadaCheckRecords={puxadaCheckDocs}
                  vehicles={vehicles}
                  onAddRecords={handleAddLegalizedDocs}
                  onUpdateRecord={handleUpdateLegalizedDoc}
                  onDeleteRecord={handleDeleteLegalizedDoc}
                />
              )}

              {activeSection === 'plano-acao-fora-padrao' && (
                <OutOfStandardActionPlanView
                  vehicles={vehicles}
                  planDocs={planoForaPadraoDocs}
                  visualStandardDocs={visualStandardDocs}
                  blitzEntregaDocs={blitzEntregaDocs}
                  blitzPuxadaDocs={blitzPuxadaDocs}
                  blitzEmpilhadeiraDocs={blitzEmpilhadeiraDocs}
                  caminhoesDocs={caminhoesDocs}
                  puxadaCheckDocs={puxadaCheckDocs}
                  onAddRecords={handleAddLegalizedDocs}
                  onUpdateRecord={handleUpdateLegalizedDoc}
                  onDeleteRecord={handleDeleteLegalizedDoc}
                  readOnly={currentUserRole === 'visita'}
                  onReadOnlyBlocked={() => {
                    guardWrite();
                  }}
                />
              )}

              {activeSection === 'melhoria-progressiva' && (
                <EquipmentStandardsView
                  records={melhoriaProgressivaDocs}
                  onAddRecords={handleAddLegalizedDocs}
                  onUpdateRecord={handleUpdateLegalizedDoc}
                  onDeleteRecord={handleDeleteLegalizedDoc}
                  folder="MELHORIA PROGRESSIVA"
                  idPrefix="mp-"
                  headerTitle="1.3 · Item 2 — MELHORIA PROGRESSIVA"
                  headerSubtitle="Bloco 1 · Parte 1.3 · Item 2 — DPO Pilar Frota: Padrão Gestão de Checklists e documentos oficiais"
                  modalHeaderTitle="Anexar Documento — 1.3 · Item 2 — Melhoria Progressiva"
                  dropHeadline="Arraste e solte o arquivo Word (.docx) ou PDF aqui para salvar em 1.3 · Item 2 — MELHORIA PROGRESSIVA"
                  emptyTitle="Nenhum documento anexado em 1.3 · Item 2 — Melhoria Progressiva"
                  summaryAriaLabel="Resumo de Melhoria Progressiva"
                  defaultNotesPlaceholder="Ex.: DPO - Pilar Frota - Padrão Gestão de Checklists..."
                />
              )}

              {activeSection === 'politica-pecas' && (
                <EquipmentStandardsView
                  records={politicaPecasDocs}
                  onAddRecords={handleAddLegalizedDocs}
                  onUpdateRecord={handleUpdateLegalizedDoc}
                  onDeleteRecord={handleDeleteLegalizedDoc}
                  folder="POLÍTICA DE PEÇAS E REPOSIÇÕES"
                  idPrefix="ppr-"
                  headerTitle="2.4 · Item 1 — POLÍTICA DE PEÇAS E REPOSIÇÕES"
                  headerSubtitle="Bloco 2 · Parte 2.4 · Item 1 — Política padrão de peças e reposições e documentos técnicos da frota (Word / PDF)"
                  modalHeaderTitle="Anexar Documento — 2.4 · Item 1 — Política de Peças e Reposições"
                  dropHeadline="Arraste e solte o arquivo Word (.docx) ou PDF aqui para salvar em 2.4 · Item 1 — POLÍTICA DE PEÇAS E REPOSIÇÕES"
                  emptyTitle="Nenhum documento anexado em 2.4 · Item 1 — Política de Peças e Reposições"
                  summaryAriaLabel="Resumo da Política de Peças e Reposições"
                  defaultNotesPlaceholder="Ex.: Política padrão de peças e reposições da frota..."
                />
              )}

              {activeSection === 'politica-inventario' && (
                <PoliticaInventarioView />
              )}

              {activeSection === 'ic-iv-pecas' && (
                <IcIvPecasView
                  records={icIvPecasDocs}
                  vehicles={vehicles}
                  onAddRecords={handleAddLegalizedDocs}
                  onUpdateRecord={handleUpdateLegalizedDoc}
                />
              )}

              {activeSection === 'padrao-manutencao-corretiva' && (
                <EquipmentStandardsView
                  records={padraoManutencaoCorretivaDocs}
                  onAddRecords={handleAddLegalizedDocs}
                  onUpdateRecord={handleUpdateLegalizedDoc}
                  onDeleteRecord={handleDeleteLegalizedDoc}
                  folder="PADRÃO MANUTENÇÃO CORRETIVA"
                  idPrefix="pmc-"
                  headerTitle="2.1.1 — PADRÃO DE MANUTENÇÃO CORRETIVA"
                  headerSubtitle="Bloco 2 · 2.1.1 — Padrões de manutenção corretiva definidos (Entrega e Puxada / Armazém — Word / PDF)"
                  modalHeaderTitle="Anexar Documento — 2.1.1 — Padrão de Manutenção Corretiva"
                  dropHeadline="Arraste e solte os arquivos Word (.docx) ou PDF aqui para salvar em 2.1.1 — PADRÃO DE MANUTENÇÃO CORRETIVA"
                  emptyTitle="Nenhum documento anexado em 2.1.1 — Padrão de Manutenção Corretiva"
                  summaryAriaLabel="Resumo do Padrão de Manutenção Corretiva"
                  defaultNotesPlaceholder="Ex.: DPO - Pilar Frota - Padrão Manutenção Corretiva (Entrega e Puxada / Armazém)..."
                />
              )}

              {activeSection === 'padrao-manutencao-preventiva' && (
                <EquipmentStandardsView
                  records={padraoManutencaoPreventivaDocs}
                  onAddRecords={handleAddLegalizedDocs}
                  onUpdateRecord={handleUpdateLegalizedDoc}
                  onDeleteRecord={handleDeleteLegalizedDoc}
                  folder="PADRÃO MANUTENÇÃO PREVENTIVA"
                  idPrefix="pmp-"
                  headerTitle="2.2.1 — PADRÃO DE MANUTENÇÃO PREVENTIVA"
                  headerSubtitle="Bloco 2 · 2.2.1 — Padrões de manutenção preventiva definidos para a frota (Word / PDF)"
                  modalHeaderTitle="Anexar Documento — 2.2.1 — Padrão de Manutenção Preventiva"
                  dropHeadline="Arraste e solte os arquivos Word (.docx) ou PDF aqui para salvar em 2.2.1 — PADRÃO DE MANUTENÇÃO PREVENTIVA"
                  emptyTitle="Nenhum documento anexado em 2.2.1 — Padrão de Manutenção Preventiva"
                  summaryAriaLabel="Resumo do Padrão de Manutenção Preventiva"
                  defaultNotesPlaceholder="Ex.: DPO - Pilar Frota - Padrão de Manutenção Preventiva..."
                />
              )}

              {activeSection === 'padrao-socorro-rota' && (
                <EquipmentStandardsView
                  records={padraoSocorroRotaDocs}
                  onAddRecords={handleAddLegalizedDocs}
                  onUpdateRecord={handleUpdateLegalizedDoc}
                  onDeleteRecord={handleDeleteLegalizedDoc}
                  folder="PADRÃO SOCORRO EM ROTA"
                  idPrefix="psr-"
                  headerTitle="2.3.1 — PADRÃO SOCORRO EM ROTA"
                  headerSubtitle="Bloco 2 · 2.3.1 — Padrão oficial de socorro em rota e atendimento emergencial da frota (Word / PDF)"
                  modalHeaderTitle="Anexar Documento — 2.3.1 — Padrão Socorro em Rota"
                  dropHeadline="Arraste e solte os arquivos Word (.docx) ou PDF aqui para salvar em 2.3.1 — PADRÃO SOCORRO EM ROTA"
                  emptyTitle="Nenhum documento anexado em 2.3.1 — Padrão Socorro em Rota"
                  summaryAriaLabel="Resumo do Padrão Socorro em Rota"
                  defaultNotesPlaceholder="Ex.: DPO - Pilar Frota - Padrão de Socorro em Rota..."
                />
              )}

              {activeSection === 'manutencoes-sistema-frota' && (
                <ManutencoesSistemaFrotaView
                  planos={planosAcao}
                  vehicles={vehicles}
                  firestoreError={planosAcaoError}
                  readOnly={currentUserRole === 'visita'}
                  onReadOnlyBlocked={() => {
                    guardWrite();
                  }}
                />
              )}

              {activeSection === 'pasta-p-preventiva' && (
                <PastaPPreventivaView onSelectSection={setActiveSection} />
              )}

              {activeSection === 'plano-manutencao-preventiva-digital' && (
                <PlanoManutencaoDigitalView
                  vehicles={vehicles}
                  manutencoes={manutencoes}
                  readOnly={currentUserRole === 'visita'}
                  onReadOnlyBlocked={() => {
                    guardWrite();
                  }}
                />
              )}

              {activeSection === 'acompanhamento-socorro-rota' && (
                <SocorroEmRotaView
                  vehicles={vehicles}
                  records={socorrosRota}
                  onCreateRecord={handleCreateSocorroRota}
                  onUpdateRecord={handleUpdateSocorroRota}
                  onDeleteRecord={handleDeleteSocorroRota}
                  firestoreNotice={socorrosFirestoreNotice}
                  lastUpdated={lastUpdated}
                  readOnly={currentUserRole === 'visita'}
                  onReadOnlyBlocked={() => {
                    guardWrite();
                  }}
                />
              )}

              {activeSection === 'foco-cliente' && (
                <FocoClienteView
                  vehicles={vehicles}
                  records={focoClienteRecords}
                  onCreateRecord={handleCreateFocoCliente}
                  onUpdateRecord={handleUpdateFocoCliente}
                  onDeleteRecord={handleDeleteFocoCliente}
                  readOnly={currentUserRole === 'visita'}
                  onReadOnlyBlocked={() => {
                    guardWrite();
                  }}
                />
              )}

              {activeSection === 'estratificacao-problemas' && (
                <ProblemStratificationView
                  vehicles={vehicles}
                  blitzEntregaDocs={blitzEntregaDocs}
                  blitzPuxadaDocs={blitzPuxadaDocs}
                  blitzEmpilhadeiraDocs={blitzEmpilhadeiraDocs}
                  caminhoesDocs={caminhoesDocs}
                  puxadaCheckDocs={puxadaCheckDocs}
                  estratificacaoDocs={estratificacaoDocs}
                  onAddRecords={handleAddLegalizedDocs}
                  onUpdateRecord={handleUpdateLegalizedDoc}
                  onDeleteRecord={handleDeleteLegalizedDoc}
                />
              )}

              {activeSection === 'checklist-atualizado-ativos' && (
                <UpdatedAssetChecklistView
                  vehicles={vehicles}
                  checklistDocs={checklistAtivosDocs}
                  onAddRecords={handleAddLegalizedDocs}
                  onUpdateRecord={handleUpdateLegalizedDoc}
                  onDeleteRecord={handleDeleteLegalizedDoc}
                  readOnly={currentUserRole === 'visita'}
                  onReadOnlyBlocked={() => {
                    guardWrite();
                  }}
                />
              )}

              {activeSection === 'qualidade-iv' && (
                <QualityIvView
                  vehicles={vehicles}
                  complianceChecks={complianceChecks}
                  safetyCheckDocs={safetyCheckDocs}
                  visualStandardDocs={visualStandardDocs}
                  blitzEntregaDocs={blitzEntregaDocs}
                  blitzPuxadaDocs={blitzPuxadaDocs}
                  blitzEmpilhadeiraDocs={blitzEmpilhadeiraDocs}
                  caminhoesDocs={caminhoesDocs}
                  puxadaCheckDocs={puxadaCheckDocs}
                  estratificacaoDocs={estratificacaoDocs}
                  onAddRecords={handleAddLegalizedDocs}
                  onUpdateRecord={handleUpdateLegalizedDoc}
                />
              )}

              {activeSection === 'tempo-reparo-iv' && (
                <RepairIvView
                  vehicles={vehicles}
                  blitzEntregaDocs={blitzEntregaDocs}
                  blitzPuxadaDocs={blitzPuxadaDocs}
                  blitzEmpilhadeiraDocs={blitzEmpilhadeiraDocs}
                  caminhoesDocs={caminhoesDocs}
                  puxadaCheckDocs={puxadaCheckDocs}
                  estratificacaoDocs={estratificacaoDocs}
                  onAddRecords={handleAddLegalizedDocs}
                  onUpdateRecord={handleUpdateLegalizedDoc}
                />
              )}

              {activeSection === 'dto' && (
                <DtoView
                  vehicles={vehicles}
                  dtoDocs={dtoDocs}
                  onAddRecords={handleAddLegalizedDocs}
                  onUpdateRecord={handleUpdateLegalizedDoc}
                  onDeleteRecord={handleDeleteLegalizedDoc}
                />
              )}

              {activeSection === 'descarte-oleo-pneu' && <WasteOilTireView />}

              {activeSection === 'conformidade-documental' && (
                <DocumentConformityView
                  vehicles={vehicles}
                  documents={documents}
                  complianceChecks={complianceChecks}
                  blockRecords={parsedBlockRecords}
                  conformityDocs={conformidadeDocs}
                  onAddRecords={handleAddLegalizedDocs}
                  onUpdateRecord={handleUpdateLegalizedDoc}
                  onDeleteRecord={handleDeleteLegalizedDoc}
                  readOnly={currentUserRole === 'visita'}
                  onReadOnlyBlocked={() => {
                    guardWrite();
                  }}
                />
              )}

              {activeSection === 'visao-geral' && (
                <OverviewView
                  vehicles={vehicles}
                  documents={documents}
                  evidences={evidences}
                  filters={filters}
                  selectedVehicleId={selectedVehicleId}
                  onFiltersChange={setFilters}
                  onSelectVehicle={setSelectedVehicleId}
                  onToggleChecklistItem={handleToggleChecklistItem}
                  onNavigate={setActiveSection}
                  onEditVehicle={(v) => {
                    if (!guardWrite()) return;
                    setEditingVehicle(v);
                    setModalOpen(true);
                  }}
                  onUpdateVehiclePhoto={handleUpdateVehiclePhoto}
                  onAddVehicle={() => {
                    if (!guardWrite()) return;
                    setEditingVehicle(null);
                    setModalOpen(true);
                  }}
                  onOpenImportModal={() => {
                    if (!guardWrite()) return;
                    setImportModalOpen(true);
                  }}
                  onLoadDefaultFleet={handleLoadDefaultFleet}
                  readOnly={currentUserRole === 'visita'}
                  onReadOnlyBlocked={() => {
                    guardWrite();
                  }}
                />
              )}

              {activeSection === 'cadastro' && (
                <FleetRegistryView
                  vehicles={vehicles}
                  onAddVehicle={() => {
                    if (!guardWrite()) return;
                    setEditingVehicle(null);
                    setModalOpen(true);
                  }}
                  onImportPlanilha={() => {
                    if (!guardWrite()) return;
                    setImportModalOpen(true);
                  }}
                  onLoadDefaultFleet={handleLoadDefaultFleet}
                  onClearAllFleet={handleClearAllData}
                  onEditVehicle={(v) => {
                    if (!guardWrite()) return;
                    setEditingVehicle(v);
                    setModalOpen(true);
                  }}
                  onDeleteVehicle={handleDeleteVehicle}
                  onToggleStatus={handleToggleVehicleStatus}
                  onInspectVehicle={(id) => {
                    setSelectedVehicleId(id);
                    setActiveSection('visao-geral');
                  }}
                />
              )}

              {activeSection === 'bloqueios' && (
                <VehicleBlockView
                  vehicles={vehicles}
                  documents={documents}
                  blockDocs={bloqueioDocs}
                  onLockVehicle={handleLockVehicle}
                  onUnlockVehicle={handleUnlockVehicle}
                  onDeleteBlockRecord={handleDeleteBlockRecord}
                  readOnly={currentUserRole === 'visita'}
                  onReadOnlyBlocked={() => {
                    guardWrite();
                  }}
                />
              )}

              {activeSection === 'documentos' && (
                <DocumentsView
                  documents={documents}
                  vehicles={vehicles}
                  onUpdateDocument={handleUpdateDocument}
                  onAddDocument={handleAddDocument}
                />
              )}

              {activeSection === 'evidencias' && (
                <EvidencesView
                  evidences={evidences}
                  onToggleEvidenceField={handleToggleEvidenceField}
                />
              )}

              {activeSection === 'checklists' && (
                <ChecklistsView
                  vehicles={vehicles}
                  selectedVehicleId={selectedVehicleId}
                  onSelectVehicle={setSelectedVehicleId}
                  onToggleChecklistItem={handleToggleChecklistItem}
                  onMarkAllChecklist={handleMarkAllChecklist}
                />
              )}
            </>
          )}
        </main>
      </div>

      <VehicleModal
        isOpen={modalOpen}
        editingVehicle={editingVehicle}
        onClose={() => {
          setModalOpen(false);
          setEditingVehicle(null);
        }}
        onSave={handleSaveVehicle}
      />

      <ImportFleetModal
        isOpen={importModalOpen}
        existingCount={vehicles.length}
        onClose={() => setImportModalOpen(false)}
        onConfirmImport={handleImportVehicles}
      />

      <UserSettingsModal
        isOpen={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        users={registeredUsers}
        onAddUser={handleAddUser}
        onDeleteUser={handleDeleteUser}
        currentRole={currentUserRole}
        sessionBaseRole={sessionBaseRole}
        currentUserName={currentUserName}
        currentUserMatricula={currentUserMatricula}
        onSwitchRole={handleSwitchRole}
        onLogout={handleLogout}
      />

      {readOnlyNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-[80] flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-900 shadow-lg"
        >
          <Lock className="w-4 h-4 text-amber-700 shrink-0" />
          <span>{readOnlyNotice}</span>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
