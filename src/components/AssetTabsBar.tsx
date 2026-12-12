import React, { useState } from 'react';
import { Asset, AssetCategory } from '../types/trading';
import { Plus, Search, X, Star, TrendingUp, Check, ChevronRight } from 'lucide-react';

interface Props {
  assets: Asset[];
  currentAsset: Asset;
  onSelectAsset: (asset: Asset) => void;
  pinnedAssetIds: string[];
  onTogglePinAsset: (assetId: string) => void;
  onCloseTab: (assetId: string) => void;
  lang: 'en';
}

export const AssetTabsBar: React.FC<Props> = ({
  assets,
  currentAsset,
  onSelectAsset,
  pinnedAssetIds,
  onTogglePinAsset,
  onCloseTab,
  lang,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<AssetCategory | 'all'>('all');

  // Filtered assets for modal
  const filteredAssets = assets.filter((a) => {
    const matchesCat = selectedCategory === 'all' || a.category === selectedCategory;
    const matchesQuery =
      a.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesQuery;
  });

  // Assets that are currently pinned as tabs
  const pinnedAssets = pinnedAssetIds
    .map((id) => assets.find((a) => a.id === id))
    .filter((a): a is Asset => Boolean(a));

  const handleSelectFromModal = (asset: Asset) => {
    onSelectAsset(asset);
    // Automatically pin if not already pinned
    if (!pinnedAssetIds.includes(asset.id)) {
      onTogglePinAsset(asset.id);
    }
    setIsModalOpen(false);
  };

  return (
    <>
      {/* Quotex Top Asset Tabs Bar */}
      <div className="h-10 bg-[#121622] border-b border-slate-800/90 px-2 sm:px-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0 select-none z-30">
        {/* Prominent "Change Market / Market Badlen" Button (User: "Market kider say change krni hy wo b ad kro") */}
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/40 hover:border-emerald-400 font-bold text-xs shrink-0 transition cursor-pointer shadow-sm active:scale-95 group"
          title="Change Market / Asset Pair"
        >
          <div className="w-4 h-4 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center font-black text-xs group-hover:rotate-90 transition-transform">
            <Plus size={12} className="stroke-[3]" />
          </div>
          <span className="font-extrabold tracking-wide">
            Change Market
          </span>
          <span className="text-[10px] px-1 py-0.2 rounded bg-emerald-500/20 text-emerald-300 font-mono font-bold hidden sm:inline">
            20+ OTC
          </span>
        </button>

        <div className="w-px h-5 bg-slate-800 shrink-0 mx-0.5" />

        {/* Pinned Asset Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
          {pinnedAssets.map((asset) => {
            const isActive = currentAsset.id === asset.id;
            return (
              <div
                key={asset.id}
                className={`flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg text-xs transition group shrink-0 cursor-pointer border ${
                  isActive
                    ? 'bg-[#182030] border-emerald-500/60 text-white shadow-md shadow-emerald-500/10'
                    : 'bg-slate-900/80 hover:bg-slate-850 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
                onClick={() => onSelectAsset(asset)}
              >
                <div className="flex items-center gap-1">
                  <span className={`font-black text-xs ${isActive ? 'text-white' : 'text-slate-300'}`}>
                    {asset.symbol}
                  </span>
                  {asset.isOtc && (
                    <span className="text-[9px] px-1 py-0.2 rounded bg-slate-800 text-slate-400 font-mono">
                      OTC
                    </span>
                  )}
                </div>

                {/* Payout % */}
                <span
                  className={`text-[10px] font-mono font-black px-1 py-0.2 rounded ${
                    isActive
                      ? 'bg-emerald-500/25 text-emerald-400 border border-emerald-500/30'
                      : 'bg-slate-800 text-emerald-400'
                  }`}
                >
                  +{asset.payout}%
                </span>

                {/* Close Tab Button (allowed if more than 1 tab) */}
                {pinnedAssets.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseTab(asset.id);
                    }}
                    className="p-0.5 rounded hover:bg-slate-700/60 text-slate-500 hover:text-white transition ml-0.5 opacity-60 group-hover:opacity-100"
                    title="Close tab"
                  >
                    <X size={11} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Quotex Market / Asset Selector Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
          <div
            className="w-full max-w-2xl bg-[#141824] border border-slate-700/90 rounded-2xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-[#10141e]">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center font-bold">
                  <TrendingUp size={16} />
                </div>
                <div>
                  <h2 className="text-base font-black text-white flex items-center gap-2">
                    <span>Select Market & Asset</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-mono font-bold">
                      {assets.length} Markets
                    </span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    Choose any currency, crypto or commodity pair for trading
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-xl bg-slate-850 hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Search and Category Filter */}
            <div className="p-3 border-b border-slate-800/80 bg-[#161a26] space-y-2.5">
              {/* Search Bar */}
              <div className="relative">
                <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  autoFocus
                  placeholder="Search asset or pair (e.g. EUR, GBP, USD, PKR, BTC, Gold)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-900/90 border border-slate-700/80 rounded-xl pl-9 pr-8 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition font-mono"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-white"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              {/* Category Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs">
                {(
                  [
                    { id: 'all', label: 'All Markets' },
                    { id: 'currencies', label: 'Currencies (OTC)' },
                    { id: 'crypto', label: 'Crypto' },
                    { id: 'commodities', label: 'Commodities' },
                    { id: 'indices', label: 'Indices' },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition cursor-pointer text-xs ${
                      selectedCategory === cat.id
                        ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                        : 'bg-slate-850 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Asset Grid / List */}
            <div className="p-3 overflow-y-auto space-y-1.5 flex-1 divide-y divide-slate-800/40">
              {filteredAssets.length === 0 ? (
                <div className="text-center py-12 text-slate-400 text-xs">
                  No markets matched your search.
                </div>
              ) : (
                filteredAssets.map((asset) => {
                  const isCurrent = currentAsset.id === asset.id;
                  const isPinned = pinnedAssetIds.includes(asset.id);
                  return (
                    <div
                      key={asset.id}
                      onClick={() => handleSelectFromModal(asset)}
                      className={`flex items-center justify-between p-2.5 rounded-xl transition cursor-pointer pt-2.5 ${
                        isCurrent
                          ? 'bg-emerald-500/15 border border-emerald-500/50 text-white'
                          : 'hover:bg-slate-850/80 text-slate-200'
                      }`}
                    >
                      {/* Left: Star, Symbol, Name & Category */}
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onTogglePinAsset(asset.id);
                          }}
                          className={`p-1 rounded-lg transition ${
                            isPinned
                              ? 'text-amber-400 hover:text-amber-300'
                              : 'text-slate-600 hover:text-slate-400'
                          }`}
                          title={isPinned ? 'Unpin tab' : 'Pin tab'}
                        >
                          <Star size={14} className={isPinned ? 'fill-amber-400' : ''} />
                        </button>

                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-black text-xs sm:text-sm text-white">
                              {asset.symbol}
                            </span>
                            {asset.isOtc && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 font-mono font-bold">
                                OTC
                              </span>
                            )}
                            {isCurrent && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-500 text-slate-950 font-bold flex items-center gap-0.5">
                                <Check size={10} className="stroke-[3]" /> Active
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                            <span>{asset.name}</span>
                            <span>•</span>
                            <span className="capitalize font-mono">{asset.category}</span>
                          </div>
                        </div>
                      </div>

                      {/* Right: Payout % Badge & Action */}
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="text-emerald-400 font-mono font-black text-sm sm:text-base">
                            +{asset.payout}%
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Profit rate
                          </div>
                        </div>

                        <div className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 text-slate-400 flex items-center justify-center transition">
                          <ChevronRight size={14} />
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Modal Footer Note */}
            <div className="p-3 bg-[#10141e] border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
              <span>
                ⭐ Click the star to pin/unpin favorite markets into top tabs
              </span>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
