/* =====================================================================
   Vestal Hoy: app logic (copied from pleko-app) (v2, passwordless email-code login)
   Vanilla JavaScript, no build step. Works on any static host.

   Security model in one paragraph: this file is public, so it holds NO
   secrets. The client types their email, n8n emails a 6-digit code,
   n8n checks it and hands back a session token. Every later call sends
   that token and n8n decides who the user is. The browser never says
   "I am client X": n8n works that out from the token.
   ===================================================================== */
(() => {
  'use strict';

  // Build number of THIS copy of the app. Must match version.json on every deploy
  // (run: python3 tools/bump-build.py, which updates every place at once).
  const APP_BUILD = 57;

  /* ===================================================================
     1. SETTINGS: the only block you normally need to edit
     =================================================================== */
  const CONFIG = {
    // --- Brand ---
    BRAND_NAME: 'Vestal',
    BRAND_LOGO_URL: 'icons/pleko-logo.png',   // wordmark image shown in the header and login. Empty = first letter of the brand name in a square

    // --- n8n connection: paste the PRODUCTION URL of each webhook, keep the quotes ---
    N8N_AUTH_REQUEST_URL: 'https://n8n-t5ly.srv2030958.hstgr.cloud/webhook/vestal-app-auth-request',      // .../webhook/portal-auth-request   (email in, code sent)
    N8N_AUTH_VERIFY_URL: 'https://n8n-t5ly.srv2030958.hstgr.cloud/webhook/vestal-app-auth-verify',       // .../webhook/portal-auth-verify    (email + code in, session token out)
    N8N_CONFIG_URL: 'https://n8n-t5ly.srv2030958.hstgr.cloud/webhook/vestal-app-config',            // .../webhook/portal-config         (workspace details, checks the session)
    N8N_CHAT_URL: 'https://n8n-t5ly.srv2030958.hstgr.cloud/webhook/vestal-app-router',              // .../webhook/portal-router         (chat messages)
    N8N_CALENDAR_URL: 'https://n8n-t5ly.srv2030958.hstgr.cloud/webhook/vestal-app-calendar',          // bookings for Calendario / Limpieza (session checked)
    N8N_BUILDINGS_URL: 'https://n8n-t5ly.srv2030958.hstgr.cloud/webhook/vestal-app-buildings',   // door/cofre codes + WiFi per building (session checked; never store codes in this repo)
    N8N_GUESTS_URL: 'https://n8n-t5ly.srv2030958.hstgr.cloud/webhook/vestal-app-guests',   // guests list for the Huéspedes view (session checked; contact details only for guests Sergio saved)
    N8N_CALENDAR_LINKS_URL: 'https://n8n-t5ly.srv2030958.hstgr.cloud/webhook/vestal-app-calendar-links',   // the two secret calendar links, handed out only after sign-in (never store them in this repo)
    N8N_PUSH_REGISTER_URL: 'https://n8n-t5ly.srv2030958.hstgr.cloud/webhook/vestal-app-push-register',     // .../webhook/portal-push-register  (phone notifications; optional)
    VAPID_PUBLIC_KEY: 'BHB-m0VJrrT1SXSj2mo1PJsmT1Tr_zfMAl_Ivnffa-MV-rhnmFIHsAZ6RMfq7qSiQgibXtfWQr89l3PB7vLfiGQ',          // the PUBLIC key only. Never paste the private key anywhere in this folder.

    // --- Legal pages shown in the footer ---
    LEGAL_URL: ''   /* TODO: Vestal legal page */,
    PRIVACY_URL: ''   /* TODO */,
    LEGAL_URL_EN: '',
    PRIVACY_URL_EN: '',

    // --- Behaviour ---
    REQUEST_TIMEOUT_MS: 60000,     // how long to wait for n8n before showing "Reintentar"
    OTP_COOLDOWN_SECONDS: 60,      // wait before "Reenviar código" is enabled
    MAX_HISTORY: 200,              // messages kept per user on this device

    // Used only if n8n sends no value for these (n8n's answers win)
    DEFAULT_QUICK_PROMPTS: [],

    // --- Texts shown on screen (Spanish, EU). Change here to switch language or wording. ---
    STRINGS_ES: {
      defaultWelcome: 'Aquí no hay nada todavía. Pregúntame lo que quieras, sin vergüenza.',
      defaultBotTitle: 'Vestal Hoy',
      pageTitle: 'Vestal Hoy',
      noAccess: '¿Aún no tienes acceso? Escribe a Alexandros.',
      close: 'Cerrar',
      iosTitle: 'Ponme en tu pantalla de inicio, ocupo muy poquito. Así recibirás avisos en iPhone:',
      iosStep1a: 'Pulsa',
      iosStep1b: 'Compartir → «Añadir a pantalla de inicio».',
      iosStep2: 'Abre la app desde tu pantalla de inicio.',
      loginTitle: 'Entrar en Vestal Hoy',
      emailLead: 'Escribe el email con el que te invitamos para recibir tu código de acceso.',
      emailLabel: 'Email',
      emailSubmit: 'Enviar código de acceso',
      emailInvalid: 'Escribe un email válido.',
      emailNotAllowed: 'Este email no está registrado en un espacio de trabajo activo. Si crees que es un error, escribe a tu contacto.',
      emailTooMany: 'Demasiados intentos. Espera unos minutos y vuelve a probar.',
      otpTitle: 'Introduce tu código',
      otpLead: 'Te lo hemos enviado a',
      otpAria: 'Código de 6 dígitos',
      otpSubmit: 'Entrar',
      otpIncomplete: 'Escribe los 6 dígitos.',
      otpWrong: 'Código incorrecto o caducado. Revisa el email o pide uno nuevo.',
      otpLocked: 'Demasiados intentos con este código. Pide uno nuevo.',
      changeEmail: 'Cambiar email',
      resend: 'Reenviar código',
      resendIn: 'Reenviar código ({s} s)',
      resent: 'Código enviado de nuevo',
      sessionExpired: 'Tu sesión ha caducado, solicita un nuevo código.',
      legalNotice: 'Aviso Legal',
      privacy: 'Política de Privacidad',
      storageNote: 'Este portal usa solo almacenamiento local del navegador (localStorage), estrictamente necesario para mantener tu sesión. No usa cookies de seguimiento ni de terceros.',
      legalTitle: 'Información legal y privacidad',
      legalHistory: 'Tu historial de chat se guarda solo en este dispositivo y se borra al cerrar sesión.',
      infoLabel: 'Información legal',
      pushEnable: 'Activar avisos',
      clearChat: 'Limpiar chat',
      settings: 'Ajustes',
      photoSent: 'Captura enviada', photoFail: 'No he podido leer esa imagen.', micSent: 'Nota de voz enviada', transcribing: 'Transcribiendo…', micNone: 'No te he entendido. Prueba otra vez.', fixHint: 'Dime qué dato corregir: escribe o usa el micro.', fixMic: 'Dictar', fixApply: 'Aplicar', fixCancel: 'Cancelar', fixPlaceholder: 'Ej.: el pasaporte es X1234567', micFail: 'No puedo usar el micrófono. Revisa el permiso en Ajustes.',
      wsVestal: 'Vestal (prueba)', wsMine: 'Mi email', wsOnVestal: 'Vestal: datos inventados', wsOnMine: 'Mi email',
      logout: 'Cerrar sesión',
      demoBanner: 'MODO DEMO · no se guarda ni se envía nada', demoExit: 'Salir', demoBlocked: 'Modo demo: no se ha guardado ni enviado nada.', demoOn: 'Modo demo activado', demoOff: 'Modo demo desactivado',
      inputLabel: 'Escribe tu mensaje',
      inputPlaceholder: 'Escribe tu mensaje…',
      send: 'Enviar',
      thinking: 'Procesando...',
      retry: 'Reintentar',
      errTimeout: 'La respuesta está tardando demasiado.',
      errNetwork: 'No hay conexión con el servidor. Revisa tu internet.',
      errServer: 'El servidor ha dado un error ({status}).',
      errFormat: 'Respuesta inesperada del servidor.',
      errNotConfigured: 'El portal aún no está conectado (falta una URL de n8n en app.js).',
      confirmClear: 'Pulsa otra vez para borrar el chat: lo que se dice aquí, desaparece.',
      loggedOut: 'Sesión cerrada. Ve a disfrutar del sol, aquí estaremos.',
      confirmLogout: 'Pulsa otra vez para cerrar sesión',
      cleared: 'Chat borrado',
      pushOn: 'Avisos activados',
      pushAlready: 'Los avisos ya están activados',
      pushDenied: 'Los avisos están bloqueados. Actívalos en los ajustes del navegador.',
      pushFail: 'No se pudieron activar los avisos.'
    },
    STRINGS_EN: {
      defaultWelcome: "Nothing here yet. Ask me anything, I'm not shy.",
      defaultBotTitle: 'Assistant',
      pageTitle: 'Vestal Assistant',
      noAccess: 'No access yet? Contact Alexandros.',
      close: 'Close',
      iosTitle: 'Put me on your home screen, I take up very little space. That\u2019s how you get alerts on iPhone:',
      iosStep1a: 'Tap',
      iosStep1b: 'Share \u2192 \u201cAdd to Home Screen\u201d.',
      iosStep2: 'Open the app from your home screen.',
      loginTitle: 'Client portal sign-in',
      emailLead: 'Enter the email you were invited with to receive your access code.',
      emailLabel: 'Email',
      emailSubmit: 'Send my code',
      emailInvalid: 'Please enter a valid email.',
      emailNotAllowed: "This email isn't linked to an active workspace. If you think that's a mistake, contact Alexandros.",
      emailTooMany: 'Too many attempts. Wait a few minutes and try again.',
      otpTitle: 'Enter your code',
      otpLead: 'We sent it to',
      otpAria: '6-digit code',
      otpSubmit: 'Sign in',
      otpIncomplete: 'Enter all 6 digits.',
      otpWrong: 'Wrong or expired code. Check your email or ask for a new one.',
      otpLocked: 'Too many tries with this code. Ask for a new one.',
      changeEmail: 'Change email',
      resend: 'Resend code',
      resendIn: 'Resend code ({s} s)',
      resent: 'Code sent again',
      sessionExpired: 'Your session has expired. Request a new code.',
      legalNotice: 'Legal Notice',
      privacy: 'Privacy Policy',
      storageNote: "This portal only uses your browser's local storage (localStorage), strictly necessary to keep you signed in. It uses no tracking or third-party cookies.",
      legalTitle: 'Legal information and privacy',
      legalHistory: 'Your chat history is saved only on this device and is deleted when you sign out.',
      infoLabel: 'Legal information',
      pushEnable: 'Turn on alerts',
      clearChat: 'Clear chat',
      settings: 'Settings',
      photoSent: 'Screenshot sent', photoFail: 'I could not read that image.', micSent: 'Voice note sent', transcribing: 'Transcribing…', micNone: 'I did not catch that. Try again.', fixHint: 'Tell me what to correct: type it or use the mic.', fixMic: 'Dictate', fixApply: 'Apply', fixCancel: 'Cancel', fixPlaceholder: 'E.g. the passport is X1234567', micFail: 'I cannot use the microphone. Check the permission in Settings.',
      wsVestal: 'Vestal (test)', wsMine: 'My email', wsOnVestal: 'Vestal: invented data', wsOnMine: 'My email',
      logout: 'Sign out',
      demoBanner: 'DEMO MODE · nothing is saved or sent', demoExit: 'Exit', demoBlocked: 'Demo mode: nothing was saved or sent.', demoOn: 'Demo mode on', demoOff: 'Demo mode off',
      inputLabel: 'Type your message',
      inputPlaceholder: 'Type your message\u2026',
      send: 'Send',
      thinking: 'Working on it\u2026',
      retry: 'Try again',
      errTimeout: 'The reply is taking too long.',
      errNetwork: "Can't reach the server. Check your internet.",
      errServer: 'The server returned an error ({status}).',
      errFormat: 'Unexpected reply from the server.',
      errNotConfigured: 'The portal is not connected yet (missing n8n URL in app.js).',
      confirmClear: "Tap again to clear the chat: what's said here stays gone.",
      loggedOut: "Signed out. Go enjoy the sun, we'll be here.",
      confirmLogout: 'Tap again to sign out',
      cleared: 'Chat cleared',
      pushOn: 'Alerts on',
      pushAlready: 'Alerts are already on',
      pushDenied: 'Alerts are blocked. Turn them on in your browser settings.',
      pushFail: "Couldn't turn on alerts."
    }
  };

  const S = {};
  const LANG_KEY = 'vestal.app.lang';
  function detectLang() {
    // Spanish only (Alex, 7 Dec): ignore phone language and any saved choice.
    try { localStorage.removeItem(LANG_KEY); } catch (e) {}
    return 'es';
  }
  let lang = detectLang();
  function loadStrings() {
    Object.keys(S).forEach((k) => delete S[k]);
    Object.assign(S, lang === 'en' ? CONFIG.STRINGS_EN : CONFIG.STRINGS_ES);
    document.documentElement.lang = lang;
  }
  loadStrings();
  const PREFIX = 'vestal.app.';
  const KEY_SESSION = PREFIX + 'session';
  const KEY_HISTORY = (email) => PREFIX + 'history.' + email;
  const KEY_PUSH = (email) => PREFIX + 'push.' + email;
  const KEY_IOS_DISMISSED = PREFIX + 'iosBannerDismissed';
  const KEY_SETUP_SEEN = PREFIX + 'setupSeen';

  const $ = (id) => document.getElementById(id);
  const el = {
    app: $('app'), iosBanner: $('iosBanner'), iosClose: $('iosBannerClose'),
    loginView: $('loginView'), loginNotice: $('loginNotice'),
    emailForm: $('emailForm'), emailInput: $('emailInput'), emailError: $('emailError'), emailSubmit: $('emailSubmit'),
    otpForm: $('otpForm'), otpEmail: $('otpEmail'), otpBoxes: $('otpBoxes'), otpError: $('otpError'),
    otpSubmit: $('otpSubmit'), changeEmail: $('changeEmail'), resendBtn: $('resendBtn'),
    portalView: $('portalView'), botTitle: $('botTitle'), clientName: $('clientName'),
    pushBtn: $('pushBtn'), infoBtn: $('infoBtn'), clearBtn: $('clearBtn'), logoutBtn: $('logoutBtn'),
    chat: $('chat'), messages: $('messages'), chips: $('chips'),
    composerForm: $('composerForm'), input: $('input'), sendBtn: $('sendBtn'),
    legalDialog: $('legalDialog'), toast: $('toast')
  };
  const otpInputs = Array.from(el.otpBoxes.querySelectorAll('.otp__box'));

  /* ===================================================================
     2. Small helpers
     =================================================================== */
  const store = {
    get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
    set(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* storage full or blocked */ } },
    del(key) { try { localStorage.removeItem(key); } catch { /* ignore */ } }
  };

  // Remove everything this portal saved on the device (keeps only the "banner dismissed" choice)
  function wipeStorage() {
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith(PREFIX) && k !== KEY_IOS_DISMISSED && k !== KEY_SETUP_SEEN)
        .forEach((k) => localStorage.removeItem(k));
    } catch { /* ignore */ }
  }

  let toastTimer;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.toast.hidden = true; }, 3200);
  }

  // Two-tap confirmation (avoids ugly native pop-ups)
  const armed = {};
  function confirmTap(name, message, action) {
    if (armed[name]) { clearTimeout(armed[name]); armed[name] = null; action(); return; }
    toast(message);
    armed[name] = setTimeout(() => { armed[name] = null; }, 4000);
  }

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function show(node, on) { node.hidden = !on; }
  function setText(node, msg) { node.textContent = msg || ''; node.hidden = !msg; }

  function formatTime(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return '';
    const time = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    if (d.toDateString() === new Date().toDateString()) return time;
    return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) + ', ' + time;
  }

  /* ===================================================================
     3. Talking to n8n
     =================================================================== */
  class PortalError extends Error {
    constructor(msg, canRetry = true) { super(msg); this.canRetry = canRetry; }
  }

  // Demo mode: real data stays visible, but every save/send is blocked (hidden switch: tap the title 3 times)
  let demoMode = false;
  try { demoMode = localStorage.getItem('vestal-demo') === '1'; } catch { /* storage blocked */ }
  function applyDemo() {
    document.body.classList.toggle('demo', demoMode);
    const b = document.getElementById('demoBanner'); if (b) b.hidden = !demoMode;
    const t = document.getElementById('demoText'); if (t) t.textContent = S.demoBanner || '';
    const x = document.getElementById('demoExit'); if (x) x.textContent = S.demoExit || '';
  }
  function setDemo(on) {
    demoMode = on; try { localStorage.setItem('vestal-demo', on ? '1' : '0'); } catch { /* ignore */ }
    applyDemo(); toast(on ? S.demoOn : S.demoOff);
  }

  // Returns { status, data }. Throws PortalError only for "could not reach the server" (timeout/offline).
  async function api(url, { method = 'POST', body, token } = {}) {
    if (!url) throw new PortalError(S.errNotConfigured, false);
    if (demoMode && ((url === CONFIG.N8N_CHAT_URL && body && body.action) || url === CONFIG.N8N_PUSH_REGISTER_URL)) throw new PortalError(S.demoBlocked, false);   // demo mode: nothing is saved or sent
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers['Authorization'] = 'Bearer ' + token;

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), CONFIG.REQUEST_TIMEOUT_MS);
    let res;
    try {
      res = await fetch(url, {
        method, headers, cache: 'no-store', signal: ctrl.signal,
        body: body !== undefined ? JSON.stringify(body) : undefined
      });
    } catch (e) {
      throw new PortalError(e && e.name === 'AbortError' ? S.errTimeout : S.errNetwork);
    } finally { clearTimeout(timer); }

    let data = null;
    try { const raw = await res.text(); data = raw ? JSON.parse(raw) : null; } catch { /* not JSON */ }
    if (Array.isArray(data)) data = data[0];     // n8n sometimes wraps the answer in a list
    return { status: res.status, data };
  }

  /* ===================================================================
     4. Session
     =================================================================== */
  let session = null;
  let history = [];

  function readSession() {
    const s = store.get(KEY_SESSION);
    return s && s.session_token && s.email ? s : null;
  }
  function saveSession() { store.set(KEY_SESSION, session); }

  // Server says the session is no longer valid (401): wipe and go back to the email screen
  function expireSession() {
    wipeStorage();
    session = null; history = []; srvBld.data = null;
    showLogin(S.sessionExpired);
  }

  function logout() {
    wipeStorage();
    session = null; history = []; srvBld.data = null;
    showLogin(S.loggedOut);
  }

  /* ===================================================================
     5. Login: step 1 (email) and step 2 (6-digit code)
     =================================================================== */
  let pendingEmail = '';
  let cooldownTimer = null;

  function showLogin(notice) {
    if (typeof cal !== 'undefined') { cal.data = null; closePanel(); }   // forget guest data on sign-out
    if (typeof gst !== 'undefined') { gst.data = null; setup.links = null; closeGuests(); $('guestDialog').open && $('guestDialog').close(); }
    el.portalView.hidden = true; el.loginView.hidden = false;
    setText(el.loginNotice, notice);
    goToStep(1);
  }

  function goToStep(n) {
    stopCooldown();
    show(el.emailForm, n === 1); show(el.otpForm, n === 2);
    setText(el.emailError, ''); setText(el.otpError, '');
    el.otpBoxes.classList.remove('otp--error');
    if (n === 1) {
      el.emailSubmit.disabled = false;
      if (pendingEmail) el.emailInput.value = pendingEmail;
      el.emailInput.focus({ preventScroll: true });
    } else {
      el.otpEmail.textContent = pendingEmail;
      clearOtp();
      otpInputs[0].focus({ preventScroll: true });
    }
  }

  function validEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }

  // Asks n8n to email a code. Returns true if the code step should be shown.
  async function requestCode(email, errorNode) {
    try {
      const { status, data } = await api(CONFIG.N8N_AUTH_REQUEST_URL, { body: { email, lang } });
      if (status === 403 || (data && data.allowed === false)) { setText(errorNode, S.emailNotAllowed); return false; }
      if (status === 429) { setText(errorNode, S.emailTooMany); return false; }
      if (status < 200 || status >= 300) { setText(errorNode, S.errServer.replace('{status}', status)); return false; }
      return true;
    } catch (err) { setText(errorNode, err.message); return false; }
  }

  async function onEmailSubmit(e) {
    e.preventDefault();
    const email = el.emailInput.value.trim().toLowerCase();
    if (!validEmail(email)) { setText(el.emailError, S.emailInvalid); return; }
    el.emailSubmit.disabled = true;
    setText(el.emailError, '');
    const ok = await requestCode(email, el.emailError);
    el.emailSubmit.disabled = false;
    if (!ok) return;
    pendingEmail = email;
    setText(el.loginNotice, '');
    goToStep(2);
    startCooldown();
  }

  /* ----- cooldown for "Reenviar código" ----- */
  function startCooldown() {
    stopCooldown();
    let left = CONFIG.OTP_COOLDOWN_SECONDS;
    el.resendBtn.disabled = true;
    const tick = () => {
      if (left <= 0) { stopCooldown(); el.resendBtn.disabled = false; el.resendBtn.textContent = S.resend; return; }
      el.resendBtn.textContent = S.resendIn.replace('{s}', left--);
    };
    tick();
    cooldownTimer = setInterval(tick, 1000);
  }
  function stopCooldown() { clearInterval(cooldownTimer); cooldownTimer = null; el.resendBtn.textContent = S.resend; }

  async function onResend() {
    if (el.resendBtn.disabled) return;
    el.resendBtn.disabled = true;
    setText(el.otpError, '');
    const ok = await requestCode(pendingEmail, el.otpError);
    if (ok) { toast(S.resent); clearOtp(); otpInputs[0].focus(); startCooldown(); }
    else el.resendBtn.disabled = false;
  }

  /* ----- the six boxes ----- */
  const otpValue = () => otpInputs.map((i) => i.value).join('');
  function clearOtp() { otpInputs.forEach((i) => { i.value = ''; }); el.otpBoxes.classList.remove('otp--error'); }

  function fillFrom(index, digits) {
    digits.split('').slice(0, 6 - index).forEach((d, k) => { otpInputs[index + k].value = d; });
    const next = Math.min(index + digits.length, 5);
    otpInputs[next].focus();
    if (otpValue().length === 6) submitOtp();
  }

  function bindOtp() {
    otpInputs.forEach((box, i) => {
      box.addEventListener('input', () => {
        const digits = box.value.replace(/\D/g, '');
        box.value = '';
        if (!digits) return;
        // One digit typed, or a whole code pasted / auto-filled by the phone
        fillFrom(i, digits);
      });
      box.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !box.value && i > 0) { otpInputs[i - 1].value = ''; otpInputs[i - 1].focus(); e.preventDefault(); }
        else if (e.key === 'ArrowLeft' && i > 0) { otpInputs[i - 1].focus(); e.preventDefault(); }
        else if (e.key === 'ArrowRight' && i < 5) { otpInputs[i + 1].focus(); e.preventDefault(); }
      });
      box.addEventListener('paste', (e) => {
        const text = (e.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '');
        if (!text) return;
        e.preventDefault();
        fillFrom(i, text);
      });
      box.addEventListener('focus', () => box.select());
    });
  }

  let verifying = false;
  async function submitOtp() {
    if (verifying) return;
    const otp = otpValue();
    if (otp.length !== 6) { setText(el.otpError, S.otpIncomplete); return; }
    verifying = true; el.otpSubmit.disabled = true; setText(el.otpError, '');
    try {
      const { status, data } = await api(CONFIG.N8N_AUTH_VERIFY_URL, { body: { email: pendingEmail, otp } });
      if (status === 200 && data && typeof data.session_token === 'string' && data.session_token) {
        wipeStorage();   // start clean: nothing from a previous user stays on this device
        session = {
          session_token: data.session_token, email: pendingEmail,
          user_name: data.user_name || '', client_name: data.client_name || '',
          bot_title: data.bot_title || '', welcome_message: data.welcome_message || '',
          quick_prompts: Array.isArray(data.quick_prompts) ? data.quick_prompts.filter((q) => typeof q === 'string') : []
        };
        saveSession();
        pendingEmail = '';
        showPortal();
        return;
      }
      if (status === 429) setText(el.otpError, S.otpLocked);
      else if (status >= 500) setText(el.otpError, S.errServer.replace('{status}', status));
      else setText(el.otpError, S.otpWrong);
      clearOtp(); el.otpBoxes.classList.add('otp--error'); otpInputs[0].focus();
    } catch (err) {
      setText(el.otpError, err.message);
    } finally { verifying = false; el.otpSubmit.disabled = false; }
  }

  /* ===================================================================
     6. Workspace (config) loading
     =================================================================== */
  function applyWorkspace() {
    el.botTitle.textContent = CONFIG.BRAND_NAME;   // header shows just "Vestal" (the top buttons leave no room for a longer name)
    el.clientName.textContent = session.client_name || '';
    updateWorkspaceItem();
    renderChips();
    if (!history.length) renderAll();   // refresh the welcome text
  }

  // Quietly asks n8n for the latest workspace details. This is also the "is my session still valid?" check.
  async function refreshConfig() {
    if (!CONFIG.N8N_CONFIG_URL || !session) return;
    try {
      const { status, data } = await api(CONFIG.N8N_CONFIG_URL, { method: 'GET', token: session.session_token });
      if (status === 401) { expireSession(); return; }
      if (status !== 200 || !data) return;
      ['user_name', 'client_name', 'bot_title', 'welcome_message'].forEach((k) => { if (typeof data[k] === 'string') session[k] = data[k]; });
      if (Array.isArray(data.quick_prompts)) session.quick_prompts = data.quick_prompts.filter((q) => typeof q === 'string');
      session.owner = data.owner === true;   // decided by n8n, never by this file
      saveSession(); applyWorkspace();
    } catch { /* offline: keep showing the saved workspace */ }
  }

  /* ===================================================================
     7. Chat history (per email)
     =================================================================== */
  function loadHistory() { history = (session && store.get(KEY_HISTORY(session.email))) || []; }
  // Guest ID data never stays on the phone (Alex, 7 Dec): saved cards keep only booking number, first name, dates and status.
  // n8n can mark a whole card with sensitive: true (e.g. a Mossos card); then only its title and booking number are saved.
  const SENSITIVE_KEY = /(dni|nie|passport|pasaporte|document|documento|id_?num|nacional|birth|nacimiento|address|direcci|domicilio|postal|phone|telefono|tel[eé]fono|email|correo|marital|civil|surname|apellido|firma|signature)/i;
  function safeCard(c) {
    if (!c || typeof c !== 'object') return c;
    const data = {}; const hidden = [];
    if (c.data && typeof c.data === 'object') for (const k of Object.keys(c.data)) { if (!SENSITIVE_KEY.test(k)) data[k] = c.data[k]; else if (c.data[k] != null && String(c.data[k]).length > 2) hidden.push(String(c.data[k])); }
    if (c.sensitive === true) return { id: c.id, title: c.title, badge: c.badge, meta: '', actions: [], data: { booking: data.booking || data.numero_reserva || data.reserva || '' } };
    // also blank those values where they appear in the visible text (e.g. "tel +33..." or "Pasaporte: X123")
    const mask = (t) => { let s = String(t == null ? '' : t); for (const v of hidden) s = s.split(v).join('•••'); return s.replace(/(pasaporte|passport|dni|nie)\s*:?\s*[A-Z0-9-]{5,}/gi, '$1: •••'); };
    // full guest name -> first name only on the phone
    let title = c.title;
    const full = data.huesped || data.nombre || data.guest;
    if (full && typeof full === 'string' && full.trim().indexOf(' ') > 0) {
      const firstName = full.trim().split(/\s+/)[0];
      if (title === full) title = firstName;
      hidden.push(full.trim());
      if (data.huesped) data.huesped = firstName; if (data.nombre) data.nombre = firstName; if (data.guest) data.guest = firstName;
    }
    return Object.assign({}, c, { data, title: mask(title), meta: mask(c.meta), summary: mask(c.summary) });
  }
  // Chat text is saved too: blank phone numbers (+34 6..., +33 6...) and ID numbers before it goes to the phone's storage
  const safeText = (t) => String(t == null ? '' : t)
    .replace(/\+\d[\d\s().-]{7,}\d/g, '•••')
    .replace(/(pasaporte|passport|dni|nie|documento)\s*:?\s*[A-Z0-9-]{5,}/gi, '$1: •••');
  function saveHistory() {
    if (!session) return;
    if (history.length > CONFIG.MAX_HISTORY) history = history.slice(-CONFIG.MAX_HISTORY);
    store.set(KEY_HISTORY(session.email), history.map((m) => (m.keepCards && Array.isArray(m.cards) ? { id: m.id, role: m.role, text: safeText(m.text), ts: m.ts, keepCards: true, cards: m.cards.map(safeCard) } : { id: m.id, role: m.role, text: safeText(m.text), ts: m.ts })));   // cards survive a reload, but safeCard() strips guest ID data first
  }

  /* ===================================================================
     8. Markdown: escape first, then format (prevents XSS)
     Supports: **bold**, *italic*, `code`, ``` code blocks ```, bullet and
     numbered lists, # headings, [links](https://...) and bare https:// links.
     =================================================================== */
  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function renderMarkdown(raw) {
    const stash = [];
    const hold = (html) => '\u0001' + (stash.push(html) - 1) + '\u0001';
    const release = (s) => s.replace(/\u0001(\d+)\u0001/g, (_, i) => stash[+i]);

    // 1) Escape ALL html up front. Everything below only adds our own safe tags.
    let text = escapeHtml(String(raw).replace(/\r\n?/g, '\n').replace(/[\u0001]/g, ''));

    // 2) Fenced code blocks
    text = text.replace(/```[^\n]*\n?([\s\S]*?)```/g, (_, code) =>
      '\n' + hold('<pre><code>' + code.replace(/\n$/, '') + '</code></pre>') + '\n');

    const safeUrl = (u) => /^(https?:\/\/|mailto:)/i.test(u.replace(/&amp;/g, '&'));
    const link = (label, href) =>
      hold('<a href="' + href + '" target="_blank" rel="noopener noreferrer">' + label + '</a>');

    const inline = (s) => {
      s = s.replace(/`([^`\n]+)`/g, (_, c) => hold('<code>' + c + '</code>'));
      s = s.replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (m, label, href) => safeUrl(href) ? link(label, href) : m);
      s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+[^\s<).,;:!?])/g, (_, pre, u) => pre + link(u, u));
      s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
      s = s.replace(/(^|[^*\w])\*([^*\s][^*\n]*?)\*(?!\w)/g, '$1<em>$2</em>');
      return s;
    };

    // 3) Blocks
    const lines = text.split('\n');
    const out = [];
    let para = [];
    let list = null; // {type, items}
    const flushPara = () => { if (para.length) { out.push('<p>' + para.join('<br>') + '</p>'); para = []; } };
    const flushList = () => {
      if (list) { out.push('<' + list.type + '>' + list.items.map((i) => '<li>' + i + '</li>').join('') + '</' + list.type + '>'); list = null; }
    };

    for (const line of lines) {
      let m;
      if (!line.trim()) { flushPara(); flushList(); continue; }
      if (/^\u0001\d+\u0001$/.test(line.trim())) { flushPara(); flushList(); out.push(line.trim()); continue; }
      if ((m = line.match(/^\s*[-*•]\s+(.*)$/))) {
        flushPara();
        if (!list || list.type !== 'ul') { flushList(); list = { type: 'ul', items: [] }; }
        list.items.push(inline(m[1])); continue;
      }
      if ((m = line.match(/^\s*\d+[.)]\s+(.*)$/))) {
        flushPara();
        if (!list || list.type !== 'ol') { flushList(); list = { type: 'ol', items: [] }; }
        list.items.push(inline(m[1])); continue;
      }
      if ((m = line.match(/^#{1,6}\s+(.*)$/))) { flushPara(); flushList(); out.push('<h3>' + inline(m[1]) + '</h3>'); continue; }
      flushList();
      para.push(inline(line));
    }
    flushPara(); flushList();
    return release(out.join(''));
  }

  /* ===================================================================
     9. Rendering the chat
     =================================================================== */
  function scrollToBottom() { el.chat.scrollTop = el.chat.scrollHeight; }

  function messageNode(m) {
    const wrap = document.createElement('div');
    wrap.className = 'msg msg--' + m.role;
    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    if (m.role === 'assistant') bubble.innerHTML = renderMarkdown(m.text);
    else bubble.textContent = m.text;
    if (m.thumb && /^data:image\/jpeg;base64,/.test(m.thumb)) { const im = document.createElement('img'); im.className = 'bubble__thumb'; im.alt = ''; im.src = m.thumb; bubble.prepend(im); }
    const time = document.createElement('time');
    time.className = 'msg__time';
    time.dateTime = m.ts;
    time.textContent = formatTime(m.ts);
    wrap.append(bubble);
    if (m.role === 'assistant' && Array.isArray(m.cards) && m.cards.length) wrap.append(cardsNode(m.cards));
    wrap.append(time);
    return wrap;
  }

  /* Cards: small blocks with a title, a line of context, a summary, an optional link and optional action buttons.
     All text goes in with textContent (never HTML). Links must be https. */
  function cardsNode(cards) {
    const list = document.createElement('div');
    list.className = 'cards';
    cards.slice(0, 15).forEach((c) => {
      const card = document.createElement('article');
      card.className = 'card';
      const title = document.createElement('h3');
      title.className = 'card__title'; title.textContent = String(c.title || '');
      card.append(title);
      if (c.badge) { const b = document.createElement('span'); b.className = 'card__badge'; b.textContent = String(c.badge); title.append(b); }
      if (c.meta) { const m = document.createElement('p'); m.className = 'card__meta'; m.textContent = String(c.meta); card.append(m); }
      if (c.summary) { const s = document.createElement('p'); s.className = 'card__text'; s.textContent = String(c.summary); card.append(s); }
      const row = document.createElement('div');
      row.className = 'card__actions';
      if (typeof c.link === 'string' && /^https:\/\//i.test(c.link)) {
        const a = document.createElement('a');
        a.className = 'card__link'; a.href = c.link; a.target = '_blank'; a.rel = 'noopener'; a.textContent = String(c.linkLabel || 'Gmail');
        row.append(a);
      }
      (Array.isArray(c.actions) ? c.actions : []).slice(0, 4).forEach((act) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'btn btn--small'; b.textContent = String(act.label || act.id);
        b.addEventListener('click', () => cardAction(c, act, card, b));
        row.append(b);
      });
      if (row.childNodes.length) card.append(row);
      list.append(card);
    });
    return list;
  }

  // Dictation: tap to record, tap again to stop. The audio goes to n8n and the text lands in `target` (a box the user can edit). No chat bubbles, nothing saved.
  let rec = null, recChunks = [], recTimer = null;
  async function toggleMic(btn, target) {
    if (rec) { clearTimeout(recTimer); rec.stop(); return; }
    if (busy || !session) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = window.MediaRecorder && MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : 'audio/webm';
      rec = new MediaRecorder(stream, { mimeType: mime }); recChunks = [];
      rec.ondataavailable = (ev) => { if (ev.data && ev.data.size) recChunks.push(ev.data); };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        btn.classList.remove('is-rec'); rec = null;
        const blob = new Blob(recChunks, { type: mime });
        if (blob.size < 1000 || blob.size > 3000000) { toast(S.micFail); return; }
        const data = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.readAsDataURL(blob); });
        transcribe({ mime, data }, btn, target);
      };
      rec.start(); btn.classList.add('is-rec');
      recTimer = setTimeout(() => { if (rec) rec.stop(); }, 60000);
    } catch (err) { rec = null; toast(S.micFail); }
  }

  async function transcribe(audio, btn, target) {
    const ph = target.placeholder;
    btn.disabled = true; btn.classList.add('is-busy'); target.placeholder = S.transcribing;
    try {
      const { status, data } = await api(CONFIG.N8N_CHAT_URL, {
        token: session.session_token,
        body: { channel: 'pwa', workspace: currentWorkspace(), audio, timestamp: new Date().toISOString() }
      });
      if (status === 401) { expireSession(); return; }
      if (status < 200 || status >= 300 || !data) throw new PortalError(S.errServer.replace('{status}', status));
      if (typeof data.transcript === 'string' && data.transcript) {
        target.value = (target.value ? target.value + ' ' : '') + data.transcript.slice(0, 1000);
        if (target === el.input) autoGrow();
        target.focus();
      } else toast(S.micNone);
    } catch (err) { toast(err instanceof PortalError ? err.message : S.errNetwork); }
    finally { btn.disabled = false; btn.classList.remove('is-busy'); target.placeholder = ph; }
  }

  // Keeps the saved copy of a demo card in step with what is on screen (after a correction or a button step).
  function replaceStored(oldCard, newCard) {
    for (const m of history) { if (m.keepCards && Array.isArray(m.cards)) { const i = m.cards.indexOf(oldCard); if (i >= 0) { m.cards[i] = newCard; saveHistory(); return; } } }
  }

  // The correction box lives inside the card: type or dictate the fix, Aplicar sends it with the card's data.
  async function applyFix(c, cardEl, text, formEl) {
    if (!text.trim() || busy) return;
    setBusy(true); formEl.querySelectorAll('button,textarea').forEach((x) => { x.disabled = true; });
    try {
      const { status, data } = await api(CONFIG.N8N_CHAT_URL, {
        token: session.session_token,
        body: { channel: 'pwa', workspace: currentWorkspace(), correction: { data: c.data, text: String(text).slice(0, 600) }, timestamp: new Date().toISOString() }
      });
      if (status === 401) { expireSession(); return; }
      if (status < 200 || status >= 300 || !data || typeof data.reply !== 'string') throw new PortalError(S.errServer.replace('{status}', status));
      if (data.card && typeof data.card === 'object') { const next = cardsNode([data.card]).firstChild; if (next && cardEl.isConnected) { replaceStored(c, data.card); cardEl.replaceWith(next); toast(data.reply); return; } }
      toast(data.reply);
      formEl.querySelectorAll('button,textarea').forEach((x) => { x.disabled = false; });
    } catch (err) {
      formEl.querySelectorAll('button,textarea').forEach((x) => { x.disabled = false; });
      toast(err instanceof PortalError ? err.message : S.errNetwork);
    } finally { setBusy(false); }
  }

  function openFixForm(c, cardEl) {
    if (cardEl.querySelector('.card__fix')) return;
    const actions = cardEl.querySelector('.card__actions'); if (actions) actions.hidden = true;
    const f = document.createElement('div'); f.className = 'card__fix';
    const ta = document.createElement('textarea'); ta.rows = 2; ta.maxLength = 600; ta.placeholder = S.fixPlaceholder; ta.setAttribute('aria-label', S.fixHint);
    const row = document.createElement('div'); row.className = 'card__actions';
    const mic = document.createElement('button'); mic.type = 'button'; mic.className = 'btn btn--small'; mic.textContent = '\ud83c\udf99\ufe0f';
    mic.setAttribute('aria-label', S.fixMic); mic.addEventListener('click', () => toggleMic(mic, ta));
    const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'btn btn--small btn--primary'; ok.textContent = S.fixApply;
    ok.addEventListener('click', () => applyFix(c, cardEl, ta.value, f));
    const no = document.createElement('button'); no.type = 'button'; no.className = 'btn btn--small'; no.textContent = S.fixCancel;
    no.addEventListener('click', () => { f.remove(); if (actions) actions.hidden = false; });
    row.append(mic, ok, no); f.append(ta, row); cardEl.append(f); ta.focus();
  }

  async function cardAction(c, act, cardEl, btn) {
    if (!session || btn.disabled) return;
    if (act.id === 'corregir' && c.data) { openFixForm(c, cardEl); return; }
    if (demoMode) { toast(S.demoBlocked); return; }
    cardEl.querySelectorAll('button').forEach((x) => { x.disabled = true; });
    try {
      const { status, data } = await api(CONFIG.N8N_CHAT_URL, {
        token: session.session_token,
        body: { channel: 'pwa', workspace: currentWorkspace(), action: Object.assign({ item: String(c.id || ''), do: String(act.id || '') }, act.id === 'guardar' && c.data ? { data: Object.fromEntries(Object.entries(c.data).filter(([k]) => k !== 'pasaporte')) } : {}), timestamp: new Date().toISOString() }
      });
      if (status === 401) { expireSession(); return; }
      if (status < 200 || status >= 300 || !data || data.ok === false) throw new PortalError(S.errServer.replace('{status}', status));
      if (data.card && typeof data.card === 'object') {   // the server answered with the next step of the same card
        const next = cardsNode([data.card]).firstChild;
        if (next) { replaceStored(c, data.card); cardEl.replaceWith(next); return; }
      }
      replaceStored(c, { id: c.id, title: c.title, badge: c.badge, meta: typeof data.reply === 'string' ? data.reply : '\u2713', actions: [] });
      cardEl.classList.add('card--done');
      cardEl.querySelectorAll('.card__actions').forEach((x) => x.remove());
      const note = document.createElement('p'); note.className = 'card__meta';
      note.textContent = typeof data.reply === 'string' ? data.reply : '\u2713';
      cardEl.append(note);
    } catch (e) {
      cardEl.querySelectorAll('button').forEach((x) => { x.disabled = false; });
      toast(e instanceof PortalError ? e.message : S.errNetwork);
    }
  }

  function renderEmpty() {
    const box = document.createElement('div');
    box.className = 'empty';
    box.id = 'emptyState';
    const t = document.createElement('p');
    t.className = 'empty__title';
    t.textContent = (session && session.welcome_message) || S.defaultWelcome;   // plain text, never HTML
    box.append(t);
    return box;
  }

  function renderAll() {
    el.messages.textContent = '';
    if (!history.length) el.messages.append(renderEmpty());
    else history.forEach((m) => el.messages.append(messageNode(m)));
    scrollToBottom();
  }

  function appendMessage(m) {
    const empty = $('emptyState'); if (empty) empty.remove();
    el.messages.append(messageNode(m));
    scrollToBottom();
  }

  function renderChips() {
    el.chips.textContent = '';
    const prompts = (session && session.quick_prompts && session.quick_prompts.length) ? session.quick_prompts : CONFIG.DEFAULT_QUICK_PROMPTS;
    prompts.forEach((p) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.setAttribute('role', 'listitem');
      b.textContent = p;
      b.addEventListener('click', () => send(p));
      el.chips.append(b);
    });
  }

  /* ===================================================================
     10. Sending chat messages
     =================================================================== */
  // Test-only workspace switch, shown just for the owner login (the server enforces it too)
  // Single workspace: this app only serves Vestal (no switch, no demo toggle)
  const currentWorkspace = () => 'vestal';
  function updateWorkspaceItem() {
    const pb = $('photoBtn'); if (pb) pb.hidden = false;
    const mb = $('micBtn'); if (mb) mb.hidden = false;
    if (session) el.clientName.textContent = session.client_name || 'Vestal';
  }

  async function askN8n(message, image, audio) {
    const { status, data } = await api(CONFIG.N8N_CHAT_URL, {
      token: session.session_token,
      body: { channel: 'pwa', workspace: currentWorkspace(), message, image: image || undefined, audio: audio || undefined, timestamp: new Date().toISOString() }   // no client_id: n8n works it out from the token
    });
    if (status === 401) return { expired: true };
    if (status < 200 || status >= 300) throw new PortalError(S.errServer.replace('{status}', status));
    if (!data || typeof data.reply !== 'string' || !data.reply.trim()) throw new PortalError(S.errFormat);
    return { reply: data.reply, transcript: typeof data.transcript === 'string' ? data.transcript.slice(0, 1000) : '', cards: Array.isArray(data.cards) ? data.cards.slice(0, 15) : [] };
  }

  let busy = false;
  function setBusy(v) { busy = v; el.sendBtn.disabled = v; }

  function thinkingNode() {
    const wrap = document.createElement('div');
    wrap.className = 'msg msg--assistant';
    wrap.id = 'thinking';
    wrap.innerHTML = '<div class="bubble"><span class="thinking"><span class="thinking__dots"><i></i><i></i><i></i></span><span></span></span></div>';
    wrap.querySelector('.thinking > span:last-child').textContent = S.thinking;
    return wrap;
  }

  function errorNode(err, message) {
    const wrap = document.createElement('div');
    wrap.className = 'msg msg--assistant msg--error';
    wrap.id = 'errorBubble';
    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    const p = document.createElement('div');
    p.textContent = err.message;
    bubble.append(p);
    if (err.canRetry) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn btn--small'; b.textContent = S.retry;
      b.addEventListener('click', () => { wrap.remove(); deliver(message); });
      bubble.append(b);
    }
    wrap.append(bubble);
    return wrap;
  }

  // Sends one message to n8n and shows the result. Used for first try and for retries.
  async function deliver(message, image, audio) {
    setBusy(true);
    const t = thinkingNode();
    el.messages.append(t); scrollToBottom();
    try {
      const result = await askN8n(message, image, audio);
      t.remove();
      if (result.expired) { expireSession(); return; }
      const m = { id: uid(), role: 'assistant', text: result.reply, cards: result.cards, ts: new Date().toISOString(), keepCards: true };
      history.push(m); saveHistory(); appendMessage(m);
      if (result.transcript) {
        el.input.value = result.transcript; autoGrow(); el.input.focus();
        const um = history.slice().reverse().find((x) => x.role === 'user' && x.voice);   // the voice bubble now shows what was heard, not "voice note sent"
        if (um) { um.text = '\ud83c\udf99\ufe0f \u00ab' + result.transcript + '\u00bb'; delete um.voice; saveHistory(); const bs = el.messages.querySelectorAll('.msg--user .bubble'); const lb = bs[bs.length - 1]; if (lb) lb.textContent = um.text; }
      }
    } catch (err) {
      t.remove();
      el.messages.append(errorNode(err instanceof PortalError ? err : new PortalError(S.errNetwork), message));
      scrollToBottom();
    } finally { setBusy(false); }
  }

  function send(text) {
    text = (text || '').trim();
    if (!text || busy || !session) return;
    const prev = $('errorBubble'); if (prev) prev.remove();
    const m = { id: uid(), role: 'user', text, ts: new Date().toISOString() };
    history.push(m); saveHistory(); appendMessage(m);
    el.input.value = ''; autoGrow();
    deliver(text);
  }

  /* ===================================================================
     11. Web Push (VAPID)
     =================================================================== */
  const pushSupported = () =>
    'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window &&
    !!CONFIG.VAPID_PUBLIC_KEY && !!CONFIG.N8N_PUSH_REGISTER_URL;

  function urlBase64ToUint8Array(b64) {
    const pad = '='.repeat((4 - (b64.length % 4)) % 4);
    const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
  }

  async function registerSubscription(sub) {
    const j = sub.toJSON();
    const { status } = await api(CONFIG.N8N_PUSH_REGISTER_URL, {
      token: session.session_token,
      body: {
        channel: 'pwa',
        subscription: { endpoint: j.endpoint, keys: { p256dh: j.keys.p256dh, auth: j.keys.auth } },
        timestamp: new Date().toISOString()
      }
    });
    if (status === 401) { expireSession(); throw new PortalError(S.sessionExpired, false); }
    if (status < 200 || status >= 300) throw new PortalError(S.pushFail);
    store.set(KEY_PUSH(session.email), j.endpoint);
  }

  // The bell is shown only while this device is NOT yet registered
  function updatePushButton(registered) { el.pushBtn.hidden = registered; }

  async function enablePush() {
    try {
      if (Notification.permission === 'denied') { toast(S.pushDenied); return; }
      const perm = await Notification.requestPermission();   // must run straight from the tap
      if (perm !== 'granted') { toast(S.pushDenied); return; }
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(CONFIG.VAPID_PUBLIC_KEY) });
      await registerSubscription(sub);
      updatePushButton(true);
      toast(S.pushOn);
    } catch (e) { if (session) toast(S.pushFail); }
  }

  async function initPush() {
    if (!pushSupported()) { el.pushBtn.hidden = true; return; }
    el.pushBtn.hidden = false;
    el.pushBtn.onclick = enablePush;
    if (Notification.permission === 'granted') {
      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          if (store.get(KEY_PUSH(session.email)) !== sub.endpoint) await registerSubscription(sub);
          updatePushButton(true);
        }
      } catch { /* silent: the user can tap the bell */ }
    }
  }

  /* ===================================================================
     12. iOS install banner (iOS Safari, not yet installed)
     =================================================================== */
  function isIosSafariNotInstalled() {
    const ua = navigator.userAgent;
    const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const safari = !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua);   // other iOS browsers are excluded
    const standalone = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
    return ios && safari && !standalone;
  }

  function initIosBanner() {
    const until = store.get(KEY_IOS_DISMISSED);
    if (!isIosSafariNotInstalled() || (until && until > Date.now())) return;
    el.iosBanner.hidden = false;
    el.iosClose.addEventListener('click', () => {
      el.iosBanner.hidden = true;
      store.set(KEY_IOS_DISMISSED, Date.now() + 30 * 864e5);   // hide for 30 days
    });
  }

  /* ===================================================================
     12b. First-run walkthrough: home screen + calendar subscriptions
     The two secret links are fetched from n8n after sign-in and kept in memory only.
     =================================================================== */
  const setup = { step: 0, links: null, steps: [] };
  const isStandalone = () => window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
  const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isHttps = (u) => typeof u === 'string' && /^https:\/\/[^\s]+$/.test(u);

  async function loadCalendarLinks() {
    if (setup.links) return setup.links;
    try {
      const { status, data } = await api(CONFIG.N8N_CALENDAR_LINKS_URL, { token: session && session.session_token, body: {} });
      if (status === 401) { expireSession(); return null; }
      const l = data && data.links;
      if (status >= 200 && status < 300 && l && isHttps(l.domo) && isHttps(l.classic)) { setup.links = l; return l; }
    } catch { /* shown as a message below */ }
    return null;
  }

  function mk(tag, props, ...kids) {
    const n = document.createElement(tag);
    Object.entries(props || {}).forEach(([k, v]) => { if (k === 'text') n.textContent = v; else if (k === 'class') n.className = v; else n.setAttribute(k, v); });
    kids.forEach((k) => n.append(k));
    return n;
  }
  const olOf = (items) => mk('ol', {}, ...items.map((x) => mk('li', { text: x })));

  function stepHome() {
    const body = mk('div', { class: 'setup__body' });
    if (isStandalone()) {
      body.append(mk('p', { text: 'Ya la tienes en tu pantalla de inicio. ¡Perfecto!' }));
    } else if (isIos()) {
      body.append(olOf(['Abre esta página en Safari.', 'Pulsa el botón Compartir (el cuadrado con la flecha hacia arriba).', 'Elige «Añadir a pantalla de inicio» y pulsa Añadir.', 'Abre Vestal Hoy desde su icono nuevo.']));
      body.append(mk('p', { class: 'setup__tip', text: 'Así se abre a pantalla completa y puedes recibir avisos en el iPhone.' }));
    } else {
      body.append(olOf(['Abre el menú del navegador (los tres puntos ⋮).', 'Elige «Instalar aplicación» o «Añadir a pantalla de inicio».', 'Abre Vestal Hoy desde su icono nuevo.']));
    }
    return { title: 'Ponla en tu pantalla de inicio', body };
  }

  function stepCalendars() {
    const body = mk('div', { class: 'setup__body' });
    body.append(mk('p', { text: 'Verás las reservas en el calendario de tu móvil y se actualizan solas cuando cambia el Excel. Son de solo lectura.' }));
    const holder = mk('div', { class: 'setup__cals' });
    body.append(holder);
    loadCalendarLinks().then((links) => {
      if (!links) { holder.append(mk('p', { class: 'setup__warn', text: 'No he podido cargar los enlaces. Comprueba la conexión y vuelve a abrir esta ayuda desde Ajustes.' })); return; }
      [['Domo', links.domo, '#006565'], ['Classic', links.classic, '#CC5500']].forEach(([name, url, colour]) => {
        const dot = mk('span', { class: 'setup__dot' }); dot.style.background = colour;
        const add = mk('a', { class: 'btn btn--primary', href: url.replace(/^https:/, 'webcal:'), text: 'Añadir al calendario' });
        const copy = mk('button', { class: 'btn', type: 'button', text: 'Copiar enlace' });
        copy.addEventListener('click', async () => {
          try { await navigator.clipboard.writeText(url); toast('Enlace de ' + name + ' copiado'); } catch { toast('No he podido copiar el enlace'); }
        });
        holder.append(mk('div', { class: 'setup__cal' }, mk('strong', {}, dot, mk('span', { text: 'Vestal ' + name })), mk('div', { class: 'setup__btns' }, add, copy)));
      });
      holder.append(mk('p', { class: 'setup__tip', text: 'iPhone: pulsa «Añadir al calendario» y luego «Suscribirse». Google Calendar: copia el enlace, ábrelo en calendar.google.com desde un ordenador, en «Otros calendarios» elige «Desde URL» y pégalo; después aparece también en el móvil.' }));
      holder.append(mk('p', { class: 'setup__warn', text: 'No compartas estos enlaces: cualquiera que los tenga puede ver las reservas.' }));
    });
    return { title: 'Suscríbete a los dos calendarios', body };
  }

  function renderSetup() {
    const s = setup.steps[setup.step];
    const view = s();
    $('setupStep').textContent = 'Paso ' + (setup.step + 1) + ' de ' + setup.steps.length;
    $('setupTitle').textContent = view.title;
    $('setupBody').replaceChildren(view.body);
    $('setupBack').hidden = setup.step === 0;
    $('setupNext').textContent = setup.step === setup.steps.length - 1 ? 'Listo' : 'Siguiente';
    $('setupSkip').hidden = setup.step === setup.steps.length - 1;
  }

  function openSetup() {
    const dlg = $('setupDialog');
    if (!dlg.showModal || dlg.open) return;
    setup.steps = [stepHome, stepCalendars];
    setup.step = 0;
    renderSetup();
    dlg.showModal();
  }

  function bindSetup() {
    const dlg = $('setupDialog');
    const done = () => { store.set(KEY_SETUP_SEEN, true); if (dlg.open) dlg.close(); };
    $('setupNext').addEventListener('click', () => { if (setup.step >= setup.steps.length - 1) done(); else { setup.step += 1; renderSetup(); } });
    $('setupBack').addEventListener('click', () => { if (setup.step > 0) { setup.step -= 1; renderSetup(); } });
    $('setupSkip').addEventListener('click', done);
    dlg.addEventListener('cancel', () => store.set(KEY_SETUP_SEEN, true));   // Esc / back gesture counts as "seen"
    $('setupItem').addEventListener('click', openSetup);
    $('aboutItem').addEventListener('click', () => { const d = $('aboutDialog'); if (d.showModal) d.showModal(); });
  }

  /* ===================================================================
     12c. Guests view (Huéspedes): left recently, here now, arriving soon.
     Contact details stay in memory only. The window (days back / ahead) is set in n8n.
     =================================================================== */
  const gst = { data: null, back: 7, ahead: 14, loadedAt: 0 };
  const cleanPhone = (v) => String(v || '').replace(/[^+0-9]/g, '');

  async function loadGuests(force) {
    if (!force && gst.data && Date.now() - gst.loadedAt < 60000) return true;
    const body = $('guestsBody');
    if (!gst.data) body.replaceChildren(mk('p', { class: 'cal-empty', text: 'Cargando…' }));
    try {
      const bp = loadBuildings(force);
      const { status, data } = await api(CONFIG.N8N_GUESTS_URL, { token: session.session_token, body: {} });
      if (status === 401) { closeGuests(); expireSession(); return false; }
      if (status < 200 || status >= 300 || !data || !Array.isArray(data.guests)) throw new PortalError(S.errNetwork || 'Error');
      gst.data = data.guests.filter((g) => /^\d{4}-\d{2}-\d{2}$/.test(g.entrada) && /^\d{4}-\d{2}-\d{2}$/.test(g.salida));
      gst.back = Number(data.atras) || 7; gst.ahead = Number(data.adelante) || 14; gst.loadedAt = Date.now();
      await bp;
      return true;
    } catch (e) {
      if (!gst.data) body.replaceChildren(mk('p', { class: 'cal-empty', text: 'No he podido cargar los huéspedes. Comprueba la conexión y vuelve a intentarlo.' }));
      return !!gst.data;
    }
  }

  const gstDates = (g) => fmt(g.entrada, { weekday: 'short', day: 'numeric', month: 'short' }) + ' → ' + fmt(g.salida, { weekday: 'short', day: 'numeric', month: 'short' });
  const gstRoom = (g) => (g.edificio ? g.edificio + (g.habitacion !== '' ? ' ' + g.habitacion : '') : 'Habitación por confirmar');


  // ---- WhatsApp templates for guests: Sergio's own texts (11 Dec). Codes and WiFi live on the n8n server behind the login (never in this public repo); addresses are public ----
  const TPL_KEYS = [['checkin', '🔑 Check-in'], ['ubicacion', '📍 Ubicación y parking'], ['politica', '🌿 Sin limpieza ≤4 noches'], ['dni', '🪪 DNI'],
    ['bienvenida', '👋 Bienvenida'], ['calidad', '🙂 Primera noche'], ['mercadillo', '🚗 Mercadillo'], ['salida', '🧳 Check out']];
  const BLD_PUBLIC = {   // public info only (Google listing). Codes and WiFi are typed on the phone.
    Domo: { direccion: 'calle Castlà 10 de Cambrils', llegar: 'VESTAL SUITES DOMO\nCarrer Castlà, 10, 43850 Cambrils, Tarragona\n699 97 05 06\nhttps://g.co/kgs/UWJJNx7\n\nEste es el parking de zona blanca al lado de casa\nEscola Municipal de Música de Cambrils\nPasseig d\'Albert, 2B, 43850 Cambrils, Tarragona\nhttps://goo.gl/maps/aLDN5hVMYbQWu7pq5\n\nEl parking del otro lado de la riera. Por si no encontráis aparcamiento por la noche. Atravesando el puente de peatones estáis al lado de casa.\nParking Gratis\nPassatge Núm. 08, 13, 43850 Cambrils, Tarragona\nhttps://goo.gl/maps/pGK8LUqvjbutLoxF7' },
    Classic: { direccion: 'calle Forn 4 de Cambrils', llegar: 'VESTAL SUITES CLASSIC\ncalle Forn 4, Cambrils\n699 97 05 06\nhttps://maps.app.goo.gl/ARuxxQZ9WiGL3HTV6' }
  };
  const BLD_ROOMS = { Domo: ['0', '1', '2', '3', '4', '5', '6'], Classic: ['1', '2', '3'] };   // Classic box 0 = cleaners' storage (products, linen), saved as 'Cofre servicio'
  // Codes/WiFi come from the server after sign-in (n8n, session checked), kept in memory only. Old phone-only copy is a fallback.
  const srvBld = { data: null, loadedAt: 0 };
  const nonEmpty = (o) => { const r = {}; Object.entries(o || {}).forEach(([k, v]) => { if (k === 'cofres') return; if (typeof v === 'string' && v.trim()) r[k] = v; }); return r; };
  const bldData = (b) => {
    const loc = local.get('vestal-buildings')[b] || {}, srv = (srvBld.data && srvBld.data[b]) || {};
    const d = Object.assign({ direccion: '', puerta: '', wifi_red: '', wifi_clave: '', servicio: '', llegar: '' }, BLD_PUBLIC[b] || {}, nonEmpty(loc), nonEmpty(srv));
    d.cofres = Object.assign({}, nonEmpty(loc.cofres), nonEmpty(srv.cofres));
    return d;
  };
  async function loadBuildings(force) {
    if (!CONFIG.N8N_BUILDINGS_URL || !session) return;
    if (!force && srvBld.data && Date.now() - srvBld.loadedAt < 60000) return;
    try {
      const { status, data } = await api(CONFIG.N8N_BUILDINGS_URL, { token: session.session_token, body: {} });
      if (status >= 200 && status < 300 && data && data.buildings && typeof data.buildings === 'object') { srvBld.data = data.buildings; srvBld.loadedAt = Date.now(); }
    } catch (e) { /* offline: phone copy is used */ }
  }
  async function saveBuildings(all) {
    if (!CONFIG.N8N_BUILDINGS_URL || !session) return false;
    try {
      const { status, data } = await api(CONFIG.N8N_BUILDINGS_URL, { token: session.session_token, body: { action: 'save', buildings: all } });
      if (status >= 200 && status < 300 && data && data.saved) { srvBld.data = data.buildings; srvBld.loadedAt = Date.now(); return true; }
    } catch (e) { /* fall through */ }
    return false;
  }
  const TPL_DEFAULT = {
    es: {
      checkin: '¡Buenas tardes {nombre}!\n\nMi nombre es Sergio Llorente de *Vestal Suites {edificio} en {direccion}*. Os escribo para informaros del procedimiento de entrada para vuestro check in del próximo {entrada}.\n\nEl acceso al alojamiento se hace mediante código de apertura de la puerta:\n\n{codigo_puerta}\n\nVuestra suite la número {suite}. La llave la encontraréis en el cofre con ese mismo número que está en el vestíbulo. El código de apertura del cofre\n\n{codigo_cofre}\n\nLa habitación estará disponible desde las 12h.\n\nLa red WIFI es:\n\n{wifi_red}\n{wifi_clave}\n\nRecordad que Vestal Suites {edificio} es un alojamiento slow holidays, sólo para adultos, en el que NO están permitidas actividades que puedan molestar a los vecinos, fiestas, así como fumar en su interior.\n\nLos check out en nuestro alojamiento se realizan a las 11h.\n\nPodéis dejar las llaves en vuestro cofre del vestíbulo, en este caso el número {suite}, junto con la tasa turística (1,75€ por persona y noche) o bien pagarla por Bizum al 699970506.\n\nEnviadme un mensaje cuando os hayáis instalado.\n\nDentro de vuestra habitación encontrareis un código QR con recomendaciones de ocio.\n\n¡Buen viaje!',
      ubicacion: '{como_llegar}',
      politica: 'Os informamos que por política de bajo impacto ambiental, en estancias inferiores o iguales a cuatro noches, Vestal no prevé cambios de ropa de cama y toallas, así como servicio de limpieza de habitaciones.\nSin embargo, si deseáis activar alguno de estos servicios, sólo tenéis que preguntarnos y os facilitaremos las tarifas y horarios con mucho gusto.\nPara cualquier consulta estoy a vuestra disposición.\nSaludos',
      dni: 'Hola {nombre}. Para vuestra estancia del {entrada} al {salida}, la ley nos obliga a registrar el documento de identidad (DNI o pasaporte) de cada huésped adulto. ¿Nos lo podéis enviar antes de llegar? ¡Gracias!',
      bienvenida: 'Bienvenidos chicos\nNo olvidéis escanear el código QR de vuestra habitación para acceder a las recomendaciones de ocio y restauración que hemos preparado para vosotros.\nCualquier cosa que necesitéis estoy a vuestra disposición.\n¡Feliz estancia!',
      calidad: 'Buenos días,\n¿Cómo ha ido vuestra primera noche en Vestal?\nEspero que todo esté siendo de vuestro agrado y estéis disfrutando de la estancia.\nPara cualquier consulta estoy a vuestra disposición.\nSaludos',
      mercadillo: '¡Buenos días chicos!\nOs recuerdo que mañana miércoles se celebra el mercado ambulante de Cambrils. Así que si vinisteis en coche NO APARQUEIS el martes por la noche en el paseo Albert o avenida Millenari para evitar que la grúa se os lleve el coche.\nPodéis utilizar otras zonas de aparcamiento que rodean al barrio o el parking del otro lado de la riera que os envié.\nCualquier cosa me preguntáis.\n¡Un saludo!',
      salida: 'Buenos días,\nMañana a las 11h es vuestro check out.\nAnte todo gracias por elegir Vestal Suites para pasar estos días en Cambrils, ha sido un placer alojaros en casa.\nEspero que hayáis pasado una buena estancia y que todo haya sido de vuestro agrado. Si es así os pedimos que dediquéis un minuto a valorar vuestra estancia en booking.com. Nuestra media es de 9.5 así que os agradeceríamos una puntuación general de vuestra experiencia en ese rango, ¡ya por pedir 10 que nos ayudaría mucho, somos un alojamiento nuevo!\nPodéis dejar las llaves en vuestro cofre del vestíbulo junto a la tasa turística (1,75€ por persona y noche con un máximo de siete noches consecutivas) o bien pagarlo por Bizum al 699970506.\nPara cualquier consulta sigo estando a vuestra disposición.\n¡Saludos y hasta pronto!'
    },
    en: {
      checkin: 'Good afternoon {nombre}!\n\nMy name is Sergio Llorente from *Vestal Suites {edificio}, {direccion}*. I am writing to explain how to get in for your check-in on {entrada}.\n\nThe front door opens with this code:\n\n{codigo_puerta}\n\nYour suite is number {suite}. You will find the key in the key box with the same number in the entrance hall. The key box code is\n\n{codigo_cofre}\n\nThe room will be ready from 12:00.\n\nThe WIFI network is:\n\n{wifi_red}\n{wifi_clave}\n\nPlease remember that Vestal Suites {edificio} is a slow-holidays, adults-only place: activities that could disturb the neighbours, parties and smoking inside are NOT allowed.\n\nCheck-out is at 11:00.\n\nYou can leave the keys in your key box in the hall, number {suite} in your case, together with the tourist tax (1.75€ per person per night), or pay it by Bizum to 699970506.\n\nPlease send me a message once you have settled in.\n\nInside your room you will find a QR code with tips on things to do.\n\nHave a good trip!',
      ubicacion: '{como_llegar}',
      politica: 'Please note that, as part of our low environmental impact policy, for stays of four nights or fewer Vestal does not include changes of bed linen and towels or room cleaning.\nHowever, if you would like any of these services, just ask us and we will gladly give you the prices and times.\nIf you have any questions, I am at your disposal.\nBest regards',
      dni: 'Hi {nombre}. For your stay from {entrada} to {salida}, Spanish law requires us to register the ID document (ID card or passport) of each adult guest. Could you send it to us before you arrive? Thank you!',
      bienvenida: 'Welcome!\nDon\'t forget to scan the QR code in your room to see the leisure and restaurant tips we have prepared for you.\nIf you need anything, I am at your disposal.\nEnjoy your stay!',
      calidad: 'Good morning,\nHow was your first night at Vestal?\nI hope everything is to your liking and that you\'re enjoying your stay.\nPlease do let me know if you have any queries.\nBest regards',
      mercadillo: 'Good morning!\nJust a reminder that tomorrow, Wednesday, is the Cambrils street market. So if you came by car, please do NOT park on Tuesday night on Passeig d\'Albert or Avinguda Millenari, or the tow truck may take your car.\nYou can use the other parking areas around the neighbourhood or the car park on the other side of the riverbed that I sent you.\nAny questions, just ask.\nBest regards!',
      salida: 'Good morning,\nTomorrow at 11:00 is your check-out.\nFirst of all, thank you for choosing Vestal Suites for your days in Cambrils; it has been a pleasure to have you.\nI hope you have had a good stay and that everything was to your liking. If so, we would be grateful if you could take a minute to rate your stay on booking.com. Our average is 9.5, so we would appreciate an overall score in that range, and a 10 would help us a lot: we are a new place!\nYou can leave the keys in your key box in the hall together with the tourist tax (1.75€ per person per night, up to seven consecutive nights), or pay it by Bizum to 699970506.\nIf you have any questions, I am still at your disposal.\nBest regards and see you soon!'
    },
    fr: {
      checkin: 'Bonjour {nombre} !\n\nJe m\'appelle Sergio Llorente, de *Vestal Suites {edificio}, {direccion}*. Je vous écris pour vous expliquer comment entrer pour votre arrivée du {entrada}.\n\nLa porte d\'entrée s\'ouvre avec ce code :\n\n{codigo_puerta}\n\nVotre suite est la numéro {suite}. Vous trouverez la clé dans le coffre portant ce même numéro, dans le hall. Le code du coffre est\n\n{codigo_cofre}\n\nLa chambre sera disponible à partir de 12h.\n\nLe réseau WIFI est :\n\n{wifi_red}\n{wifi_clave}\n\nN\'oubliez pas que Vestal Suites {edificio} est un logement « slow holidays », réservé aux adultes : les activités pouvant déranger les voisins, les fêtes et fumer à l\'intérieur ne sont PAS autorisés.\n\nLe départ se fait à 11h.\n\nVous pouvez laisser les clés dans votre coffre du hall, le numéro {suite}, avec la taxe de séjour (1,75€ par personne et par nuit), ou la payer par Bizum au 699970506.\n\nEnvoyez-moi un message une fois installés.\n\nDans votre chambre, vous trouverez un QR code avec nos recommandations de loisirs.\n\nBon voyage !',
      ubicacion: '{como_llegar}',
      politica: 'Dans le cadre de notre politique de faible impact environnemental, pour les séjours de quatre nuits ou moins, Vestal ne prévoit pas de changement de draps et de serviettes ni de ménage des chambres.\nSi vous souhaitez l\'un de ces services, il suffit de nous le demander et nous vous donnerons volontiers les tarifs et horaires.\nJe reste à votre disposition pour toute question.\nCordialement',
      dni: 'Bonjour {nombre}. Pour votre séjour du {entrada} au {salida}, la loi espagnole nous oblige à enregistrer la pièce d’identité (carte d’identité ou passeport) de chaque voyageur adulte. Pourriez-vous nous l’envoyer avant votre arrivée ? Merci !',
      bienvenida: 'Bienvenue !\nN\'oubliez pas de scanner le QR code de votre chambre pour découvrir les recommandations de loisirs et de restaurants que nous avons préparées pour vous.\nJe reste à votre disposition pour tout ce dont vous avez besoin.\nBon séjour !',
      calidad: 'Bonjour,\nComment s\'est passée votre première nuit chez Vestal ?\nJ\'espère que tout vous plaît et que vous profitez de votre séjour.\nJe reste à votre disposition pour toute question.\nCordialement',
      mercadillo: 'Bonjour !\nPetit rappel : demain mercredi, c\'est le marché de Cambrils. Si vous êtes venus en voiture, NE vous garez PAS mardi soir sur le Passeig d\'Albert ni sur l\'Avinguda Millenari, sinon la fourrière risque d\'emporter votre voiture.\nVous pouvez utiliser les autres zones de stationnement du quartier ou le parking de l\'autre côté de la rivière que je vous ai envoyé.\nN\'hésitez pas si vous avez des questions.\nBonne journée !',
      salida: 'Bonjour,\nDemain à 11h, c\'est votre départ.\nTout d\'abord, merci d\'avoir choisi Vestal Suites pour votre séjour à Cambrils, ce fut un plaisir de vous accueillir.\nJ\'espère que tout vous a plu. Si c\'est le cas, nous vous serions reconnaissants de prendre une minute pour évaluer votre séjour sur booking.com. Notre moyenne est de 9,5 : une note dans cette fourchette, et pourquoi pas un 10, nous aiderait beaucoup, nous sommes un nouveau logement !\nVous pouvez laisser les clés dans votre coffre du hall avec la taxe de séjour (1,75€ par personne et par nuit, sept nuits consécutives maximum), ou la payer par Bizum au 699970506.\nJe reste à votre disposition pour toute question.\nÀ bientôt !'
    }
  };
  const tplLang = (g) => { const l = String(g.idioma || '').toLowerCase(); return l.startsWith('es') ? 'es' : l.startsWith('fr') ? 'fr' : l ? 'en' : 'es'; };
  const tplText = (key, lang) => { const own = local.get('vestal-templates'); return (own[lang] && own[lang][key]) || TPL_DEFAULT[lang][key]; };
  const LOCALE = { es: 'es-ES', en: 'en-GB', fr: 'fr-FR' };
  const MISSING = '[FALTA ';
  const nightsOf = (g) => Math.round((dateOf(g.salida) - dateOf(g.entrada)) / 864e5);
  function fillTpl(key, g) {
    const lang = tplLang(g);
    const d = (iso) => dateOf(iso).toLocaleDateString(LOCALE[lang], { weekday: 'long', day: 'numeric', month: 'long' });
    const first = String(g.nombre || '').trim().split(/\s+/)[0] || '';
    const b = bldData(g.edificio), room = String(g.habitacion ?? '');
    const need = (v, what) => (v ? v : MISSING + what + ']');
    const map = {
      nombre: first, entrada: d(g.entrada), salida: d(g.salida), suite: need(room, 'SUITE'), edificio: need(g.edificio, 'EDIFICIO'),
      personas: String(g.personas || ''), noches: String(nightsOf(g)), direccion: need(b.direccion, 'DIRECCIÓN'),
      codigo_puerta: need(b.puerta, 'CÓDIGO PUERTA'), codigo_cofre: need(b.cofres[room], 'CÓDIGO COFRE ' + room),
      wifi_red: need(b.wifi_red, 'RED WIFI'), wifi_clave: need(b.wifi_clave, 'CLAVE WIFI'), como_llegar: need(b.llegar, 'CÓMO LLEGAR')
    };
    return tplText(key, lang).replace(/\{(\w+)\}/g, (m, k) => (k in map ? map[k] : m));
  }
  const guestKey = (g) => (g.nombre || '') + '|' + g.entrada;
  const sentMarks = () => local.get('vestal-wa-sent');                    // { guestKey: { checkin: '2026-12-11', … } }
  function markSent(g, key) { const m = sentMarks(); (m[guestKey(g)] = m[guestKey(g)] || {})[key] = todayIso(); local.set('vestal-wa-sent', m); }
  const wasSent = (g, key) => !!(sentMarks()[guestKey(g)] || {})[key];
  // Which messages are due for a guest today (reminders at the top of Huéspedes)
  function dueMessages(g) {
    const t = todayIso(), out = [], add = (k) => { if (!wasSent(g, k)) out.push(k); };
    const soon = g.entrada > t && g.entrada <= addDays(t, 2);
    if (soon) { add('checkin'); add('ubicacion'); if (nightsOf(g) <= 4) add('politica'); }
    if (g.entrada > t && g.entrada <= addDays(t, 3)) add('dni');
    if (g.entrada === t) add('bienvenida');
    if (g.entrada === addDays(t, -1) && g.salida > t) add('calidad');
    if (dateOf(t).getDay() === 2 && g.entrada <= t && g.salida > t) add('mercadillo');   // Tuesday, staying tonight
    if (g.salida === addDays(t, 1)) add('salida');
    return out;
  }
  async function sendTpl(g, key) {
    if (demoMode) { toast(S.demoBlocked); return; }
    const text = fillTpl(key, g);
    if (text.includes(MISSING)) { const m = text.slice(text.indexOf(MISSING) + 1, text.indexOf(']', text.indexOf(MISSING))); toast('Falta un dato: ' + m.replace('FALTA ', '').toLowerCase() + '. Añádelo en "🔐 Datos de cada edificio".'); return; }
    const tel = cleanPhone(g.telefono).replace(/^\+/, '');
    markSent(g, key);
    if (tel) { window.open('https://wa.me/' + (/^[6789]\d{8}$/.test(tel) ? '34' + tel : tel) + '?text=' + encodeURIComponent(text), '_blank', 'noopener'); }
    else { try { await navigator.clipboard.writeText(text); toast('Sin teléfono guardado: texto copiado. Pégalo en el chat de Booking.'); } catch { window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener'); } }
    renderGuests();
  }
  // Paste Sergio's own "CÓDIGOS" WhatsApp message and fill the codes in one go
  function parseCodes(txt) {
    const out = {}; let bld = null, section = null, pendingRoom = null;
    String(txt).split(/\r?\n/).map((l) => l.trim()).filter(Boolean).forEach((l) => {
      const up = l.toUpperCase();
      if (/DOMO/.test(up)) { bld = 'Domo'; section = null; return; }
      if (/CLASSIC/.test(up)) { bld = 'Classic'; section = null; return; }
      if (!bld) return;
      const o = (out[bld] = out[bld] || { cofres: {} });
      if (/^PUERTA/.test(up)) { section = 'puerta'; return; }
      if (/SERVICIO/.test(up)) { section = 'servicio'; return; }
      if (/^SUITES?/.test(up)) { section = 'suites'; pendingRoom = null; return; }
      if (section === 'puerta' || section === 'servicio') { o[section] = l; section = null; return; }
      if (section === 'suites') { if (pendingRoom === null && /^\d{1,2}$/.test(l)) pendingRoom = l; else if (pendingRoom !== null) { if (bld === 'Classic' && pendingRoom === '0') o.servicio = l; else o.cofres[pendingRoom] = l; pendingRoom = null; } }
    });
    return out;
  }
  function buildingsForm() {
    const box = mk('details', { class: 'cleaners bld-edit' }, mk('summary', { text: '🔐 Datos de cada edificio (códigos, WiFi, dirección)' }));
    if (demoMode) { box.append(mk('p', { class: 'cleaners__hint', text: 'Oculto en modo demo.' })); return box; }
    box.append(mk('p', { class: 'cleaners__hint', text: 'Se guardan en el servidor de Vestal y solo los ve quien ha iniciado sesión en la app. Cámbialos aquí cuando cambien los códigos de temporada y aparecen en todos los móviles.' }));
    const paste = mk('textarea', { rows: '3', placeholder: 'Atajo: pega aquí tu mensaje de "CÓDIGOS BOX DOMO" / "VESTAL CLASSIC" y pulsa Rellenar', 'aria-label': 'Pegar códigos' });
    const fill = mk('button', { class: 'btn btn--small', type: 'button', text: 'Rellenar códigos' });
    box.append(paste, mk('div', { class: 'card__actions' }, fill));
    const fields = [];
    const field = (b, k, label, type, val, multi) => {
      const inp = mk(multi ? 'textarea' : 'input', Object.assign({ 'data-b': b, 'data-k': k, 'aria-label': b + ' ' + label, autocomplete: 'off' }, multi ? { rows: '4' } : { type: type || 'text' }));
      inp.value = val || ''; fields.push(inp);
      return mk('label', { class: 'cleaners__row' + (multi ? ' bld-edit__multi' : '') }, mk('span', { text: label }), inp);
    };
    ['Domo', 'Classic'].forEach((b) => {
      const d = bldData(b);
      const sec = mk('fieldset', { class: 'bld-edit__b' }, mk('legend', { text: 'Vestal ' + b }),
        field(b, 'direccion', 'Dirección', 'text', d.direccion), field(b, 'puerta', 'Puerta', 'text', d.puerta),
        field(b, 'servicio', 'Cofre servicio', 'text', d.servicio), field(b, 'wifi_red', 'Red WiFi', 'text', d.wifi_red), field(b, 'wifi_clave', 'Clave WiFi', 'text', d.wifi_clave));
      const grid = mk('div', { class: 'bld-edit__grid' });
      BLD_ROOMS[b].forEach((r) => grid.append(field(b, 'cofre:' + r, 'Suite ' + r, 'text', d.cofres[r])));
      sec.append(mk('p', { class: 'cleaners__hint', text: 'Código del cofre de cada suite' }), grid, field(b, 'llegar', 'Ubicación y parking', 'text', d.llegar, true));
      box.append(sec);
    });
    const save = async () => {
      const all = {};
      fields.forEach((inp) => { const b = inp.dataset.b, k = inp.dataset.k, v = inp.value.trim(); const o = (all[b] = all[b] || { cofres: {} });
        if (k.startsWith('cofre:')) o.cofres[k.slice(6)] = v; else o[k] = v; });
      if (await saveBuildings(all)) { local.set('vestal-buildings', {}); return true; }
      local.set('vestal-buildings', all); return false;   // no connection: keep a copy on this phone until it works
    };
    const saveBtn = mk('button', { class: 'btn btn--small btn--primary', type: 'button', text: 'Guardar datos' });
    saveBtn.addEventListener('click', async () => { saveBtn.disabled = true; const ok = await save(); saveBtn.disabled = false;
      toast(ok ? 'Datos guardados para todos los móviles' : 'Sin conexión: guardado solo en este móvil. Vuelve a pulsar Guardar más tarde.'); });
    fill.addEventListener('click', async () => {
      const p = parseCodes(paste.value); let n = 0;
      fields.forEach((inp) => { const v = p[inp.dataset.b]; if (!v) return; const k = inp.dataset.k;
        const nv = k.startsWith('cofre:') ? v.cofres[k.slice(6)] : v[k]; if (nv) { inp.value = nv; n++; } });
      if (!n) { toast('No he encontrado códigos en ese texto'); return; }
      fill.disabled = true; const ok = await save(); fill.disabled = false; paste.value = '';
      toast(n + ' códigos rellenados' + (ok ? ' y guardados para todos los móviles' : '. Sin conexión: guardados solo en este móvil'));
    });
    box.append(mk('div', { class: 'card__actions' }, saveBtn));
    return box;
  }
  function templatesEditor() {
    const box = mk('details', { class: 'cleaners tpl-edit' }, mk('summary', { text: '✏️ Plantillas de WhatsApp' }));
    const selK = mk('select', { 'aria-label': 'Plantilla' }); TPL_KEYS.forEach(([k, l]) => selK.append(mk('option', { value: k, text: l })));
    const selL = mk('select', { 'aria-label': 'Idioma' }); [['es', 'Español'], ['en', 'English'], ['fr', 'Français']].forEach(([k, l]) => selL.append(mk('option', { value: k, text: l })));
    const ta = mk('textarea', { rows: '8', 'aria-label': 'Texto de la plantilla' });
    const load = () => { ta.value = tplText(selK.value, selL.value); };
    selK.addEventListener('change', load); selL.addEventListener('change', load); load();
    const save = mk('button', { class: 'btn btn--small btn--primary', type: 'button', text: 'Guardar' });
    save.addEventListener('click', () => { const own = local.get('vestal-templates'); (own[selL.value] = own[selL.value] || {})[selK.value] = ta.value.trim(); local.set('vestal-templates', own); toast('Plantilla guardada en este móvil'); });
    const reset = mk('button', { class: 'btn btn--small', type: 'button', text: 'Restablecer' });
    reset.addEventListener('click', () => { const own = local.get('vestal-templates'); if (own[selL.value]) delete own[selL.value][selK.value]; local.set('vestal-templates', own); load(); toast('Texto original restablecido'); });
    box.append(mk('p', { class: 'cleaners__hint', text: 'Huecos que se rellenan solos: {nombre}, {entrada}, {salida}, {suite}, {edificio}, {direccion}, {codigo_puerta}, {codigo_cofre}, {wifi_red}, {wifi_clave}, {como_llegar}, {personas}, {noches}. Se guardan solo en este móvil.' }), mk('div', { class: 'tpl-edit__sel' }, selK, selL), ta, mk('div', { class: 'card__actions' }, save, reset));
    return box;
  }

  function renderGuests() {
    $('gstBtn').setAttribute('aria-pressed', String(!$('guestsPanel').hidden));
    $('guestsNote').textContent = 'Salieron en los últimos ' + gst.back + ' días, están ahora y llegan en los próximos ' + gst.ahead + '.';
    const body = $('guestsBody');
    if (!gst.data) return;
    const groups = [
      ['aqui', 'Están ahora', (a, b) => a.salida.localeCompare(b.salida)],
      ['llega', 'Llegan', (a, b) => a.entrada.localeCompare(b.entrada)],
      ['salio', 'Salieron', (a, b) => b.salida.localeCompare(a.salida)]
    ];
    const nodes = [];
    const due = gst.data.map((g) => ({ g, keys: dueMessages(g) })).filter((x) => x.keys.length);
    if (due.length) {
      nodes.push(mk('div', { class: 'cal-group', text: 'Mensajes para hoy (' + due.reduce((n, x) => n + x.keys.length, 0) + ')' }));
      due.forEach(({ g, keys }) => keys.forEach((k) => {
        const lbl = TPL_KEYS.find((t) => t[0] === k)[1];
        const b = mk('button', { class: 'due-row', type: 'button' }, mk('span', { text: lbl }), mk('span', { class: 'due-row__who', text: (g.nombre || '').split(/\s+/)[0] + ' · ' + gstRoom(g) }), mk('span', { class: 'due-row__go', text: 'Enviar ›' }));
        b.addEventListener('click', () => sendTpl(g, k));
        nodes.push(b);
      }));
    }
    groups.forEach(([key, title, cmp]) => {
      const list = gst.data.filter((g) => g.estado === key).sort(cmp);
      nodes.push(mk('div', { class: 'cal-group', text: title + ' (' + list.length + ')' }));
      if (!list.length) nodes.push(mk('p', { class: 'cal-empty', text: 'Nadie.' }));
      list.forEach((g) => {
        const icons = (g.telefono ? '📞 ' : '') + (g.email ? '✉️' : '');
        const row = mk('button', { class: 'guest-row', type: 'button' },
          mk('span', { class: 'guest-row__name', text: g.nombre }),
          mk('span', { class: 'guest-row__room', text: gstRoom(g) }),
          mk('span', { class: 'guest-row__dates', text: gstDates(g) }),
          mk('span', { class: 'guest-row__icons', text: icons }));
        row.addEventListener('click', () => openGuest(g));
        nodes.push(row);
      });
    });
    nodes.push(buildingsForm(), templatesEditor());
    body.replaceChildren(...nodes);
  }

  function openGuest(g) {
    const dlg = $('guestDialog');
    $('guestName').textContent = g.nombre;
    $('guestMeta').textContent = gstRoom(g) + ' · ' + gstDates(g);
    const info = mk('div', { class: 'guest__info' });
    if (g.personas) info.append(mk('p', { text: 'Personas: ' + g.personas }));
    if (g.idioma) info.append(mk('p', { text: 'Idioma: ' + g.idioma }));
    if (g.telefono) info.append(mk('p', { text: 'Teléfono: ' + g.telefono }));
    if (g.email) info.append(mk('p', { text: 'Email: ' + g.email }));
    const acts = $('guestActions'); acts.replaceChildren();
    const tel = cleanPhone(g.telefono);
    if (tel) {
      acts.append(mk('a', { class: 'btn btn--primary', href: 'tel:' + tel, text: 'Llamar' }));
      acts.append(mk('a', { class: 'btn', href: 'sms:' + tel, text: 'Mensaje' }));
    }
    if (g.email) acts.append(mk('a', { class: 'btn', href: 'mailto:' + g.email, text: 'Email' }));
    const wa = mk('div', { class: 'wa-tpls' }, mk('p', { class: 'wa-tpls__h', text: 'WhatsApp (' + tplLang(g).toUpperCase() + ')' + (tel ? '' : ' · sin teléfono: se copia el texto') }));
    TPL_KEYS.forEach(([k, l]) => { const b = mk('button', { class: 'btn btn--small' + (wasSent(g, k) ? ' is-sent' : ''), type: 'button', text: l + (wasSent(g, k) ? ' ✓' : '') }); b.addEventListener('click', () => { sendTpl(g, k); dlg.close(); }); wa.append(b); });
    info.append(wa);
    if (!tel && !g.email) info.append(mk('p', { class: 'setup__warn', text: 'Todavía no hay contacto guardado. Sube una captura de esta reserva en el chat y pulsa Guardar.' }));
    $('guestInfo').replaceChildren(info);
    if (dlg.showModal) dlg.showModal();
  }

  function closeGuests() {
    const p = $('guestsPanel'); if (p) p.hidden = true;
    $('gstBtn').setAttribute('aria-pressed', 'false');
    if (!cal.mode) { $('chat').hidden = false; document.querySelector('.composer').hidden = false; }
  }

  async function openGuests() {
    const p = $('guestsPanel');
    if (!p.hidden) { closeGuests(); return; }
    closePanel();                       // calendar / cleaning view off
    p.hidden = false; $('chat').hidden = true; document.querySelector('.composer').hidden = true;
    renderGuests();
    if (await loadGuests(false)) renderGuests();
  }

  function bindGuests() {
    $('gstBtn').addEventListener('click', openGuests);
    $('guestsClose').addEventListener('click', closeGuests);
    $('guestClose').addEventListener('click', () => $('guestDialog').close());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !$('guestsPanel').hidden) loadGuests(true).then((ok) => { if (ok) renderGuests(); }); });
  }

  /* ===================================================================
     13. Portal view
     =================================================================== */
  function showPortal() {
    el.loginView.hidden = true; el.portalView.hidden = false;
    loadHistory(); applyWorkspace(); renderAll();
    initPush();
    if (!store.get(KEY_SETUP_SEEN)) openSetup();      // first time on this phone: walk through home screen + calendars
    else el.input.focus({ preventScroll: true });
    refreshConfig();     // update in the background; also checks the session is still valid
  }

  function autoGrow() {
    el.input.style.height = 'auto';
    el.input.style.height = Math.min(el.input.scrollHeight, 144) + 'px';
  }

  function updateLangButtons() {
    // Spanish only: hide every language switch.
    document.querySelectorAll('[data-lang-toggle]').forEach((b) => { b.hidden = true; });
    const li0 = $('langItem'); if (li0) li0.hidden = true;
    document.querySelectorAll('[data-lang-toggle]').forEach((b) => { b.textContent = lang === 'en' ? 'ES' : 'EN'; });
    const li = $('langItem'); if (li) li.textContent = lang === 'en' ? 'Español' : 'English';
  }
  function toggleLang() {
    lang = lang === 'en' ? 'es' : 'en';
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) {}
    loadStrings(); applyBranding(); applyStrings(); applyLegalLinks(); updateLangButtons(); updateWorkspaceItem();
    if (session) { el.botTitle.textContent = CONFIG.BRAND_NAME; renderAll(); }
  }

  function bindEvents() {
    el.emailForm.addEventListener('submit', onEmailSubmit);
    el.otpForm.addEventListener('submit', (e) => { e.preventDefault(); submitOtp(); });
    el.changeEmail.addEventListener('click', () => goToStep(1));
    el.resendBtn.addEventListener('click', onResend);
    bindOtp();

    el.composerForm.addEventListener('submit', (e) => { e.preventDefault(); send(el.input.value); });
    el.input.addEventListener('input', autoGrow);
    el.input.addEventListener('keydown', (e) => {
      // Desktop: Enter sends, Shift+Enter = new line. Phones: Enter = new line, use the send button.
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && window.matchMedia('(pointer: fine)').matches) {
        e.preventDefault(); send(el.input.value);
      }
    });

    el.clearBtn.addEventListener('click', () => confirmTap('clear', S.confirmClear, () => {
      history = []; saveHistory(); renderAll(); toast(S.cleared);
    }));
    el.logoutBtn.addEventListener('click', () => confirmTap('logout', S.confirmLogout, logout));
    el.infoBtn.addEventListener('click', () => { if (el.legalDialog.showModal) el.legalDialog.showModal(); });
    const menuBtn = $('menuBtn'), menuList = $('menuList');
    // The menu is a <dialog> shown in the browser's top layer, so the chat can never paint above it
    const closeMenu = () => { if (menuList.open) menuList.close(); };
    menuBtn.addEventListener('click', () => { if (menuList.open) closeMenu(); else menuList.showModal(); });
    menuList.addEventListener('click', closeMenu);   // any tap (an item or outside) closes it
    menuList.addEventListener('close', () => menuBtn.setAttribute('aria-expanded', 'false'));
    menuList.addEventListener('toggle', () => menuBtn.setAttribute('aria-expanded', String(menuList.open)));
    $('langItem').addEventListener('click', toggleLang);
    // The two round buttons live on every screen: switch to the chat first so the answer is visible
    const toChat = () => { if (el.panel && !el.panel.hidden) closePanel(); const gp = $('guestsPanel'); if (gp && !gp.hidden) closeGuests(); };
    $('photoBtn').addEventListener('click', () => { if (!busy) $('photoInput').click(); });
    $('fabPhoto').addEventListener('click', () => { if (busy) return; toChat(); $('photoInput').click(); });
    $('photoInput').addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0]; e.target.value = '';
      if (!f || busy || !session) return;
      try {
        const bmp = await createImageBitmap(f);
        const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
        const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
        cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
        const data = cv.toDataURL('image/jpeg', 0.85).split(',')[1];
        const tk = Math.min(1, 360 / Math.max(bmp.width, bmp.height));
        const tv = document.createElement('canvas'); tv.width = Math.round(bmp.width * tk); tv.height = Math.round(bmp.height * tk);
        tv.getContext('2d').drawImage(bmp, 0, 0, tv.width, tv.height);
        const m = { id: uid(), role: 'user', text: '\ud83d\udcf8 ' + S.photoSent, ts: new Date().toISOString(), thumb: tv.toDataURL('image/jpeg', 0.7) };   // thumbnail lives on screen only, never saved
        history.push(m); saveHistory(); appendMessage(m);
        deliver('captura', { mime: 'image/jpeg', data });
      } catch (err) { toast(S.photoFail); }
    });

    $('micBtn').addEventListener('click', () => toggleMic($('micBtn'), el.input));
    $('fabMic').addEventListener('click', () => { toChat(); toggleMic($('micBtn'), el.input); });   // recording state shows on the chat's mic

    // The top bar floats over the content: tell the layout how tall it is
    const topbarEl = document.querySelector('.topbar');
    const syncTopbar = () => document.documentElement.style.setProperty('--topbar-h', topbarEl.offsetHeight + 'px');
    if (window.ResizeObserver) new ResizeObserver(syncTopbar).observe(topbarEl);
    syncTopbar();

    // Demo mode: tap the "Vestal" title 3 times to switch it on/off; the banner's Salir button also turns it off
    let titleTaps = [];
    el.botTitle.addEventListener('click', () => {
      const now = Date.now(); titleTaps = titleTaps.filter((t) => now - t < 1200); titleTaps.push(now);
      if (titleTaps.length >= 3) { titleTaps = []; setDemo(!demoMode); }
    });
    document.getElementById('demoExit').addEventListener('click', () => setDemo(false));
    applyDemo();

    // Round buttons: only on the screens where the message box is hidden
    const composerEl = document.querySelector('.composer');
    const syncFabs = () => { document.body.classList.toggle('panel-open', composerEl.hidden); };   // the message box is hidden on the other screens
    new MutationObserver(syncFabs).observe(composerEl, { attributes: true, attributeFilter: ['hidden'] });
    syncFabs();

    // iOS Safari does not shrink the layout when the keyboard opens: follow the visible area instead.
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => {
        const vv = window.visualViewport;
        const keyboard = window.innerHeight - vv.height > 120;
        el.app.style.height = keyboard ? vv.height + 'px' : '';
        document.body.classList.toggle('kb-open', keyboard);   // hide the round buttons while typing
        if (keyboard) { window.scrollTo(0, 0); scrollToBottom(); }
      });
    }

    // Coming back to the app after a while: re-check the session
    document.addEventListener('visibilitychange', () => { if (!document.hidden && session) refreshConfig(); });
  }

  /* ===================================================================
     14. Start
     =================================================================== */
  function applyBranding() {
    const name = CONFIG.BRAND_NAME;
    document.title = S.pageTitle;
    document.querySelectorAll('[data-brand-name]').forEach((n) => { n.textContent = name; });
    document.querySelectorAll('[data-brand-mark]').forEach((n) => {
      if (CONFIG.BRAND_LOGO_URL) {
        const img = document.createElement('img');
        img.src = CONFIG.BRAND_LOGO_URL; img.alt = '';
        img.alt = 'pleko';
        const by = document.createElement('span'); by.className = 'brand__by'; by.textContent = 'by';
        n.textContent = ''; n.append(by, img);
        if (n.parentElement) { n.parentElement.classList.add('brand--logo'); n.parentElement.append(n); }   // shows: Vestal by [pleko logo]
      } else n.textContent = name.charAt(0).toLowerCase();
    });
  }

  function applyStrings() {
    document.querySelectorAll('[data-i18n]').forEach((n) => { if (S[n.dataset.i18n]) n.textContent = S[n.dataset.i18n]; });
    document.querySelectorAll('[data-i18n-aria]').forEach((n) => { if (S[n.dataset.i18nAria]) n.setAttribute('aria-label', S[n.dataset.i18nAria]); });
    document.querySelectorAll('[data-i18n-title]').forEach((n) => { if (S[n.dataset.i18nTitle]) n.title = S[n.dataset.i18nTitle]; });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((n) => { if (S[n.dataset.i18nPlaceholder]) n.placeholder = S[n.dataset.i18nPlaceholder]; });
  }

  function applyLegalLinks() {
    document.querySelectorAll('[data-legal]').forEach((a) => {
      a.href = a.dataset.legal === 'aviso' ? (lang === 'en' ? CONFIG.LEGAL_URL_EN : CONFIG.LEGAL_URL) : (lang === 'en' ? CONFIG.PRIVACY_URL_EN : CONFIG.PRIVACY_URL);
      a.target = '_blank'; a.rel = 'noopener';
    });
    $('legalLinkAviso').href = lang === 'en' ? CONFIG.LEGAL_URL_EN : CONFIG.LEGAL_URL;
    $('legalLinkPrivacy').href = lang === 'en' ? CONFIG.PRIVACY_URL_EN : CONFIG.PRIVACY_URL;
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    window.addEventListener('load', () => {
      // updateViaCache 'none': the phone always asks the server for a fresh sw.js
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
        .then((reg) => { swReg = reg; reg.update().catch(() => {}); })
        .catch(() => { /* needs https or localhost */ });
    });
  }

  /* ---------- Auto-update ----------
     On open and whenever the app comes back to the front, read version.json
     (never from cache). If its build is newer than APP_BUILD, reload to
     ?v=<build> so iOS cannot serve the old index.html. Never reloads while
     someone is typing, recording, or waiting for an answer: it waits until idle. */
  let swReg = null, pendingBuild = 0, idleTimer = null;
  function isIdle() {
    if (busy) return false;
    if (rec && rec.state === 'recording') return false;
    if (document.querySelector('.is-busy')) return false;
    const fields = document.querySelectorAll('input:not([type=file]):not([type=hidden]), textarea');
    for (const f of fields) { if (String(f.value || '').trim()) return false; }
    return true;
  }
  function reloadToBuild(build) {
    // Loop guard: try each new build at most once per 2 minutes
    try {
      const k = PREFIX + 'updateTried', last = JSON.parse(sessionStorage.getItem(k) || '{}');
      if (last.b === build && Date.now() - last.t < 120000) return;
      sessionStorage.setItem(k, JSON.stringify({ b: build, t: Date.now() }));
    } catch (e) {}
    const url = new URL(window.location.href);
    url.searchParams.set('v', String(build));
    window.location.replace(url.pathname + url.search + url.hash);
  }
  function applyUpdateWhenIdle() {
    clearTimeout(idleTimer);
    if (!pendingBuild) return;
    if (document.visibilityState === 'visible' && isIdle()) { reloadToBuild(pendingBuild); return; }
    idleTimer = setTimeout(applyUpdateWhenIdle, 3000);   // try again in 3 s
  }
  async function checkForUpdate() {
    if (swReg) swReg.update().catch(() => {});
    try {
      const res = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const build = Number(data && data.build) || 0;
      if (build > APP_BUILD) { pendingBuild = build; applyUpdateWhenIdle(); }
    } catch (e) { /* offline: try again next time */ }
  }
  function initAutoUpdate() {
    const v = document.querySelector('.menu__ver'); if (v) v.textContent = 'v' + APP_BUILD;
    // Clean ?v= out of the address bar after an update reload (keeps the address tidy)
    const url = new URL(window.location.href);
    if (url.searchParams.has('v')) { url.searchParams.delete('v'); window.history.replaceState(null, '', url.pathname + url.search + url.hash); }
    checkForUpdate();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkForUpdate(); });
    window.addEventListener('pageshow', (e) => { if (e.persisted) checkForUpdate(); });
  }

  /* ===================================================================
     Calendario / Limpieza
     Bookings come from n8n (session checked there). They live in memory
     only: nothing about guests is written to the phone's storage.
     =================================================================== */
  const cal = { mode: '', range: 'week', bld: '', cursor: null, data: null, test: false, loadedAt: 0 };
  const DAY = 86400000;
  const pad2 = (n) => String(n).padStart(2, '0');
  const isoOf = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  const dateOf = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
  const todayIso = () => isoOf(new Date());
  const addDays = (iso, n) => { const d = dateOf(iso); d.setDate(d.getDate() + n); return isoOf(d); };
  const fmt = (iso, opts) => { const t = dateOf(iso).toLocaleDateString('es-ES', opts).replace('.', ''); return t.charAt(0).toUpperCase() + t.slice(1); };
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const roomLabel = (b) => (b.edificio === 'Domo' ? 'Domo ' + b.habitacion : (b.habitacion || b.edificio));

  async function loadBookings(force) {
    if (!force && cal.data && Date.now() - cal.loadedAt < 60000) return true;
    const body = $('panelBody');
    if (!cal.data) body.innerHTML = '<p class="cal-empty">Cargando…</p>';
    try {
      const { status, data } = await api(CONFIG.N8N_CALENDAR_URL, { token: session.session_token, body: {} });
      if (status === 401) { closePanel(); expireSession(); return false; }
      if (status < 200 || status >= 300 || !data || !Array.isArray(data.bookings)) throw new PortalError(S.errNetwork || 'Error');
      cal.data = data.bookings.filter((b) => /^\d{4}-\d{2}-\d{2}$/.test(b.entrada) && /^\d{4}-\d{2}-\d{2}$/.test(b.salida));
      cal.test = !!data.test; cal.loadedAt = Date.now();
      return true;
    } catch (e) {
      if (!cal.data) body.innerHTML = '<p class="cal-empty">No he podido cargar las reservas. Comprueba la conexión y vuelve a intentarlo.</p>';
      return !!cal.data;
    }
  }

  function bookingsFiltered() { return (cal.data || []).filter((b) => !cal.bld || b.edificio === cal.bld); }

  // What happens on one day: arrivals, departures and who stays
  function dayInfo(iso) {
    const list = bookingsFiltered();
    const ins = list.filter((b) => b.entrada === iso);
    const outs = list.filter((b) => b.salida === iso);
    const stays = list.filter((b) => b.entrada < iso && b.salida > iso);
    return { ins, outs, stays };
  }

  function rowHtml(b, kind, extra) {
    const who = esc(b.huesped || '') + (b.pers ? ' · ' + b.pers + ' pers' : '');
    return '<div class="cal-row cal-row--' + kind + '"><span class="cal-row__room">' + esc(roomLabel(b)) + '</span><span class="cal-row__who">' + who + (extra || '') + '</span><span class="cal-row__id">' + esc(b.id) + '</span></div>';
  }

  function dayCardCalendar(iso, compact) {
    const { ins, outs, stays } = dayInfo(iso);
    const isToday = iso === todayIso();
    let h = '<div class="cal-day' + (isToday ? ' cal-day--today' : '') + '"><div class="cal-day__h"><span>' + esc(fmt(iso, { weekday: 'long', day: 'numeric', month: 'short' })) + (isToday ? ' · hoy' : '') + '</span><small>' + ins.length + ' In · ' + outs.length + ' Out</small></div>';
    if (!ins.length && !outs.length && (compact || !stays.length)) return h + '<p class="cal-empty">Sin entradas ni salidas.</p></div>';
    if (outs.length) h += '<div class="cal-group">Salidas</div>' + outs.map((b) => rowHtml(b, 'out')).join('');
    if (ins.length) h += '<div class="cal-group">Entradas</div>' + ins.map((b) => rowHtml(b, 'in')).join('');
    if (!compact && stays.length) h += '<div class="cal-group">Se quedan</div>' + stays.map((b) => rowHtml(b, 'stay')).join('');
    return h + '</div>';
  }

  // Device-only settings for cleaning (never sent to the server): cleaning company numbers per building and guest arrival times
  const local = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } }
  };
  const cleaners = () => local.get('vestal-cleaners');          // { Domo: '34600…', Classic: '34…' }
  const arrivals = () => local.get('vestal-arrivals');          // { bookingId: 'HH:MM' }
  const arrivalOf = (b) => (b && arrivals()[b.id]) || '';
  // Two cleaning companies (name, number, default building), who cleans each check-out, season and what was already sent
  const COMPANY_IDS = ['1', '2'];
  function companies() {
    const c = local.get('vestal-companies');
    if (!c['1'] && !c['2']) { const old = cleaners();   // move the old per-building numbers over once
      c['1'] = { name: '', tel: old.Domo || '', bld: 'Domo' }; c['2'] = { name: '', tel: old.Classic && old.Classic !== old.Domo ? old.Classic : '', bld: 'Classic' }; }
    COMPANY_IDS.forEach((k) => { c[k] = Object.assign({ name: '', tel: '', bld: '' }, c[k] || {}); });
    return c;
  }
  const compName = (k) => companies()[k].name || 'Empresa ' + k;
  const compTel = (k) => { const n = String(companies()[k].tel || '').replace(/\D/g, ''); return /^[6789]\d{8}$/.test(n) ? '34' + n : n; };   // Spanish mobile without +34
  function companyOf(b) {
    const a = local.get('vestal-assign')[b.id]; if (a) return a;
    const c = companies(); return COMPANY_IDS.find((k) => c[k].bld === b.edificio) || '1';
  }
  const season = () => { try { return localStorage.getItem('vestal-season') === 'alta' ? 'alta' : 'baja'; } catch { return 'baja'; } };
  const seasonDays = () => (season() === 'alta' ? 7 : 2);
  const cleanSent = () => local.get('vestal-clean-sent');      // { bookingId: 'YYYY-MM-DD' }
  function markCleanSent(ids) { const m = cleanSent(); ids.forEach((id) => { m[id] = todayIso(); }); local.set('vestal-clean-sent', m); }
  // Rooms with a same-day arrival first, earliest arrival first (no time = after the timed ones), then by room
  function cleanOrder(outs, ins) {
    const nextIn = (b) => ins.find((i) => i.edificio === b.edificio && i.habitacion === b.habitacion);
    const key = (b) => { const n = nextIn(b); return n ? (arrivalOf(n) || '99:99') : 'zz'; };
    return { nextIn, sorted: outs.slice().sort((a, b) => key(a).localeCompare(key(b)) || a.edificio.localeCompare(b.edificio) || String(a.habitacion).localeCompare(String(b.habitacion))) };
  }

  // WhatsApp message for the cleaning company: rooms only (no guest names)
  function cleaningLines(iso, comp) {
    let { ins, outs } = dayInfo(iso);
    if (comp) outs = outs.filter((b) => companyOf(b) === comp);
    if (!outs.length) return '';
    const { nextIn, sorted } = cleanOrder(outs, ins);
    const room = (b) => (b.edificio === 'Domo' ? 'Hab. ' + b.habitacion : (b.habitacion || b.edificio));
    let t = '*' + fmt(iso, { weekday: 'long', day: 'numeric', month: 'short' }) + '*\n';
    ['Domo', 'Classic'].forEach((bld) => {
      const g = sorted.filter((b) => b.edificio === bld);
      if (!g.length) return;
      t += '_' + bld + '_\n' + g.map((b) => { const n = nextIn(b); const at = arrivalOf(n); return '🔴 ' + room(b) + ': salida' + (n ? ' · 🟢 entra ' + (at ? 'a las ' + at : 'hoy') + (n.pers ? ' (' + n.pers + ' pers)' : '') + ' ⚠️ prioridad' : ''); }).join('\n') + '\n';
    });
    return t;
  }
  const jobsIn = (days, comp) => days.flatMap((d) => dayInfo(d).outs).filter((b) => !comp || companyOf(b) === comp);
  function cleaningText(days, comp) {
    const body = days.map((d) => cleaningLines(d, comp)).filter(Boolean).join('\n');
    return body ? '*Limpieza Vestal*\n\n' + body + '\nGracias 🙏' : '';
  }
  function cleaningLink(days, comp, phone) {
    const text = cleaningText(days, comp);
    return text ? 'https://wa.me/' + (phone || '') + '?text=' + encodeURIComponent(text) : '';
  }
  // Text + weekly picture together through the share sheet (a wa.me link cannot carry a picture). Text is also copied, in case WhatsApp drops the caption.
  async function shareTextAndImage(days, comp) {
    if (demoMode) { toast(S.demoBlocked); return; }
    const text = cleaningText(days, comp);
    markCleanSent(jobsIn(days, comp).map((b) => b.id));
    try { navigator.clipboard.writeText(text).catch(() => {}); } catch { /* ignore */ }
    const blob = await weekImage(days[0], comp);
    const file = new File([blob], 'limpieza-vestal-' + days[0] + '.png', { type: 'image/png' });
    setTimeout(renderPanel, 300);
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], text }); toast('Si el texto no aparece en WhatsApp, mantén pulsado y Pegar: ya está copiado.'); } catch { /* cancelled */ }
    } else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); toast('Imagen descargada y texto copiado'); }
  }
  // One pair of buttons per cleaning company that has jobs on these days: direct WhatsApp text, and text + picture via the share sheet
  function waBtn(days, label) {
    return COMPANY_IDS.map((k) => {
      const jobs = jobsIn(days, k); if (!jobs.length) return '';
      const u = cleaningLink(days, k, compTel(k)); const ids = esc(jobs.map((b) => b.id).join(','));
      return '<a class="wa-btn" href="' + esc(u) + '" target="_blank" rel="noopener" data-ids="' + ids + '">' + label + ' · ' + esc(compName(k)) + '</a>'
        + '<button type="button" class="wa-btn wa-btn--both" data-both="' + esc(days.join(',')) + '" data-comp="' + k + '">🖼️ Texto + cuadro · ' + esc(compName(k)) + '</button>';
    }).join('');
  }
  // Weekly picture for the cleaning company: rooms x 7 days, green = check-in, red = check-out, grey = occupied
  const mondayOf = (iso) => { const d = dateOf(iso); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return isoOf(d); };
  function roomsFor(bld) {
    const base = bld === 'Domo' ? ['0', '1', '2', '3', '4', '5', '6'] : ['1', '2', '3'];
    (cal.data || []).forEach((b) => { if (b.edificio === bld && !base.includes(String(b.habitacion))) base.push(String(b.habitacion)); });
    return base;
  }
  async function weekImage(start, comp) {
    const days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(start, i));
    const blds = cal.bld ? [cal.bld] : ['Domo', 'Classic'];
    const rows = []; blds.forEach((bl) => { rows.push({ head: bl }); roomsFor(bl).forEach((r) => rows.push({ bld: bl, room: r })); });
    const S2 = 2, W = 760, labelW = 120, colW = (W - labelW - 20) / 7, rowH = 46, top = 130;
    const H = top + rows.length * rowH + 70;
    const cv = document.createElement('canvas'); cv.width = W * S2; cv.height = H * S2;
    const g = cv.getContext('2d'); g.scale(S2, S2);
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1B1C1C'; g.font = '700 26px -apple-system, Segoe UI, Roboto, sans-serif';
    g.fillText('Limpieza Vestal' + (comp ? ' · ' + compName(comp) : ''), 20, 42);
    g.font = '500 18px -apple-system, Segoe UI, Roboto, sans-serif'; g.fillStyle = '#5C6767';
    g.fillText(fmt(days[0], { day: 'numeric', month: 'short' }) + ' – ' + fmt(days[6], { day: 'numeric', month: 'short', year: 'numeric' }), 20, 70);
    const dn = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
    g.textAlign = 'center';
    days.forEach((d, i) => { const x = labelW + i * colW + colW / 2; g.fillStyle = '#1B1C1C'; g.font = '700 15px -apple-system, sans-serif'; g.fillText(dn[(dateOf(d).getDay() + 6) % 7], x, top - 22); g.font = '500 14px -apple-system, sans-serif'; g.fillStyle = '#5C6767'; g.fillText(String(dateOf(d).getDate()), x, top - 5); });
    const list = cal.data || [];
    rows.forEach((r, ri) => {
      const y = top + ri * rowH;
      if (r.head) { g.textAlign = 'left'; g.fillStyle = '#006565'; g.font = '800 16px -apple-system, sans-serif'; g.fillText(r.head.toUpperCase(), 20, y + 30); g.textAlign = 'center'; return; }
      g.textAlign = 'left'; g.fillStyle = '#1B1C1C'; g.font = '600 16px -apple-system, sans-serif';
      g.fillText((r.bld === 'Domo' ? 'Suite ' : 'Hab. ') + r.room, 20, y + 29); g.textAlign = 'center';
      days.forEach((d, i) => {
        const x = labelW + i * colW, bk = list.filter((b) => b.edificio === r.bld && String(b.habitacion) === r.room);
        const inn = bk.find((b) => b.entrada === d), out0 = bk.find((b) => b.salida === d), stay = bk.some((b) => b.entrada < d && b.salida > d);
        const out = out0 && (!comp || companyOf(out0) === comp) ? out0 : null;   // the other company's jobs stay grey
        const cx = x + 3, cy = y + 4, cw = colW - 6, ch = rowH - 8;
        g.fillStyle = '#F1F3F3'; g.fillRect(cx, cy, cw, ch);
        if (stay) { g.fillStyle = '#DDE3E3'; g.fillRect(cx, cy, cw, ch); }
        if (out && inn) { g.fillStyle = '#E5484D'; g.fillRect(cx, cy, cw / 2, ch); g.fillStyle = '#2FA84F'; g.fillRect(cx + cw / 2, cy, cw / 2, ch); }
        else if (out) { g.fillStyle = '#E5484D'; g.fillRect(cx, cy, cw, ch); }
        else if (inn) { g.fillStyle = '#2FA84F'; g.fillRect(cx, cy, cw, ch); }
        if (out || inn) { g.fillStyle = '#fff'; g.font = '700 12px -apple-system, sans-serif'; const at = inn ? arrivalOf(inn) : ''; g.fillText(out && inn ? 'OUT·IN' : out ? 'OUT' : 'IN', x + colW / 2, y + (at ? 22 : 28)); if (at) { g.font = '600 11px -apple-system, sans-serif'; g.fillText(at, x + colW / 2, y + 36); } }
      });
    });
    const ly = top + rows.length * rowH + 30; g.textAlign = 'left'; g.font = '500 14px -apple-system, sans-serif';
    [['#2FA84F', 'Entrada'], ['#E5484D', 'Salida (limpiar)'], ['#DDE3E3', 'Ocupada']].forEach(([c, t], i) => { const x = 20 + i * 200; g.fillStyle = c; g.fillRect(x, ly - 13, 18, 18); g.fillStyle = '#1B1C1C'; g.fillText(t, x + 26, ly + 1); });
    return new Promise((res) => cv.toBlob(res, 'image/png'));
  }
  async function shareWeekImage(start) {
    if (demoMode) { toast(S.demoBlocked); return; }
    const blob = await weekImage(start);
    const file = new File([blob], 'limpieza-vestal-' + start + '.png', { type: 'image/png' });
    try { localStorage.setItem('vestal-week-sent', mondayOf(start)); } catch { /* ignore */ }
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Limpieza Vestal' }); } catch { /* cancelled */ }
    } else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); }
    renderPanel();
  }

  function cleanersForm() {
    const c = companies();
    return '<details class="cleaners"><summary>⚙️ Empresas de limpieza</summary>'
      + '<p class="cleaners__hint">Se guardan solo en este móvil. "Por defecto" decide quién limpia cada edificio; en cada salida puedes cambiarlo tocando la empresa.</p>'
      + COMPANY_IDS.map((k) => '<fieldset class="bld-edit__b"><legend>Empresa ' + k + '</legend>'
        + '<label class="cleaners__row"><span>Nombre</span><input type="text" data-comp="' + k + '" data-f="name" placeholder="Empresa ' + k + '" value="' + esc(c[k].name) + '"></label>'
        + '<label class="cleaners__row"><span>WhatsApp</span><input type="tel" inputmode="tel" data-comp="' + k + '" data-f="tel" placeholder="+34 600 000 000" value="' + esc(c[k].tel) + '"></label>'
        + '<label class="cleaners__row"><span>Por defecto</span><select data-comp="' + k + '" data-f="bld">' + [['', '—'], ['Domo', 'Domo'], ['Classic', 'Classic']].map(([v, t]) => '<option value="' + v + '"' + (c[k].bld === v ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></label></fieldset>').join('')
      + '</details>';
  }
  // Season switch + what still has to be sent to each company within the season's notice window
  function cleaningHead() {
    const s0 = season(), n = seasonDays(), t = todayIso(), days = []; for (let i = 0; i <= n; i++) days.push(addDays(t, i));
    let h = '<div class="season" role="group" aria-label="Temporada"><span>Temporada</span>'
      + '<button type="button" data-season="baja" aria-pressed="' + (s0 === 'baja') + '">Baja · 48 h</button>'
      + '<button type="button" data-season="alta" aria-pressed="' + (s0 === 'alta') + '">Alta · 1 semana</button></div>';
    const sent = cleanSent();
    const pend = COMPANY_IDS.map((k) => ({ k, jobs: jobsIn(days, k).filter((b) => !sent[b.id]) })).filter((x) => x.jobs.length);
    if (!pend.length) return h + '<p class="pending pending--ok">✅ Todo avisado hasta el ' + esc(fmt(days[n], { weekday: 'short', day: 'numeric', month: 'short' })) + '.</p>';
    h += '<div class="pending"><p class="pending__h">⏰ Pendiente de avisar (' + (n === 2 ? 'próximas 48 h' : 'próxima semana') + ')</p>';
    pend.forEach(({ k, jobs }) => {
      const d = [...new Set(jobs.map((b) => b.salida))].sort();
      h += '<p class="pending__c"><b>' + esc(compName(k)) + '</b>: ' + jobs.length + (jobs.length === 1 ? ' limpieza' : ' limpiezas') + '</p>'
        + '<div class="pending__btns"><a class="wa-btn btn btn--small btn--primary" href="' + esc(cleaningLink(d, k, compTel(k))) + '" target="_blank" rel="noopener" data-ids="' + esc(jobs.map((b) => b.id).join(',')) + '">📲 Avisar</a>'
        + '<button type="button" class="wa-btn wa-btn--both btn btn--small" data-both="' + esc(d.join(',')) + '" data-comp="' + k + '">🖼️ Texto + cuadro</button></div>';
    });
    return h + '</div>';
  }

  function dayCardCleaning(iso) {
    const { ins, outs } = dayInfo(iso);
    const isToday = iso === todayIso();
    let h = '<div class="cal-day' + (isToday ? ' cal-day--today' : '') + '"><div class="cal-day__h"><span>' + esc(fmt(iso, { weekday: 'long', day: 'numeric', month: 'short' })) + (isToday ? ' · hoy' : '') + '</span><small>' + outs.length + ' por limpiar</small></div>';
    if (!outs.length) return h + '<p class="cal-empty">Nada que limpiar.</p></div>';
    h += waBtn([iso], '📲 Este día');
    const { nextIn, sorted } = cleanOrder(outs, ins);
    ['Domo', 'Classic'].forEach((bld) => {
      const g = sorted.filter((b) => b.edificio === bld);
      if (!g.length) return;
      h += '<div class="cal-group">' + bld + '</div>' + g.map((b) => { const n = nextIn(b); const sentOn = cleanSent()[b.id]; return rowHtml(b, 'out', n ? '<span class="tag">Entra hoy</span>' : '')
        + '<div class="job"><button type="button" class="job__comp" data-assign="' + esc(b.id) + '" aria-label="Cambiar empresa de limpieza">🧹 ' + esc(compName(companyOf(b))) + ' ⇄</button>' + (sentOn ? '<span class="job__sent">✓ avisado</span>' : '<span class="job__todo">sin avisar</span>') + '</div>' + (n ? '<label class="arr">🕒 Llega <input type="time" class="arr-time" data-booking="' + esc(n.id) + '" value="' + esc(arrivalOf(n)) + '" aria-label="Hora de llegada"> <small>' + esc(n.pers ? n.pers + ' pers' : '') + '</small></label>' : ''); }).join('');
    });
    return h + '</div>';
  }

  function renderMonth() {
    const c = dateOf(cal.cursor); const first = new Date(c.getFullYear(), c.getMonth(), 1);
    const start = (first.getDay() + 6) % 7;     // Monday first
    const days = new Date(c.getFullYear(), c.getMonth() + 1, 0).getDate();
    let h = '<div class="month">' + ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => '<div class="month__dow">' + d + '</div>').join('');
    for (let i = 0; i < start; i++) h += '<div class="month__cell month__cell--out"></div>';
    for (let d = 1; d <= days; d++) {
      const iso = isoOf(new Date(c.getFullYear(), c.getMonth(), d));
      const { ins, outs, stays } = dayInfo(iso);
      const n = cal.mode === 'clean' ? 0 : ins.length;
      h += '<button type="button" class="month__cell' + (iso === todayIso() ? ' month__cell--today' : '') + ((ins.length + outs.length + stays.length) ? ' month__cell--busy' : '') + '" data-day="' + iso + '"><span>' + d + '</span>'
        + (n ? '<span class="month__n month__n--in">↘' + n + '</span>' : '')
        + (outs.length ? '<span class="month__n month__n--out">' + (cal.mode === 'clean' ? '🧹' : '↗') + outs.length + '</span>' : '') + '</button>';
    }
    return h + '</div>';
  }

  function renderPanel() {
    $('panelTitle').textContent = cal.mode === 'clean' ? 'Limpieza' : 'Calendario';
    $('calBtn').setAttribute('aria-pressed', String(cal.mode === 'cal'));
    $('cleanBtn').setAttribute('aria-pressed', String(cal.mode === 'clean'));
    document.querySelectorAll('#rangeSeg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.range === cal.range)));
    document.querySelectorAll('#bldSeg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.bld === cal.bld)));
    const note = $('panelNote');
    note.hidden = !cal.test;
    note.textContent = 'Modo prueba: solo reservas inventadas de la hoja de pruebas.';
    let label = '';
    if (cal.range === 'day') label = fmt(cal.cursor, { weekday: 'long', day: 'numeric', month: 'long' });
    else if (cal.range === 'week') label = fmt(cal.cursor, { day: 'numeric', month: 'short' }) + ' – ' + fmt(addDays(cal.cursor, 6), { day: 'numeric', month: 'short' });
    else label = fmt(cal.cursor, { month: 'long', year: 'numeric' });
    $('todayBtn').textContent = label;
    if (!cal.data) return;
    const card = cal.mode === 'clean' ? dayCardCleaning : (iso) => dayCardCalendar(iso, cal.range !== 'day');
    let h = cal.mode === 'clean' ? cleaningHead() : '';
    if (cal.range === 'day') h += card(cal.cursor);
    else if (cal.range === 'week') {
      if (cal.mode === 'clean') {
        const mon = mondayOf(todayIso()); let sent = ''; try { sent = localStorage.getItem('vestal-week-sent') || ''; } catch { /* ignore */ }
        if (new Date().getDay() === 1 && sent !== mon) h += '<p class="week-reminder">📅 Es lunes: envía el cuadro de la semana a la limpieza.</p>';
        h += waBtn([0, 1, 2, 3, 4, 5, 6].map((i) => addDays(cal.cursor, i)), '📲 Semana');
      }
      for (let i = 0; i < 7; i++) h += card(addDays(cal.cursor, i));
    }
    else h += renderMonth();
    if (cal.mode === 'clean' && cal.range !== 'month') h += cleanersForm();
    $('panelBody').innerHTML = h;
  }

  function startOfRange(iso) {
    if (cal.range === 'month') { const d = dateOf(iso); return isoOf(new Date(d.getFullYear(), d.getMonth(), 1)); }
    return iso;   // day and week start from the chosen day (week = next 7 days)
  }

  async function openPanel(mode) {
    if (cal.mode === mode && !el.panel.hidden) { closePanel(); return; }
    cal.mode = mode;
    { const gp = $('guestsPanel'); if (gp) { gp.hidden = true; $('gstBtn').setAttribute('aria-pressed', 'false'); } }
    if (!cal.cursor) cal.cursor = todayIso();
    cal.cursor = startOfRange(cal.cursor);
    el.panel.hidden = false; $('chat').hidden = true; document.querySelector('.composer').hidden = true;
    renderPanel();
    if (await loadBookings(false)) renderPanel();
  }

  function closePanel() {
    cal.mode = '';
    if (el.panel) el.panel.hidden = true;
    $('chat').hidden = false; document.querySelector('.composer').hidden = false;
    $('calBtn').setAttribute('aria-pressed', 'false'); $('cleanBtn').setAttribute('aria-pressed', 'false');
  }

  function bindPanel() {
    el.panel = $('panel');
    $('calBtn').addEventListener('click', () => openPanel('cal'));
    $('cleanBtn').addEventListener('click', () => openPanel('clean'));
    $('panelClose').addEventListener('click', closePanel);
    $('rangeSeg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; cal.range = b.dataset.range; cal.cursor = startOfRange(cal.range === 'month' ? cal.cursor : (cal.cursor < todayIso() && cal.range !== 'day' ? todayIso() : cal.cursor)); renderPanel(); });
    $('bldSeg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; cal.bld = b.dataset.bld; renderPanel(); });
    const step = (dir) => {
      if (cal.range === 'day') cal.cursor = addDays(cal.cursor, dir);
      else if (cal.range === 'week') cal.cursor = addDays(cal.cursor, 7 * dir);
      else { const d = dateOf(cal.cursor); cal.cursor = isoOf(new Date(d.getFullYear(), d.getMonth() + dir, 1)); }
      renderPanel();
    };
    $('prevBtn').addEventListener('click', () => step(-1));
    $('nextBtn').addEventListener('click', () => step(1));
    $('todayBtn').addEventListener('click', () => { cal.cursor = startOfRange(todayIso()); renderPanel(); });
    $('panelBody').addEventListener('change', (e) => {
      const t = e.target;
      if (t.matches('[data-comp][data-f]')) { const c = companies(); c[t.dataset.comp][t.dataset.f] = t.value.trim(); local.set('vestal-companies', c); toast('Guardado en este móvil'); renderPanel(); const d = document.querySelector('.cleaners'); if (d) d.open = true; }
      else if (t.matches('.arr-time')) { const a = arrivals(); if (t.value) a[t.dataset.booking] = t.value; else delete a[t.dataset.booking]; local.set('vestal-arrivals', a); renderPanel(); }
    });
    $('panelBody').addEventListener('click', (e) => { const wi = e.target.closest('[data-weekimg]'); if (wi) { e.preventDefault(); shareWeekImage(wi.dataset.weekimg); } const bo = e.target.closest('[data-both]'); if (bo) { e.preventDefault(); shareTextAndImage(bo.dataset.both.split(','), bo.dataset.comp); }
      const se = e.target.closest('[data-season]'); if (se) { try { localStorage.setItem('vestal-season', se.dataset.season); } catch { /* ignore */ } renderPanel(); }
      const as = e.target.closest('[data-assign]'); if (as) { const a = local.get('vestal-assign'), b = (cal.data || []).find((x) => x.id === as.dataset.assign); if (b) { a[b.id] = companyOf(b) === '1' ? '2' : '1'; local.set('vestal-assign', a); const m = cleanSent(); delete m[b.id]; local.set('vestal-clean-sent', m); renderPanel(); } }
      const wl = e.target.closest('a.wa-btn[data-ids]'); if (wl && !demoMode) { markCleanSent(wl.dataset.ids.split(',')); setTimeout(renderPanel, 300); } });
    $('panelBody').addEventListener('click', (e) => { const w = e.target.closest('a.wa-btn'); if (w && demoMode) { e.preventDefault(); toast(S.demoBlocked); } }, true);
    $('panelBody').addEventListener('click', (e) => { const c = e.target.closest('[data-day]'); if (!c) return; cal.range = 'day'; cal.cursor = c.dataset.day; renderPanel(); });
    // Refresh when the app comes back to the front with a panel open
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && cal.mode) loadBookings(true).then((ok) => { if (ok) renderPanel(); }); });
  }

  function init() {
    applyBranding(); applyStrings(); applyLegalLinks(); updateLangButtons(); bindEvents(); bindSetup(); bindGuests(); initIosBanner();
    document.querySelectorAll('[data-lang-toggle]').forEach((b) => b.addEventListener('click', toggleLang));
    // Old-style links with ?token=... are not used any more: strip anything sensitive from the address bar just in case
    if (/[?&](token|client_id|session_token)=/.test(window.location.search)) {
      window.history.replaceState(null, '', window.location.pathname + window.location.hash);
    }
    session = readSession();
    if (session) showPortal(); else showLogin();
    bindPanel();
    registerServiceWorker();
    initAutoUpdate();
  }

  init();
})();
