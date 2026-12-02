import React from 'react';
import { Cookie } from 'lucide-react';

export default function CookieConsentBanner({ user, onAccept, onDecline, onOpenPolicy }) {
  if (!user) return null;

  return (
    <div
      role="region"
      aria-label="Consentimiento de privacidad y cookies"
      className="fixed bottom-0 inset-x-0 z-50 bg-white/95 dark:bg-slate-950/95 border-t border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 shadow-2xl backdrop-blur-xl"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 sm:py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 sm:gap-6">
        {/* Contenido descriptivo (Izquierda) */}
        <div className="space-y-1 max-w-4xl text-left">
          <div className="flex items-center gap-2">
            <Cookie className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" aria-hidden="true" />
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight">
              Privacidad y cookies
            </h3>
          </div>
          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
            Con tu permiso, utilizamos cookies propias para mantener tu sesión iniciada, recordar tus preferencias y asegurar el correcto funcionamiento de CicloMetrics Web. Puedes modificar tu elección en cualquier momento desde nuestra{' '}
            <button
              type="button"
              onClick={onOpenPolicy}
              className="text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 underline font-semibold transition-colors inline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-sm"
            >
              Política de Cookies
            </button>
            .
          </p>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 leading-snug">
            <strong className="font-semibold text-slate-600 dark:text-slate-300">Finalidades:</strong>{' '}
            Mantener tu sesión activa, recordar tus preferencias de visualización y asegurar el funcionamiento esencial de la plataforma. No utilizamos cookies publicitarias ni compartimos tus datos con terceros.
          </p>
        </div>

        {/* Botones en formato píldora (Derecha) */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-2.5 flex-shrink-0">
          <button
            type="button"
            onClick={onDecline}
            className="w-full sm:w-auto rounded-full border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 px-4 py-2 text-xs sm:text-sm font-semibold transition-colors text-center whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            Solo esenciales
          </button>
          <button
            type="button"
            onClick={onOpenPolicy}
            className="w-full sm:w-auto rounded-full border border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-200/80 dark:hover:bg-slate-800 px-4 py-2 text-xs sm:text-sm font-semibold transition-colors text-center whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            Configurar
          </button>
          <button
            type="button"
            onClick={onAccept}
            className="w-full sm:w-auto rounded-full bg-emerald-500 hover:bg-emerald-600 text-white px-5 py-2 text-xs sm:text-sm font-bold shadow-md shadow-emerald-500/20 transition-colors text-center whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
          >
            Aceptar
          </button>
        </div>
      </div>
    </div>
  );
}
