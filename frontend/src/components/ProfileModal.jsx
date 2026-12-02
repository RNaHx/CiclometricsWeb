import React, { useState, useEffect } from 'react';
import { 
  X, 
  User, 
  Bike, 
  Weight, 
  Ruler, 
  Calendar, 
  Gauge, 
  Save, 
  Check, 
  Info,
  AlertCircle,
  Sparkles
} from 'lucide-react';
import { BIKE_PRESETS } from '../data/presetRoutes';

function buildFormDataFromProfile(profile, isGuest) {
  return {
    userId: isGuest ? null : (profile?.userId || profile?.user?.id || null),
    user: {
      id: isGuest ? null : (profile?.user?.id || null),
      nombre: isGuest ? 'Ciclista Invitado' : (profile?.user?.nombre || 'Ciclista Activo'),
      email: isGuest ? '' : (profile?.user?.email || 'ciclista@ciclometrics.cl'),
      biometria: {
        peso: profile?.user?.biometria?.peso ?? 70,
        altura: profile?.user?.biometria?.altura ?? 175,
        edad: profile?.user?.biometria?.edad ?? 28,
        genero: profile?.user?.biometria?.genero || 'masculino',
        nivel: profile?.user?.biometria?.nivel || 'intermedio'
      }
    },
    bicycle: {
      id: profile?.bicycle?.id || null,
      nombre: profile?.bicycle?.nombre || 'Bicicleta Principal',
      tipo: profile?.bicycle?.tipo || 'ruta',
      peso: profile?.bicycle?.peso ?? 8.5,
      rodado: profile?.bicycle?.rodado || '700c',
      ancho_neumatico: profile?.bicycle?.ancho_neumatico ?? 25,
      psi_min: profile?.bicycle?.psi_min ?? 75,
      psi_max: profile?.bicycle?.psi_max ?? 120
    }
  };
}

export default function ProfileModal({
  isOpen,
  onClose,
  profile,
  onSaveProfile,
  isSaving,
  isGuest = false,
  onOpenAuth
}) {
  // Estado local para edición
  const [formData, setFormData] = useState(() => buildFormDataFromProfile(profile, isGuest));

  const [saveSuccessMessage, setSaveSuccessMessage] = useState(null);
  const [validationError, setValidationError] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setFormData(buildFormDataFromProfile(profile, isGuest));
      setSaveSuccessMessage(null);
      setValidationError(null);
    }
  }, [isOpen, profile, isGuest]);

  if (!isOpen) return null;

  // Selector rápido de plantilla de bicicleta
  const handleApplyBikePreset = (presetKey) => {
    const preset = BIKE_PRESETS[presetKey];
    if (!preset) return;
    setValidationError(null);
    setFormData(prev => ({
      ...prev,
      bicycle: {
        ...prev.bicycle,
        nombre: preset.nombre || prev.bicycle.nombre,
        tipo: preset.tipo,
        peso: preset.peso,
        rodado: preset.rodado,
        ancho_neumatico: preset.ancho_neumatico,
        psi_min: preset.psi_min,
        psi_max: preset.psi_max
      }
    }));
  };

  const handleUserChange = (field, value) => {
    setValidationError(null);
    setFormData(prev => ({
      ...prev,
      user: {
        ...prev.user,
        [field]: value
      }
    }));
  };

  const handleBiometriaChange = (field, value) => {
    setValidationError(null);
    const numValue = field === 'genero' ? value : parseFloat(value) || 0;
    setFormData(prev => ({
      ...prev,
      user: {
        ...prev.user,
        biometria: {
          ...prev.user.biometria,
          [field]: numValue
        }
      }
    }));
  };

  const handleBicycleChange = (field, value) => {
    setValidationError(null);
    const isNum = ['peso', 'ancho_neumatico', 'psi_min', 'psi_max'].includes(field);
    const parsedValue = isNum ? parseFloat(value) || 0 : value;
    setFormData(prev => ({
      ...prev,
      bicycle: {
        ...prev.bicycle,
        [field]: parsedValue
      }
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setValidationError(null);

    const pesoUsuarioNum = Number(formData.user.biometria.peso);
    const alturaNum = Number(formData.user.biometria.altura);
    const edadNum = Number(formData.user.biometria.edad);
    const pesoBiciNum = Number(formData.bicycle.peso);
    const anchoNum = Number(formData.bicycle.ancho_neumatico);
    const psiMinNum = Number(formData.bicycle.psi_min);
    const psiMaxNum = Number(formData.bicycle.psi_max);

    if (!Number.isFinite(pesoUsuarioNum) || pesoUsuarioNum < 30 || pesoUsuarioNum > 250) {
      setValidationError('El peso corporal debe estar entre 30 kg y 250 kg.');
      return;
    }
    if (!Number.isFinite(alturaNum) || alturaNum < 120 || alturaNum > 220) {
      setValidationError('La altura del ciclista debe estar entre 120 cm y 220 cm.');
      return;
    }
    if (!Number.isFinite(edadNum) || edadNum < 14 || edadNum > 99) {
      setValidationError('La edad del ciclista debe estar entre 14 y 99 años.');
      return;
    }
    if (!Number.isFinite(pesoBiciNum) || pesoBiciNum < 4 || pesoBiciNum > 40) {
      setValidationError('El peso de la bicicleta debe estar entre 4 kg y 40 kg.');
      return;
    }
    if (!Number.isFinite(anchoNum) || anchoNum < 18 || anchoNum > 80) {
      setValidationError('El ancho de cubierta debe estar entre 18 mm y 80 mm.');
      return;
    }
    if (
      !Number.isFinite(psiMinNum) ||
      !Number.isFinite(psiMaxNum) ||
      psiMinNum < 15 ||
      psiMinNum > 100 ||
      psiMaxNum < 30 ||
      psiMaxNum > 140 ||
      psiMaxNum <= psiMinNum
    ) {
      setValidationError('El PSI máximo debe ser mayor que el PSI mínimo (y dentro de rangos válidos).');
      return;
    }

    try {
      await onSaveProfile(formData);
      setSaveSuccessMessage(
        isGuest
          ? '¡Parámetros aplicados a la simulación actual (sin guardar)!'
          : '¡Perfil guardado y sincronizado exitosamente con el sistema!'
      );
      setTimeout(() => {
        setSaveSuccessMessage(null);
        onClose();
      }, 1200);
    } catch (err) {
      console.error('Error al guardar perfil:', err);
      setValidationError(err?.message || 'No fue posible aplicar el perfil.');
    }
  };

  // Cálculos reactivos informativos
  const pesoUsuario = formData.user.biometria.peso || 0;
  const pesoBici = formData.bicycle.peso || 0;
  const masaTotal = (pesoUsuario + pesoBici).toFixed(2);
  const cargaDelantera = (masaTotal * 0.4).toFixed(2);
  const cargaTrasera = (masaTotal * 0.6).toFixed(2);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div 
        className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden text-slate-800 dark:text-slate-100 transition-colors animate-in fade-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-title"
      >
        {/* Cabecera del Modal */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/20">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 id="profile-title" className="text-lg font-bold">
                Perfil de Ciclista y Bicicleta
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Parámetros físico-mecánicos para cálculo de MET, ETA y Presión de Neumáticos
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Notificación de éxito */}
        {saveSuccessMessage && (
          <div className="m-4 p-3 bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 rounded-xl flex items-center gap-2 text-sm font-medium">
            <Check className="w-5 h-5 text-emerald-500" />
            <span>{saveSuccessMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          
          {/* Alerta de validación */}
          {validationError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2 font-medium"
            >
              <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
              <span>{validationError}</span>
            </div>
          )}

          {/* Banner informativo en Modo Invitado */}
          {isGuest && (
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-start gap-2">
                <Info className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong className="font-bold">Modo Invitado (solo simulación temporal):</strong> estos ajustes no se guardarán al cerrar o recargar la página.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth?.('register', 'Crea una cuenta gratuita para guardar tu perfil biométrico y tus bicicletas.');
                }}
                className="text-[11px] font-bold text-amber-800 dark:text-amber-300 hover:underline whitespace-nowrap text-left sm:text-right flex-shrink-0"
              >
                Crear cuenta para guardar mi perfil
              </button>
            </div>
          )}

          {/* SECCIÓN 1: BIOMETRÍA DEL CICLISTA */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Biometría del Ciclista
                </h3>
              </div>
              <span className="text-xs text-slate-400">Ainsworth et al. (2011)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Nombre o Identificador
                </label>
                <input
                  type="text"
                  value={isGuest ? 'Ciclista Invitado' : formData.user.nombre}
                  onChange={(e) => {
                    if (!isGuest) handleUserChange('nombre', e.target.value);
                  }}
                  readOnly={isGuest}
                  disabled={isGuest}
                  className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none ${
                    isGuest
                      ? 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 cursor-not-allowed'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 focus:ring-2 focus:ring-emerald-500'
                  }`}
                  placeholder="Ej: Carlos Ciclista"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Género
                </label>
                <select
                  value={formData.user.biometria.genero}
                  onChange={(e) => handleBiometriaChange('genero', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  <option value="masculino">Masculino</option>
                  <option value="femenino">Femenino</option>
                  <option value="otro">Otro / Neutro</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Peso Corporal (kg)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="30"
                    max="250"
                    step="0.01"
                    placeholder="Ej. 62.02"
                    value={formData.user.biometria.peso}
                    onChange={(e) => handleBiometriaChange('peso', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none pl-9"
                  />
                  <Weight className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Altura (cm)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="120"
                    max="220"
                    step="1"
                    value={formData.user.biometria.altura}
                    onChange={(e) => handleBiometriaChange('altura', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none pl-9"
                  />
                  <Ruler className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Edad (años)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="14"
                    max="99"
                    step="1"
                    value={formData.user.biometria.edad}
                    onChange={(e) => handleBiometriaChange('edad', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none pl-9"
                  />
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                </div>
              </div>
            </div>
          </div>

          {/* SECCIÓN 2: BICICLETA Y CONFIGURACIÓN DE RUEDAS */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-cyan-500"></span>
                <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Bicicleta y Cubiertas
                </h3>
              </div>
              <span className="text-xs text-slate-400">Schwalbe 15% Tire Drop</span>
            </div>

            {/* Selector rápido de presets de bicicleta */}
            <div>
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                Plantillas Rápidas de Bicicleta:
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {Object.entries(BIKE_PRESETS).map(([key, item]) => {
                  const isSelected = (formData.bicycle.tipo || '').toLowerCase() === item.tipo.toLowerCase();
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleApplyBikePreset(key)}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        isSelected
                          ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold ring-1 ring-emerald-500'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600 bg-slate-50 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span className="block text-xs font-bold capitalize">{item.tipo}</span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">{item.ancho_neumatico}mm • {item.peso}kg</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Tipo de Bicicleta
                </label>
                <select
                  value={formData.bicycle.tipo}
                  onChange={(e) => handleBicycleChange('tipo', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none capitalize"
                >
                  <option value="ruta">Ruta / Carretera</option>
                  <option value="gravel">Gravel / All-Road</option>
                  <option value="mtb">Montaña / MTB</option>
                  <option value="urbana">Urbana / City</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Peso de la Bicicleta (kg)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="4"
                    max="40"
                    step="0.01"
                    placeholder="Ej. 8.50"
                    value={formData.bicycle.peso}
                    onChange={(e) => handleBicycleChange('peso', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none pl-9"
                  />
                  <Bike className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Rodado de Rueda
                </label>
                <select
                  value={formData.bicycle.rodado}
                  onChange={(e) => handleBicycleChange('rodado', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  <option value="700c">700c (Ruta / Gravel)</option>
                  <option value="29">29" (MTB Moderna)</option>
                  <option value="27.5">27.5" (MTB / Gravel)</option>
                  <option value="26">26" (MTB Clásica / Urbana)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Ancho de Cubierta (mm)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="18"
                    max="80"
                    step="1"
                    value={formData.bicycle.ancho_neumatico}
                    onChange={(e) => handleBicycleChange('ancho_neumatico', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none pl-9"
                  />
                  <Gauge className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                </div>
                <span className="text-[10px] text-slate-400 mt-0.5 block">Ej: 25mm ruta, 40mm gravel, 54mm mtb</span>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  PSI Mínimo Fabricante
                </label>
                <input
                  type="number"
                  min="15"
                  max="100"
                  step="1"
                  value={formData.bicycle.psi_min}
                  onChange={(e) => handleBicycleChange('psi_min', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  PSI Máximo Fabricante
                </label>
                <input
                  type="number"
                  min="30"
                  max="140"
                  step="1"
                  value={formData.bicycle.psi_max}
                  onChange={(e) => handleBicycleChange('psi_max', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* TARJETA DINÁMICA DE RESUMEN DE MASA Y DISTRIBUCIÓN */}
          <div className="bg-slate-100 dark:bg-slate-800/60 rounded-xl p-4 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 mb-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>Resumen Mecánico Preliminar:</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-white dark:bg-slate-900/80 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">Masa Total</span>
                <span className="text-base font-extrabold text-emerald-600 dark:text-emerald-400">{masaTotal} kg</span>
                <span className="block text-[10px] text-slate-400">Ciclista + Bici</span>
              </div>
              <div className="bg-white dark:bg-slate-900/80 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">Rueda Delantera</span>
                <span className="text-base font-bold text-slate-800 dark:text-slate-200">{cargaDelantera} kg</span>
                <span className="block text-[10px] text-slate-400">40% de carga</span>
              </div>
              <div className="bg-white dark:bg-slate-900/80 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">Rueda Trasera</span>
                <span className="text-base font-bold text-slate-800 dark:text-slate-200">{cargaTrasera} kg</span>
                <span className="block text-[10px] text-slate-400">60% de carga</span>
              </div>
            </div>
          </div>

          {/* BOTONES DE ACCIÓN */}
          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 text-sm font-semibold rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white shadow-md shadow-emerald-500/20 flex items-center gap-2 transition-all disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>
                {isSaving
                  ? 'Guardando en API...'
                  : isGuest
                  ? 'Aplicar a simulación'
                  : 'Guardar y Aplicar Perfil'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
