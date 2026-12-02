import React, { useState, useMemo } from 'react';
import * as XLSX from 'xlsx';
import { AppConfig, PartStockInfo, getEffectiveFeatures } from '../types';
import {
  Search,
  Sparkles,
  Plus,
  X,
  Tag,
  Check,
  Trash2,
  AlertCircle,
  PackageCheck,
  AlertTriangle,
  Download,
  Minus,
} from 'lucide-react';

interface PartsCatalogViewProps {
  parts: string[];
  config: AppConfig;
  onAddPart: (partName: string) => void;
  onRemovePart: (partName: string) => void;
  onUpdatePartStock: (partName: string, stock: PartStockInfo) => void;
}

export const PartsCatalogView: React.FC<PartsCatalogViewProps> = ({
  parts,
  config,
  onAddPart,
  onRemovePart,
  onUpdatePartStock,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [onlyLowStock, setOnlyLowStock] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newPartName, setNewPartName] = useState('');
  const [newPartCategory, setNewPartCategory] = useState('Geral');
  const [errorMsg, setErrorMsg] = useState('');

  const features = useMemo(() => getEffectiveFeatures(config), [config]);
  const partsStock = useMemo(() => config.partsStock || {}, [config.partsStock]);

  const getStockForPart = (partName: string): PartStockInfo => {
    return partsStock[partName] || { quantity: 0, minStock: 0 };
  };

  const lowStockParts = useMemo(() => {
    if (!features.partsInventory) return [];
    return parts.filter(p => {
      const st = partsStock[p];
      if (!st) return false;
      return st.minStock > 0 && st.quantity <= st.minStock;
    });
  }, [parts, partsStock, features.partsInventory]);

  const filteredParts = useMemo(() => {
    return parts.filter(p => {
      const matchesSearch = p.toLowerCase().includes(searchTerm.toLowerCase());
      if (!matchesSearch) return false;
      if (onlyLowStock && features.partsInventory) {
        const st = partsStock[p];
        return Boolean(st && st.minStock > 0 && st.quantity <= st.minStock);
      }
      return true;
    });
  }, [parts, searchTerm, onlyLowStock, features.partsInventory, partsStock]);

  const handleCreatePart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPartName.trim()) {
      setErrorMsg('Informe o nome da peça.');
      return;
    }
    const formatted = newPartName.trim().toUpperCase();
    if (parts.some(p => p.toUpperCase() === formatted)) {
      setErrorMsg('Esta peça já está cadastrada no catálogo!');
      return;
    }
    onAddPart(formatted);
    setNewPartName('');
    setErrorMsg('');
    setIsModalOpen(false);
  };

  const handleExportPurchaseList = () => {
    const list = lowStockParts.length > 0 ? lowStockParts : parts;
    const rows = [
      ['Peça', 'Estoque Atual', 'Estoque Mínimo', 'Sugestão de Compra'],
      ...list.map(p => {
        const st = getStockForPart(p);
        const suggested = Math.max(0, st.minStock * 2 - st.quantity);
        return [p, st.quantity, st.minStock, suggested];
      }),
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Estoque Peças');
    XLSX.writeFile(wb, `lista_compras_pecas_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner & Actions */}
      <div className="bg-gradient-to-r from-[#17324f] to-[#244870] rounded-2xl p-6 sm:p-8 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center space-x-2 text-amber-400 font-semibold text-xs sm:text-sm mb-2">
            <Sparkles className="w-4 h-4" />
            <span>Catálogo Oficial de Peças ({parts.length} Itens Cadastrados)</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
            Catálogo de Peças {features.partsInventory ? '& Estoque' : '& Checklist'}
          </h2>
          <p className="text-slate-200 text-xs sm:text-sm mt-1 max-w-2xl">
            {features.partsInventory
              ? 'Gerencie o catálogo oficial, controle quantidades em estoque e gere lista de reposição automaticamente.'
              : 'Gerencie o catálogo oficial de peças e cadastre novos itens personalizados para seleção nas Ordens de Serviço.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {features.partsInventory && (
            <button
              type="button"
              onClick={handleExportPurchaseList}
              className="bg-white/15 hover:bg-white/25 text-white px-4 py-3 rounded-xl font-bold text-xs sm:text-sm flex items-center space-x-2 transition"
              title="Exportar planilha com peças abaixo do mínimo / estoque"
            >
              <Download className="w-4 h-4 text-emerald-300" />
              <span>Lista de Compras</span>
            </button>
          )}
          <button
            onClick={() => {
              setErrorMsg('');
              setIsModalOpen(true);
            }}
            className="bg-amber-500 hover:bg-amber-600 text-white px-5 py-3 rounded-xl font-bold text-sm flex items-center justify-center space-x-2 shadow-lg transition transform active:scale-95"
          >
            <Plus className="w-5 h-5" />
            <span>Cadastrar Nova Peça</span>
          </button>
        </div>
      </div>

      {/* Search Bar & Stock Filters */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-3 flex-1">
          <Search className="w-5 h-5 text-slate-400 ml-2 shrink-0" />
          <input
            type="text"
            placeholder="Buscar peça ou componente na lista oficial..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full bg-transparent border-none outline-none text-slate-700 font-medium placeholder-slate-400 text-sm"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 px-2 py-1 rounded bg-slate-100"
            >
              Limpar
            </button>
          )}
        </div>

        {features.partsInventory && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyLowStock(v => !v)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center space-x-1.5 transition ${
                onlyLowStock
                  ? 'bg-rose-600 text-white border-rose-700 shadow'
                  : lowStockParts.length > 0
                  ? 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                  : 'bg-slate-50 text-slate-600 border-slate-200'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Estoque Baixo ({lowStockParts.length})</span>
            </button>
          </div>
        )}
      </div>

      {/* Parts Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredParts.map((part, idx) => {
          const stock = getStockForPart(part);
          const isLow = stock.minStock > 0 && stock.quantity <= stock.minStock;
          const isZero = stock.minStock > 0 && stock.quantity <= 0;

          return (
            <div
              key={`${part}-${idx}`}
              className={`bg-white p-4 rounded-2xl shadow-sm border flex flex-col justify-between gap-3 hover:shadow-md transition group ${
                features.partsInventory && isZero
                  ? 'border-rose-300 bg-rose-50/20'
                  : features.partsInventory && isLow
                  ? 'border-amber-300 bg-amber-50/20'
                  : 'border-slate-100 hover:border-amber-400'
              }`}
            >
              <div className="flex items-start justify-between space-x-3">
                <div className="flex items-start space-x-3 min-w-0 flex-1">
                  <div className="w-10 h-10 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center font-black text-xs shrink-0 mt-0.5">
                    #{idx + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-bold text-slate-800 uppercase tracking-tight break-words">
                      {part}
                    </h4>
                    <p className="text-xs text-slate-400 mt-1 flex items-center space-x-1">
                      <Tag className="w-3 h-3 text-slate-400" />
                      <span>Componente Oficial / Checklist</span>
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => onRemovePart(part)}
                  className="p-1.5 text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition opacity-70 group-hover:opacity-100 shrink-0"
                  title="Remover peça do catálogo"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {features.partsInventory && (
                <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center space-x-1.5">
                    <span className="font-bold text-slate-500">Qtd:</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdatePartStock(part, {
                          ...stock,
                          quantity: Math.max(0, stock.quantity - 1),
                        })
                      }
                      className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <input
                      type="number"
                      min={0}
                      value={stock.quantity}
                      onChange={e =>
                        onUpdatePartStock(part, {
                          ...stock,
                          quantity: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-12 text-center bg-slate-50 border border-slate-200 rounded-lg py-0.5 font-extrabold text-slate-800 focus:outline-none focus:border-amber-500"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onUpdatePartStock(part, {
                          ...stock,
                          quantity: stock.quantity + 1,
                        })
                      }
                      className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="flex items-center space-x-1.5">
                    <span className="font-bold text-slate-500">Mín:</span>
                    <input
                      type="number"
                      min={0}
                      value={stock.minStock}
                      onChange={e =>
                        onUpdatePartStock(part, {
                          ...stock,
                          minStock: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-12 text-center bg-slate-50 border border-slate-200 rounded-lg py-0.5 font-bold text-slate-700 focus:outline-none focus:border-amber-500"
                    />
                    {isZero ? (
                      <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-extrabold text-[10px]">
                        Zerado
                      </span>
                    ) : isLow ? (
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-extrabold text-[10px]">
                        Baixo
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[10px] inline-flex items-center space-x-0.5">
                        <PackageCheck className="w-3 h-3" />
                        <span>OK</span>
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Modal Cadastrar Peça */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="bg-[#17324f] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold">Cadastrar Nova Peça</h3>
                <p className="text-xs text-amber-300">Adicione um novo item ao catálogo do checklist</p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-300 hover:text-white p-1 rounded-lg hover:bg-white/10 transition"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={handleCreatePart} className="p-6 space-y-4">
              {errorMsg && (
                <div className="flex items-center space-x-2 text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Nome / Descrição da Peça
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: PLACA CONTROLADORA VN50..."
                  value={newPartName}
                  onChange={e => {
                    setNewPartName(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Categoria</label>
                <select
                  value={newPartCategory}
                  onChange={e => setNewPartCategory(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:border-amber-500"
                >
                  <option value="Geral">Componente Geral</option>
                  <option value="Refrigeração">Refrigeração &amp; Gás</option>
                  <option value="Elétrica">Elétrica &amp; Controladores</option>
                  <option value="Estética">Estética &amp; Adesivos</option>
                </select>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-100 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-sm font-bold shadow-md transition transform active:scale-95 flex items-center space-x-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>Salvar Peça</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

