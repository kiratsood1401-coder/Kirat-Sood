import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FolderUp,
  Lock,
  Pencil,
  Printer,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ArtStylePreset,
  ElementId,
  OperatorSettings,
  PokeVerseCard,
} from '../types/pokeverse';
import { ELEMENTS, getElement } from '../data/elements';
import { getPokemonAvatar } from '../data/avatars';
import { formatSerialNumber } from '../utils/storage';
import { TradingCard } from './TradingCard';

interface OperatorPageProps {
  cards: PokeVerseCard[];
  nextSerialIndex: number;
  settings: OperatorSettings;
  onUpdateSettings: (settings: OperatorSettings) => void;
  onReopenCard: (card: PokeVerseCard) => void;
  onGoToPrint: (cardId: string) => void;
  onTogglePrinted: (cardId: string, printed: boolean) => void;
  onDeleteCard: (cardId: string) => void;
  onResetCounter: (newIndex: number) => void;
  onClearAllCards: () => void;
  onImportBackup: (importedCards: PokeVerseCard[], nextSerial?: number) => void;
  onNotify: (message: string, tone?: 'info' | 'success' | 'error') => void;
}

const OPERATOR_UNLOCK_KEY = 'dpsg_pokeverse_operator_unlocked_v1';
const OPERATOR_ACCESS_PIN = 'udaan2026';

export const OperatorPage: React.FC<OperatorPageProps> = ({
  cards,
  nextSerialIndex,
  settings,
  onUpdateSettings,
  onReopenCard,
  onGoToPrint,
  onTogglePrinted,
  onDeleteCard,
  onResetCounter,
  onClearAllCards,
  onImportBackup,
  onNotify,
}) => {
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(OPERATOR_UNLOCK_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [pinInput, setPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [pinError, setPinError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [elementFilter, setElementFilter] = useState<ElementId | 'all'>('all');
  const [printFilter, setPrintFilter] = useState<'all' | 'printed' | 'pending'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'serial' | 'name'>('newest');
  const [inspectCard, setInspectCard] = useState<PokeVerseCard | null>(null);
  const [confirmDeleteCard, setConfirmDeleteCard] = useState<PokeVerseCard | null>(null);
  const [confirmResetModal, setConfirmResetModal] = useState<'counter' | 'clear-all' | null>(null);
  const [counterInput, setCounterInput] = useState(String(nextSerialIndex));

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === OPERATOR_ACCESS_PIN) {
      try {
        sessionStorage.setItem(OPERATOR_UNLOCK_KEY, 'true');
      } catch {
        // Ignore storage restrictions
      }
      setIsUnlocked(true);
      setPinInput('');
      setPinError('');
      onNotify('Operator Desk unlocked.', 'success');
    } else {
      setPinError('Incorrect Operator Access PIN. Please try again.');
    }
  };

  const handleLock = () => {
    try {
      sessionStorage.removeItem(OPERATOR_UNLOCK_KEY);
    } catch {
      // Ignore
    }
    setIsUnlocked(false);
    setPinInput('');
    setPinError('');
    onNotify('Operator Desk locked.', 'info');
  };

  const elementStats = useMemo(() => {
    const counts: Record<ElementId, number> = {
      fire: 0,
      water: 0,
      nature: 0,
      lightning: 0,
      cosmic: 0,
      shadow: 0,
      ice: 0,
      earth: 0,
    };
    for (const c of cards) {
      if (counts[c.element] !== undefined) counts[c.element] += 1;
    }
    return ELEMENTS.map((el) => ({ el, count: counts[el.id] })).sort(
      (a, b) => b.count - a.count
    );
  }, [cards]);

  const topElement = elementStats[0];
  const printedCount = cards.filter((c) => c.printed).length;

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = cards.filter((c) => {
      if (elementFilter !== 'all' && c.element !== elementFilter) return false;
      if (printFilter === 'printed' && !c.printed) return false;
      if (printFilter === 'pending' && c.printed) return false;
      if (!q) return true;
      return (
        c.creatorName.toLowerCase().includes(q) ||
        c.nickname.toLowerCase().includes(q) ||
        c.serialNumber.toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      if (sortBy === 'newest') return b.createdAt.localeCompare(a.createdAt);
      if (sortBy === 'oldest') return a.createdAt.localeCompare(b.createdAt);
      if (sortBy === 'serial') return a.serialIndex - b.serialIndex;
      return a.creatorName.localeCompare(b.creatorName);
    });
    return list;
  }, [cards, elementFilter, printFilter, searchQuery, sortBy]);

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      workshop: 'DPSG PokéVerse UDAAN 2026',
      nextSerialIndex,
      settings,
      cards,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dpsg-pokeverse-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Exported JSON backup (${cards.length} cards).`, 'success');
  };

  const handleExportCsv = () => {
    const header = ['Serial', 'Creator Name', 'Nickname', 'Element', 'Artwork Source', 'Printed', 'Created At'];
    const rows = cards.map((c) => [
      c.serialNumber,
      `"${(c.creatorName || '').replace(/"/g, '""')}"`,
      `"${(c.nickname || '').replace(/"/g, '""')}"`,
      getElement(c.element).name,
      c.activeArtworkSource,
      c.printed ? 'Yes' : 'No',
      c.createdAt,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dpsg-pokeverse-roster-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Exported CSV roster (${cards.length} cards).`, 'success');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const importedCards: PokeVerseCard[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed.cards)
          ? parsed.cards
          : [];
      if (importedCards.length === 0 && !Array.isArray(parsed.cards)) {
        onNotify('Invalid backup file format.', 'error');
        return;
      }
      onImportBackup(
        importedCards,
        typeof parsed.nextSerialIndex === 'number' ? parsed.nextSerialIndex : undefined
      );
      onNotify(`Restored ${importedCards.length} card records from backup.`, 'success');
    } catch {
      onNotify('Could not read backup JSON file.', 'error');
    }
  };

  if (!isUnlocked) {
    return (
      <div className="mx-auto max-w-md py-10 pb-16">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-950 text-white dark:bg-white dark:text-slate-950">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-display mt-4 text-2xl font-bold text-slate-950 dark:text-white">
            Operator Desk Access
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            Enter the workshop Operator Access PIN to manage saved cards, serial numbering, and studio settings.
          </p>

          <form onSubmit={handleUnlock} className="mt-6 space-y-4">
            <div>
              <label htmlFor="operator-pin-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Operator Access PIN
              </label>
              <div className="relative mt-1.5">
                <input
                  id="operator-pin-input"
                  type={showPin ? 'text' : 'password'}
                  autoComplete="off"
                  autoFocus
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    if (pinError) setPinError('');
                  }}
                  placeholder="Enter access PIN"
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pr-11 pl-4 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((s) => !s)}
                  aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                  className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700"
                >
                  {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {pinError && (
                <p role="alert" className="mt-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {pinError}
                </p>
              )}
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              Unlock Operator Desk
            </button>
          </form>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-16">
      {/* Operator Header & Honest Local Interface Notice */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Workshop Administration · Local Browser Console
            </p>
            <h1 className="font-display mt-1 text-2xl font-bold text-slate-950 sm:text-3xl dark:text-white">
              Operator Desk & Card Registry
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
              Review visitor creations, inspect preserved original photos alongside generated artwork, manage printing status, export backups, and adjust local artwork generation presets.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleLock}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Lock Desk
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export JSON Backup
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV Roster
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportJson}
              className="sr-only"
            />
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 whitespace-nowrap"
            >
              <FolderUp className="h-3.5 w-3.5" aria-hidden="true" />
              Restore Backup
            </button>
          </div>
        </div>

        {/* Local Workstation & PIN Transparency Banner */}
        <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-slate-800 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-100">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
          <div className="leading-relaxed">
            <strong className="text-slate-950 dark:text-white">Workshop Kiosk PIN Lock & Local Storage:</strong>{' '}
            This Operator Desk is gated by the local kiosk PIN and manages records stored in this browser’s{' '}
            <code className="font-mono-tabular rounded bg-amber-100 px-1 py-0.5 dark:bg-amber-900/60">localStorage</code>.
            For multi-kiosk or public web deployment, place operator routes behind server-side authentication and a protected backend database.
          </div>
        </div>

        {/* 4 Summary Metrics */}
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">Total Cards Created</p>
            <p className="font-mono-tabular mt-1 text-2xl font-bold text-slate-950 dark:text-white">
              {cards.length}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">Print Status</p>
            <p className="font-mono-tabular mt-1 text-2xl font-bold text-slate-950 dark:text-white">
              {printedCount} / {cards.length}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Printed vs total</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">Most Popular Element</p>
            <p className="font-display mt-1 text-xl font-bold text-slate-950 dark:text-white">
              {cards.length > 0 ? `${topElement.el.emoji} ${topElement.el.name}` : '—'}
            </p>
            <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
              {cards.length > 0 ? `${topElement.count} cards` : 'No cards yet'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">Next Visitor Card</p>
            <p className="font-mono-tabular mt-1 text-xl font-bold text-slate-950 dark:text-white">
              Card #{String(nextSerialIndex).padStart(3, '0')}
            </p>
            <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
              {formatSerialNumber(nextSerialIndex)}
            </p>
          </div>
        </div>
      </section>

      {/* Popular Elements Breakdown */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
          Element Distribution (All 8 Elements)
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {elementStats.map(({ el, count }) => (
            <div
              key={el.id}
              className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center dark:border-slate-800 dark:bg-slate-800/60"
            >
              <span className="text-xl" aria-hidden="true">{el.emoji}</span>
              <p className="mt-1 text-xs font-bold text-slate-900 dark:text-white">{el.name}</p>
              <p className="font-mono-tabular text-sm font-semibold text-slate-700 dark:text-slate-300">{count}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Search, Filter & Card Registry Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
          <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
            Visitor Card Registry ({filteredCards.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                type="search"
                aria-label="Search visitor cards"
                placeholder="Search name or serial..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="min-h-[40px] w-56 rounded-xl border border-slate-300 bg-white pr-3 pl-9 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400"
              />
            </div>

            <select
              aria-label="Filter by element"
              value={elementFilter}
              onChange={(e) => setElementFilter(e.target.value as ElementId | 'all')}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="all">All 8 Elements</option>
              {ELEMENTS.map((el) => (
                <option key={el.id} value={el.id}>
                  {el.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by print status"
              value={printFilter}
              onChange={(e) => setPrintFilter(e.target.value as 'all' | 'printed' | 'pending')}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="all">All Print States</option>
              <option value="printed">Printed</option>
              <option value="pending">Pending Print</option>
            </select>

            <select
              aria-label="Sort records"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="serial">Serial Number</option>
              <option value="name">Visitor Name (A–Z)</option>
            </select>
          </div>
        </div>

        {filteredCards.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            {cards.length === 0
              ? 'No visitor cards have been created yet.'
              : 'No cards match your current search or filter criteria.'}
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-3 pr-3 font-semibold">Serial</th>
                  <th className="py-3 pr-3 font-semibold">Visitor & Title</th>
                  <th className="py-3 pr-3 font-semibold">Element</th>
                  <th className="py-3 pr-3 font-semibold">Saved Artwork</th>
                  <th className="py-3 pr-3 font-semibold">Print Status</th>
                  <th className="py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredCards.map((card) => {
                  const el = getElement(card.element);
                  const savedAssets = [
                    card.originalPhotoDataUrl ? 'Original Photo' : null,
                    card.generatedArtworkDataUrl ? 'Generated Art' : null,
                    card.pokemonAvatarId ? getPokemonAvatar(card.pokemonAvatarId)?.name : null,
                  ]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <tr key={card.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                      <td className="font-mono-tabular py-3.5 pr-3 font-semibold text-slate-900 dark:text-white">
                        {card.serialNumber}
                      </td>
                      <td className="py-3.5 pr-3">
                        <p className="font-semibold text-slate-950 dark:text-white">{card.creatorName}</p>
                        <p className="text-slate-500 dark:text-slate-400">{card.nickname || '—'}</p>
                      </td>
                      <td className="py-3.5 pr-3 font-medium text-slate-800 dark:text-slate-200">
                        {el.emoji} {el.name}
                      </td>
                      <td className="py-3.5 pr-3 text-slate-600 dark:text-slate-300">
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          Active: {card.activeArtworkSource}
                        </span>
                        <span className="block text-[11px] text-slate-500 dark:text-slate-400">{savedAssets}</span>
                      </td>
                      <td className="py-3.5 pr-3">
                        <button
                          type="button"
                          onClick={() => {
                            onTogglePrinted(card.id, !card.printed);
                            onNotify(
                              `${card.serialNumber} marked as ${!card.printed ? 'Printed' : 'Pending'}.`,
                              'info'
                            );
                          }}
                          className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2.5 py-1 font-semibold ${
                            card.printed
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200'
                              : 'bg-slate-100 text-slate-700 border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {card.printed ? 'Printed' : 'Pending'}
                        </button>
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setInspectCard(card)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            Inspect
                          </button>
                          <button
                            type="button"
                            onClick={() => onReopenCard(card)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onGoToPrint(card.id)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                          >
                            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                            Print
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCard(card)}
                            aria-label={`Delete card ${card.serialNumber}`}
                            className="inline-flex min-h-[34px] items-center justify-center rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:bg-slate-800 dark:text-rose-400 dark:hover:bg-rose-950/60"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Local Image-Generation Settings & Numbering Management */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-slate-700 dark:text-slate-300" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
              Local Image-Generation Settings
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Artwork generation runs 100% locally in the browser using Canvas filters and elemental frames. No external image service or API key is used or exposed.
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="op-default-style" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Default Art Style Preset
              </label>
              <select
                id="op-default-style"
                value={settings.defaultArtStyle}
                onChange={(e) => {
                  onUpdateSettings({
                    ...settings,
                    defaultArtStyle: e.target.value as ArtStylePreset,
                  });
                  onNotify('Default art style updated.', 'success');
                }}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="anime-pokemon">Anime Pokémon Style</option>
                <option value="cel-shaded">Cel-Shaded Hero</option>
                <option value="elemental-aura">Elemental Aura</option>
                <option value="comic-ink">Comic Ink</option>
                <option value="pixel-pop">Pixel Pop</option>
              </select>
            </div>

            <div>
              <label htmlFor="op-aura" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Elemental Lighting Intensity
              </label>
              <select
                id="op-aura"
                value={settings.auraIntensity}
                onChange={(e) => {
                  onUpdateSettings({
                    ...settings,
                    auraIntensity: e.target.value as OperatorSettings['auraIntensity'],
                  });
                  onNotify('Elemental lighting intensity updated.', 'success');
                }}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="subtle">Subtle (preserves natural photo tones)</option>
                <option value="balanced">Balanced</option>
                <option value="vibrant">Vibrant</option>
              </select>
            </div>

            <div>
              <label htmlFor="op-max-dim" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Max Upload Dimension
              </label>
              <select
                id="op-max-dim"
                value={settings.maxUploadDimension}
                onChange={(e) => {
                  onUpdateSettings({
                    ...settings,
                    maxUploadDimension: Number(e.target.value) as 600 | 900 | 1200,
                  });
                  onNotify('Upload resize setting updated.', 'success');
                }}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value={600}>600 px (saves browser storage)</option>
                <option value={900}>900 px (recommended)</option>
                <option value={1200}>1200 px (high-resolution print)</option>
              </select>
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.includeWorkshopStamp}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, includeWorkshopStamp: e.target.checked })
                }
                className="h-4 w-4 rounded accent-slate-900 dark:accent-white"
              />
              Add subtle UDAAN 2026 corner badge on generated artwork
            </label>
            <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.autoMarkPrintedOnPrint}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, autoMarkPrintedOnPrint: e.target.checked })
                }
                className="h-4 w-4 rounded accent-slate-900 dark:accent-white"
              />
              Automatically mark cards as Printed when Print Sheet opens
            </label>
          </div>
        </section>

        {/* Danger Zone: Numbering & Clear Controls with Confirmation */}
        <section className="rounded-2xl border border-rose-200 bg-white p-6 shadow-xs space-y-4 dark:border-rose-900/60 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-rose-800 dark:text-rose-400">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
              Card Numbering & Registry Maintenance
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Adjust the next card serial number or clear browser records at the end of a workshop session. Both actions require confirmation.
          </p>

          <div className="flex flex-wrap items-end gap-3 pt-2">
            <div>
              <label htmlFor="op-next-serial" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Set Next Serial Index
              </label>
              <input
                id="op-next-serial"
                type="number"
                min={1}
                value={counterInput}
                onChange={(e) => setCounterInput(e.target.value)}
                className="font-mono-tabular mt-1 min-h-[40px] w-32 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <button
              type="button"
              onClick={() => setConfirmResetModal('counter')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Apply Serial Index
            </button>
          </div>

          <div className="border-t border-rose-100 pt-4 dark:border-rose-900/40">
            <button
              type="button"
              disabled={cards.length === 0}
              onClick={() => setConfirmResetModal('clear-all')}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200 dark:hover:bg-rose-950 disabled:opacity-40"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Remove All Saved Cards ({cards.length})
            </button>
          </div>
        </section>
      </div>

      {/* Inspect Card Modal (Original Photo + Generated Art + Front/Back Preview) */}
      {inspectCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspect-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <h2 id="inspect-modal-title" className="font-display text-xl font-bold text-slate-950 dark:text-white">
                  {inspectCard.creatorName} — {inspectCard.serialNumber}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {getElement(inspectCard.element).emoji} {getElement(inspectCard.element).name} · Active artwork: {inspectCard.activeArtworkSource}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectCard(null)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                aria-label="Close card inspection"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                  <p className="mb-2 text-xs font-bold text-slate-900 dark:text-white">Original Photo</p>
                  {inspectCard.originalPhotoDataUrl ? (
                    <img
                      src={inspectCard.originalPhotoDataUrl}
                      alt="Original visitor photograph"
                      className="aspect-[4/3] w-full rounded-lg object-cover"
                    />
                  ) : (
                    <div className="flex aspect-[4/3] items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                      No original photo uploaded
                    </div>
                  )}
                </div>
                <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                  <p className="mb-2 text-xs font-bold text-slate-900 dark:text-white">Generated Artwork</p>
                  {inspectCard.generatedArtworkDataUrl ? (
                    <img
                      src={inspectCard.generatedArtworkDataUrl}
                      alt="Generated character artwork"
                      className="aspect-[4/3] w-full rounded-lg object-cover"
                    />
                  ) : (
                    <div className="flex aspect-[4/3] items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                      No generated artwork saved
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
                <div>
                  <p className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-300">Card Front</p>
                  <TradingCard
                    creatorName={inspectCard.creatorName}
                    nickname={inspectCard.nickname}
                    element={inspectCard.element}
                    serialNumber={inspectCard.serialNumber}
                    originalPhotoDataUrl={inspectCard.originalPhotoDataUrl}
                    generatedArtworkDataUrl={inspectCard.generatedArtworkDataUrl}
                    pokemonAvatarId={inspectCard.pokemonAvatarId}
                    activeArtworkSource={inspectCard.activeArtworkSource}
                    design={inspectCard.design}
                    sideOverride="front"
                    compact
                  />
                </div>
                <div>
                  <p className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-300">Card Back</p>
                  <TradingCard
                    creatorName={inspectCard.creatorName}
                    nickname={inspectCard.nickname}
                    element={inspectCard.element}
                    serialNumber={inspectCard.serialNumber}
                    originalPhotoDataUrl={inspectCard.originalPhotoDataUrl}
                    generatedArtworkDataUrl={inspectCard.generatedArtworkDataUrl}
                    pokemonAvatarId={inspectCard.pokemonAvatarId}
                    activeArtworkSource={inspectCard.activeArtworkSource}
                    design={inspectCard.design}
                    sideOverride="back"
                    compact
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Delete Single Card */}
      {confirmDeleteCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white">
              Delete Card {confirmDeleteCard.serialNumber}?
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              This will permanently remove <strong>{confirmDeleteCard.creatorName}</strong>’s card and stored photo from this browser.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteCard(null)}
                className="min-h-[40px] rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteCard(confirmDeleteCard.id);
                  setConfirmDeleteCard(null);
                  onNotify(`Deleted card ${confirmDeleteCard.serialNumber}.`, 'info');
                }}
                className="min-h-[40px] rounded-lg bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Reset Counter or Clear All */}
      {confirmResetModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white">
              {confirmResetModal === 'counter'
                ? 'Confirm Serial Number Update'
                : 'Clear All Saved Workshop Cards?'}
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              {confirmResetModal === 'counter'
                ? `Next created card will receive serial ${formatSerialNumber(Math.max(1, parseInt(counterInput, 10) || 1))}.`
                : `This will permanently delete all ${cards.length} cards from browser storage. Consider exporting a JSON backup first.`}
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmResetModal(null)}
                className="min-h-[40px] rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirmResetModal === 'counter') {
                    const parsed = Math.max(1, parseInt(counterInput, 10) || 1);
                    onResetCounter(parsed);
                    onNotify(`Next serial index set to #${parsed}.`, 'success');
                  } else {
                    onClearAllCards();
                    onNotify('Cleared all saved cards from browser storage.', 'info');
                  }
                  setConfirmResetModal(null);
                }}
                className={`min-h-[40px] rounded-lg px-4 py-2 text-xs font-semibold text-white ${
                  confirmResetModal === 'clear-all'
                    ? 'bg-rose-700 hover:bg-rose-800'
                    : 'bg-slate-950 hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200'
                }`}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
