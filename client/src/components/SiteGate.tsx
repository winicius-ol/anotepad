import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Lock } from 'lucide-react';
import { SITE_TOKEN_KEY, siteAuthApi } from '../api';
import { ThemeToggle } from './ThemeToggle';

export function SiteGate({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<'loading' | 'locked' | 'unlocked'>('loading');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    siteAuthApi
      .status()
      .then((res) => {
        if (!res.required || res.unlocked) {
          setStatus('unlocked');
        } else {
          localStorage.removeItem(SITE_TOKEN_KEY);
          setStatus('locked');
        }
      })
      .catch(() => {
        setStatus('locked');
      });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await siteAuthApi.verify(password);
      setPassword('');
      setStatus('unlocked');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Senha incorreta.');
    } finally {
      setSubmitting(false);
    }
  };

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Verificando acesso...
      </div>
    );
  }

  if (status === 'locked') {
    return (
      <div className="min-h-screen flex flex-col">
        <header className="border-b border-slate-200 dark:border-slate-800">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5">
            <div className="flex items-center gap-2 font-semibold">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <FileText className="h-4 w-4" />
              </span>
              <span>anotepad</span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to="/admin"
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Admin
              </Link>
              <ThemeToggle />
            </div>
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center px-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
              <Lock className="h-5 w-5" />
              <span className="text-xs font-semibold uppercase tracking-wider">
                Acesso Protegido
              </span>
            </div>
            <h1 className="mt-2 text-xl font-bold">Digite a senha geral</h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Este site exige uma senha geral para visualizar o conteúdo. Após
              confirmada, ela ficará salva neste navegador.
            </p>
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Senha geral do site"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                autoFocus
              />
              {error && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
              >
                {submitting ? 'Verificando...' : 'Entrar'}
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  return <>{children}</>;
}
