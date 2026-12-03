import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Clock,
  ExternalLink,
  FileText,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
} from 'lucide-react';
import { adminApi, AdminNoteSummary, AdminStats } from '../api';
import { ThemeToggle } from '../components/ThemeToggle';

export function AdminPage() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  const [stats, setStats] = useState<AdminStats>({
    totalNotes: 0,
    totalChars: 0,
    updatedLast24h: 0,
  });
  const [notes, setNotes] = useState<AdminNoteSummary[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  // Edit modal state
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [editNewSlug, setEditNewSlug] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editNewPassword, setEditNewPassword] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Create modal state
  const [showCreate, setShowCreate] = useState(false);
  const [createSlug, setCreateSlug] = useState('');
  const [createTitle, setCreateTitle] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [createContent, setCreateContent] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);

  // Site-wide general password state
  const [sitePassEnabled, setSitePassEnabled] = useState(false);
  const [sitePassInput, setSitePassInput] = useState('');
  const [sitePassMsg, setSitePassMsg] = useState<string | null>(null);
  const [sitePassErr, setSitePassErr] = useState<string | null>(null);

  const loadData = useCallback(async (q?: string) => {
    setLoading(true);
    try {
      const [res, sitePass] = await Promise.all([
        adminApi.listNotes(q),
        adminApi.getSitePassword(),
      ]);
      setStats(res.stats);
      setNotes(res.notes);
      setSitePassEnabled(sitePass.enabled);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    adminApi
      .me()
      .then((r) => {
        setAuthenticated(r.authenticated);
        if (r.authenticated) loadData();
      })
      .catch(() => setAuthenticated(false));
  }, [loadData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    try {
      await adminApi.login(loginPassword);
      setAuthenticated(true);
      setLoginPassword('');
      loadData();
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Falha no login.');
    }
  };

  const handleLogout = async () => {
    await adminApi.logout();
    setAuthenticated(false);
  };

  const openEditModal = async (slug: string) => {
    setEditError(null);
    setEditNewPassword('');
    try {
      const detail = await adminApi.getNote(slug);
      setEditingSlug(detail.slug);
      setEditNewSlug(detail.slug);
      setEditTitle(detail.title);
      setEditContent(detail.content);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erro ao carregar bloco.');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSlug) return;
    setEditError(null);
    setSavingEdit(true);
    try {
      await adminApi.updateNote(editingSlug, {
        newSlug: editNewSlug !== editingSlug ? editNewSlug : undefined,
        title: editTitle,
        content: editContent,
        newPassword: editNewPassword || undefined,
      });
      setEditingSlug(null);
      await loadData(search);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Erro ao atualizar bloco.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (slug: string) => {
    if (!window.confirm(`Tem certeza que deseja excluir permanentemente o bloco "/${slug}"?`)) {
      return;
    }
    await adminApi.deleteNote(slug);
    await loadData(search);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    try {
      await adminApi.createNote({
        slug: createSlug,
        title: createTitle,
        password: createPassword,
        content: createContent,
      });
      setShowCreate(false);
      setCreateSlug('');
      setCreateTitle('');
      setCreatePassword('');
      setCreateContent('');
      await loadData(search);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Erro ao criar bloco.');
    }
  };

  const handleSaveSitePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSitePassMsg(null);
    setSitePassErr(null);
    try {
      const res = await adminApi.setSitePassword(sitePassInput);
      setSitePassEnabled(res.enabled);
      setSitePassInput('');
      setSitePassMsg(
        res.enabled
          ? 'Senha geral atualizada! Novos acessos precisarão da nova senha.'
          : 'Senha geral removida. O site está aberto.'
      );
    } catch (err) {
      setSitePassErr(err instanceof Error ? err.message : 'Erro ao salvar senha geral.');
    }
  };

  const handleRemoveSitePassword = async () => {
    setSitePassMsg(null);
    setSitePassErr(null);
    try {
      const res = await adminApi.setSitePassword('');
      setSitePassEnabled(res.enabled);
      setSitePassInput('');
      setSitePassMsg('Senha geral removida. O site está aberto.');
    } catch (err) {
      setSitePassErr(err instanceof Error ? err.message : 'Erro ao remover senha geral.');
    }
  };

  if (authenticated === null) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Verificando sessão...
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen flex flex-col">
        <header className="border-b border-slate-200 dark:border-slate-800">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5">
            <Link to="/" className="flex items-center gap-2 font-semibold">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <FileText className="h-4 w-4" />
              </span>
              <span>anotepad</span>
            </Link>
            <ThemeToggle />
          </div>
        </header>
        <main className="flex flex-1 items-center justify-center px-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
              <Shield className="h-5 w-5" />
              <span className="text-xs font-semibold uppercase tracking-wider">
                Administração
              </span>
            </div>
            <h1 className="mt-2 text-xl font-bold">Entrar no Painel Admin</h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Informe a senha de administrador configurada no servidor.
            </p>
            <form onSubmit={handleLogin} className="mt-5 space-y-4">
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Senha do administrador"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                autoFocus
              />
              {loginError && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
                  {loginError}
                </p>
              )}
              <button
                type="submit"
                className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
              >
                Acessar Dashboard
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2 font-semibold">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <LayoutDashboard className="h-4 w-4" />
              </span>
              <span>Painel Admin</span>
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Início
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" /> Sair
            </button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        {/* Stats */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Blocos existentes</span>
              <FileText className="h-4 w-4 text-indigo-500" />
            </div>
            <p className="mt-2 text-3xl font-bold">{stats.totalNotes}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Total de caracteres</span>
              <KeyRound className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 text-3xl font-bold">
              {stats.totalChars.toLocaleString('pt-BR')}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Ativos nas últimas 24h</span>
              <Clock className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-3xl font-bold">{stats.updatedLast24h}</p>
          </div>
        </div>

        {/* General Site Password Settings */}
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold">Senha Geral do Site</h2>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    sitePassEnabled
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {sitePassEnabled ? 'Ativa' : 'Desativada'}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Quando ativa, visitantes precisam informar esta senha uma vez por
                navegador para ver qualquer conteúdo do site.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleSaveSitePassword}
            className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center"
          >
            <input
              type="password"
              value={sitePassInput}
              onChange={(e) => setSitePassInput(e.target.value)}
              placeholder={
                sitePassEnabled
                  ? 'Digite uma nova senha geral (mín. 4 caracteres)'
                  : 'Definir senha geral (mín. 4 caracteres)'
              }
              className="flex-1 max-w-sm rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500"
            >
              {sitePassEnabled ? 'Alterar senha geral' : 'Ativar senha geral'}
            </button>
            {sitePassEnabled && (
              <button
                type="button"
                onClick={handleRemoveSitePassword}
                className="rounded-xl border border-rose-200 px-4 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/50"
              >
                Remover senha
              </button>
            )}
          </form>

          {sitePassMsg && (
            <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">
              {sitePassMsg}
            </p>
          )}
          {sitePassErr && (
            <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">
              {sitePassErr}
            </p>
          )}
        </div>

        {/* Search & Actions */}
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadData(search);
            }}
            className="flex flex-1 max-w-md items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900"
          >
            <Search className="h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                loadData(e.target.value);
              }}
              placeholder="Buscar por URL, título ou conteúdo..."
              className="w-full bg-transparent text-sm focus:outline-none"
            />
          </form>

          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" /> Novo bloco
          </button>
        </div>

        {/* Table */}
        <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                <tr>
                  <th className="px-4 py-3">URL / Caminho</th>
                  <th className="px-4 py-3">Título & Prévia</th>
                  <th className="px-4 py-3">Tamanho</th>
                  <th className="px-4 py-3">Atualizado em</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading && notes.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                      Carregando blocos...
                    </td>
                  </tr>
                )}
                {!loading && notes.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                      Nenhum bloco de notas encontrado.
                    </td>
                  </tr>
                )}
                {notes.map((n) => (
                  <tr
                    key={n.slug}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-4 py-3 font-mono text-xs font-medium">
                      <Link
                        to={`/${n.slug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        /{n.slug}
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <div className="font-medium truncate">
                        {n.title || <span className="text-slate-400">(sem título)</span>}
                      </div>
                      <div className="truncate text-xs text-slate-500">
                        {n.content_preview || '(vazio)'}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {n.char_count} chars
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {n.updated_at}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(n.slug)}
                        title="Gerenciar / Editar"
                        className="mr-1.5 inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <Pencil className="h-3.5 w-3.5" /> Gerenciar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(n.slug)}
                        title="Excluir bloco"
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/50"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Excluir
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Edit Modal */}
      {editingSlug && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-bold">
              Gerenciar <span className="font-mono text-indigo-600">/{editingSlug}</span>
            </h2>
            <form onSubmit={handleSaveEdit} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Caminho da URL (slug)
                </label>
                <input
                  type="text"
                  required
                  value={editNewSlug}
                  onChange={(e) => setEditNewSlug(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Título
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Redefinir senha mestra (deixe vazio para manter a atual)
                </label>
                <input
                  type="password"
                  value={editNewPassword}
                  onChange={(e) => setEditNewPassword(e.target.value)}
                  placeholder="Nova senha mestra (opcional)"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Conteúdo (Markdown)
                </label>
                <textarea
                  rows={6}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              {editError && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
                  {editError}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingSlug(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {savingEdit ? 'Salvando...' : 'Salvar alterações'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-bold">Criar novo bloco de notas</h2>
            <form onSubmit={handleCreate} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Slug da URL
                </label>
                <input
                  type="text"
                  required
                  value={createSlug}
                  onChange={(e) => setCreateSlug(e.target.value)}
                  placeholder="ex: avisos-equipe"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Título (opcional)
                </label>
                <input
                  type="text"
                  value={createTitle}
                  onChange={(e) => setCreateTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Senha mestra (mín. 4 caracteres)
                </label>
                <input
                  type="password"
                  required
                  value={createPassword}
                  onChange={(e) => setCreatePassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Conteúdo inicial (Markdown)
                </label>
                <textarea
                  rows={4}
                  value={createContent}
                  onChange={(e) => setCreateContent(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              {createError && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
                  {createError}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  Criar bloco
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
