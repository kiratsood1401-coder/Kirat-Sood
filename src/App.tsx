import React, { useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { CheckCircle2, AlertCircle, Info, Moon, RotateCcw, Sun, X } from 'lucide-react';
import type {
  AppPage,
  ArenaTransferPayload,
  OperatorSettings,
  PokeVerseCard,
} from './types/pokeverse';
import {
  clearStudioDraft,
  createInitialDraft,
  formatSerialNumber,
  formatVisitorNumber,
  loadArenaTransfer,
  loadCards,
  loadNextSerialIndex,
  loadOperatorSettings,
  loadStudioDraft,
  saveArenaTransfer,
  saveCards,
  saveNextSerialIndex,
  saveOperatorSettings,
  saveStudioDraft,
  clearArenaTransfer,
  type StudioDraftState,
} from './utils/storage';
import { DpsgFullBanner, PokeVerseLogo } from './components/BrandLogos';
import { StudioPage } from './components/StudioPage';
import { PrintStudioPage } from './components/PrintStudioPage';
import { OperatorPage } from './components/OperatorPage';
import { BattleArenaPage } from './components/BattleArenaPage';

function detectInitialPage(): AppPage {
  const path = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  const queryPage = params.get('page');
  if (queryPage === 'arena' || path.includes('battle-arena')) return 'arena';
  if (queryPage === 'print') return 'print';
  if (queryPage === 'operator') return 'operator';
  return 'studio';
}

const THEME_STORAGE_KEY = 'dpsg_pokeverse_theme_v1';

function detectInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Ignore storage access errors
  }
  return 'light';
}

export default function App() {
  const [activePage, setActivePage] = useState<AppPage>(() => detectInitialPage());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => detectInitialTheme());
  const [settings, setSettings] = useState<OperatorSettings>(() => loadOperatorSettings());
  const [cards, setCards] = useState<PokeVerseCard[]>(() => loadCards());
  const [nextSerialIndex, setNextSerialIndex] = useState<number>(() => loadNextSerialIndex());
  const [draft, setDraft] = useState<StudioDraftState>(
    () => loadStudioDraft() ?? createInitialDraft(loadOperatorSettings().defaultArtStyle)
  );
  const [studioResetKey, setStudioResetKey] = useState(0);
  const [printCardId, setPrintCardId] = useState<string | null>(() => loadCards()[0]?.id ?? null);
  const [pendingTransfer, setPendingTransfer] = useState<ArenaTransferPayload | null>(() => {
    const existing = loadArenaTransfer();
    if (existing) return existing;
    const hash = window.location.hash;
    if (hash && hash.includes('card=')) {
      const m = hash.match(/card=([^&]+)/i);
      const raw = m ? decodeURIComponent(m[1]) : '';
      if (raw) {
        const all = loadCards();
        const found = all.find(
          (c) =>
            c.id === raw ||
            c.serialNumber.toLowerCase() === raw.toLowerCase() ||
            String(c.serialIndex) === raw
        );
        if (found) {
          return {
            cardId: found.id,
            serialNumber: found.serialNumber,
            transferredAt: new Date().toISOString(),
          };
        }
      }
    }
    return null;
  });
  const [toast, setToast] = useState<{
    id: number;
    message: string;
    tone: 'info' | 'success' | 'error';
  } | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage access errors
    }
  }, [theme]);

  useEffect(() => {
    saveStudioDraft(draft);
  }, [draft]);

  useEffect(() => {
    const titleMap: Record<AppPage, string> = {
      studio: 'DPSG PokéVerse — UDAAN 2026 Digital Arts Workshop',
      print: 'Print Studio — DPSG PokéVerse UDAAN 2026',
      arena: 'Battle Arena — DPSG PokéVerse UDAAN 2026',
      operator: 'Operator Desk — DPSG PokéVerse UDAAN 2026',
    };
    document.title = titleMap[activePage];
  }, [activePage]);

  const notify = (message: string, tone: 'info' | 'success' | 'error' = 'info') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4500);
  };

  const navigateTo = (page: AppPage) => {
    setActivePage(page);
    const url = new URL(window.location.href);
    if (page === 'studio') url.searchParams.delete('page');
    else url.searchParams.set('page', page);
    window.history.replaceState({}, '', url.toString());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveCard = (
    draftToSave: StudioDraftState,
    forceNewVisitor = false
  ): { savedCard?: PokeVerseCard; error?: string } => {
    const now = new Date().toISOString();
    const existing =
      !forceNewVisitor && draftToSave.editingCardId
        ? cards.find((c) => c.id === draftToSave.editingCardId)
        : undefined;

    if (existing) {
      const updated: PokeVerseCard = {
        ...existing,
        creatorName: draftToSave.creatorName.trim(),
        nickname: draftToSave.nickname.trim(),
        element: draftToSave.element,
        originalPhotoDataUrl: draftToSave.originalPhotoDataUrl,
        generatedArtworkDataUrl: draftToSave.generatedArtworkDataUrl,
        pokemonAvatarId: draftToSave.pokemonAvatarId,
        activeArtworkSource: draftToSave.activeArtworkSource,
        artStyleUsed: draftToSave.artStyleUsed,
        artworkApproved: true,
        design: draftToSave.design,
        updatedAt: now,
      };
      const nextList = cards.map((c) => (c.id === existing.id ? updated : c));
      const res = saveCards(nextList);
      if (!res.ok) return { error: res.error };
      setCards(nextList);
      setPrintCardId(updated.id);
      return { savedCard: updated };
    }

    const serialIndex = nextSerialIndex;
    const serialNumber = formatSerialNumber(serialIndex);
    const newCard: PokeVerseCard = {
      id: `card_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      serialIndex,
      serialNumber,
      creatorName: draftToSave.creatorName.trim(),
      nickname: draftToSave.nickname.trim(),
      element: draftToSave.element,
      originalPhotoDataUrl: draftToSave.originalPhotoDataUrl,
      generatedArtworkDataUrl: draftToSave.generatedArtworkDataUrl,
      pokemonAvatarId: draftToSave.pokemonAvatarId,
      activeArtworkSource: draftToSave.activeArtworkSource,
      artStyleUsed: draftToSave.artStyleUsed,
      artworkApproved: true,
      design: draftToSave.design,
      printed: false,
      printedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    const nextList = [newCard, ...cards];
    const res = saveCards(nextList);
    if (!res.ok) return { error: res.error };

    const nextIdx = serialIndex + 1;
    setCards(nextList);
    setNextSerialIndex(nextIdx);
    saveNextSerialIndex(nextIdx);
    setDraft((prev) => ({
      ...prev,
      editingCardId: newCard.id,
      artworkApproved: true,
    }));
    setPrintCardId(newCard.id);
    return { savedCard: newCard };
  };

  const handleReopenCard = (card: PokeVerseCard) => {
    setDraft({
      editingCardId: card.id,
      creatorName: card.creatorName,
      nickname: card.nickname,
      element: card.element,
      originalPhotoDataUrl: card.originalPhotoDataUrl,
      generatedArtworkDataUrl: card.generatedArtworkDataUrl,
      pokemonAvatarId: card.pokemonAvatarId,
      activeArtworkSource: card.activeArtworkSource,
      artStyleUsed: card.artStyleUsed,
      artworkApproved: card.artworkApproved,
      design: { ...card.design },
      currentStep: 6,
    });
    navigateTo('studio');
    notify(`Opened ${card.serialNumber} (${card.creatorName}) in the Card Studio.`, 'info');
  };

  const handleResetDraft = () => {
    clearStudioDraft();
    setDraft(createInitialDraft(settings.defaultArtStyle));
    setStudioResetKey((k) => k + 1);
  };

  const handleEmergencyNextCard = () => {
    clearStudioDraft();
    clearArenaTransfer();
    setPendingTransfer(null);
    setDraft(createInitialDraft(settings.defaultArtStyle));
    setStudioResetKey((k) => k + 1);
    navigateTo('studio');
    notify(
      `Discarded current card progress. Ready for new Visitor Card #${formatVisitorNumber(nextSerialIndex)}!`,
      'info'
    );
  };

  const handleMarkPrinted = (cardId: string, printed: boolean) => {
    const nextList = cards.map((c) =>
      c.id === cardId
        ? { ...c, printed, printedAt: printed ? new Date().toISOString() : null }
        : c
    );
    saveCards(nextList);
    setCards(nextList);
  };

  const handleDeleteCard = (cardId: string) => {
    const nextList = cards.filter((c) => c.id !== cardId);
    saveCards(nextList);
    setCards(nextList);
    if (draft.editingCardId === cardId) {
      handleResetDraft();
    }
    if (printCardId === cardId) {
      setPrintCardId(nextList[0]?.id ?? null);
    }
  };

  const handleSendToArena = (card: PokeVerseCard) => {
    const payload: ArenaTransferPayload = {
      cardId: card.id,
      serialNumber: card.serialNumber,
      transferredAt: new Date().toISOString(),
    };
    saveArenaTransfer(payload);
    setPendingTransfer(payload);
    navigateTo('arena');
    notify(`Sent ${card.serialNumber} to the Battle Arena!`, 'success');
  };

  const handleImportBackup = (importedCards: PokeVerseCard[], importedNextIdx?: number) => {
    const res = saveCards(importedCards);
    if (!res.ok) {
      notify(res.error || 'Could not restore backup.', 'error');
      return;
    }
    setCards(importedCards);
    const maxExisting = importedCards.reduce((m, c) => Math.max(m, c.serialIndex || 0), 0);
    const nextIdx = Math.max(importedNextIdx ?? maxExisting + 1, 1);
    setNextSerialIndex(nextIdx);
    saveNextSerialIndex(nextIdx);
    setPrintCardId(importedCards[0]?.id ?? null);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col transition-colors duration-200">
        {/* Strict 3-Zone Top Navigation Bar */}
        <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/95">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 sm:gap-8 px-4 py-3 sm:px-6">
            {/* Zone 1: Brand Title */}
            <a
              href="DPSG-PokeVérse-UDAAN-2026.html"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('studio');
              }}
              className="flex items-center gap-2.5 text-slate-950 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:focus-visible:outline-slate-200 rounded-lg"
            >
              <img
                src="/assets/aistudio/DPSGMR-Logo_97c04526.png"
                alt="DPSG Meerut Road"
                className="h-9 w-auto shrink-0 object-contain"
              />
              <img
                src="/assets/aistudio/PokeV_rse_Workshop_Logo_b70f585e.png"
                alt="DPSG PokéVerse"
                className="h-8 w-auto shrink-0 object-contain"
              />
            </a>

            {/* Zone 2: Concise single-line navigation links */}
            <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-6 text-sm font-semibold">
              <button
                type="button"
                onClick={() => navigateTo('studio')}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activePage === 'studio'
                    ? 'border-slate-950 text-slate-950 dark:border-white dark:text-white'
                    : 'border-transparent text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                Card Studio
              </button>
              <button
                type="button"
                onClick={() => navigateTo('print')}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activePage === 'print'
                    ? 'border-slate-950 text-slate-950 dark:border-white dark:text-white'
                    : 'border-transparent text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                Print Studio
              </button>
              <a
                href="DPSG-PokeVérse-Battle-Arena.html"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('arena');
                }}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activePage === 'arena'
                    ? 'border-slate-950 text-slate-950 dark:border-white dark:text-white'
                    : 'border-transparent text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                Battle Arena
              </a>
              <button
                type="button"
                onClick={() => navigateTo('operator')}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activePage === 'operator'
                    ? 'border-slate-950 text-slate-950 dark:border-white dark:text-white'
                    : 'border-transparent text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                Operator
              </button>
            </nav>

            {/* Zone 3: Theme Switch & Primary Action */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                aria-pressed={theme === 'dark'}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
                ) : (
                  <Moon className="h-4 w-4 text-slate-700" aria-hidden="true" />
                )}
                <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
              </button>
              {activePage === 'arena' ? (
                <button
                  type="button"
                  onClick={() => navigateTo('studio')}
                  className="min-h-[40px] rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 whitespace-nowrap shrink-0"
                >
                  Open Card Studio
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigateTo('arena')}
                  className="min-h-[40px] rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 whitespace-nowrap shrink-0"
                >
                  Battle Arena
                </button>
              )}
            </div>
          </div>

          {/* Mobile compact nav row */}
          <nav
            aria-label="Mobile Navigation"
            className="flex md:hidden items-center justify-around border-t border-slate-100 dark:border-slate-800 px-2 py-2 text-xs font-semibold"
          >
            {(
              [
                { id: 'studio', label: 'Studio' },
                { id: 'print', label: 'Print' },
                { id: 'arena', label: 'Arena' },
                { id: 'operator', label: 'Operator' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 whitespace-nowrap ${
                  activePage === item.id
                    ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </header>

        {/* Accessible Toast Feedback */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="no-print fixed right-4 bottom-4 z-50 flex max-w-sm items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            {toast.tone === 'success' ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            ) : toast.tone === 'error' ? (
              <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
            ) : (
              <Info className="h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            )}
            <span className="flex-1 text-xs leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Main Workspace Container */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 sm:px-6">
          {activePage === 'studio' && (
            <StudioPage
              draft={draft}
              resetKey={studioResetKey}
              onUpdateDraft={setDraft}
              onResetDraft={handleResetDraft}
              cards={cards}
              nextSerialIndex={nextSerialIndex}
              settings={settings}
              onSaveCard={handleSaveCard}
              onReopenCard={handleReopenCard}
              onGoToPrint={(cardId) => {
                setPrintCardId(cardId);
                navigateTo('print');
              }}
              onSendToArena={handleSendToArena}
              onNavigateArena={() => navigateTo('arena')}
              onNotify={notify}
            />
          )}

          {activePage === 'print' && (
            <PrintStudioPage
              cards={cards}
              selectedCardId={printCardId}
              onSelectCardId={setPrintCardId}
              onMarkPrinted={handleMarkPrinted}
              onBackToStudio={() => navigateTo('studio')}
              settings={settings}
              onNotify={notify}
            />
          )}

          {activePage === 'operator' && (
            <OperatorPage
              cards={cards}
              nextSerialIndex={nextSerialIndex}
              settings={settings}
              onUpdateSettings={(next) => {
                setSettings(next);
                saveOperatorSettings(next);
              }}
              onReopenCard={handleReopenCard}
              onGoToPrint={(cardId) => {
                setPrintCardId(cardId);
                navigateTo('print');
              }}
              onTogglePrinted={handleMarkPrinted}
              onDeleteCard={handleDeleteCard}
              onResetCounter={(idx) => {
                setNextSerialIndex(idx);
                saveNextSerialIndex(idx);
              }}
              onClearAllCards={() => {
                saveCards([]);
                setCards([]);
                setPrintCardId(null);
              }}
              onImportBackup={handleImportBackup}
              onNotify={notify}
            />
          )}

          {activePage === 'arena' && (
            <BattleArenaPage
              cards={cards}
              pendingTransfer={pendingTransfer}
              onDismissTransfer={() => {
                clearArenaTransfer();
                setPendingTransfer(null);
              }}
              onBackToStudio={() => navigateTo('studio')}
              settings={settings}
              onNotify={notify}
            />
          )}
        </main>

        {/* Persistent Bottom Bar & Emergency Next Card Creator (every page) */}
        <footer className="no-print border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto max-w-6xl px-4 pt-5 pb-4 sm:px-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/75 px-4 py-3 dark:border-rose-900/70 dark:bg-rose-950/35">
              <div className="text-xs">
                <p className="font-bold text-rose-950 dark:text-rose-200">
                  Emergency Next Card Creator
                </p>
                <p className="text-rose-800 dark:text-rose-300/85">
                  Immediately discard the current unfinished card and start a fresh entry (Card #{formatVisitorNumber(nextSerialIndex)}).
                </p>
              </div>
              <button
                type="button"
                onClick={handleEmergencyNextCard}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-rose-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-rose-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Emergency Next Card (#{formatVisitorNumber(nextSerialIndex)})
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-3">
                <img
                  src="/assets/aistudio/DPSGMR-Logo_97c04526.png"
                  alt="DPSG Meerut Road Logo"
                  className="h-9 w-auto shrink-0 object-contain"
                />
                <span className="font-display text-xs font-bold text-slate-900 dark:text-white">
                  Digital Arts / Workshop Team / DPSG MR
                </span>
                <PokeVerseLogo />
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
                <span>UDAAN 2026</span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => navigateTo('studio')}
                  className="hover:text-slate-950 dark:hover:text-white underline"
                >
                  Card Studio
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('arena')}
                  className="hover:text-slate-950 dark:hover:text-white underline"
                >
                  Battle Arena
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('operator')}
                  className="hover:text-slate-950 dark:hover:text-white underline"
                >
                  Operator Console
                </button>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
