import React, { useState } from 'react';
import { MonitorDown, X, Check, Copy, Laptop } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Already running as installed PC/mobile standalone app
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setCopiedUrl(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 sm:px-3.5 py-2 rounded-lg font-bold text-xs sm:text-sm flex items-center space-x-1.5 shadow transition"
        title="Instalar como Programa no PC (Windows / Mac / Linux)"
      >
        <MonitorDown className="w-4 h-4 shrink-0" />
        <span className="hidden lg:inline">Instalar no PC</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden text-slate-700">
            <div className="bg-[#17324f] text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center shrink-0">
                  <Laptop className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold">Instalar como Programa no PC</h3>
                  <p className="text-xs text-emerald-300">Funciona offline com ícone na Área de Trabalho e Menu Iniciar</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4 text-sm">
              {isIOS ? (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
                  <p className="font-bold text-slate-900">No iPhone / iPad (Safari):</p>
                  <p className="text-xs text-slate-600">
                    1. Toque no botão <strong>Compartilhar</strong> na barra do Safari.<br />
                    2. Role para baixo e toque em <strong>Adicionar à Tela de Início</strong>.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-2">
                    <p className="font-bold text-emerald-900 text-xs uppercase">
                      Como instalar no Windows / Mac (Chrome ou Edge):
                    </p>
                    <ol className="list-decimal list-inside space-y-1.5 text-xs sm:text-sm text-emerald-950 font-medium">
                      <li>
                        Abra o aplicativo diretamente no navegador (clique em copiar endereço abaixo se estiver dentro da pré-visualização).
                      </li>
                      <li>
                        No canto direito da barra de endereços do <strong>Google Chrome</strong> ou <strong>Microsoft Edge</strong>, clique no ícone de <strong>Instalar aplicativo</strong> (ou no menu <strong>⋮ &gt; Transmitir, salvar e compartilhar &gt; Instalar...</strong>).
                      </li>
                      <li>
                        Confirme em <strong>Instalar</strong>. Ele criará um programa com janela própria, ícone na Área de Trabalho e funcionamento offline!
                      </li>
                    </ol>
                  </div>

                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-2">
                    <span className="text-xs font-mono text-slate-600 truncate">
                      {typeof window !== 'undefined' ? window.location.origin : ''}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      className="px-3 py-1.5 bg-[#17324f] hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center space-x-1 shrink-0"
                    >
                      {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedUrl ? 'Copiado!' : 'Copiar Link'}</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="px-5 py-2 bg-[#17324f] hover:bg-slate-800 text-white rounded-xl text-sm font-bold"
                >
                  Entendi
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
