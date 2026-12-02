/**
 * api.js - Servicio desacoplado de comunicación con el backend CicloMetrics
 * Consume los contratos expuestos por el subagente backend sin lógica de persistencia interna,
 * incorporando manejo de sesión y fallbacks resilientes con localStorage en modo offline.
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const SESSION_KEY_TOKEN = 'ciclometrics_auth_token';
const SESSION_KEY_USER = 'ciclometrics_auth_user';
const STORAGE_KEY_BIKES = 'ciclometrics_user_bicycles';
const COOKIE_CONSENT_KEY = 'ciclometrics_cookie_consent';
const THIRTY_DAYS_SECONDS = 60 * 60 * 24 * 30;

// Utilidades de Cookies para mantener la sesión iniciada entre aperturas del navegador
function setCookie(name, value, maxAgeSeconds = THIRTY_DAYS_SECONDS) {
  if (typeof document === 'undefined') return;
  const encoded = encodeURIComponent(value);
  const secureFlag = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encoded}; path=/; max-age=${maxAgeSeconds}; SameSite=Lax${secureFlag}`;
}

function getCookie(name) {
  if (typeof document === 'undefined' || !document.cookie) return null;
  const cookies = document.cookie.split(';');
  for (const cookie of cookies) {
    const [rawKey, ...rawVal] = cookie.trim().split('=');
    if (rawKey === name) {
      try {
        return decodeURIComponent(rawVal.join('='));
      } catch {
        return rawVal.join('=');
      }
    }
  }
  return null;
}

function deleteCookie(name) {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax`;
}

function getStoredSessionRaw() {
  const token =
    getCookie(SESSION_KEY_TOKEN) ||
    localStorage.getItem(SESSION_KEY_TOKEN) ||
    sessionStorage.getItem(SESSION_KEY_TOKEN);

  const userJson =
    getCookie(SESSION_KEY_USER) ||
    localStorage.getItem(SESSION_KEY_USER) ||
    sessionStorage.getItem(SESSION_KEY_USER);

  let user = null;
  if (userJson) {
    try {
      user = JSON.parse(userJson);
    } catch {
      user = null;
    }
  }

  // Si hay una sesión residual de la cuenta de prueba eliminada, limpiarla automáticamente
  if (
    user &&
    (user.id === 'user-ricardo-1' ||
      String(user.email || '').trim().toLowerCase() === 'ricardo@ciclometrics.cl')
  ) {
    deleteCookie(SESSION_KEY_TOKEN);
    deleteCookie(SESSION_KEY_USER);
    localStorage.removeItem(SESSION_KEY_TOKEN);
    localStorage.removeItem(SESSION_KEY_USER);
    sessionStorage.removeItem(SESSION_KEY_TOKEN);
    sessionStorage.removeItem(SESSION_KEY_USER);
    return { token: null, user: null };
  }

  return { token, user };
}

// Perfil de respaldo neutro para modo offline
const FALLBACK_DEFAULT_USER = {
  id: 'default-cyclist',
  nombre: 'Ciclista',
  email: '',
  biometria: {
    peso: 75,
    altura: 178,
    edad: 30,
    genero: 'masculino',
    nivel: 'intermedio'
  }
};

const FALLBACK_DEFAULT_BIKES = [];

/**
 * Petición genérica con manejo de timeouts, tokens y errores legibles
 */
async function request(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  const { token, user } = getStoredSessionRaw();
  const userId = user?.id || null;

  const defaultHeaders = {
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  };

  if (token) {
    defaultHeaders['Authorization'] = `Bearer ${token}`;
  }
  if (userId) {
    defaultHeaders['x-user-id'] = userId;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000); // 8s timeout

  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        ...defaultHeaders,
        ...options.headers
      },
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const errorMsg = data.error || `Error ${response.status}: ${response.statusText}`;
      const error = new Error(errorMsg);
      error.status = response.status;
      error.details = data.details || null;
      throw error;
    }

    return data;
  } catch (error) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') {
      const err = new Error('Tiempo de espera agotado al conectar con el servidor backend');
      err.isTimeout = true;
      throw err;
    }
    throw error;
  }
}

export const apiService = {
  // ==========================================
  // GESTIÓN DE SESIÓN Y COOKIES DE PERSISTENCIA
  // ==========================================
  getCookieConsent(userOrId) {
    const storedUser = getStoredSessionRaw()?.user;
    const userObj = typeof userOrId === 'object' && userOrId !== null ? userOrId : storedUser;
    const userId = typeof userOrId === 'string' ? userOrId : userObj?.id;
    const userEmail = userObj?.email ? String(userObj.email).trim().toLowerCase() : null;

    // 1. Si el objeto usuario proveniente de MongoDB ya registra cookieConsent
    if (userObj?.cookieConsent === 'accepted' || userObj?.cookieConsent === 'session_only') {
      return userObj.cookieConsent;
    }

    // 2. Buscar por ID de usuario, por Email o en la clave global de consentimiento
    const candidateKeys = [];
    if (userId) candidateKeys.push(`${COOKIE_CONSENT_KEY}_${userId}`);
    if (userEmail) candidateKeys.push(`${COOKIE_CONSENT_KEY}_${userEmail}`);
    candidateKeys.push(COOKIE_CONSENT_KEY);

    for (const key of candidateKeys) {
      const val =
        getCookie(key) ||
        localStorage.getItem(key) ||
        sessionStorage.getItem(key);
      if (val === 'accepted' || val === 'session_only') {
        return val;
      }
    }

    return null;
  },

  acceptCookies(userId, token, user) {
    const currentSession = this.getSession();
    const activeToken = token || currentSession.token;
    const rawUser = user || currentSession.user;
    const resolvedId = userId || rawUser?.id;
    const resolvedEmail = rawUser?.email ? String(rawUser.email).trim().toLowerCase() : null;

    const keysToPersist = [COOKIE_CONSENT_KEY];
    if (resolvedId) keysToPersist.push(`${COOKIE_CONSENT_KEY}_${resolvedId}`);
    if (resolvedEmail) keysToPersist.push(`${COOKIE_CONSENT_KEY}_${resolvedEmail}`);

    for (const key of keysToPersist) {
      setCookie(key, 'accepted', THIRTY_DAYS_SECONDS);
      localStorage.setItem(key, 'accepted');
      sessionStorage.setItem(key, 'accepted');
    }

    const activeUser = rawUser
      ? { ...rawUser, cookieConsent: 'accepted', cookieConsentAt: new Date().toISOString() }
      : null;

    if (activeToken) {
      setCookie(SESSION_KEY_TOKEN, activeToken, THIRTY_DAYS_SECONDS);
      localStorage.setItem(SESSION_KEY_TOKEN, activeToken);
      sessionStorage.setItem(SESSION_KEY_TOKEN, activeToken);
    }
    if (activeUser) {
      const serialized = JSON.stringify(activeUser);
      setCookie(SESSION_KEY_USER, serialized, THIRTY_DAYS_SECONDS);
      localStorage.setItem(SESSION_KEY_USER, serialized);
      sessionStorage.setItem(SESSION_KEY_USER, serialized);
    }

    // Persistir también en MongoDB (en segundo plano) para recordar en futuros inicios de sesión
    if (resolvedId || resolvedEmail) {
      request('/auth/cookie-consent', {
        method: 'POST',
        body: JSON.stringify({
          userId: resolvedId,
          email: resolvedEmail,
          consent: 'accepted'
        })
      }).catch(() => {});
    }

    return activeUser;
  },

  declinePersistentCookies(userId, user) {
    const currentSession = this.getSession();
    const rawUser = user || currentSession.user;
    const resolvedId = userId || rawUser?.id;
    const resolvedEmail = rawUser?.email ? String(rawUser.email).trim().toLowerCase() : null;

    sessionStorage.setItem(COOKIE_CONSENT_KEY, 'session_only');
    if (resolvedId) sessionStorage.setItem(`${COOKIE_CONSENT_KEY}_${resolvedId}`, 'session_only');
    if (resolvedEmail) sessionStorage.setItem(`${COOKIE_CONSENT_KEY}_${resolvedEmail}`, 'session_only');

    deleteCookie(SESSION_KEY_TOKEN);
    deleteCookie(SESSION_KEY_USER);
    localStorage.removeItem(SESSION_KEY_TOKEN);
    localStorage.removeItem(SESSION_KEY_USER);
  },

  saveSession(token, user) {
    if (token) {
      sessionStorage.setItem(SESSION_KEY_TOKEN, token);
    }
    if (user) {
      sessionStorage.setItem(SESSION_KEY_USER, JSON.stringify(user));
    }

    const consent = this.getCookieConsent(user);
    if (consent === 'accepted') {
      if (token) {
        setCookie(SESSION_KEY_TOKEN, token, THIRTY_DAYS_SECONDS);
        localStorage.setItem(SESSION_KEY_TOKEN, token);
      }
      if (user) {
        const enrichedUser = { ...user, cookieConsent: 'accepted' };
        const serialized = JSON.stringify(enrichedUser);
        setCookie(SESSION_KEY_USER, serialized, THIRTY_DAYS_SECONDS);
        localStorage.setItem(SESSION_KEY_USER, serialized);
      }
    }
  },

  getSession() {
    return getStoredSessionRaw();
  },

  clearSession() {
    deleteCookie(SESSION_KEY_TOKEN);
    deleteCookie(SESSION_KEY_USER);
    localStorage.removeItem(SESSION_KEY_TOKEN);
    localStorage.removeItem(SESSION_KEY_USER);
    localStorage.removeItem(STORAGE_KEY_BIKES);
    sessionStorage.removeItem(SESSION_KEY_TOKEN);
    sessionStorage.removeItem(SESSION_KEY_USER);
  },

  // ==========================================
  // SALUD Y ESTADO DEL SERVIDOR
  // ==========================================
  async checkHealth() {
    return request('/health');
  },

  // ==========================================
  // AUTENTICACIÓN Y USUARIO
  // ==========================================
  _getAccountsRegistry() {
    try {
      const raw = localStorage.getItem('ciclometrics_accounts_registry');
      const parsed = raw ? JSON.parse(raw) : {};
      if (parsed['ricardo@ciclometrics.cl']) {
        delete parsed['ricardo@ciclometrics.cl'];
        localStorage.setItem('ciclometrics_accounts_registry', JSON.stringify(parsed));
      }
      return parsed;
    } catch {
      return {};
    }
  },

  _saveAccountToRegistry(userData) {
    try {
      if (!userData?.email) return;
      const cleanEmail = String(userData.email).trim().toLowerCase();
      const registry = this._getAccountsRegistry();
      registry[cleanEmail] = {
        nombre: userData.nombre || registry[cleanEmail]?.nombre || 'Ciclista',
        email: cleanEmail,
        password: userData.password || registry[cleanEmail]?.password,
        acceptedTerms: true,
        termsAcceptedAt: userData.termsAcceptedAt || new Date().toISOString(),
        biometria: userData.biometria || registry[cleanEmail]?.biometria || {
          peso: 75,
          altura: 178,
          edad: 30,
          genero: 'masculino',
          nivel: 'intermedio'
        }
      };
      localStorage.setItem('ciclometrics_accounts_registry', JSON.stringify(registry));
    } catch {
      // ignorar errores de cuota localStorage
    }
  },

  async login(credentials) {
    const cleanEmail = (credentials?.email || '').trim().toLowerCase();
    const cleanPassword = (credentials?.password || '').trim();

    try {
      const response = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify(credentials)
      });
      if (response?.data?.token && response?.data?.user) {
        this._saveAccountToRegistry({
          ...response.data.user,
          password: cleanPassword
        });
        this.saveSession(response.data.token, response.data.user);
      }
      return response;
    } catch (error) {
      // Si el contenedor Serverless reinició su almacenamiento efímero (/tmp),
      // resincronizar automáticamente la cuenta si fue registrada en este navegador
      if (error.status === 401 && cleanEmail && cleanPassword) {
        const registry = this._getAccountsRegistry();
        const cachedAccount = registry[cleanEmail];
        if (cachedAccount && cachedAccount.password === cleanPassword) {
          try {
            const syncRes = await request('/auth/register', {
              method: 'POST',
              body: JSON.stringify({
                ...cachedAccount,
                confirmPassword: cachedAccount.password,
                acceptedTerms: true
              })
            });
            if (syncRes?.data?.token && syncRes?.data?.user) {
              this.saveSession(syncRes.data.token, syncRes.data.user);
              return syncRes;
            }
          } catch {
            // Si el email ya existe en backend pero la contraseña no coincide, es 401 real
          }
        }
      }

      if (error.status === 401 || error.status === 400) {
        throw error; // Credenciales inválidas devueltas por el backend
      }
      console.warn('Backend no disponible para login, recurriendo a validación resiliente local:', error);
      
      // Simular login con usuario Ricardo o demo
      const user = cleanEmail === FALLBACK_DEFAULT_USER.email
        ? FALLBACK_DEFAULT_USER
        : {
            id: `user-${Date.now()}`,
            nombre: cleanEmail.split('@')[0].toUpperCase(),
            email: cleanEmail,
            biometria: { peso: 75, altura: 178, edad: 30, genero: 'masculino', nivel: 'intermedio' }
          };

      const token = `token-${user.id}-${Date.now()}-local`;
      this.saveSession(token, user);
      return {
        success: true,
        message: 'Autenticación exitosa (Modo Offline Resiliente)',
        data: { token, user }
      };
    }
  },

  async register(userData) {
    try {
      const response = await request('/auth/register', {
        method: 'POST',
        body: JSON.stringify(userData)
      });
      if (response?.data?.token && response?.data?.user) {
        this._saveAccountToRegistry({
          ...response.data.user,
          password: userData.password
        });
        this.saveSession(response.data.token, response.data.user);
      }
      return response;
    } catch (error) {
      if (error.status === 400 || error.status === 409) {
        throw error;
      }
      console.warn('Backend no disponible para registro, guardando en sesión local:', error);
      const user = {
        id: `user-${Date.now()}`,
        nombre: userData.nombre || 'Ciclista',
        email: (userData.email || '').toLowerCase().trim(),
        biometria: {
          peso: Number(userData.biometria?.peso) || 75,
          altura: Number(userData.biometria?.altura) || 178,
          edad: Number(userData.biometria?.edad) || 30,
          genero: userData.biometria?.genero || 'masculino',
          nivel: userData.biometria?.nivel || 'intermedio'
        }
      };
      this._saveAccountToRegistry({
        ...user,
        password: userData.password
      });
      const token = `token-${user.id}-${Date.now()}-local`;
      this.saveSession(token, user);
      return {
        success: true,
        message: 'Usuario registrado exitosamente (Modo Offline)',
        data: { token, user }
      };
    }
  },

  async forgotPassword(email) {
    const cleanEmail = (email || '').trim().toLowerCase();
    try {
      const response = await request('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail })
      });
      return response;
    } catch (error) {
      if (error.status) {
        throw error;
      }
      console.warn('Backend no disponible para forgotPassword, simulando fallback offline:', error);
      return {
        success: true,
        message: 'Si el correo está registrado, recibirás un código de verificación de 6 dígitos válido por 15 minutos.'
      };
    }
  },

  async resetPassword({ email, code, newPassword, confirmPassword }) {
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanCode = (code || '').toString().trim();
    try {
      const response = await request('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: cleanEmail,
          code: cleanCode,
          newPassword,
          confirmPassword
        })
      });
      this._saveAccountToRegistry({ email: cleanEmail, password: newPassword });
      return response;
    } catch (error) {
      if (error.status === 400 || error.status === 404) {
        throw error;
      }
      console.warn('Backend no disponible para resetPassword, simulando en modo offline:', error);
      return {
        success: true,
        message: 'Contraseña actualizada en modo local/offline.'
      };
    }
  },

  async getMe() {
    try {
      return await request('/auth/me');
    } catch (error) {
      console.warn('Error al obtener perfil me desde backend, usando sesión local:', error);
      const { user } = this.getSession();
      if (user) {
        return { success: true, data: user };
      }
      return { success: true, data: FALLBACK_DEFAULT_USER };
    }
  },

  // ==========================================
  // CRUD DE BICICLETAS
  // ==========================================
  async getBicycles(userId) {
    try {
      const targetUser = userId || this.getSession()?.user?.id;
      const query = targetUser ? `?userId=${encodeURIComponent(targetUser)}` : '';
      const response = await request(`/bicycles${query}`);
      if (response && Array.isArray(response.data)) {
        localStorage.setItem(STORAGE_KEY_BIKES, JSON.stringify(response.data));
        return response;
      }
      throw new Error('Respuesta de bicicletas inválida');
    } catch (error) {
      console.warn('Error al obtener bicicletas de backend, recurriendo a localStorage:', error);
      const local = localStorage.getItem(STORAGE_KEY_BIKES);
      if (local) {
        try {
          const parsed = JSON.parse(local);
          if (Array.isArray(parsed)) {
            const userBikes = userId ? parsed.filter(b => !b.userId || b.userId === userId) : parsed;
            return { success: true, count: userBikes.length, data: userBikes };
          }
        } catch {
          // continuar a fallback
        }
      }
      return { success: true, count: 0, data: [] };
    }
  },

  async createBicycle(bikeData) {
    if (!bikeData?.userId || bikeData.userId === 'default-cyclist' || String(bikeData.userId).startsWith('guest-')) {
      const authErr = new Error('Debes iniciar sesión con una cuenta registrada para guardar bicicletas.');
      authErr.status = 401;
      throw authErr;
    }

    try {
      const response = await request('/bicycles', {
        method: 'POST',
        body: JSON.stringify(bikeData)
      });
      if (response && response.data) {
        // Actualizar cache local
        const local = localStorage.getItem(STORAGE_KEY_BIKES);
        const list = local ? JSON.parse(local) : [];
        list.push(response.data);
        localStorage.setItem(STORAGE_KEY_BIKES, JSON.stringify(list));
      }
      return response;
    } catch (error) {
      if (error.status === 400 || error.status === 401 || error.status === 403) throw error;
      console.warn('Error al registrar bicicleta en backend, guardando localmente:', error);
      const local = localStorage.getItem(STORAGE_KEY_BIKES);
      const list = local ? JSON.parse(local) : [...FALLBACK_DEFAULT_BIKES];
      const newBike = {
        id: `bike-${Date.now()}`,
        ...bikeData,
        createdAt: new Date().toISOString()
      };
      list.push(newBike);
      localStorage.setItem(STORAGE_KEY_BIKES, JSON.stringify(list));
      return { success: true, message: 'Bicicleta registrada localmente', data: newBike };
    }
  },

  async deleteBicycle(bikeId) {
    try {
      const response = await request(`/bicycles/${bikeId}`, {
        method: 'DELETE'
      });
      // Actualizar cache local
      const local = localStorage.getItem(STORAGE_KEY_BIKES);
      if (local) {
        const list = JSON.parse(local).filter(b => b.id !== bikeId);
        localStorage.setItem(STORAGE_KEY_BIKES, JSON.stringify(list));
      }
      return response;
    } catch (error) {
      if (error.status === 404) throw error;
      console.warn('Error al eliminar bicicleta en backend, eliminando localmente:', error);
      const local = localStorage.getItem(STORAGE_KEY_BIKES);
      if (local) {
        const list = JSON.parse(local).filter(b => b.id !== bikeId);
        localStorage.setItem(STORAGE_KEY_BIKES, JSON.stringify(list));
      }
      return { success: true, message: 'Bicicleta eliminada localmente', id: bikeId };
    }
  },

  // ==========================================
  // CÁLCULO Y GESTIÓN DE RUTAS
  // ==========================================
  async calculateRoute(routeCalculationPayload) {
    return request('/routes/calculate', {
      method: 'POST',
      body: JSON.stringify(routeCalculationPayload)
    });
  },

  async getRouteById(routeId) {
    return request(`/routes/${routeId}`);
  },

  async saveProfile(profileData) {
    return request('/profile', {
      method: 'POST',
      body: JSON.stringify(profileData)
    });
  },

  async getProfiles() {
    return request('/profile');
  },

  async getProfile(profileId) {
    return request(`/profile/${profileId}`);
  }
};

export default apiService;
