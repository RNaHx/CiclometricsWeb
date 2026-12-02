/**
 * verifyApiEndpoints.js
 * Prueba de integración de la API REST de CicloMetrics
 */

const assert = require('assert');
const http = require('http');
const app = require('../src/app');
const { defaultStore } = require('../src/storage/jsonStore');
const emailService = require('../src/services/emailService');

let lastOtpCode = null;
const originalSendEmail = emailService.sendPasswordResetEmail;
emailService.sendPasswordResetEmail = async (params) => {
  lastOtpCode = params.code;
  return originalSendEmail(params);
};

async function runApiIntegrationTests() {
  await defaultStore.init();

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}/api`;

  console.log(`\nIniciando pruebas de integración API en ${baseUrl}...\n`);

  const cleanupUsers = [];
  const cleanupBikes = [];
  const cleanupRoutes = [];

  try {
    // 1. GET /api/health y validación del entrypoint Serverless de Vercel
    const vercelHandler = require('../../api/index.js');
    assert.strictEqual(typeof vercelHandler, 'function', 'El entrypoint api/index.js debe exportar una función Serverless');
    const healthRes = await fetch(`${baseUrl}/health`);
    const healthData = await healthRes.json();
    assert.strictEqual(healthRes.status, 200);
    assert.strictEqual(healthData.status, 'ok');
    assert(healthData.storage && healthData.storage.engine, 'GET /api/health debe reportar el motor de almacenamiento activo');
    console.log(`  [PASS] GET /api/health responde 200 OK (Motor activo: ${healthData.storage.engine})`);

    // 2. POST /api/profile (guardar usuario y bicicleta)
    const profilePayload = {
      user: {
        nombre: 'Carlos Ciclista',
        email: `carlos_${Date.now()}@ciclometrics.com`,
        biometria: {
          peso: 76.5,
          altura: 179,
          edad: 32,
          genero: 'masculino'
        }
      },
      bicycle: {
        tipo: 'gravel',
        peso: 10.2,
        rodado: '700c',
        ancho_neumatico: 38,
        psi_min: 35,
        psi_max: 75
      }
    };

    const postProfileRes = await fetch(`${baseUrl}/profile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profilePayload)
    });

    const postProfileData = await postProfileRes.json();
    assert.strictEqual(postProfileRes.status, 200);
    assert.strictEqual(postProfileData.success, true);
    assert(postProfileData.data.user.id, 'Debe devolver un ID de usuario');
    assert(postProfileData.data.bicycle.id, 'Debe devolver un ID de bicicleta');
    console.log('  [PASS] POST /api/profile crea usuario y bicicleta');

    const createdUserId = postProfileData.data.user.id;
    cleanupUsers.push(createdUserId);
    cleanupBikes.push(postProfileData.data.bicycle.id);

    // 3. GET /api/profile/:id
    const getProfileRes = await fetch(`${baseUrl}/profile/${createdUserId}`);
    const getProfileData = await getProfileRes.json();
    assert.strictEqual(getProfileRes.status, 200);
    assert.strictEqual(getProfileData.data.user.email, profilePayload.user.email);
    assert.strictEqual(getProfileData.data.bicycle.tipo, 'gravel');
    console.log('  [PASS] GET /api/profile/:id recupera el perfil correctamente');

    // 4. POST /api/routes/calculate utilizando el userId creado
    const routePayload = {
      userId: createdUserId,
      origen: 'Plaza Mayor',
      destino: 'Cerro Alto',
      points: [
        { distance: 0, elevation: 600 },
        { distance: 3000, elevation: 620 },
        { distance: 7000, elevation: 850 }, // subida
        { distance: 10000, elevation: 780 } // bajada
      ],
      saveRoute: true
    };

    const calcRes = await fetch(`${baseUrl}/routes/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(routePayload)
    });

    const calcData = await calcRes.json();
    assert.strictEqual(calcRes.status, 200);
    assert.strictEqual(calcData.success, true);
    if (calcData.data?.id) cleanupRoutes.push(calcData.data.id);
    assert.strictEqual(calcData.data.distancia_km, 10);
    assert(calcData.data.tiempo_estimado_min > 0, 'ETA debe ser calculado');
    assert(calcData.data.kcal_quemadas > 0, 'kCal debe ser calculada');
    assert(calcData.data.psi_delantero_recomendado > 0, 'PSI delantero recomendado');
    assert(calcData.data.psi_trasero_recomendado > 0, 'PSI trasero recomendado');
    console.log('  [PASS] POST /api/routes/calculate ejecuta análisis físico-mecánico');

    // 5. POST /api/profile con datos erróneos debe fallar con 400
    const invalidProfileRes = await fetch(`${baseUrl}/profile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user: {
          nombre: 'A', // nombre muy corto
          email: 'invalido',
          biometria: { peso: -50 } // peso negativo
        },
        bicycle: { peso: 9 }
      })
    });

    assert.strictEqual(invalidProfileRes.status, 400);
    const invalidData = await invalidProfileRes.json();
    assert.strictEqual(invalidData.success, false);
    assert(invalidData.details.length > 0);
    console.log('  [PASS] POST /api/profile valida datos erróneos y responde 400 Bad Request');

    // 6. POST /api/auth/register (validación de contraseña débil y falta de aceptación de términos)
    const testEmail = `testuser_${Date.now()}@ciclometrics.cl`;

    const weakRegisterRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre: 'Usuario Prueba',
        email: testEmail,
        password: 'securePass123', // Falta carácter especial
        confirmPassword: 'securePass123',
        acceptedTerms: true,
        biometria: { peso: 72, altura: 175, edad: 28, genero: 'masculino', nivel: 'intermedio' }
      })
    });
    assert.strictEqual(weakRegisterRes.status, 400);

    const noTermsRegisterRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre: 'Usuario Prueba',
        email: testEmail,
        password: 'SecurePass123!',
        confirmPassword: 'SecurePass123!',
        acceptedTerms: false,
        biometria: { peso: 72, altura: 175, edad: 28, genero: 'masculino', nivel: 'intermedio' }
      })
    });
    assert.strictEqual(noTermsRegisterRes.status, 400);
    console.log('  [PASS] POST /api/auth/register exige contraseña robusta (8+, Mayús, Minús, Núm, Especial) y aceptación de términos');

    // 6.1 POST /api/auth/register (registro de usuario nuevo válido)
    const registerRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre: 'Usuario Prueba',
        email: testEmail,
        password: 'SecurePass123!',
        confirmPassword: 'SecurePass123!',
        acceptedTerms: true,
        biometria: {
          peso: 72,
          altura: 175,
          edad: 28,
          genero: 'masculino',
          nivel: 'intermedio'
        }
      })
    });
    const registerData = await registerRes.json();
    assert.strictEqual(registerRes.status, 201);
    assert.strictEqual(registerData.success, true);
    assert(registerData.data.token, 'Debe devolver un token de sesión');
    assert.strictEqual(registerData.data.user.email, testEmail);
    assert.strictEqual(registerData.data.user.acceptedTerms, true);
    const registeredUserId = registerData.data.user.id;
    cleanupUsers.push(registeredUserId);
    console.log('  [PASS] POST /api/auth/register registra nuevo usuario y retorna token');

    // 6.2 Verificación de seguridad criptográfica: la contraseña no debe estar en texto plano
    const registeredUserInStore = await defaultStore.findById('users', registeredUserId);
    assert(registeredUserInStore.password, 'El usuario en la base de datos debe tener password');
    assert.notStrictEqual(registeredUserInStore.password, 'SecurePass123!', 'La contraseña NUNCA debe guardarse en texto plano');
    assert(registeredUserInStore.password.includes(':'), 'La contraseña debe almacenarse en formato criptográfico <salt>:<hash>');
    console.log('  [PASS] Contraseñas protegidas con salt y hash criptográfico en la persistencia');

    // 7. POST /api/auth/login con credenciales erróneas -> 401
    const badLoginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: 'wrongPassword'
      })
    });
    assert.strictEqual(badLoginRes.status, 401);
    console.log('  [PASS] POST /api/auth/login rechaza credenciales incorrectas (401)');

    // 7.1 POST /api/auth/forgot-password solicita código OTP de 6 dígitos y previene enumeración de usuarios
    const forgotNonExistentRes = await fetch(`${baseUrl}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'inexistente@correo.com' })
    });
    const forgotNonExistentData = await forgotNonExistentRes.json();
    assert.strictEqual(forgotNonExistentRes.status, 200);
    assert.strictEqual(forgotNonExistentData.success, true);
    assert(forgotNonExistentData.message.includes('código de verificación'));

    // Solicitud válida para el usuario registrado
    const forgotSuccessRes = await fetch(`${baseUrl}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail })
    });
    const forgotSuccessData = await forgotSuccessRes.json();
    assert.strictEqual(forgotSuccessRes.status, 200);
    assert.strictEqual(forgotSuccessData.success, true);
    assert(lastOtpCode && /^\d{6}$/.test(lastOtpCode), 'El código OTP generado debe contener 6 dígitos numéricos');
    console.log('  [PASS] POST /api/auth/forgot-password genera código OTP de 6 dígitos y previene enumeración');

    // 7.2 POST /api/auth/reset-password validaciones de seguridad y restablecimiento exitoso
    // a) Código incorrecto -> responde 400
    const resetWrongCodeRes = await fetch(`${baseUrl}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        code: '999999',
        newPassword: 'NewSecurePassword456!',
        confirmPassword: 'NewSecurePassword456!'
      })
    });
    assert.strictEqual(resetWrongCodeRes.status, 400);
    const resetWrongCodeData = await resetWrongCodeRes.json();
    assert.strictEqual(resetWrongCodeData.error, 'Código de verificación incorrecto.');

    // b) Contraseña débil -> responde 400
    const resetBadPassRes = await fetch(`${baseUrl}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        code: lastOtpCode,
        newPassword: 'sin_mayuscula_ni_num', // Inválida según política
        confirmPassword: 'sin_mayuscula_ni_num'
      })
    });
    assert.strictEqual(resetBadPassRes.status, 400);

    // c) Restablecimiento exitoso con código válido
    const resetSuccessRes = await fetch(`${baseUrl}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        code: lastOtpCode,
        newPassword: 'NewSecurePassword456!',
        confirmPassword: 'NewSecurePassword456!'
      })
    });
    const resetSuccessData = await resetSuccessRes.json();
    assert.strictEqual(resetSuccessRes.status, 200);
    assert.strictEqual(resetSuccessData.success, true);

    // d) El código usado ya no puede reutilizarse (queda invalidado)
    const resetReplayRes = await fetch(`${baseUrl}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        code: lastOtpCode,
        newPassword: 'AnotherPassword789!',
        confirmPassword: 'AnotherPassword789!'
      })
    });
    assert.strictEqual(resetReplayRes.status, 400);

    // Verificar que el login con contraseña antigua falle (401)
    const oldLoginCheck = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: 'SecurePass123!'
      })
    });
    assert.strictEqual(oldLoginCheck.status, 401);

    // Verificar que el login con nueva contraseña funcione (200)
    const newLoginCheck = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: 'NewSecurePassword456!'
      })
    });
    const newLoginData = await newLoginCheck.json();
    assert.strictEqual(newLoginCheck.status, 200);
    assert.strictEqual(newLoginData.success, true);
    const activeToken = newLoginData.data.token;
    console.log('  [PASS] POST /api/auth/reset-password valida OTP, restablece contraseña e invalida código usado');

    // 8. Verificar que no exista la cuenta de prueba legada en la BBDD
    const demoAccountCheck = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'ricardo@ciclometrics.cl',
        password: 'password123'
      })
    });
    assert.strictEqual(demoAccountCheck.status, 401);
    console.log('  [PASS] Cuenta de prueba eliminada de la BBDD (rechaza acceso con 401)');

    // 9. GET /api/auth/me usando token de autorización
    const meRes = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${activeToken}` }
    });
    const meData = await meRes.json();
    assert.strictEqual(meRes.status, 200);
    assert.strictEqual(meData.data.id, registeredUserId);
    assert.strictEqual(meData.data.email, testEmail);
    console.log('  [PASS] GET /api/auth/me resuelve usuario actual con Bearer token');

    // 9.1 POST /api/auth/cookie-consent persiste preferencia de cookies en el usuario
    const consentRes = await fetch(`${baseUrl}/auth/cookie-consent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${activeToken}`
      },
      body: JSON.stringify({
        userId: registeredUserId,
        email: testEmail,
        consent: 'accepted'
      })
    });
    const consentData = await consentRes.json();
    assert.strictEqual(consentRes.status, 200);
    assert.strictEqual(consentData.data.cookieConsent, 'accepted');
    console.log('  [PASS] POST /api/auth/cookie-consent persiste consentimiento de cookies en la base de datos');

    // 10. POST /api/bicycles (crear nueva bicicleta para el usuario autenticado)
    const newBikeRes = await fetch(`${baseUrl}/bicycles`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${activeToken}`
      },
      body: JSON.stringify({
        nombre: 'Gravel de Competición',
        tipo: 'gravel',
        peso: 9.2,
        rodado: '700c',
        ancho_neumatico: 40,
        psi_min: 35,
        psi_max: 65,
        userId: registeredUserId
      })
    });
    const newBikeData = await newBikeRes.json();
    assert.strictEqual(newBikeRes.status, 201);
    assert.strictEqual(newBikeData.success, true);
    assert.strictEqual(newBikeData.data.nombre, 'Gravel de Competición');
    const createdBikeId = newBikeData.data.id;
    cleanupBikes.push(createdBikeId);
    console.log('  [PASS] POST /api/bicycles registra una nueva bicicleta');

    // 11. GET /api/bicycles filtrado por userId
    const bikesRes = await fetch(`${baseUrl}/bicycles?userId=${registeredUserId}`);
    const bikesData = await bikesRes.json();
    assert.strictEqual(bikesRes.status, 200);
    assert.strictEqual(bikesData.success, true);
    assert(bikesData.data.length >= 1, 'El usuario debe tener al menos 1 bicicleta asociada');
    console.log('  [PASS] GET /api/bicycles?userId=... devuelve las bicicletas del usuario');

    // 12. DELETE /api/bicycles/:id (eliminar bicicleta recién creada)
    const deleteBikeRes = await fetch(`${baseUrl}/bicycles/${createdBikeId}`, {
      method: 'DELETE'
    });
    const deleteBikeData = await deleteBikeRes.json();
    assert.strictEqual(deleteBikeRes.status, 200);
    assert.strictEqual(deleteBikeData.success, true);
    console.log('  [PASS] DELETE /api/bicycles/:id elimina la bicicleta especificada');

    // 13. Modo Invitado: POST /api/routes/calculate sin Authorization, con userId: null y saveRoute: true NO debe persistir
    const routesBeforeGuest = (await defaultStore.find('routes')).length;
    const calcGuestRes = await fetch(`${baseUrl}/routes/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: null,
        saveRoute: true,
        origen: 'Parque Invitado',
        destino: 'Mirador Sur',
        user: {
          nombre: 'Ciclista Invitado',
          email: 'invitado@ciclometrics.local',
          biometria: {
            peso: 70,
            altura: 175,
            edad: 30,
            genero: 'masculino',
            nivel: 'intermedio'
          }
        },
        bicycle: {
          tipo: 'ruta',
          peso: 9.5,
          rodado: '700c',
          ancho_neumatico: 28,
          psi_min: 60,
          psi_max: 110
        },
        points: [
          { distance: 0, elevation: 500 },
          { distance: 4000, elevation: 620 },
          { distance: 8000, elevation: 580 }
        ]
      })
    });
    const calcGuestData = await calcGuestRes.json();
    assert.strictEqual(calcGuestRes.status, 200);
    assert.strictEqual(calcGuestData.success, true);
    assert.strictEqual(calcGuestData.data.userId, null);
    assert(!calcGuestData.data?.id, 'La ruta de invitado no debe devolver id persistido');
    assert.strictEqual(calcGuestData.data.distancia_km, 8);
    assert(calcGuestData.data.kcal_quemadas > 0, 'kCal debe ser calculada para invitado');
    assert(calcGuestData.data.tiempo_estimado_min > 0, 'ETA debe ser calculado para invitado');
    assert(calcGuestData.data.psi_delantero_recomendado > 0, 'PSI delantero recomendado para invitado');
    assert(calcGuestData.data.psi_trasero_recomendado > 0, 'PSI trasero recomendado para invitado');
    const routesAfterGuest = (await defaultStore.find('routes')).length;
    assert.strictEqual(routesAfterGuest, routesBeforeGuest, 'Modo Invitado NO debe insertar registros en la colección routes');
    console.log('  [PASS] Modo Invitado: POST /api/routes/calculate calcula métricas con userId: null y sin persistencia en routes');

    // 14. Modo Invitado: POST /api/bicycles sin token/userId y con userId: 'default-cyclist' debe rechazar con 401
    const bikesBeforeGuest = (await defaultStore.find('bicycles')).length;
    const guestBikePayload = {
      nombre: 'Bici Invitado',
      tipo: 'ruta',
      peso: 9.5,
      rodado: '700c',
      ancho_neumatico: 28,
      psi_min: 60,
      psi_max: 110
    };

    const guestBikeNoAuthRes = await fetch(`${baseUrl}/bicycles`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(guestBikePayload)
    });
    const guestBikeNoAuthData = await guestBikeNoAuthRes.json();
    assert.strictEqual(guestBikeNoAuthRes.status, 401);
    assert.strictEqual(guestBikeNoAuthData.success, false);

    const guestBikeDefaultRes = await fetch(`${baseUrl}/bicycles`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...guestBikePayload, userId: 'default-cyclist' })
    });
    const guestBikeDefaultData = await guestBikeDefaultRes.json();
    assert.strictEqual(guestBikeDefaultRes.status, 401);
    assert.strictEqual(guestBikeDefaultData.success, false);

    const bikesAfterGuest = (await defaultStore.find('bicycles')).length;
    assert.strictEqual(bikesAfterGuest, bikesBeforeGuest, 'Modo Invitado NO debe crear bicicletas');
    console.log('  [PASS] Modo Invitado: POST /api/bicycles rechaza invitados (sin token y default-cyclist) con 401 Unauthorized');

    // 15. BUG-002: POST /api/routes/calculate debe rechazar con 400 si psi_max <= psi_min
    const invalidPsiRouteRes = await fetch(`${baseUrl}/routes/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: null,
        bicycle: {
          tipo: 'ruta',
          peso: 9.5,
          rodado: '700c',
          ancho_neumatico: 28,
          psi_min: 90,
          psi_max: 60
        },
        points: [
          { distance: 0, elevation: 500 },
          { distance: 2000, elevation: 540 }
        ]
      })
    });
    const invalidPsiRouteData = await invalidPsiRouteRes.json();
    assert.strictEqual(invalidPsiRouteRes.status, 400);
    assert.strictEqual(invalidPsiRouteData.success, false);
    console.log('  [PASS] POST /api/routes/calculate rechaza rangos PSI inválidos (psi_max <= psi_min) con 400 Bad Request');

    console.log('\nTodas las pruebas de integración API finalizaron con éxito.\n');
  } finally {
    // Limpiar datos de prueba creados durante la ejecución
    for (const rId of cleanupRoutes) {
      await defaultStore.delete('routes', rId).catch(() => {});
    }
    for (const bId of cleanupBikes) {
      await defaultStore.delete('bicycles', bId).catch(() => {});
    }
    for (const uId of cleanupUsers) {
      await defaultStore.delete('users', uId).catch(() => {});
    }
    server.close();
  }
}

runApiIntegrationTests().catch((err) => {
  console.error('Fallo en pruebas API:', err);
  process.exit(1);
});
