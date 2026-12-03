import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  FileText,
  KeyRound,
  LayoutDashboard,
  Lock,
  Sparkles,
} from 'lucide-react';
import { ThemeToggle } from '../components/ThemeToggle';

function randomSlug(): string {
  const words = [
    'nota',
    'ideia',
    'projeto',
    'rascunho',
    'pauta',
    'segredo',
    'lista',
    'plano',
  ];
  const word = words[Math.floor(Math.random() * words.length)];
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${word}-${suffix}`;
}

export function HomePage() {
  const [slug, setSlug] = useState('');
  const navigate = useNavigate();

  const handleGo = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = slug
      .trim()
      .toLowerCase()
      .replace(/^\/+|\/+$/g, '')
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9_-]/g, '');
    if (!normalized) return;
    navigate(`/${normalized}`);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur dark:border-slate-800/80 dark:bg-slate-950/80">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5">
          <Link to="/" className="flex items-center gap-2 font-semibold text-lg">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <FileText className="h-4 w-4" />
            </span>
            <span>ColegaSecreto</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <LayoutDashboard className="h-4 w-4" />
              Admin
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-16">
        <div className="w-full max-w-2xl text-center">
          <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300">
            <Lock className="h-3.5 w-3.5" />
            Quem chegar primeiro na URL define a senha mestra
          </div>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Bloco de notas compartilhável,{' '}
            <span className="text-indigo-600 dark:text-indigo-400">
              sem cadastro.
            </span>
          </h1>
          <p className="mt-4 text-base text-slate-600 dark:text-slate-400">
            Escolha qualquer endereço na URL. Se ninguém tiver pego ainda, você define a
            senha mestra e começa a escrever em <strong>WYSIWYG</strong> ou{' '}
            <strong>Markdown</strong>. Qualquer pessoa com o link pode ler — mas só
            quem tem a senha edita.
          </p>

          <form
            onSubmit={handleGo}
            className="mt-8 flex flex-col gap-2 sm:flex-row sm:items-center"
          >
            <div className="flex flex-1 items-center rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 shadow-sm focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900">
              <span className="select-none text-sm text-slate-400 dark:text-slate-500">
                {window.location.origin}/
              </span>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="meu-bloco-secreto"
                className="ml-0.5 w-full bg-transparent text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
                autoFocus
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500"
            >
              Abrir bloco
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate(`/${randomSlug()}`)}
              title="Gerar URL aleatória"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Sparkles className="h-4 w-4 text-indigo-500" />
              Aleatório
            </button>
          </form>

          <div className="mt-14 grid gap-4 text-left sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60">
              <KeyRound className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              <h2 className="mt-3 font-semibold text-sm">Chave na URL</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                O primeiro visitante de uma URL livre define a senha mestra que protege
                as edições daquele bloco.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60">
              <FileText className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              <h2 className="mt-3 font-semibold text-sm">WYSIWYG + Markdown</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Alterne a qualquer momento entre editor visual rico, código Markdown puro
                ou visualização dividida.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60">
              <LayoutDashboard className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              <h2 className="mt-3 font-semibold text-sm">Painel Admin</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Gerencie blocos existentes, redefina senhas mestras, renomeie URLs ou
                exclua notas em <code>/admin</code>.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
