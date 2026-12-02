import React, { useEffect, useRef, useState } from 'react';
import { ShieldCheck, Scale, FileText, Lock, Cookie, Bike, CheckCircle2, X, AlertTriangle, Database } from 'lucide-react';

export default function TermsAndPrivacyModal({ isOpen, onClose, onAcceptTerms, initialSection = 'all' }) {
  const dialogRef = useRef(null);
  const [activeSection, setActiveSection] = useState(initialSection);

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      const val = dialog.returnValue;
      dialog.returnValue = '';
      if (val === 'accept' && onAcceptTerms) {
        onAcceptTerms();
      }
      if (onClose) {
        onClose();
      }
    };

    dialog.addEventListener('close', handleClose);

    // Fallback de light-dismiss para navegadores sin soporte nativo de closedBy
    let cleanupLightDismiss = null;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e, dlg) => {
        const r = dlg.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      const onPointerDown = (e) => {
        pressedOutside = outside(e, dialog);
      };
      const onPointerUp = (e) => {
        if (pressedOutside && outside(e, dialog)) {
          dialog.close();
        }
      };
      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
      cleanupLightDismiss = () => {
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      if (cleanupLightDismiss) cleanupLightDismiss();
    };
  }, [onClose, onAcceptTerms]);

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="terms-dialog-title"
      {...({ closedby: 'any' })}
      className="m-auto w-full max-w-3xl max-h-[88vh] bg-white dark:bg-[#0b1320] text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl shadow-slate-900/15 dark:shadow-emerald-500/10 p-0 overflow-hidden backdrop:bg-slate-950/60 dark:backdrop:bg-slate-950/85 backdrop:backdrop-blur-md"
    >
      <div className="flex flex-col max-h-[88vh]">
        {/* Encabezado fijo */}
        <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50/95 dark:bg-slate-900/90 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-emerald-500 to-cyan-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20 flex-shrink-0">
              <Scale className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-600 dark:text-emerald-400 block">
                Marco Legal y Normativo • CicloMetrics Web
              </span>
              <h2 id="terms-dialog-title" className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
                Términos de Uso del Producto y Tratamiento de Datos
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close('cancel')}
            aria-label="Cerrar ventana de términos y condiciones"
            className="p-2 rounded-xl bg-slate-200/80 dark:bg-slate-800/80 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Selector de navegación rápida */}
        <div className="px-5 sm:px-6 py-2.5 bg-slate-100/80 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800/80 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveSection('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeSection === 'all'
                ? 'bg-emerald-500 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800/60'
            }`}
          >
            Documento Completo
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('terms')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer ${
              activeSection === 'terms'
                ? 'bg-emerald-500 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800/60'
            }`}
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            1. Términos de Uso
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('privacy')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer ${
              activeSection === 'privacy'
                ? 'bg-emerald-500 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800/60'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            2. Tratamiento de Datos (Ley 21.719)
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('cookies')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer ${
              activeSection === 'cookies'
                ? 'bg-emerald-500 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800/60'
            }`}
          >
            <Cookie className="w-3.5 h-3.5" aria-hidden="true" />
            3. Política de Cookies
          </button>
        </div>

        {/* Cuerpo desplazable del documento legal */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed flex-1">
          
          {/* SECCIÓN 1: TÉRMINOS DE USO DEL PRODUCTO */}
          {(activeSection === 'all' || activeSection === 'terms') && (
            <section className="space-y-3 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800/90 rounded-2xl p-4 sm:p-5">
              <div className="flex items-center gap-2.5 text-emerald-600 dark:text-emerald-400 font-extrabold text-sm">
                <Bike className="w-5 h-5" aria-hidden="true" />
                <h3>1. Términos y Condiciones de Uso del Producto</h3>
              </div>

              <p>
                Bienvenido a <strong className="text-slate-900 dark:text-white">CicloMetrics Web</strong>, plataforma de planificación predictiva de rutas ciclistas desarrollada en el marco académico de la Escuela de Informática de la <strong className="text-slate-900 dark:text-white">Universidad Andrés Bello (UNAB)</strong>, Santiago de Chile. Al crear una cuenta y utilizar la aplicación, el usuario acepta íntegramente las presentes condiciones:
              </p>

              <ul className="list-disc pl-5 space-y-2 text-slate-600 dark:text-slate-300">
                <li>
                  <strong className="text-slate-900 dark:text-white">Naturaleza Predictiva y Referencial de los Cálculos:</strong> Las estimaciones de gasto calórico (basadas en el Compendio de Equivalentes Metabólicos MET de <em>Ainsworth et al., 2011</em>), el Tiempo Estimado de Llegada (ETA) según pendiente y la recomendación de presión de neumáticos (basada en la regla del <em>15% drop de Frank Berto y Schwalbe, 2022</em>) constituyen orientaciones físico-matemáticas y <strong className="text-slate-900 dark:text-white">no reemplazan una evaluación médica deportiva ni las especificaciones máximas del fabricante de su bicicleta</strong>.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">Límites Mecánicos de Seguridad:</strong> El usuario es responsable de verificar los rangos de presión mínima y máxima (<code className="text-emerald-700 dark:text-emerald-300">PSI_min</code> y <code className="text-emerald-700 dark:text-emerald-300">PSI_max</code>) grabados en el flanco lateral de sus cubiertas antes de inflar los neumáticos.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">Cumplimiento de la Ley de Convivencia Vial (Ley N° 21.088):</strong> El trazado de rutas sobre cartografía abierta (OpenStreetMap, CyclOSM y OSRM) es referencial. Durante la circulación en vía pública, el ciclista debe respetar la señalización del tránsito vigente en Chile, utilizar casco protector, elementos reflectantes y mantener atención permanente al entorno vial, especialmente al utilizar la vista de <em>Cockpit Móvil en Manillar</em>.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">Propiedad Intelectual (Ley N° 17.336):</strong> El motor de cálculo predictivo, el algoritmo de suavizado altimétrico con Kernel Gaussiano y el diseño del sistema están protegidos por la legislación chilena de propiedad intelectual, integrando componentes cartográficos de licencia abierta debidamente atribuidos.
                </li>
              </ul>
            </section>
          )}

          {/* SECCIÓN 2: POLÍTICA DE TRATAMIENTO DE DATOS PERSONALES Y BIOMÉTRICOS */}
          {(activeSection === 'all' || activeSection === 'privacy') && (
            <section className="space-y-3 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800/90 rounded-2xl p-4 sm:p-5">
              <div className="flex items-center gap-2.5 text-cyan-600 dark:text-cyan-400 font-extrabold text-sm">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                <h3>2. Política de Tratamiento de Datos Personales y Biométricos (Ley N° 19.628 y Ley N° 21.719)</h3>
              </div>

              <p>
                En estricto cumplimiento de la <strong className="text-slate-900 dark:text-white">Ley N° 19.628 sobre Protección de la Vida Privada</strong> y su modernización mediante la <strong className="text-slate-900 dark:text-white">Ley N° 21.719 de 2024</strong> que regula el tratamiento y protección de datos personales en Chile, informamos de manera transparente cómo se recolectan, procesan y resguardan sus datos:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 my-2">
                <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white mb-1">
                    <Database className="w-4 h-4 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
                    <span>Datos Recolectados</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Nombre, correo electrónico, parámetros biométricos (peso corporal en kg, estatura en cm, edad, género y nivel de condición física) y especificaciones técnicas de sus bicicletas.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white mb-1">
                    <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <span>Ciberseguridad y Cifrado</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Las contraseñas nunca se almacenan en texto plano; se resguardan mediante cifrado seguro siguiendo buenas prácticas actuales de protección de credenciales.
                  </p>
                </div>
              </div>

              <ul className="list-disc pl-5 space-y-2 text-slate-600 dark:text-slate-300">
                <li>
                  <strong className="text-slate-900 dark:text-white">Principio de Finalidad Exclusiva:</strong> Sus variables biométricas (peso, altura, edad) se utilizan única y exclusivamente para parametrizar las ecuaciones de gasto energético (<code>E = MET × M_sistema × Δt</code>) y la distribución de carga sobre los ejes de la bicicleta (40% delantero / 60% trasero).
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">No Comercialización ni Cesión a Terceros:</strong> CicloMetrics Web no vende, arrienda ni transfiere sus datos personales o biométricos a terceros ni a redes publicitarias. Las consultas a servicios externos de elevación y ruteo (Open-Meteo y OSRM) solo envían coordenadas geográficas anónimas de la ruta.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">Derechos ARCO+ del Titular (Acceso, Rectificación, Cancelación y Oposición):</strong> El usuario puede en cualquier momento visualizar y actualizar sus datos biométricos desde el panel de <em>Perfil</em>, administrar o eliminar bicicletas de su garaje, o solicitar la eliminación definitiva de su cuenta.
                </li>
              </ul>
            </section>
          )}

          {/* SECCIÓN 3: POLÍTICA DE COOKIES */}
          {(activeSection === 'all' || activeSection === 'cookies') && (
            <section className="space-y-3 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800/90 rounded-2xl p-4 sm:p-5">
              <div className="flex items-center gap-2.5 text-amber-600 dark:text-amber-400 font-extrabold text-sm">
                <Cookie className="w-5 h-5" aria-hidden="true" />
                <h3>3. Uso de Cookies</h3>
              </div>

              <p>
                CicloMetrics Web utiliza únicamente cookies propias necesarias para ofrecerte una experiencia segura y fluida, sin publicidad ni rastreo de terceros:
              </p>

              <ul className="list-disc pl-5 space-y-1.5 text-slate-600 dark:text-slate-300">
                <li>
                  <strong className="text-slate-900 dark:text-white">Cookies de sesión:</strong> Permiten mantener tu sesión activa mientras navegas, evitando que tengas que volver a iniciar sesión cada vez que ingresas a la plataforma.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">Cookies de preferencias:</strong> Recuerdan tus ajustes básicos de navegación, como tu elección de consentimiento y el modo visual seleccionado.
                </li>
              </ul>

              <p className="text-xs text-slate-600 dark:text-slate-400">
                Puedes gestionar tus preferencias o revocar el consentimiento de cookies no esenciales en cualquier momento.
              </p>
            </section>
          )}

          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 flex items-start gap-2.5 text-xs text-emerald-900 dark:text-emerald-200">
            <AlertTriangle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Al marcar la casilla de aceptación en el formulario de registro, usted declara haber leído este documento y otorga su consentimiento expreso e informado conforme a la Ley N° 19.628 y Ley N° 21.719.
            </span>
          </div>
        </div>

        {/* Pie del modal con acciones */}
        <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/95 dark:bg-slate-900/90 flex flex-col sm:flex-row items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => dialogRef.current?.close('cancel')}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs transition-colors cursor-pointer"
          >
            Cerrar
          </button>
          {onAcceptTerms && (
            <button
              type="button"
              onClick={() => dialogRef.current?.close('accept')}
              autoFocus
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs shadow-lg shadow-emerald-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>Aceptar Términos y Tratamiento de Datos</span>
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
