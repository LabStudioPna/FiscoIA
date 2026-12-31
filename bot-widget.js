/* ==========================================================================
   FISCOIA v2.5 — PWA INSTALLER + BOT IA 24/7 (SOPORTE, VENTAS Y URGENCIAS)
   Conecta con Workflow 10: POST /webhook/fiscoia-soporte-bot
   ========================================================================== */
(function () {
  if (window.__fiscoWidgetLoaded) return;
  window.__fiscoWidgetLoaded = true;

  const BOT_ENDPOINT = 'https://vps-6064485-x.dattaweb.com/webhook/fiscoia-soporte-bot';
  const WA_LINK = 'https://wa.me/5493435344597?text=Hola%2C%20necesito%20ayuda%20con%20FiscoIA';
  const isAgente = /agente-contador/i.test(window.location.pathname) || !!document.getElementById('chat-messages');
  const contexto = isAgente ? 'agente' : 'landing';

  // Remover viejo preTrialChatbot si existía en agente-contador.html
  function removeLegacyChatbot() {
    const old = document.getElementById('preTrialChatbot');
    if (old) old.remove();
  }
  removeLegacyChatbot();
  setTimeout(removeLegacyChatbot, 800);

  // =========================================================================
  // 1. PWA SERVICE WORKER + INSTALACION ANDROID / IPHONE / ESCRITORIO
  // =========================================================================
  let deferredPrompt = null;
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    document.querySelectorAll('[data-pwa-install]').forEach((el) => {
      el.style.display = 'inline-flex';
    });
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    document.querySelectorAll('[data-pwa-install]').forEach((el) => {
      el.style.display = 'none';
    });
  });

  function openInstallGuide() {
    let modal = document.getElementById('fia-pwa-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'fia-pwa-modal';
      modal.innerHTML = `
        <div class="fia-modal-backdrop"></div>
        <div class="fia-modal-card" role="dialog" aria-modal="true" aria-label="Instalar FiscoIA como App">
          <div class="fia-modal-head">
            <div>
              <span class="fia-modal-kicker">APP INSTALABLE · ANDROID &amp; IPHONE</span>
              <h3>Instalá FiscoIA en tu pantalla de inicio</h3>
            </div>
            <button type="button" class="fia-close-btn" id="fia-pwa-close" aria-label="Cerrar">✕</button>
          </div>
          <div class="fia-modal-body" id="fia-pwa-body"></div>
        </div>
      `;
      document.body.appendChild(modal);
      modal.querySelector('.fia-modal-backdrop').addEventListener('click', () => modal.classList.remove('open'));
      modal.querySelector('#fia-pwa-close').addEventListener('click', () => modal.classList.remove('open'));
    }

    const body = modal.querySelector('#fia-pwa-body');
    if (isStandalone) {
      body.innerHTML = `<p style="color:#34D399;font-weight:600">✓ Ya estás usando FiscoIA instalada como App.</p>`;
    } else if (isIOS) {
      body.innerHTML = `
        <p class="fia-modal-intro">En iPhone o iPad (Safari), instalala en 10 segundos sin usar App Store:</p>
        <ol class="fia-steps">
          <li><strong>1.</strong> Tocá el botón <strong>Compartir</strong> (cuadrado con flecha hacia arriba) abajo en Safari.</li>
          <li><strong>2.</strong> Deslizá hacia abajo y tocá <strong>"Agregar a inicio"</strong>.</li>
          <li><strong>3.</strong> Tocá <strong>"Agregar"</strong> arriba a la derecha. ¡Listo! Queda el ícono de FiscoIA en tu pantalla.</li>
        </ol>
      `;
    } else {
      body.innerHTML = `
        <p class="fia-modal-intro">En Android (Chrome) o PC (Chrome / Edge), instalala en 1 toque sin ocupar espacio:</p>
        <ol class="fia-steps">
          <li><strong>1.</strong> Tocá el menú <strong>⋮</strong> (arriba a la derecha en Chrome) o el ícono de instalar en la barra de direcciones.</li>
          <li><strong>2.</strong> Elegí <strong>"Instalar aplicación"</strong> o <strong>"Agregar a la pantalla principal"</strong>.</li>
          <li><strong>3.</strong> Confirmá <strong>"Instalar"</strong> — se abre en pantalla completa como una app nativa.</li>
        </ol>
      `;
    }
    modal.classList.add('open');
  }

  window.FiscoPWA = {
    install: async function () {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        try { await deferredPrompt.userChoice; } catch (_) {}
        deferredPrompt = null;
        return;
      }
      openInstallGuide();
    },
    isStandalone: () => isStandalone
  };

  // =========================================================================
  // 2. ESTILOS ENCAPSULADOS DEL BOT 24/7 + MODAL PWA
  // =========================================================================
  const style = document.createElement('style');
  style.textContent = `
    #preTrialChatbot{display:none!important;visibility:hidden!important;pointer-events:none!important}
    #fia-bot-launcher{
      position:fixed;right:20px;bottom:22px;z-index:10050;
      display:inline-flex;align-items:center;gap:9px;
      padding:11px 16px;border-radius:999px;cursor:pointer;
      background:linear-gradient(135deg,#10B981,#059669);
      color:#03150E;font-family:Inter,system-ui,sans-serif;font-size:13.5px;font-weight:700;
      border:1px solid rgba(255,255,255,.28);
      box-shadow:0 14px 34px rgba(16,185,129,.38),0 4px 12px rgba(0,0,0,.4);
      transition:transform .2s cubic-bezier(.2,.8,.2,1),box-shadow .2s ease;
    }
    #fia-bot-launcher:hover{transform:translateY(-2px) scale(1.02);box-shadow:0 18px 40px rgba(16,185,129,.48),0 6px 16px rgba(0,0,0,.45)}
    #fia-bot-launcher .fia-dot{
      width:8px;height:8px;border-radius:50%;background:#03150E;
      box-shadow:0 0 0 3px rgba(3,21,14,.22);
    }
    #fia-bot-panel{
      position:fixed;right:20px;bottom:80px;z-index:10060;
      width:376px;max-width:calc(100vw - 24px);height:520px;max-height:calc(100dvh - 110px);
      background:rgba(10,16,29,.97);backdrop-filter:blur(22px);-webkit-backdrop-filter:blur(22px);
      border:1px solid rgba(52,211,153,.32);border-radius:20px;
      box-shadow:0 28px 70px rgba(0,0,0,.68);
      display:flex;flex-direction:column;overflow:hidden;
      font-family:Inter,system-ui,sans-serif;color:#EAF0F8;
      opacity:0;visibility:hidden;transform:translateY(16px) scale(.97);
      transition:opacity .22s ease,transform .24s cubic-bezier(.2,.8,.2,1),visibility .22s;
    }
    #fia-bot-panel.open{opacity:1;visibility:visible;transform:translateY(0) scale(1)}
    .fia-bot-head{
      display:flex;align-items:center;justify-content:space-between;gap:10px;
      padding:14px 16px;background:linear-gradient(135deg,#0D192E,#0B2420);
      border-bottom:1px solid rgba(148,163,184,.16);
    }
    .fia-bot-title{display:flex;align-items:center;gap:10px}
    .fia-bot-av{
      width:34px;height:34px;border-radius:10px;display:grid;place-items:center;
      background:linear-gradient(135deg,#10B981,#2563EB);color:#fff;font-weight:800;font-size:13px;
    }
    .fia-bot-title strong{display:block;font-size:13.5px;color:#fff;line-height:1.2}
    .fia-bot-title small{display:block;font-size:11px;color:#34D399}
    .fia-close-btn{
      width:30px;height:30px;border-radius:8px;border:1px solid rgba(148,163,184,.18);
      background:rgba(255,255,255,.05);color:#CBD5E1;cursor:pointer;font-size:14px;
      display:grid;place-items:center;
    }
    .fia-close-btn:hover{background:rgba(255,255,255,.12);color:#fff}
    .fia-bot-msgs{
      flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px;
    }
    .fia-msg{
      max-width:88%;padding:10px 13px;border-radius:14px;font-size:13px;line-height:1.55;
      white-space:pre-wrap;word-wrap:break-word;
    }
    .fia-msg.bot{
      align-self:flex-start;background:#131E33;border:1px solid rgba(148,163,184,.15);color:#E2E8F0;
      border-bottom-left-radius:4px;
    }
    .fia-msg.user{
      align-self:flex-end;background:linear-gradient(135deg,#10B981,#059669);color:#03150E;font-weight:600;
      border-bottom-right-radius:4px;
    }
    .fia-msg.typing{color:#94A3B8;font-style:italic}
    .fia-chips{
      display:flex;flex-wrap:wrap;gap:6px;padding:0 14px 10px;
    }
    .fia-chip{
      background:rgba(255,255,255,.04);border:1px solid rgba(148,163,184,.2);
      color:#CBD5E1;font-size:11.5px;font-weight:500;padding:6px 10px;border-radius:999px;
      cursor:pointer;transition:all .18s ease;text-align:left;
    }
    .fia-chip:hover{background:rgba(16,185,129,.16);border-color:rgba(52,211,153,.45);color:#fff}
    .fia-bot-form{
      display:flex;gap:8px;padding:11px 12px;border-top:1px solid rgba(148,163,184,.14);
      background:rgba(7,12,23,.9);
    }
    .fia-bot-form input{
      flex:1;min-width:0;background:#111B2E;border:1px solid rgba(148,163,184,.22);
      border-radius:10px;padding:10px 12px;color:#fff;font-size:13px;outline:none;
    }
    .fia-bot-form input:focus{border-color:#10B981}
    .fia-bot-form button{
      background:#10B981;color:#03150E;border:none;border-radius:10px;
      padding:0 14px;font-weight:700;font-size:13px;cursor:pointer;flex-shrink:0;
    }
    .fia-bot-form button:disabled{opacity:.55;cursor:not-allowed}
    .fia-bot-foot{
      display:flex;justify-content:space-between;align-items:center;gap:8px;
      padding:7px 14px;background:#070C17;border-top:1px solid rgba(148,163,184,.1);
      font-size:11px;color:#64748B;
    }
    .fia-bot-foot a,.fia-bot-foot button{
      color:#34D399;text-decoration:none;font-weight:600;background:none;border:none;cursor:pointer;font-size:11px;
    }
    /* PWA MODAL */
    #fia-pwa-modal{
      position:fixed;inset:0;z-index:10080;display:grid;place-items:center;padding:16px;
      opacity:0;visibility:hidden;transition:opacity .2s ease,visibility .2s;
    }
    #fia-pwa-modal.open{opacity:1;visibility:visible}
    .fia-modal-backdrop{position:absolute;inset:0;background:rgba(4,8,16,.76);backdrop-filter:blur(8px)}
    .fia-modal-card{
      position:relative;z-index:1;width:100%;max-width:440px;
      background:#0E1728;border:1px solid rgba(52,211,153,.35);border-radius:20px;
      padding:22px;color:#EAF0F8;font-family:Inter,system-ui,sans-serif;
      box-shadow:0 28px 70px rgba(0,0,0,.65);
    }
    .fia-modal-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px}
    .fia-modal-kicker{display:block;font-size:10.5px;font-weight:700;color:#34D399;letter-spacing:.1em;margin-bottom:4px}
    .fia-modal-head h3{font-size:18px;color:#fff;margin:0;line-height:1.25}
    .fia-modal-intro{font-size:13.5px;color:#94A3B8;margin-bottom:14px;line-height:1.55}
    .fia-steps{list-style:none;display:flex;flex-direction:column;gap:10px;padding:0;margin:0}
    .fia-steps li{
      background:rgba(7,12,23,.75);border:1px solid rgba(148,163,184,.14);
      border-radius:11px;padding:11px 13px;font-size:13px;color:#DCE6F4;line-height:1.5;
    }
    @media(max-width:820px){
      #fia-bot-launcher{right:14px;bottom:86px;padding:10px 14px;font-size:12.5px}
      #fia-bot-panel{right:12px;left:12px;width:auto;bottom:138px;height:66dvh;max-height:480px}
    }
  `;
  document.head.appendChild(style);

  // =========================================================================
  // 3. UI DEL BOT 24/7
  // =========================================================================
  const quickChips = isAgente
    ? [
        'Me llegó intimación de ARCA',
        'Cliente al tope de Monotributo',
        'Error al importar Libro IVA Digital',
        '¿Cómo cargo un lote de 50 PDFs?',
        '¿Cómo instalo FiscoIA como App?'
      ]
    : [
        '¿Cuánto cuesta y cómo se paga?',
        '¿Cómo pruebo 5 días gratis?',
        '¿Sirve con Xubio, Colppy o Tango?',
        '¿Mis facturas quedan guardadas?',
        '¿Cómo instalo la App en el celu?'
      ];

  const welcomeText = isAgente
    ? 'Hola! Soy el Bot de Soluciones Inmediatas 24/7 de FiscoIA.\nElegí una urgencia abajo o escribime tu consulta técnica / de uso y te doy pasos concretos en segundos.'
    : 'Hola! Soy el Asistente 24/7 de FiscoIA.\nPreguntame cualquier duda sobre planes, privacidad, lotes de facturas, compatibilidad o instalación en tu celular.';

  const launcher = document.createElement('button');
  launcher.id = 'fia-bot-launcher';
  launcher.type = 'button';
  launcher.setAttribute('aria-label', isAgente ? 'Abrir Bot de Soluciones 24/7' : 'Abrir Asistente IA 24/7');
  launcher.innerHTML = `<span class="fia-dot"></span><span>${isAgente ? 'Soluciones 24/7' : 'Asistente 24/7'}</span>`;

  const panel = document.createElement('div');
  panel.id = 'fia-bot-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Bot 24/7 FiscoIA');
  panel.innerHTML = `
    <div class="fia-bot-head">
      <div class="fia-bot-title">
        <div class="fia-bot-av">IA</div>
        <div>
          <strong>${isAgente ? 'Soluciones Inmediatas 24/7' : 'Asistente FiscoIA 24/7'}</strong>
          <small>● En línea ahora · Respuesta al instante</small>
        </div>
      </div>
      <button type="button" class="fia-close-btn" id="fia-bot-close" aria-label="Cerrar asistente">✕</button>
    </div>
    <div class="fia-bot-msgs" id="fia-bot-msgs"></div>
    <div class="fia-chips" id="fia-bot-chips"></div>
    <form class="fia-bot-form" id="fia-bot-form">
      <input type="text" id="fia-bot-input" maxlength="600" placeholder="Escribí tu consulta..." autocomplete="off">
      <button type="submit" id="fia-bot-send">Enviar</button>
    </form>
    <div class="fia-bot-foot">
      <button type="button" id="fia-bot-pwa-btn" style="display:inline-flex;align-items:center;gap:5px;"><svg style="width:14px;height:14px;stroke:currentColor;stroke-width:1.9;fill:none;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0;" viewBox="0 0 24 24"><rect x="5" y="2" width="14" height="20" rx="3" fill="currentColor" fill-opacity="0.16"/><path d="M12 7v7m0 0-3-3m3 3 3-3M9 18h6"/></svg><span>Instalar como App</span></button>
      <a href="${WA_LINK}" target="_blank" rel="noopener">WhatsApp humano →</a>
    </div>
  `;

  document.body.appendChild(launcher);
  document.body.appendChild(panel);

  const msgsEl = panel.querySelector('#fia-bot-msgs');
  const chipsEl = panel.querySelector('#fia-bot-chips');
  const formEl = panel.querySelector('#fia-bot-form');
  const inputEl = panel.querySelector('#fia-bot-input');
  const sendBtn = panel.querySelector('#fia-bot-send');
  const history = [];

  function formatSafeBotText(raw) {
    const esc = String(raw || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
    return esc
      .replace(/^#{1,3}\s+(.+)$/gm, '<strong style="color:#34D399">$1</strong>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong style="color:#fff">$1</strong>');
  }

  function addMsg(role, text, extraClass) {
    const div = document.createElement('div');
    div.className = 'fia-msg ' + role + (extraClass ? ' ' + extraClass : '');
    if (role === 'bot' && !extraClass) {
      div.innerHTML = formatSafeBotText(text);
    } else {
      div.textContent = text;
    }
    msgsEl.appendChild(div);
    msgsEl.scrollTop = msgsEl.scrollHeight;
    return div;
  }

  addMsg('bot', welcomeText);

  quickChips.forEach((label) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'fia-chip';
    b.textContent = label;
    b.addEventListener('click', () => sendQuestion(label));
    chipsEl.appendChild(b);
  });

  // Fallback inteligente instantáneo si el usuario está sin internet o hay demora
  function localFallback(q) {
    const s = q.toLowerCase();
    if (s.includes('app') || s.includes('instala') || s.includes('celu')) {
      return 'Podés instalar FiscoIA como App gratis en 10 segundos:\n• Android (Chrome): tocá "📲 Instalar como App" abajo o menú ⋮ → Instalar aplicación.\n• iPhone (Safari): tocá Compartir → "Agregar a inicio".';
    }
    if (s.includes('cuesta') || s.includes('precio') || s.includes('pag')) {
      return '• Prueba gratis: 5 días completos (hasta 50 consultas IA, sin tarjeta ni API key).\n• Plan Estudio: USD 60/mes abonados en pesos argentinos (moneda de curso legal) al cambio oficial del día de pago vía Mercado Pago (1.000 consultas/mes + API Anthropic incluida, sin débito automático).';
    }
    if (s.includes('xubio') || s.includes('colppy') || s.includes('tango')) {
      return 'Sí, FiscoIA complementa tu sistema actual: procesás lotes de hasta 50 facturas y exportás directo a Libro IVA Digital (.TXT), Xubio/Colppy (.CSV), Tango (.CSV) o Excel.';
    }
    if (s.includes('privad') || s.includes('guarda') || s.includes('segur')) {
      return 'Tus facturas viajan cifradas por HTTPS mediante nuestro proxy privado hacia Anthropic con 0 ejecuciones guardadas en el servidor. Tu cartera vive en tu PC o en tu propio Google Drive.';
    }
    return 'No pude conectar con el servidor en este instante. Probá nuevamente en unos segundos o escribinos directo por WhatsApp al +54 9 3435 344597.';
  }

  async function sendQuestion(text) {
    const clean = String(text || '').trim();
    if (!clean) return;
    if (chipsEl) chipsEl.style.display = 'none';
    addMsg('user', clean);
    inputEl.value = '';
    inputEl.disabled = true;
    sendBtn.disabled = true;
    const typingEl = addMsg('bot', 'Escribiendo respuesta...', 'typing');

    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 22000);
      const res = await fetch(BOT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mensaje: clean, contexto, historial: history.slice(-6) }),
        signal: ctrl.signal
      });
      clearTimeout(timer);
      const data = await res.json().catch(() => ({}));
      typingEl.remove();
      if (res.ok && data && data.ok && data.respuesta) {
        addMsg('bot', data.respuesta);
        history.push({ role: 'user', content: clean }, { role: 'assistant', content: data.respuesta });
      } else {
        addMsg('bot', (data && data.error) ? data.error : localFallback(clean));
      }
    } catch (_) {
      typingEl.remove();
      addMsg('bot', localFallback(clean));
    } finally {
      inputEl.disabled = false;
      sendBtn.disabled = false;
      inputEl.focus();
    }
  }

  launcher.addEventListener('click', () => {
    const open = panel.classList.toggle('open');
    if (open) setTimeout(() => inputEl.focus(), 180);
  });
  panel.querySelector('#fia-bot-close').addEventListener('click', () => panel.classList.remove('open'));
  panel.querySelector('#fia-bot-pwa-btn').addEventListener('click', () => window.FiscoPWA.install());
  formEl.addEventListener('submit', (e) => {
    e.preventDefault();
    sendQuestion(inputEl.value);
  });
})();
