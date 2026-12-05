/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { Lock } from 'lucide-react';
import {
  ChecklistKey,
  ComplianceCheckRecord,
  DashboardFilters,
  DocumentStatus,
  LegalizedDocumentRecord,
  NavSection,
  PlanoAcaoRecord,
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
import { DocumentConformityView } from './components/DocumentConformityView';
import { OutOfStandardActionPlanView } from './components/OutOfStandardActionPlanView';
import { UpdatedAssetChecklistView } from './components/UpdatedAssetChecklistView';
import { WasteOilTireView } from './components/WasteOilTireView';
import { SAFETY_CHECK_SEED_ROWS } from './data/safetyCheckSeed';
import { collectStratifiedProblems } from './data/problemStratification';
import { computeQualityIvAnalysis } from './data/qualityIv';
import { computeRepairIvAnalysis } from './data/repairIv';
import { parseDtoRecords } from './data/dtoChecklist';
import { computeDocumentConformitySummary } from './data/documentConformity';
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
  const [bloco2Group, setBloco2Group] = useState<'2.1' | '2.2' | '2.3' | '2.4' | null>(null);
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

  const metaInitCheckedRef = useRef(false);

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

  const nonConformityPct = useMemo(
    () =>
      computeDocumentConformitySummary({
        vehicles,
        documents,
        complianceChecks,
        blockRecords: parsedBlockRecords,
        conformityDocs: conformidadeDocs,
      }).currentNcPct,
    [vehicles, documents, complianceChecks, parsedBlockRecords, conformidadeDocs]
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
                  legalizedCount={legalized111Docs.length}
                  vehiclesCount={vehicles.length}
                  sanitaryCount={sanitaryLaudoDocs.length}
                  complianceCount={complianceChecks.length}
                  equipmentCount={equipmentStandardDocs.length}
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
                  nonConformityPct={nonConformityPct}
                  activeGroup={bloco1Group}
                  onSelectGroup={setBloco1Group}
                />
              )}

              {activeSection === 'bloco-2' && (
                <Bloco2HubView
                  onSelectSection={setActiveSection}
                  politicaPecasCount={politicaPecasDocs.length}
                  padraoCorretivaCount={padraoManutencaoCorretivaDocs.length}
                  padraoPreventivaCount={padraoManutencaoPreventivaDocs.length}
                  padraoSocorroRotaCount={padraoSocorroRotaDocs.length}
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
    </div>
  );
}
