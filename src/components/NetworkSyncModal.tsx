import React, { useState } from 'react';
import { NetworkInfoResponse } from '../utils/networkSync';
import {
  X,
  Wifi,
  WifiOff,
  Copy,
  Check,
  RefreshCw,
  Monitor,
  Smartphone,
  UploadCloud,
  FolderOpen,
} from 'lucide-react';

interface NetworkSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  networkStatus: 'checking' | 'connected' | 'local-only';
  networkInfo: NetworkInfoResponse | null;
  lastNetworkSyncAt: string;
  isSyncing: boolean;
  onSyncNow: () => void;
  onPushLocalToServer: () => void;
}

export const NetworkSyncModal: React.FC<NetworkSyncModalProps> = ({
  isOpen,
  onClose,
  networkStatus,
  networkInfo,
  lastNetworkSyncAt,
  isSyncing,
  onSyncNow,
  onPushLocalToServer,
}) => {
  const [copiedUrl, setCopiedUrl] = useState<string>('');

  if (!isOpen) return null;

  const handleCopy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl(''), 2500);
    } catch {
      setCopiedUrl('');
    }
  };

  const isConnected = networkStatus === 'connected';
  const urls = networkInfo?.urls || [];

  return (
    <div className="no-print fixed inset-0 bg-slate-900/65 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden my-4">
        <div className="bg-[#17324f] text-white px-5 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                isConnected ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            >
              {isConnected ? (
                <Wifi className="w-5 h-5 text-white" />
              ) : (
                <WifiOff className="w-5 h-5 text-white" />
              )}
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold">Uso em Rede Local (Wi-Fi / Cabo)</h3>
              <p className="text-xs text-amber-200">
                Compartilhe as mesmas OS, peças e anexos entre vários PCs e celulares da oficina
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4 text-slate-700">
          {/* Status Banner */}
          <div
            className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              isConnected
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <div className="space-y-1">
              <div className="flex items-center space-x-2 font-black text-sm">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    isConnected ? 'bg-emerald-600 animate-pulse' : 'bg-amber-600'
                  }`}
                />
                <span>
                  {isConnected
                    ? 'Conectado ao Servidor de Rede Local'
                    : 'Modo Local (Sem Servidor de Rede Ativo)'}
                </span>
              </div>
              <p className="text-xs opacity-90">
                {isConnected
                  ? `Servidor: ${networkInfo?.hostname || 'Principal'} • Última sincronização: ${lastNetworkSyncAt || 'Agora'} • ${networkInfo?.ordersCount ?? 0} OS no servidor`
                  : 'O sistema está salvando localmente neste navegador. Para compartilhar em rede, inicie o servidor no PC principal.'}
              </p>
            </div>

            {isConnected && (
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onSyncNow}
                  disabled={isSyncing}
                  className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center space-x-1.5 shadow"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>Sincronizar</span>
                </button>
                <button
                  type="button"
                  onClick={onPushLocalToServer}
                  disabled={isSyncing}
                  className="px-3 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center space-x-1.5"
                  title="Enviar os dados deste PC para o servidor compartilhado"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>Enviar deste PC</span>
                </button>
              </div>
            )}
          </div>

          {/* LAN Addresses */}
          {isConnected && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center space-x-2 text-xs font-black text-slate-800 uppercase">
                <Monitor className="w-4 h-4 text-sky-600" />
                <span>Endereços para abrir em outros PCs ou Celulares na mesma rede:</span>
              </div>

              {urls.length > 0 ? (
                <div className="space-y-2">
                  {urls.map(url => (
                    <div
                      key={url}
                      className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2"
                    >
                      <span className="font-mono font-bold text-xs sm:text-sm text-sky-800 break-all">
                        {url}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(url)}
                        className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-bold flex items-center space-x-1 shrink-0"
                      >
                        {copiedUrl === url ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-600">
                  Use o IP da rede local deste computador seguido de <strong>:{networkInfo?.port || 3000}</strong> (ex: <code>http://192.168.1.50:3000</code>).
                </p>
              )}

              {networkInfo?.attachmentsFolder && (
                <div className="flex items-center space-x-1.5 text-[11px] text-slate-600 pt-1">
                  <FolderOpen className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span className="truncate">
                    Pasta compartilhada de anexos no PC servidor: <strong>{networkInfo.attachmentsFolder}</strong>
                  </span>
                </div>
              )}
            </div>
          )}

          {/* How-to Instructions */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs text-slate-700">
            <div className="flex items-center space-x-2 font-black text-slate-800 uppercase">
              <Smartphone className="w-4 h-4 text-indigo-600" />
              <span>Como usar na rede da oficina</span>
            </div>
            <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
              <li>
                Deixe este programa rodando no <strong>PC Servidor</strong> (o computador principal da oficina, conectado no Wi-Fi ou cabo de rede).
              </li>
              <li>
                Nos demais computadores, notebooks ou celulares da mesma rede, abra o Chrome ou Edge e digite o endereço acima (ex: <strong>http://192.168.x.x:3000</strong>).
              </li>
              <li>
                Todas as OS criadas/alteradas, catálogo de peças, estoque e anexos (PDF e fotos) são sincronizados automaticamente a cada poucos segundos entre todos os aparelhos.
              </li>
              <li>
                <strong>Dica Windows:</strong> se outro PC não conseguir abrir o endereço, libere a porta <strong>3000 (TCP)</strong> no Firewall do Windows do PC Servidor.
              </li>
            </ol>
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-[#17324f] hover:bg-slate-800 text-white rounded-xl text-xs sm:text-sm font-bold"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
