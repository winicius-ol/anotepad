import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Check,
  Columns2,
  Copy,
  Eye,
  FileCode2,
  FileText,
  KeyRound,
  Lock,
  LockOpen,
  Save,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { notesApi, NoteResponse } from '../api';
import { ThemeToggle } from '../components/ThemeToggle';
import { WysiwygEditor } from '../components/WysiwygEditor';
import { MarkdownEditor } from '../components/MarkdownEditor';
import { MarkdownViewer } from '../components/MarkdownViewer';

type EditorMode = 'wysiwyg' | 'markdown' | 'split';
type SaveStatus = 'idle' | 'pending' | 'saving' | 'saved' | 'error';

export function NotePage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const [note, setNote] = useState<NoteResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Claim state
  const [claimTitle, setClaimTitle] = useState('');
  const [claimPassword, setClaimPassword] = useState('');
  const [claimConfirm, setClaimConfirm] = useState('');
  const [claimError, setClaimError] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);

  // Unlock modal state
  const [showUnlockModal, setShowUnlockModal] = useState(false);
  const [unlockPassword, setUnlockPassword] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);

  // Editor state
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [mode, setMode] = useState<EditorMode>('wysiwyg');
  const [readRaw, setReadRaw] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const saveTimerRef = useRef<number | null>(null);
  const latestRef = useRef({ title: '', content: '' });

  const loadNote = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await notesApi.get(slug);
      setNote(data);
      if (data.exists) {
        const t = data.title ?? '';
        const c = data.content ?? '';
        setTitle(t);
        setContent(c);
        latestRef.current = { title: t, content: c };
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Erro ao carregar bloco.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadNote();
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [loadNote]);

  const persistNow = useCallback(
    async (nextTitle: string, nextContent: string) => {
      setSaveStatus('saving');
      setSaveError(null);
      try {
        await notesApi.save(slug, { title: nextTitle, content: nextContent });
        setSaveStatus('saved');
      } catch (err) {
        setSaveStatus('error');
        setSaveError(err instanceof Error ? err.message : 'Erro ao salvar.');
      }
    },
    [slug]
  );

  const scheduleSave = useCallback(
    (nextTitle: string, nextContent: string) => {
      latestRef.current = { title: nextTitle, content: nextContent };
      setSaveStatus('pending');
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        persistNow(latestRef.current.title, latestRef.current.content);
      }, 800);
    },
    [persistNow]
  );

  useEffect(() => {
    if (!note?.exists || !note.canEdit) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
        persistNow(latestRef.current.title, latestRef.current.content);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [note?.exists, note?.canEdit, persistNow]);

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaimError(null);
    if (claimPassword.length < 4) {
      setClaimError('A senha mestra deve ter pelo menos 4 caracteres.');
      return;
    }
    if (claimPassword !== claimConfirm) {
      setClaimError('As senhas não conferem.');
      return;
    }
    setClaiming(true);
    try {
      const created = await notesApi.claim(slug, {
        password: claimPassword,
        title: claimTitle.trim(),
        content: '',
      });
      setNote(created);
      setTitle(created.title ?? '');
      setContent(created.content ?? '');
      latestRef.current = { title: created.title ?? '', content: created.content ?? '' };
      setSaveStatus('saved');
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : 'Erro ao criar bloco.');
    } finally {
      setClaiming(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockError(null);
    setUnlocking(true);
    try {
      await notesApi.unlock(slug, unlockPassword);
      setShowUnlockModal(false);
      setUnlockPassword('');
      await loadNote();
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : 'Senha incorreta.');
    } finally {
      setUnlocking(false);
    }
  };

  const handleLock = async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      await persistNow(latestRef.current.title, latestRef.current.content);
    }
    await notesApi.lock(slug);
    await loadNote();
  };

  const copyLink = async () => {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const charCount = content.length;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur dark:border-slate-800/80 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <FileText className="h-4 w-4" />
              </span>
              <span className="hidden sm:inline">ColegaSecreto</span>
            </Link>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span className="rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs font-medium text-slate-700 dark:bg-slate-900 dark:text-slate-300">
              /{slug}
            </span>

            {note?.exists && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  note.canEdit
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                }`}
              >
                {note.canEdit ? (
                  <>
                    <LockOpen className="h-3 w-3" /> Edição liberada
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3" /> Somente leitura
                  </>
                )}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {note?.exists && note.canEdit && (
              <span className="hidden text-xs text-slate-500 dark:text-slate-400 md:inline">
                {saveStatus === 'saving' && 'Salvando...'}
                {saveStatus === 'pending' && 'Alterações pendentes...'}
                {saveStatus === 'saved' && 'Salvo'}
                {saveStatus === 'error' && (
                  <span className="text-rose-500">{saveError || 'Erro ao salvar'}</span>
                )}
              </span>
            )}

            <button
              type="button"
              onClick={copyLink}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" /> Copiado
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copiar link
                </>
              )}
            </button>

            {note?.exists && !note.canEdit && (
              <button
                type="button"
                onClick={() => setShowUnlockModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
              >
                <KeyRound className="h-3.5 w-3.5" /> Desbloquear para editar
              </button>
            )}

            {note?.exists && note.canEdit && (
              <>
                <button
                  type="button"
                  onClick={() => persistNow(title, content)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
                >
                  <Save className="h-3.5 w-3.5" /> Salvar
                </button>
                <button
                  type="button"
                  onClick={handleLock}
                  title="Trancar sessão de edição"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Lock className="h-3.5 w-3.5" /> Trancar
                </button>
              </>
            )}

            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        {loading && (
          <div className="py-20 text-center text-sm text-slate-500">
            Carregando bloco de notas...
          </div>
        )}

        {!loading && loadError && (
          <div className="mx-auto max-w-md rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center dark:border-rose-900 dark:bg-rose-950/40">
            <ShieldAlert className="mx-auto h-8 w-8 text-rose-500" />
            <h2 className="mt-3 font-semibold text-rose-800 dark:text-rose-200">
              Endereço inválido
            </h2>
            <p className="mt-1 text-sm text-rose-700 dark:text-rose-300">{loadError}</p>
            <Link
              to="/"
              className="mt-4 inline-block rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500"
            >
              Voltar ao início
            </Link>
          </div>
        )}

        {/* Unclaimed Note -> Claim Screen */}
        {!loading && !loadError && note && !note.exists && (
          <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
              <Sparkles className="h-5 w-5" />
              <span className="text-xs font-semibold uppercase tracking-wider">
                Endereço disponível
              </span>
            </div>
            <h1 className="mt-2 text-xl font-bold">
              Reivindicar <span className="font-mono text-indigo-600">/{slug}</span>
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Você é a primeira pessoa a acessar este caminho. Defina a{' '}
              <strong>senha mestra</strong> para criar o bloco e liberar a edição.
            </p>

            <form onSubmit={handleClaim} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Título do bloco (opcional)
                </label>
                <input
                  type="text"
                  value={claimTitle}
                  onChange={(e) => setClaimTitle(e.target.value)}
                  placeholder="Ex: Pauta da reunião"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Senha mestra (mín. 4 caracteres)
                </label>
                <input
                  type="password"
                  required
                  value={claimPassword}
                  onChange={(e) => setClaimPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Confirmar senha mestra
                </label>
                <input
                  type="password"
                  required
                  value={claimConfirm}
                  onChange={(e) => setClaimConfirm(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              {claimError && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
                  {claimError}
                </p>
              )}

              <button
                type="submit"
                disabled={claiming}
                className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
              >
                {claiming ? 'Criando...' : 'Definir senha e começar a editar'}
              </button>
            </form>
          </div>
        )}

        {/* Existing Note: Read-Only */}
        {!loading && !loadError && note && note.exists && !note.canEdit && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
              <h1 className="text-2xl font-bold">
                {note.title?.trim() || `Bloco /${note.slug}`}
              </h1>
              <div className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setReadRaw(false)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition ${
                    !readRaw
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" /> Visualizar
                </button>
                <button
                  type="button"
                  onClick={() => setReadRaw(true)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition ${
                    readRaw
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  <FileCode2 className="h-3.5 w-3.5" /> Markdown
                </button>
              </div>
            </div>

            {readRaw ? (
              <pre className="overflow-x-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-4 font-mono text-sm text-slate-800 dark:bg-slate-950 dark:text-slate-200">
                {note.content || '(vazio)'}
              </pre>
            ) : (
              <MarkdownViewer content={note.content ?? ''} />
            )}
          </div>
        )}

        {/* Existing Note: Editable */}
        {!loading && !loadError && note && note.exists && note.canEdit && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  const next = e.target.value;
                  setTitle(next);
                  scheduleSave(next, content);
                }}
                placeholder="Título do bloco de notas..."
                className="min-w-[220px] flex-1 bg-transparent text-2xl font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
              />

              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-950">
                <button
                  type="button"
                  onClick={() => setMode('wysiwyg')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    mode === 'wysiwyg'
                      ? 'bg-white text-indigo-600 shadow-sm dark:bg-slate-800 dark:text-indigo-400'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" /> WYSIWYG
                </button>
                <button
                  type="button"
                  onClick={() => setMode('markdown')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    mode === 'markdown'
                      ? 'bg-white text-indigo-600 shadow-sm dark:bg-slate-800 dark:text-indigo-400'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  <FileCode2 className="h-3.5 w-3.5" /> Markdown
                </button>
                <button
                  type="button"
                  onClick={() => setMode('split')}
                  className={`hidden items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition md:inline-flex ${
                    mode === 'split'
                      ? 'bg-white text-indigo-600 shadow-sm dark:bg-slate-800 dark:text-indigo-400'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  <Columns2 className="h-3.5 w-3.5" /> Dividido
                </button>
              </div>
            </div>

            {mode === 'wysiwyg' && (
              <WysiwygEditor
                value={content}
                onChange={(next) => {
                  setContent(next);
                  scheduleSave(title, next);
                }}
              />
            )}

            {mode === 'markdown' && (
              <MarkdownEditor
                value={content}
                onChange={(next) => {
                  setContent(next);
                  scheduleSave(title, next);
                }}
              />
            )}

            {mode === 'split' && (
              <div className="grid gap-6 md:grid-cols-2">
                <div className="border-r border-slate-200 pr-4 dark:border-slate-800">
                  <MarkdownEditor
                    value={content}
                    onChange={(next) => {
                      setContent(next);
                      scheduleSave(title, next);
                    }}
                  />
                </div>
                <div className="overflow-y-auto pl-2">
                  <MarkdownViewer content={content} />
                </div>
              </div>
            )}

            <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-400 dark:border-slate-800/80">
              <span>
                {wordCount} {wordCount === 1 ? 'palavra' : 'palavras'} · {charCount}{' '}
                caracteres
              </span>
              <span>Dica: Ctrl+S salva imediatamente</span>
            </div>
          </div>
        )}
      </main>

      {/* Unlock Modal */}
      {showUnlockModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-bold">Desbloquear edição</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Digite a senha mestra do bloco <span className="font-mono">/{slug}</span>.
            </p>
            <form onSubmit={handleUnlock} className="mt-4 space-y-4">
              <input
                type="password"
                required
                value={unlockPassword}
                onChange={(e) => setUnlockPassword(e.target.value)}
                placeholder="Senha mestra"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                autoFocus
              />
              {unlockError && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
                  {unlockError}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowUnlockModal(false);
                    setUnlockError(null);
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={unlocking}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {unlocking ? 'Verificando...' : 'Desbloquear'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
