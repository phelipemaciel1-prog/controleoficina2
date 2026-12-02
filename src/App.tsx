import React, { useState, useEffect, useMemo, useRef } from 'react';
import * as XLSX from 'xlsx';
import {
  ServiceOrder,
  AppConfig,
  OrderAttachmentMeta,
  AttachmentSlotKey,
  PartStockInfo,
  OrderHistoryEntry,
  DEFAULT_CONFIG,
  DEFAULT_THEME_COLORS,
  INITIAL_PARTS,
  isOrderCompleted,
  getTodayFormatted,
  getEffectiveFeatures,
  getNowTimestampPtBr,
} from './types';
import { INITIAL_SERVICE_ORDERS } from './data/initialData';
import {
  deleteAllOrderAttachments,
  saveAutoBackupSnapshot,
  getAutoBackupSnapshot,
} from './utils/attachmentsDb';
import {
  ORDERS_STORAGE_KEY,
  PARTS_STORAGE_KEY,
  CONFIG_STORAGE_KEY,
  loadOrdersWithMigration,
  loadPartsWithMigration,
  loadConfigWithMigration,
  mergeWithDefaultConfig,
  normalizeOrderRecord,
} from './utils/storageMigration';
import {
  fetchNetworkInfo,
  fetchServerSyncState,
  pushServerSyncState,
  NetworkInfoResponse,
  ServerSyncState,
} from './utils/networkSync';
import { Navbar } from './components/Navbar';
import { TableView } from './components/TableView';
import { CompletedTableView } from './components/CompletedTableView';
import { PartsCatalogView } from './components/PartsCatalogView';
import { DashboardView } from './components/DashboardView';
import { OrderModal } from './components/OrderModal';
import { OSSummaryModal } from './components/OSSummaryModal';
import { SettingsModal, ListCategoryKey } from './components/SettingsModal';
import { ImportModal } from './components/ImportModal';
import { BackupModal } from './components/BackupModal';
import { AttachmentViewerModal } from './components/AttachmentViewerModal';
import { PrintOrdersModal } from './components/PrintOrdersModal';
import { SystemManualModal } from './components/SystemManualModal';
import { AttachmentsFolderModal } from './components/AttachmentsFolderModal';
import { EquipmentHistoryModal } from './components/EquipmentHistoryModal';
import { QrLabelModal } from './components/QrLabelModal';
import { WhatsAppShareModal } from './components/WhatsAppShareModal';
import { NetworkSyncModal } from './components/NetworkSyncModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { AlertTriangle, X } from 'lucide-react';

const SYNC_TS_KEY = 'c_oficina_sync_updated_at';

export default function App() {
  const [activeTab, setActiveTab] = useState<'table' | 'completed' | 'catalog' | 'dashboard'>('table');

  const hasStoredLocalOrders = useMemo(() => {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.includes('order') && localStorage.getItem(k)) return true;
      }
    } catch {
      // ignore
    }
    return false;
  }, []);

  const [orders, setOrders] = useState<ServiceOrder[]>(() =>
    loadOrdersWithMigration(INITIAL_SERVICE_ORDERS)
  );

  const [parts, setParts] = useState<string[]>(() => loadPartsWithMigration());

  const [config, setConfig] = useState<AppConfig>(() => loadConfigWithMigration());
  const isHydratedRef = useRef<boolean>(hasStoredLocalOrders);
  const [hydratedReady, setHydratedReady] = useState<boolean>(hasStoredLocalOrders);

  const [lastSavedAt, setLastSavedAt] = useState<string>(() =>
    new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  );

  const [isNetworkModalOpen, setIsNetworkModalOpen] = useState(false);
  const [networkStatus, setNetworkStatus] = useState<'checking' | 'connected' | 'local-only'>('checking');
  const [networkInfo, setNetworkInfo] = useState<NetworkInfoResponse | null>(null);
  const [lastNetworkSyncAt, setLastNetworkSyncAt] = useState<string>('');
  const [isSyncingNetwork, setIsSyncingNetwork] = useState(false);

  const isApplyingRemoteRef = useRef<boolean>(false);
  const lastServerUpdatedAtRef = useRef<number>((() => {
    try {
      return Number(localStorage.getItem(SYNC_TS_KEY) || '0') || 0;
    } catch {
      return 0;
    }
  })());
  const pushTimerRef = useRef<number | null>(null);
  const latestStateRef = useRef({ orders, parts, config });
  latestStateRef.current = { orders, parts, config };

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<ServiceOrder | null>(null);

  const [isSummaryOpen, setIsSummaryOpen] = useState(false);
  const [summaryOrder, setSummaryOrder] = useState<ServiceOrder | null>(null);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isBackupOpen, setIsBackupOpen] = useState(false);
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [folderModalState, setFolderModalState] = useState<{
    isOpen: boolean;
    pickTargetSlot: AttachmentSlotKey | null;
    onPickCallback: ((file: File) => void) | null;
  }>({ isOpen: false, pickTargetSlot: null, onPickCallback: null });

  const [viewerState, setViewerState] = useState<{
    isOpen: boolean;
    orderId: string;
    meta: OrderAttachmentMeta | null;
  }>({ isOpen: false, orderId: '', meta: null });

  const [printOrders, setPrintOrders] = useState<ServiceOrder[] | null>(null);

  const [rgHistoryState, setRgHistoryState] = useState<{
    isOpen: boolean;
    rg: string;
    currentOrderId?: string;
  }>({ isOpen: false, rg: '', currentOrderId: undefined });
  const [qrLabelOrders, setQrLabelOrders] = useState<ServiceOrder[]>([]);
  const [whatsappOrder, setWhatsappOrder] = useState<ServiceOrder | null>(null);

  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);

  const applyRemoteState = (srv: ServerSyncState) => {
    isApplyingRemoteRef.current = true;
    setOrders(srv.orders.map((o, idx) => normalizeOrderRecord(o, idx)));
    if (Array.isArray(srv.parts) && srv.parts.length > 0) {
      setParts(srv.parts);
    }
    if (srv.config) {
      setConfig(mergeWithDefaultConfig(srv.config));
    }
    lastServerUpdatedAtRef.current = srv.updatedAt;
    try {
      localStorage.setItem(SYNC_TS_KEY, String(srv.updatedAt));
    } catch {
      // ignore
    }
    setLastNetworkSyncAt(
      new Date().toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    );
  };

  const syncFromServer = async (force = false) => {
    if (!force && pushTimerRef.current !== null) return;
    setIsSyncingNetwork(true);
    try {
      const [info, srv] = await Promise.all([fetchNetworkInfo(), fetchServerSyncState()]);
      if (!info) {
        setNetworkStatus('local-only');
        return;
      }
      setNetworkStatus('connected');
      setNetworkInfo(info);

      if (!srv) return;
      if (!srv.initialized) {
        const pushed = await pushServerSyncState(latestStateRef.current);
        if (pushed?.ok) {
          lastServerUpdatedAtRef.current = pushed.updatedAt;
          try {
            localStorage.setItem(SYNC_TS_KEY, String(pushed.updatedAt));
          } catch {
            // ignore
          }
          setLastNetworkSyncAt(
            new Date().toLocaleTimeString('pt-BR', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })
          );
        }
        return;
      }

      if (srv.updatedAt > lastServerUpdatedAtRef.current) {
        applyRemoteState(srv);
      } else if (force) {
        setLastNetworkSyncAt(
          new Date().toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
      }
    } finally {
      setIsSyncingNetwork(false);
    }
  };

  const handleManualPushToServer = async () => {
    if (pushTimerRef.current !== null) {
      window.clearTimeout(pushTimerRef.current);
      pushTimerRef.current = null;
    }
    setIsSyncingNetwork(true);
    try {
      const pushed = await pushServerSyncState(latestStateRef.current);
      if (pushed?.ok) {
        lastServerUpdatedAtRef.current = pushed.updatedAt;
        try {
          localStorage.setItem(SYNC_TS_KEY, String(pushed.updatedAt));
        } catch {
          // ignore
        }
        setLastNetworkSyncAt(
          new Date().toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
        const info = await fetchNetworkInfo();
        if (info) setNetworkInfo(info);
      }
    } finally {
      setIsSyncingNetwork(false);
    }
  };

  // If localStorage had no orders key at all (e.g. fresh update), check IndexedDB auto-backup first before saving
  useEffect(() => {
    if (hasStoredLocalOrders) {
      isHydratedRef.current = true;
      setHydratedReady(true);
      return;
    }
    let cancelled = false;
    getAutoBackupSnapshot()
      .then(snap => {
        if (!cancelled && snap && Array.isArray(snap.orders) && snap.orders.length > 0) {
          setOrders(snap.orders);
          if (Array.isArray(snap.parts) && snap.parts.length > 0) setParts(snap.parts);
          if (snap.config) setConfig(mergeWithDefaultConfig(snap.config));
        }
      })
      .finally(() => {
        isHydratedRef.current = true;
        if (!cancelled) setHydratedReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [hasStoredLocalOrders]);

  // Initial LAN server check & sync after local hydration finishes
  useEffect(() => {
    if (!hydratedReady) return;
    syncFromServer(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydratedReady]);

  // Periodic polling + window focus pull when connected to LAN server
  useEffect(() => {
    if (networkStatus !== 'connected') return;
    const intervalId = window.setInterval(() => {
      syncFromServer(false);
    }, 4500);
    const handleFocus = () => {
      syncFromServer(false);
    };
    window.addEventListener('focus', handleFocus);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [networkStatus]);

  // Persist to localStorage AND auto-backup snapshot in IndexedDB whenever data changes, plus debounced LAN push
  useEffect(() => {
    if (!isHydratedRef.current) return;
    try {
      localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
      localStorage.setItem(PARTS_STORAGE_KEY, JSON.stringify(parts));
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
      setLastSavedAt(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
    } catch (err) {
      console.error('LocalStorage save error:', err);
    }
    saveAutoBackupSnapshot(orders, parts, config);

    if (isApplyingRemoteRef.current) {
      isApplyingRemoteRef.current = false;
      return;
    }

    if (networkStatus === 'connected') {
      if (pushTimerRef.current !== null) {
        window.clearTimeout(pushTimerRef.current);
      }
      pushTimerRef.current = window.setTimeout(async () => {
        pushTimerRef.current = null;
        const pushed = await pushServerSyncState(latestStateRef.current);
        if (pushed?.ok) {
          lastServerUpdatedAtRef.current = pushed.updatedAt;
          try {
            localStorage.setItem(SYNC_TS_KEY, String(pushed.updatedAt));
          } catch {
            // ignore
          }
          setLastNetworkSyncAt(
            new Date().toLocaleTimeString('pt-BR', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })
          );
        }
      }, 350);
    }
  }, [orders, parts, config, networkStatus]);

  const features = useMemo(() => getEffectiveFeatures(config), [config]);

  const backupReminderDue = useMemo(() => {
    if (!features.backupReminder) return false;
    if (!config.lastManualBackupAt) return true;
    const lastTs = new Date(config.lastManualBackupAt).getTime();
    if (Number.isNaN(lastTs)) return true;
    const diffDays = (Date.now() - lastTs) / (1000 * 60 * 60 * 24);
    return diffDays >= (config.backupReminderDays ?? 7);
  }, [features.backupReminder, config.lastManualBackupAt, config.backupReminderDays]);

  const activeOrdersCount = useMemo(
    () => orders.filter(o => !isOrderCompleted(o)).length,
    [orders]
  );

  const completedOrdersCount = useMemo(
    () => orders.filter(isOrderCompleted).length,
    [orders]
  );

  const appendHistory = (
    existing: OrderHistoryEntry[] | undefined,
    action: string,
    detail?: string
  ): OrderHistoryEntry[] => [
    { at: getNowTimestampPtBr(), action, detail },
    ...(existing || []),
  ].slice(0, 50);

  const handleSaveOrder = (order: ServiceOrder) => {
    let orderToSave = order;

    if (features.partsInventory && config.autoDeductPartsStock) {
      const alreadyDeducted = new Set(order.estoqueBaixado || []);
      const newlyUsed = (order.pecasSelecionadas || []).filter(p => !alreadyDeducted.has(p));
      if (newlyUsed.length > 0) {
        setConfig(prev => {
          const nextStock = { ...(prev.partsStock || {}) };
          for (const part of newlyUsed) {
            const current = nextStock[part] || { quantity: 0, minStock: 1 };
            nextStock[part] = {
              ...current,
              quantity: Math.max(0, (current.quantity || 0) - 1),
            };
          }
          return { ...prev, partsStock: nextStock };
        });
        orderToSave = {
          ...order,
          estoqueBaixado: Array.from(new Set([...alreadyDeducted, ...(order.pecasSelecionadas || [])])),
        };
      }
    }

    const exists = orders.some(o => o.id === orderToSave.id);
    if (exists) {
      setOrders(prev => prev.map(o => (o.id === orderToSave.id ? orderToSave : o)));
    } else {
      setOrders(prev => [orderToSave, ...prev]);
    }
  };

  const handleInlineUpdate = (
    orderId: string,
    field: keyof ServiceOrder,
    value: string
  ): string | null => {
    const trimmed = value.trim();

    if (config.bloquearOsDuplicada && (field === 'osOrcamento' || field === 'osReprocesso') && trimmed) {
      const upper = trimmed.toUpperCase();
      const dup = orders.find(o => {
        if (o.id === orderId) return false;
        const targetVal = String(o[field] || '').trim().toUpperCase();
        return targetVal === upper;
      });
      if (dup) {
        return `OS duplicada bloqueada: "${trimmed}" já existe na OS ${dup.osOrcamento || dup.rg}.`;
      }
    }

    setOrders(prev =>
      prev.map(o => {
        if (o.id !== orderId) return o;
        const oldVal = String(o[field] || '');
        const updated: ServiceOrder = { ...o, [field]: value };

        if (field === 'statusOS') {
          const up = trimmed.toUpperCase();
          if (['ENCERRADA', 'OK', 'CONCLUIDO', 'CONCLUÍDO'].includes(up)) {
            updated.situacaoAtual = 'CONCLUIDO';
            if (!updated.dataFinalizacao) updated.dataFinalizacao = getTodayFormatted();
          } else if (updated.situacaoAtual.toUpperCase() === 'CONCLUIDO') {
            updated.situacaoAtual = 'EM ANDAMENTO';
          }
        }

        if (field === 'situacaoAtual') {
          const up = trimmed.toUpperCase();
          if (up === 'CONCLUIDO' || up === 'CONCLUÍDO' || up === 'PRONTO PARA RETIRADA') {
            if (!['ENCERRADA', 'OK', 'CONCLUIDO'].includes((updated.statusOS || '').toUpperCase())) {
              updated.statusOS = 'ENCERRADA';
            }
            if (!updated.dataFinalizacao) updated.dataFinalizacao = getTodayFormatted();
          }
        }

        if (field === 'resumoPecas') {
          updated.pecasSelecionadas = trimmed
            ? trimmed.split(',').map(s => s.trim()).filter(Boolean)
            : [];
        }

        if (features.technicianAndTimeline && oldVal !== value) {
          updated.historico = appendHistory(
            o.historico,
            'Edição na tabela',
            `${String(field)}: "${oldVal || '-'}" -> "${value || '-'}"`
          );
        }

        return updated;
      })
    );

    return null;
  };

  const handleBulkUpdate = (ids: string[], updates: Partial<ServiceOrder>) => {
    const idSet = new Set(ids);
    const updateKeys = Object.entries(updates)
      .map(([k, v]) => `${k}: ${String(v || '-')}`)
      .join(', ');
    setOrders(prev =>
      prev.map(o => {
        if (!idSet.has(o.id)) return o;
        const updated: ServiceOrder = { ...o, ...updates };
        if (isOrderCompleted(updated)) {
          if (!updated.dataFinalizacao) updated.dataFinalizacao = getTodayFormatted();
          if ((updated.situacaoAtual || '').toUpperCase() !== 'CONCLUIDO') {
            updated.situacaoAtual = 'CONCLUIDO';
          }
        }
        if (features.technicianAndTimeline) {
          updated.historico = appendHistory(o.historico, 'Alteração em massa', updateKeys);
        }
        return updated;
      })
    );
  };

  const handleBulkConclude = (ids: string[]) => {
    const idSet = new Set(ids);
    setOrders(prev =>
      prev.map(o => {
        if (!idSet.has(o.id)) return o;
        const curStatus = (o.statusOS || '').trim().toUpperCase();
        return {
          ...o,
          statusOS: ['ENCERRADA', 'OK', 'CONCLUIDO'].includes(curStatus) ? o.statusOS : 'ENCERRADA',
          situacaoAtual: 'CONCLUIDO',
          dataFinalizacao: o.dataFinalizacao || getTodayFormatted(),
          historico: features.technicianAndTimeline
            ? appendHistory(o.historico, 'OS concluída em massa')
            : o.historico,
        };
      })
    );
  };

  const handleBulkReopen = (ids: string[]) => {
    const idSet = new Set(ids);
    setOrders(prev =>
      prev.map(o =>
        idSet.has(o.id)
          ? {
              ...o,
              statusOS: 'EM EXECUÇÃO / REPARO',
              situacaoAtual: 'EM ANDAMENTO',
              dataFinalizacao: '',
              historico: features.technicianAndTimeline
                ? appendHistory(o.historico, 'OS reaberta em massa')
                : o.historico,
            }
          : o
      )
    );
  };

  const handleBulkDelete = (ids: string[]) => {
    setConfirmDialog({
      title: 'Excluir Ordens Selecionadas',
      message: `Tem certeza que deseja excluir ${ids.length} ordem(ns) selecionada(s)? Esta ação não pode ser desfeita.`,
      confirmLabel: `Excluir (${ids.length})`,
      onConfirm: () => {
        const idSet = new Set(ids);
        setOrders(prev => prev.filter(o => !idSet.has(o.id)));
        ids.forEach(id => {
          deleteAllOrderAttachments(id).catch(() => {});
        });
        setConfirmDialog(null);
      },
    });
  };

  const handleConcludeOrder = (order: ServiceOrder) => {
    const currentStatus = (order.statusOS || '').trim().toUpperCase();
    const nextStatus = ['ENCERRADA', 'OK', 'CONCLUIDO', 'CONCLUÍDO'].includes(currentStatus)
      ? order.statusOS
      : 'ENCERRADA';

    const updated: ServiceOrder = {
      ...order,
      statusOS: nextStatus,
      situacaoAtual: 'CONCLUIDO',
      dataFinalizacao: order.dataFinalizacao || getTodayFormatted(),
      historico: features.technicianAndTimeline
        ? appendHistory(order.historico, 'OS concluída', `Status: ${nextStatus}`)
        : order.historico,
    };

    setOrders(prev => prev.map(o => (o.id === order.id ? updated : o)));
  };

  const handleReopenOrder = (order: ServiceOrder) => {
    const updated: ServiceOrder = {
      ...order,
      statusOS: 'EM EXECUÇÃO / REPARO',
      situacaoAtual: 'EM ANDAMENTO',
      dataFinalizacao: '',
      historico: features.technicianAndTimeline
        ? appendHistory(order.historico, 'OS reaberta para Controle Geral')
        : order.historico,
    };
    setOrders(prev => prev.map(o => (o.id === order.id ? updated : o)));
  };

  const handleDeleteOrder = (id: string) => {
    const target = orders.find(o => o.id === id);
    setConfirmDialog({
      title: 'Excluir Ordem de Serviço',
      message: `Tem certeza que deseja excluir a OS ${target?.osOrcamento || target?.rg || ''}? Esta ação não pode ser desfeita.`,
      confirmLabel: 'Excluir OS',
      onConfirm: () => {
        setOrders(prev => prev.filter(o => o.id !== id));
        deleteAllOrderAttachments(id).catch(() => {});
        setConfirmDialog(null);
      },
    });
  };

  const handleAddPart = (newPart: string) => {
    if (!parts.includes(newPart)) {
      setParts(prev => [...prev, newPart]);
    }
  };

  const handleRemovePart = (partToRemove: string) => {
    setParts(prev => prev.filter(p => p !== partToRemove));
  };

  const handleImportOrders = (newOrders: ServiceOrder[], mode: 'append' | 'replace') => {
    if (mode === 'replace') {
      setOrders(newOrders);
    } else {
      setOrders(prev => [...newOrders, ...prev]);
    }
  };

  const handleSaveConfig = (
    newCfg: AppConfig,
    renames?: { field: ListCategoryKey; from: string; to: string }[]
  ) => {
    setConfig(newCfg);
    if (renames && renames.length > 0) {
      const fieldMap: Record<string, keyof ServiceOrder> = {
        pareceres: 'parecerTecnico',
        statusList: 'statusOS',
        situacoes: 'situacaoAtual',
        statusChecklistList: 'statusChecklist',
        cdds: 'cdd',
        marcas: 'marca',
        modelos: 'modelo',
        technicians: 'tecnicoResponsavel',
      };
      setOrders(prev =>
        prev.map(order => {
          let next = { ...order };
          for (const r of renames) {
            if (r.field === 'refrigerationChecklistItems') {
              if (Array.isArray(next.checklistTecnico) && next.checklistTecnico.includes(r.from)) {
                next = {
                  ...next,
                  checklistTecnico: next.checklistTecnico.map(item =>
                    item === r.from ? r.to : item
                  ),
                };
              }
              continue;
            }
            const orderField = fieldMap[r.field];
            if (orderField && String(next[orderField] || '') === r.from) {
              next = { ...next, [orderField]: r.to };
            }
          }
          return next;
        })
      );
    }
  };

  const handleUpdatePartStock = (partName: string, stock: PartStockInfo) => {
    setConfig(prev => ({
      ...prev,
      partsStock: {
        ...(prev.partsStock || {}),
        [partName]: stock,
      },
    }));
  };

  const handleBackupExported = (exportedAtIso: string) => {
    setConfig(prev => ({
      ...prev,
      lastManualBackupAt: exportedAtIso,
    }));
  };

  const handleResetData = () => {
    setConfirmDialog({
      title: 'Restaurar Dados Originais',
      message: `Deseja restaurar todas as ${INITIAL_SERVICE_ORDERS.length} linhas da planilha original, as ${INITIAL_PARTS.length} peças do catálogo e as configurações padrão?`,
      confirmLabel: 'Restaurar Tudo',
      onConfirm: () => {
        setOrders(INITIAL_SERVICE_ORDERS);
        setParts(INITIAL_PARTS);
        setConfig(DEFAULT_CONFIG);
        setConfirmDialog(null);
      },
    });
  };

  const handleExportXLSX = () => {
    const headers = [
      'Data Avaliação',
      'Data Finalização',
      'CDD',
      'OS Orçamento',
      'OS Reprocesso',
      'RG',
      'Logo',
      'Modelo',
      'Parecer Técnico',
      'Status Checklist',
      'Status da OS',
      'Situação Atual',
      'Técnico Responsável',
      'Temp. Final',
      'Resumo Peças',
      'Peças (Observação)',
      'Referência',
      'Observações',
      'Anexos',
    ];

    const buildSheetRows = (list: ServiceOrder[]) => [
      headers,
      ...list.map(o => [
        o.dataAvaliacao || '',
        o.dataFinalizacao || '',
        o.cdd || '',
        o.osOrcamento || '',
        o.osReprocesso || '',
        o.rg || '',
        o.marca || '',
        o.modelo || '',
        o.parecerTecnico || '',
        o.statusChecklist || '',
        o.statusOS || '',
        o.situacaoAtual || '',
        o.tecnicoResponsavel || '',
        o.temperaturaFinal || '',
        o.resumoPecas || '',
        o.pecasObservacao || '',
        o.referenciaAmbev || '',
        o.observacoes || '',
        (o.anexos || []).map(a => a.fileName).join(', '),
      ]),
    ];

    const wb = XLSX.utils.book_new();
    const activeList = orders.filter(o => !isOrderCompleted(o));
    const completedList = orders.filter(isOrderCompleted);

    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(buildSheetRows(activeList)), 'Controle Geral');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(buildSheetRows(completedList)), 'Concluídos');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(buildSheetRows(orders)), 'Todos os Registros');

    XLSX.writeFile(wb, `controle_oficina_tec_mov_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleOpenAttachment = (orderId: string, meta: OrderAttachmentMeta) => {
    setViewerState({ isOpen: true, orderId, meta });
  };

  const handleChangeTableZoom = (nextZoom: number) => {
    const clamped = Math.max(65, Math.min(140, Math.round(nextZoom)));
    setConfig(prev => ({ ...prev, tableZoom: clamped }));
  };

  const themeColors = config.themeColors || DEFAULT_THEME_COLORS;
  const tableZoom = config.tableZoom ?? 100;

  return (
    <div
      style={{ backgroundColor: themeColors.pageBg }}
      className="min-h-screen text-slate-900 flex flex-col font-sans w-full transition-colors"
    >
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onNewOrder={() => {
          setEditingOrder(null);
          setIsModalOpen(true);
        }}
        onExport={handleExportXLSX}
        onImportClick={() => setIsImportOpen(true)}
        onBackupClick={() => setIsBackupOpen(true)}
        onSettingsClick={() => setIsSettingsOpen(true)}
        onManualClick={() => setIsManualOpen(true)}
        onFolderClick={() =>
          setFolderModalState({
            isOpen: true,
            pickTargetSlot: null,
            onPickCallback: null,
          })
        }
        onReset={handleResetData}
        activeOrdersCount={activeOrdersCount}
        completedOrdersCount={completedOrdersCount}
        partsCount={parts.length}
        tituloSistema={config.tituloSistema || DEFAULT_CONFIG.tituloSistema}
        subtituloSistema={config.subtituloSistema || DEFAULT_CONFIG.subtituloSistema}
        customLogo={config.customLogo}
        themeColors={themeColors}
        backupReminderDue={backupReminderDue}
        networkConnected={networkStatus === 'connected'}
        onNetworkClick={() => setIsNetworkModalOpen(true)}
      />

      <main className="no-print flex-1 w-full max-w-none px-3 sm:px-5 lg:px-6 py-5 sm:py-6">
        {activeTab === 'table' && (
          <TableView
            orders={orders}
            config={config}
            onEdit={order => {
              setEditingOrder(order);
              setIsModalOpen(true);
            }}
            onDelete={handleDeleteOrder}
            onViewSummary={order => {
              setSummaryOrder(order);
              setIsSummaryOpen(true);
            }}
            onConclude={handleConcludeOrder}
            onInlineUpdate={handleInlineUpdate}
            onBulkUpdate={handleBulkUpdate}
            onBulkConclude={handleBulkConclude}
            onBulkDelete={handleBulkDelete}
            onPrintSelected={selected => setPrintOrders(selected)}
            tableZoom={tableZoom}
            onChangeZoom={handleChangeTableZoom}
            onOpenRgHistory={(rg, currentOrderId) =>
              setRgHistoryState({ isOpen: true, rg, currentOrderId })
            }
            onOpenQrLabel={order => setQrLabelOrders([order])}
            onOpenBatchQrLabels={selected => setQrLabelOrders(selected.slice(0, 10))}
            onOpenWhatsApp={order => setWhatsappOrder(order)}
          />
        )}

        {activeTab === 'completed' && (
          <CompletedTableView
            orders={orders}
            config={config}
            onEdit={order => {
              setEditingOrder(order);
              setIsModalOpen(true);
            }}
            onDelete={handleDeleteOrder}
            onViewSummary={order => {
              setSummaryOrder(order);
              setIsSummaryOpen(true);
            }}
            onReopen={handleReopenOrder}
            onInlineUpdate={handleInlineUpdate}
            onBulkUpdate={handleBulkUpdate}
            onBulkReopen={handleBulkReopen}
            onBulkDelete={handleBulkDelete}
            onPrintSelected={selected => setPrintOrders(selected)}
            tableZoom={tableZoom}
            onChangeZoom={handleChangeTableZoom}
            onOpenRgHistory={(rg, currentOrderId) =>
              setRgHistoryState({ isOpen: true, rg, currentOrderId })
            }
            onOpenQrLabel={order => setQrLabelOrders([order])}
            onOpenBatchQrLabels={selected => setQrLabelOrders(selected.slice(0, 10))}
            onOpenWhatsApp={order => setWhatsappOrder(order)}
          />
        )}

        {activeTab === 'catalog' && (
          <PartsCatalogView
            parts={parts}
            config={config}
            onAddPart={handleAddPart}
            onRemovePart={handleRemovePart}
            onUpdatePartStock={handleUpdatePartStock}
          />
        )}

        {activeTab === 'dashboard' && <DashboardView orders={orders} config={config} />}
      </main>

      <OrderModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveOrder}
        initialOrder={editingOrder}
        existingOrders={orders}
        partsList={parts}
        config={config}
        onOpenAttachment={handleOpenAttachment}
        onOpenFolderManager={() =>
          setFolderModalState({
            isOpen: true,
            pickTargetSlot: null,
            onPickCallback: null,
          })
        }
        onOpenFolderForSlot={(slot, onPicked) =>
          setFolderModalState({
            isOpen: true,
            pickTargetSlot: slot,
            onPickCallback: onPicked,
          })
        }
        onOpenRgHistory={(rg, currentOrderId) =>
          setRgHistoryState({ isOpen: true, rg, currentOrderId })
        }
        onOpenQrLabel={order => setQrLabelOrders([order])}
        onOpenWhatsApp={order => setWhatsappOrder(order)}
      />

      <OSSummaryModal
        isOpen={isSummaryOpen}
        onClose={() => setIsSummaryOpen(false)}
        order={summaryOrder}
        config={config}
        onOpenAttachment={handleOpenAttachment}
        onOpenRgHistory={(rg, currentOrderId) =>
          setRgHistoryState({ isOpen: true, rg, currentOrderId })
        }
        onOpenQrLabel={order => setQrLabelOrders([order])}
        onOpenWhatsApp={order => setWhatsappOrder(order)}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        config={config}
        onSaveConfig={handleSaveConfig}
      />

      <ImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImport={handleImportOrders}
        existingOrders={orders}
        config={config}
        partsList={parts}
      />

      <BackupModal
        isOpen={isBackupOpen}
        onClose={() => setIsBackupOpen(false)}
        orders={orders}
        parts={parts}
        config={config}
        lastSavedAt={lastSavedAt}
        onRestoreBackup={data => {
          setOrders(data.orders);
          setParts(data.parts);
          setConfig(mergeWithDefaultConfig(data.config));
        }}
        onBackupExported={handleBackupExported}
      />

      <AttachmentViewerModal
        isOpen={viewerState.isOpen}
        onClose={() => setViewerState({ isOpen: false, orderId: '', meta: null })}
        orderId={viewerState.orderId}
        slot={viewerState.meta?.slot || null}
        fileName={viewerState.meta?.fileName || ''}
        mimeType={viewerState.meta?.mimeType || ''}
      />

      <PrintOrdersModal
        isOpen={!!printOrders}
        onClose={() => setPrintOrders(null)}
        orders={printOrders || []}
        systemTitle={config.tituloSistema || DEFAULT_CONFIG.tituloSistema}
        customLogo={config.customLogo}
      />

      <SystemManualModal
        isOpen={isManualOpen}
        onClose={() => setIsManualOpen(false)}
        systemTitle={config.tituloSistema || DEFAULT_CONFIG.tituloSistema}
      />

      <AttachmentsFolderModal
        isOpen={folderModalState.isOpen}
        onClose={() =>
          setFolderModalState({ isOpen: false, pickTargetSlot: null, onPickCallback: null })
        }
        orders={orders}
        onOpenAttachment={handleOpenAttachment}
        onEditOrder={order => {
          setEditingOrder(order);
          setIsModalOpen(true);
        }}
        pickTargetSlot={folderModalState.pickTargetSlot}
        onPickFileForSlot={
          folderModalState.onPickCallback
            ? (_slot, file) => {
                folderModalState.onPickCallback?.(file);
              }
            : undefined
        }
      />

      <EquipmentHistoryModal
        isOpen={rgHistoryState.isOpen}
        onClose={() => setRgHistoryState({ isOpen: false, rg: '', currentOrderId: undefined })}
        rg={rgHistoryState.rg}
        orders={orders}
        warrantyAlertDays={config.warrantyAlertDays ?? 90}
        currentOrderId={rgHistoryState.currentOrderId}
        onSelectOrder={order => {
          setRgHistoryState({ isOpen: false, rg: '', currentOrderId: undefined });
          setEditingOrder(order);
          setIsModalOpen(true);
        }}
      />

      <QrLabelModal
        isOpen={qrLabelOrders.length > 0}
        onClose={() => setQrLabelOrders([])}
        orders={qrLabelOrders}
        config={config}
        systemTitle={config.tituloSistema || DEFAULT_CONFIG.tituloSistema}
        customLogo={config.customLogo}
      />

      <WhatsAppShareModal
        isOpen={!!whatsappOrder}
        onClose={() => setWhatsappOrder(null)}
        order={whatsappOrder}
        defaultIncludeExtras={config.whatsappIncludeExtraDetails ?? false}
      />

      <NetworkSyncModal
        isOpen={isNetworkModalOpen}
        onClose={() => setIsNetworkModalOpen(false)}
        networkStatus={networkStatus}
        networkInfo={networkInfo}
        lastNetworkSyncAt={lastNetworkSyncAt}
        isSyncing={isSyncingNetwork}
        onSyncNow={() => syncFromServer(true)}
        onPushLocalToServer={handleManualPushToServer}
      />

      {/* Custom In-App Confirmation Modal */}
      {confirmDialog && (
        <div className="no-print fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="bg-[#17324f] text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-400" />
                <h3 className="text-base font-bold">{confirmDialog.title}</h3>
              </div>
              <button
                onClick={() => setConfirmDialog(null)}
                className="text-slate-300 hover:text-white p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-5">
              <p className="text-sm text-slate-600 font-medium">{confirmDialog.message}</p>
              <div className="flex items-center justify-end space-x-3">
                <button
                  onClick={() => setConfirmDialog(null)}
                  className="px-4 py-2 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-100 transition"
                >
                  Cancelar
                </button>
                <button
                  onClick={confirmDialog.onConfirm}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-sm font-bold shadow transition"
                >
                  {confirmDialog.confirmLabel}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
