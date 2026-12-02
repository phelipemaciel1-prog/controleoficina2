import React, { useEffect, useState } from 'react';
import {
  Wrench,
  ClipboardList,
  Package,
  BarChart3,
  Plus,
  Download,
  Upload,
  RotateCcw,
  Settings,
  CheckCircle2,
  Database,
  RefreshCw,
  BookOpen,
  FolderOpen,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { ThemeColors, DEFAULT_THEME_COLORS } from '../types';
import { PWAInstallButton } from './PWAInstallButton';
import { subscribePWAUpdate, checkAndApplyPWAUpdate } from '../utils/pwaUpdater';

interface NavbarProps {
  activeTab: 'table' | 'completed' | 'catalog' | 'dashboard';
  setActiveTab: (tab: 'table' | 'completed' | 'catalog' | 'dashboard') => void;
  onNewOrder: () => void;
  onExport: () => void;
  onImportClick: () => void;
  onBackupClick: () => void;
  onSettingsClick: () => void;
  onManualClick: () => void;
  onFolderClick: () => void;
  onReset: () => void;
  activeOrdersCount: number;
  completedOrdersCount: number;
  partsCount: number;
  tituloSistema: string;
  subtituloSistema: string;
  customLogo?: string;
  themeColors?: ThemeColors;
  backupReminderDue?: boolean;
  networkConnected?: boolean;
  onNetworkClick?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  onNewOrder,
  onExport,
  onImportClick,
  onBackupClick,
  onSettingsClick,
  onManualClick,
  onFolderClick,
  onReset,
  activeOrdersCount,
  completedOrdersCount,
  partsCount,
  tituloSistema,
  subtituloSistema,
  customLogo,
  themeColors,
  backupReminderDue,
  networkConnected,
  onNetworkClick,
}) => {
  const [hasUpdate, setHasUpdate] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateMsg, setUpdateMsg] = useState('');

  const theme = themeColors || DEFAULT_THEME_COLORS;

  useEffect(() => {
    return subscribePWAUpdate(setHasUpdate);
  }, []);

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateMsg('');
    const result = await checkAndApplyPWAUpdate();
    setCheckingUpdate(false);
    if (result === 'up-to-date') {
      setUpdateMsg('Programa já está na versão mais recente!');
      setTimeout(() => setUpdateMsg(''), 3000);
    }
  };

  return (
    <header
      style={{ backgroundColor: theme.headerBg }}
      className="no-print text-white shadow-lg sticky top-0 z-30 w-full transition-colors"
    >
      <div className="w-full max-w-none px-3 sm:px-5 lg:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 py-3 sm:h-20 sm:py-0">
          {/* Logo & Title */}
          <div className="flex items-center space-x-3 min-w-0">
            {customLogo ? (
              <div className="w-11 h-11 sm:w-12 sm:h-12 bg-white rounded-xl flex items-center justify-center shadow-md shrink-0 overflow-hidden p-1">
                <img src={customLogo} alt="Logo" className="w-full h-full object-contain" />
              </div>
            ) : (
              <div
                style={{ backgroundColor: theme.accentColor }}
                className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center shadow-md shrink-0"
              >
                <Wrench className="w-5 h-5 sm:w-7 sm:h-7 text-white" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-base sm:text-xl lg:text-2xl font-black tracking-tight text-white uppercase truncate">
                {tituloSistema}
              </h1>
              <p className="text-[11px] sm:text-xs text-amber-200/90 font-medium truncate">
                {subtituloSistema}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton />

            <button
              type="button"
              onClick={handleCheckUpdate}
              disabled={checkingUpdate}
              className={`px-2.5 sm:px-3 py-2 rounded-lg font-bold text-xs flex items-center space-x-1.5 transition ${
                hasUpdate
                  ? 'bg-emerald-500 hover:bg-emerald-600 text-white animate-pulse shadow'
                  : 'bg-white/10 hover:bg-white/20 text-slate-100'
              }`}
              title="Verificar e aplicar atualização do programa no PC"
            >
              <RefreshCw className={`w-4 h-4 ${checkingUpdate ? 'animate-spin' : ''}`} />
              <span className="hidden xl:inline">
                {hasUpdate ? 'Atualizar Agora!' : 'Atualizar'}
              </span>
            </button>

            <button
              onClick={onNewOrder}
              style={{ backgroundColor: theme.accentColor }}
              className="hover:opacity-90 text-white px-3 sm:px-3.5 py-2 rounded-lg font-bold text-xs sm:text-sm flex items-center space-x-1.5 shadow-md transition transform active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Nova OS</span>
            </button>

            <button
              onClick={onImportClick}
              className="bg-white/10 hover:bg-white/20 text-slate-100 px-2.5 sm:px-3 py-2 rounded-lg font-medium text-xs sm:text-sm flex items-center space-x-1.5 transition"
              title="Importar Planilha XLSX / CSV"
            >
              <Upload className="w-4 h-4 text-sky-300" />
              <span className="hidden lg:inline">Importar</span>
            </button>

            <button
              onClick={onExport}
              className="bg-white/10 hover:bg-white/20 text-slate-100 px-2.5 sm:px-3 py-2 rounded-lg font-medium text-xs sm:text-sm flex items-center space-x-1.5 transition"
              title="Exportar Planilha Excel (.xlsx)"
            >
              <Download className="w-4 h-4 text-emerald-300" />
              <span className="hidden lg:inline">Exportar XLSX</span>
            </button>

            <button
              onClick={onBackupClick}
              className={`relative px-2.5 sm:px-3 py-2 rounded-lg font-medium text-xs sm:text-sm flex items-center space-x-1.5 transition ${
                backupReminderDue
                  ? 'bg-amber-500/25 hover:bg-amber-500/40 text-amber-100 ring-1 ring-amber-400'
                  : 'bg-white/10 hover:bg-white/20 text-slate-100'
              }`}
              title={
                backupReminderDue
                  ? 'Lembrete: Recomendado baixar um Backup Completo (.json) agora'
                  : 'Backup Completo e Restauração (.json)'
              }
            >
              <Database className={`w-4 h-4 ${backupReminderDue ? 'text-amber-300' : 'text-sky-300'}`} />
              <span className="hidden xl:inline">Backup</span>
              {backupReminderDue && (
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              )}
            </button>

            {onNetworkClick && (
              <button
                onClick={onNetworkClick}
                className={`px-2.5 sm:px-3 py-2 rounded-lg font-medium text-xs sm:text-sm flex items-center space-x-1.5 transition ${
                  networkConnected
                    ? 'bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-100 ring-1 ring-emerald-400/50'
                    : 'bg-white/10 hover:bg-white/20 text-slate-100'
                }`}
                title={
                  networkConnected
                    ? 'Rede Local Ativa — Clique para ver endereço de acesso em outros PCs/celulares'
                    : 'Uso em Rede Local (LAN)'
                }
              >
                {networkConnected ? (
                  <Wifi className="w-4 h-4 text-emerald-300" />
                ) : (
                  <WifiOff className="w-4 h-4 text-slate-300" />
                )}
                <span className="hidden xl:inline">Rede</span>
              </button>
            )}

            <button
              onClick={onFolderClick}
              className="bg-white/10 hover:bg-white/20 text-slate-100 px-2.5 sm:px-3 py-2 rounded-lg font-medium text-xs sm:text-sm flex items-center space-x-1.5 transition"
              title="Pasta de Anexos & Vincular Pasta do Computador"
            >
              <FolderOpen className="w-4 h-4 text-amber-300" />
              <span className="hidden xl:inline">Pasta Anexos</span>
            </button>

            <button
              onClick={onManualClick}
              className="bg-white/10 hover:bg-white/20 text-slate-100 px-2.5 sm:px-3 py-2 rounded-lg font-medium text-xs sm:text-sm flex items-center space-x-1.5 transition"
              title="Manual Completo do Sistema"
            >
              <BookOpen className="w-4 h-4 text-amber-300" />
              <span className="hidden lg:inline">Manual</span>
            </button>

            <button
              onClick={onSettingsClick}
              className="bg-white/10 hover:bg-white/20 text-slate-100 p-2 rounded-lg transition"
              title="Configurações (Logo, Cores, Opções)"
            >
              <Settings className="w-4 h-4 text-amber-300" />
            </button>

            <button
              onClick={onReset}
              className="bg-white/10 hover:bg-white/20 text-slate-100 p-2 rounded-lg transition"
              title="Restaurar Dados Originais da Planilha"
            >
              <RotateCcw className="w-4 h-4 text-rose-300" />
            </button>
          </div>
        </div>

        {updateMsg && (
          <div className="mb-2 bg-emerald-600/90 text-white text-xs font-bold px-3 py-1.5 rounded-lg inline-block">
            {updateMsg}
          </div>
        )}

        {/* Navigation Tabs */}
        <nav className="flex flex-wrap items-center gap-1.5 border-t border-white/15 py-2">
          <button
            onClick={() => setActiveTab('table')}
            style={activeTab === 'table' ? { backgroundColor: theme.accentColor } : undefined}
            className={`flex items-center space-x-2 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
              activeTab === 'table'
                ? 'text-white shadow'
                : 'text-slate-200 hover:bg-white/10 hover:text-white'
            }`}
          >
            <ClipboardList className="w-4 h-4 shrink-0" />
            <span>Controle Geral</span>
            <span className="px-1.5 py-0.5 rounded-md text-[11px] font-bold bg-black/25 text-white">
              {activeOrdersCount}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('completed')}
            className={`flex items-center space-x-2 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
              activeTab === 'completed'
                ? 'bg-emerald-600 text-white shadow'
                : 'text-slate-200 hover:bg-white/10 hover:text-white'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Concluídos / Encerrados</span>
            <span className="px-1.5 py-0.5 rounded-md text-[11px] font-bold bg-black/25 text-white">
              {completedOrdersCount}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('catalog')}
            style={activeTab === 'catalog' ? { backgroundColor: theme.accentColor } : undefined}
            className={`flex items-center space-x-2 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
              activeTab === 'catalog'
                ? 'text-white shadow'
                : 'text-slate-200 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Package className="w-4 h-4 shrink-0" />
            <span>Catálogo de Peças</span>
            <span className="px-1.5 py-0.5 rounded-md text-[11px] font-bold bg-black/25 text-white">
              {partsCount}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('dashboard')}
            style={activeTab === 'dashboard' ? { backgroundColor: theme.accentColor } : undefined}
            className={`flex items-center space-x-2 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
              activeTab === 'dashboard'
                ? 'text-white shadow'
                : 'text-slate-200 hover:bg-white/10 hover:text-white'
            }`}
          >
            <BarChart3 className="w-4 h-4 shrink-0" />
            <span>Dashboard</span>
          </button>
        </nav>
      </div>
    </header>
  );
};
