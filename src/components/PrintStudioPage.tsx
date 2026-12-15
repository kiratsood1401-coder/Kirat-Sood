import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Download, Printer, Scissors } from 'lucide-react';
import type { OperatorSettings, PokeVerseCard } from '../types/pokeverse';
import { getElement } from '../data/elements';
import { downloadTradingCardPng } from '../utils/cardExporter';
import { TradingCard } from './TradingCard';
import { DpsgLogo, PokeVerseLogo } from './BrandLogos';

type PrintLayout = 'single-fold' | 'two-up' | 'four-up';

interface PrintStudioPageProps {
  cards: PokeVerseCard[];
  selectedCardId: string | null;
  onSelectCardId: (id: string) => void;
  onMarkPrinted: (id: string, printed: boolean) => void;
  onBackToStudio: () => void;
  settings: OperatorSettings;
  onNotify: (message: string, tone?: 'info' | 'success' | 'error') => void;
}

export const PrintStudioPage: React.FC<PrintStudioPageProps> = ({
  cards,
  selectedCardId,
  onSelectCardId,
  onMarkPrinted,
  onBackToStudio,
  settings,
  onNotify,
}) => {
  const [layout, setLayout] = useState<PrintLayout>('single-fold');
  const [showCutGuides, setShowCutGuides] = useState(true);
  const [fourUpMode, setFourUpMode] = useState<'copies' | 'recent'>('copies');

  const activeCard =
    cards.find((c) => c.id === selectedCardId) ?? cards[0] ?? null;

  const handlePrint = () => {
    if (!activeCard) return;
    if (settings.autoMarkPrintedOnPrint && !activeCard.printed) {
      onMarkPrinted(activeCard.id, true);
    }
    onNotify(`Opening print dialog for ${activeCard.serialNumber}...`, 'info');
    setTimeout(() => {
      window.print();
    }, 80);
  };

  if (!activeCard) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">Print Studio</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          No saved cards are ready to print yet. Create and save a card in the Studio first.
        </p>
        <button
          type="button"
          onClick={onBackToStudio}
          className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Card Studio
        </button>
      </div>
    );
  }

  const recentFourCards = [0, 1, 2, 3].map((idx) =>
    fourUpMode === 'copies' ? activeCard : cards[idx] ?? activeCard
  );

  return (
    <div className="space-y-8 pb-16">
      {/* Controls Header (hidden during print) */}
      <section className="no-print rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              UDAAN 2026 Workshop Desk · Print Studio
            </p>
            <h1 className="font-display mt-1 text-2xl font-bold text-slate-950 sm:text-3xl dark:text-white">
              Print Collectible Trading Cards
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Choose a saved card and sheet layout, then print on standard A4 cardstock.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToStudio}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Studio
            </button>
            <button
              type="button"
              onClick={async () => {
                try {
                  const file = await downloadTradingCardPng(activeCard);
                  onNotify(`Downloaded ${file}!`, 'success');
                } catch {
                  onNotify('Could not export card PNG.', 'error');
                }
              }}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download PNG
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-slate-950 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 whitespace-nowrap"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print Card Sheet
            </button>
          </div>
        </div>

        {/* Print Configuration Row */}
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="print-card-select" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Select Saved Card
            </label>
            <select
              id="print-card-select"
              value={activeCard.id}
              onChange={(e) => onSelectCardId(e.target.value)}
              className="mt-1.5 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {cards.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.serialNumber} — {c.creatorName} ({getElement(c.element).name})
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Sheet Layout</span>
            <div className="mt-1.5 flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              {(
                [
                  { id: 'single-fold', label: 'Front & Back' },
                  { id: 'two-up', label: '2-Up Sheet' },
                  { id: 'four-up', label: '4-Up Grid' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLayout(opt.id)}
                  className={`min-h-[36px] flex-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    layout === opt.id
                      ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-950 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col justify-between">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Print Options & Status</span>
            <div className="mt-1.5 flex flex-wrap items-center gap-3">
              <label className="inline-flex min-h-[38px] items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showCutGuides}
                  onChange={(e) => setShowCutGuides(e.target.checked)}
                  className="h-4 w-4 rounded accent-slate-900 dark:accent-white"
                />
                <Scissors className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                Cut guides
              </label>

              <button
                type="button"
                onClick={() => {
                  onMarkPrinted(activeCard.id, !activeCard.printed);
                  onNotify(
                    !activeCard.printed
                      ? `${activeCard.serialNumber} marked as Printed.`
                      : `${activeCard.serialNumber} marked as Pending Print.`,
                    'success'
                  );
                }}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  activeCard.printed
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {activeCard.printed ? 'Printed' : 'Mark as Printed'}
              </button>
            </div>
          </div>
        </div>

        {layout === 'four-up' && (
          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
            <span className="font-semibold text-slate-700 dark:text-slate-300">4-Up Content:</span>
            <button
              type="button"
              onClick={() => setFourUpMode('copies')}
              className={`rounded-lg border px-3 py-1.5 font-semibold ${
                fourUpMode === 'copies'
                  ? 'border-slate-950 bg-slate-950 text-white dark:border-white dark:bg-white dark:text-slate-950'
                  : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              4 Copies of {activeCard.serialNumber}
            </button>
            <button
              type="button"
              onClick={() => setFourUpMode('recent')}
              className={`rounded-lg border px-3 py-1.5 font-semibold ${
                fourUpMode === 'recent'
                  ? 'border-slate-950 bg-slate-950 text-white dark:border-white dark:bg-white dark:text-slate-950'
                  : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              Up to 4 Latest Saved Cards
            </button>
          </div>
        )}
      </section>

      {/* Printable A4 Sheet Preview */}
      <section
        aria-label="Printable Sheet Preview"
        className="print-only-sheet mx-auto max-w-[820px] rounded-2xl border border-slate-200 bg-white p-8 shadow-sm"
      >
        <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 text-xs text-slate-600">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/aistudio/DPSGMR-Logo_97c04526.png"
              alt="DPSG Meerut Road Logo"
              className="h-8 w-auto shrink-0 object-contain"
            />
            <span className="font-display font-bold text-slate-900">
              Digital Arts / Workshop Team / DPSG MR
            </span>
            <PokeVerseLogo showText={false} className="scale-75 origin-left" />
          </div>
          <span className="font-mono-tabular font-semibold text-slate-800">
            Card #{String(activeCard.serialIndex).padStart(3, '0')} · {activeCard.serialNumber} · {activeCard.creatorName}
          </span>
        </div>

        {layout === 'single-fold' && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div
              className={`p-2 ${
                showCutGuides ? 'border border-dashed border-slate-400 rounded-2xl' : ''
              }`}
            >
              <p className="no-print mb-1.5 text-center text-[11px] font-semibold text-slate-500">
                Front
              </p>
              <div className="mx-auto max-w-[270px]">
                <TradingCard
                  creatorName={activeCard.creatorName}
                  nickname={activeCard.nickname}
                  element={activeCard.element}
                  serialNumber={activeCard.serialNumber}
                  originalPhotoDataUrl={activeCard.originalPhotoDataUrl}
                  generatedArtworkDataUrl={activeCard.generatedArtworkDataUrl}
                  pokemonAvatarId={activeCard.pokemonAvatarId}
                  activeArtworkSource={activeCard.activeArtworkSource}
                  design={activeCard.design}
                  sideOverride="front"
                  compact
                />
              </div>
            </div>
            <div
              className={`p-2 ${
                showCutGuides ? 'border border-dashed border-slate-400 rounded-2xl' : ''
              }`}
            >
              <p className="no-print mb-1.5 text-center text-[11px] font-semibold text-slate-500">
                Back (fold along center seam)
              </p>
              <div className="mx-auto max-w-[270px]">
                <TradingCard
                  creatorName={activeCard.creatorName}
                  nickname={activeCard.nickname}
                  element={activeCard.element}
                  serialNumber={activeCard.serialNumber}
                  originalPhotoDataUrl={activeCard.originalPhotoDataUrl}
                  generatedArtworkDataUrl={activeCard.generatedArtworkDataUrl}
                  pokemonAvatarId={activeCard.pokemonAvatarId}
                  activeArtworkSource={activeCard.activeArtworkSource}
                  design={activeCard.design}
                  sideOverride="back"
                  compact
                />
              </div>
            </div>
          </div>
        )}

        {layout === 'two-up' && (
          <div className="space-y-6">
            {[0, 1].map((row) => (
              <div key={row} className="grid grid-cols-2 gap-4">
                <div
                  className={`p-2 ${
                    showCutGuides ? 'border border-dashed border-slate-400 rounded-xl' : ''
                  }`}
                >
                  <div className="mx-auto max-w-[240px]">
                    <TradingCard
                      creatorName={activeCard.creatorName}
                      nickname={activeCard.nickname}
                      element={activeCard.element}
                      serialNumber={activeCard.serialNumber}
                      originalPhotoDataUrl={activeCard.originalPhotoDataUrl}
                      generatedArtworkDataUrl={activeCard.generatedArtworkDataUrl}
                      pokemonAvatarId={activeCard.pokemonAvatarId}
                      activeArtworkSource={activeCard.activeArtworkSource}
                      design={activeCard.design}
                      sideOverride="front"
                      compact
                    />
                  </div>
                </div>
                <div
                  className={`p-2 ${
                    showCutGuides ? 'border border-dashed border-slate-400 rounded-xl' : ''
                  }`}
                >
                  <div className="mx-auto max-w-[240px]">
                    <TradingCard
                      creatorName={activeCard.creatorName}
                      nickname={activeCard.nickname}
                      element={activeCard.element}
                      serialNumber={activeCard.serialNumber}
                      originalPhotoDataUrl={activeCard.originalPhotoDataUrl}
                      generatedArtworkDataUrl={activeCard.generatedArtworkDataUrl}
                      pokemonAvatarId={activeCard.pokemonAvatarId}
                      activeArtworkSource={activeCard.activeArtworkSource}
                      design={activeCard.design}
                      sideOverride="back"
                      compact
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {layout === 'four-up' && (
          <div className="grid grid-cols-2 gap-4">
            {recentFourCards.map((card, index) => (
              <div
                key={`${card.id}-${index}`}
                className={`p-2 ${
                  showCutGuides ? 'border border-dashed border-slate-400 rounded-xl' : ''
                }`}
              >
                <div className="mx-auto max-w-[235px]">
                  <TradingCard
                    creatorName={card.creatorName}
                    nickname={card.nickname}
                    element={card.element}
                    serialNumber={card.serialNumber}
                    originalPhotoDataUrl={card.originalPhotoDataUrl}
                    generatedArtworkDataUrl={card.generatedArtworkDataUrl}
                    pokemonAvatarId={card.pokemonAvatarId}
                    activeArtworkSource={card.activeArtworkSource}
                    design={card.design}
                    sideOverride="front"
                    compact
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
