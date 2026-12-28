/* FiscoIA — Modal de Video-Tutoriales 9:16 (v1.0)
 * =========================================================================
 * CÓMO CARGAR TUS 3 VIDEOS (solo pegás los links acá abajo y subís este archivo):
 *   - Soporta YouTube Shorts (ej: https://youtube.com/shorts/XXXXXXXXXXX)
 *   - Soporta YouTube normal (ej: https://youtu.be/XXXXXXXXXXX)
 *   - Soporta archivos MP4 subidos a GitHub (ej: ./videos/video1.mp4)
 *   - Soporta Instagram Reels / Google Drive / cualquier link externo
 * Si dejás url: '' todavía sin cargar, muestra una guía visual paso a paso limpia.
 * ========================================================================= */
(function () {
  'use strict';

  const FISCOIA_TUTORIAL_VIDEOS = [
    {
      id: 'login',
      tab: '1. Entrar con Google',
      badge: 'Video 1 · 9 seg',
      titulo: 'Cómo iniciar sesión en 10 segundos',
      url: '', url: './videos/video1.mp4',// <-- PEGÁ ACÁ el link de YouTube Shorts, MP4 (./videos/video1.mp4) o Reel
      pasos: [
        'Entrás a fiscoia.com.ar y tocás "Probar gratis" o "Agente".',
        'Hacés clic en "Continuar con Google" con tu Gmail habitual.',
        'Tu clave personal FIA-... se completa sola: tocás "Validar clave e ingresar" y ya tenés 5 días gratis (50 consultas) sin tarjeta ni API key.'
      ]
    },
    {
      id: 'facturas',
      tab: '2. Subir facturas',
      badge: 'Video 2 · 9 seg',
      titulo: 'Subir hasta 50 facturas PDF o fotos juntas',
      url: '', url: './videos/video2.mp4',
      pasos: [
        'En el Chat tocás el clip 📎 (o entrás a la pestaña "Archivos" para lote de hasta 50 PDFs/fotos).',
        'FiscoIA lee automáticamente Neto, IVA, Percepciones, Retenciones, CUIT y código QR de ARCA.',
        'Tus facturas nunca se guardan en ningún servidor: pasan cifradas y cero-logs.'
      ]
    },
    {
      id: 'carpetas',
      tab: '3. Carpetas y Excel',
      badge: 'Video 3 · 9 seg',
      titulo: 'Carpetas mensuales y exportación en 1 clic',
      url: '', /url: './videos/video3.mp4',
      pasos: [
        'Elegís el cliente en "📁 Sumar a carpeta" (o en la pestaña Carpetas).',
        'Cada comprobante se acumula por cliente y mes (YYYY-MM) sin duplicados.',
        'En 1 clic bajás Excel (.xlsx), Libro IVA Digital ARCA (.txt), Xubio/Colppy, Tango o el ZIP completo del estudio.'
      ]
    }
  ];

  function extractYouTubeId(url) {
    if (!url) return null;
    const patterns = [
      /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
      /youtu\.be\/([a-zA-Z0-9_-]{11})/,
      /youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})/,
      /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/
    ];
    for (const rx of patterns) {
      const m = url.match(rx);
      if (m) return m[1];
    }
    return null;
  }

  function injectStyles() {
    if (document.getElementById('fia-vid-styles')) return;
    const st = document.createElement('style');
    st.id = 'fia-vid-styles';
    st.textContent = `
      #fia-vid-overlay {
        position: fixed; inset: 0; z-index: 10080;
        background: rgba(10, 16, 28, 0.72);
        backdrop-filter: blur(5px);
        display: none; align-items: center; justify-content: center;
        padding: 16px;
      }
      #fia-vid-overlay.open { display: flex; }
      #fia-vid-modal {
        background: var(--surface, #FFFFFF);
        color: var(--text, #0F172A);
        border: 1.5px solid var(--border-strong, #64748B);
        border-radius: 16px;
        width: 100%; max-width: 520px;
        max-height: 92vh; overflow-y: auto;
        box-shadow: 0 24px 64px rgba(0,0,0,0.45);
        font-family: var(--sans, 'Inter', sans-serif);
      }
      .fia-vid-head {
        display: flex; align-items: center; justify-content: space-between;
        padding: 14px 18px;
        border-bottom: 1.5px solid var(--border, #CBD5E1);
      }
      .fia-vid-head strong { font-size: 15px; font-weight: 700; color: var(--text, #0F172A); }
      .fia-vid-close {
        background: var(--surface2, #EEF2F6);
        color: var(--text, #0F172A);
        border: 1.5px solid var(--border-strong, #64748B);
        border-radius: 8px; width: 32px; height: 32px;
        font-size: 15px; font-weight: 700; cursor: pointer;
        display: inline-flex; align-items: center; justify-content: center;
      }
      .fia-vid-close:hover { border-color: var(--green, #059669); }
      .fia-vid-tabs {
        display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px;
        padding: 12px 16px 8px;
      }
      .fia-vid-tab {
        background: var(--surface2, #EEF2F6);
        color: var(--text-dim, #334155);
        border: 1.5px solid var(--border, #CBD5E1);
        border-radius: 8px; padding: 8px 6px;
        font-size: 11.5px; font-weight: 600;
        cursor: pointer; text-align: center; line-height: 1.25;
        font-family: inherit;
      }
      .fia-vid-tab.active {
        background: var(--green-dim, rgba(5,150,105,0.14));
        color: var(--text, #0F172A);
        border-color: var(--green, #059669);
        font-weight: 700;
      }
      .fia-vid-body { padding: 8px 18px 18px; }
      .fia-vid-badge {
        display: inline-block;
        background: var(--green-dim, rgba(5,150,105,0.14));
        color: var(--green, #059669);
        font-size: 11px; font-weight: 700;
        padding: 3px 9px; border-radius: 99px; margin-bottom: 6px;
      }
      .fia-vid-title { font-size: 16px; font-weight: 700; margin-bottom: 10px; color: var(--text, #0F172A); }
      .fia-vid-player-916 {
        width: 100%; max-width: 280px; margin: 0 auto 12px;
        aspect-ratio: 9 / 16;
        border-radius: 12px; overflow: hidden;
        border: 1.5px solid var(--border-strong, #64748B);
        background: #0A101C;
      }
      .fia-vid-player-916 iframe, .fia-vid-player-916 video {
        width: 100%; height: 100%; border: 0; display: block; object-fit: cover;
      }
      .fia-vid-steps {
        list-style: none; padding: 0; margin: 0 0 12px;
        display: flex; flex-direction: column; gap: 8px;
      }
      .fia-vid-steps li {
        display: flex; gap: 10px; align-items: flex-start;
        background: var(--surface2, #EEF2F6);
        border: 1.5px solid var(--border, #CBD5E1);
        border-radius: 10px; padding: 10px 12px;
        font-size: 13px; line-height: 1.45; color: var(--text, #0F172A);
      }
      .fia-vid-num {
        width: 22px; height: 22px; border-radius: 99px; flex-shrink: 0;
        background: var(--green, #059669); color: #fff;
        font-size: 12px; font-weight: 700;
        display: inline-flex; align-items: center; justify-content: center;
      }
      .fia-vid-foot {
        display: flex; gap: 8px; flex-wrap: wrap; justify-content: space-between;
        padding-top: 10px; border-top: 1px solid var(--border, #CBD5E1);
      }
      .fia-vid-ext-btn {
        display: inline-flex; align-items: center; justify-content: center; gap: 6px;
        background: var(--green, #059669); color: #fff;
        border: 1.5px solid #047857; border-radius: 8px;
        padding: 9px 14px; font-size: 12.5px; font-weight: 700;
        text-decoration: none; cursor: pointer;
      }
      .fia-vid-guide-link {
        display: inline-flex; align-items: center; gap: 5px;
        color: var(--text, #0F172A); font-size: 12.5px; font-weight: 600;
        text-decoration: none; padding: 8px 10px;
        border: 1.5px solid var(--border-strong, #64748B); border-radius: 8px;
        background: var(--surface2, #EEF2F6);
      }
      @media (max-width: 480px) {
        .fia-vid-tab { font-size: 10.5px; padding: 7px 4px; }
        #btn-header-videos .vid-label { display: none; }
        #btn-header-videos { width: 30px; height: 30px; padding: 0 !important; justify-content: center; font-size: 13px !important; }
      }
    `;
    document.head.appendChild(st);
  }

  let currentIdx = 0;

  function renderModalContent() {
    const body = document.getElementById('fia-vid-body');
    const tabs = document.querySelectorAll('.fia-vid-tab');
    if (!body) return;

    tabs.forEach((t, i) => t.classList.toggle('active', i === currentIdx));
    const v = FISCOIA_TUTORIAL_VIDEOS[currentIdx];
    const ytId = extractYouTubeId(v.url);
    const isMp4 = /\.(mp4|webm|ogg)(\?.*)?$/i.test(v.url || '');

    let mediaHtml = '';
    if (ytId) {
      mediaHtml = `<div class="fia-vid-player-916"><iframe src="https://www.youtube-nocookie.com/embed/${ytId}?rel=0" title="${v.titulo}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>`;
    } else if (isMp4) {
      mediaHtml = `<div class="fia-vid-player-916"><video src="${v.url}" controls playsinline preload="metadata"></video></div>`;
    } else if (v.url) {
      mediaHtml = `<div style="text-align:center;margin-bottom:12px;"><a class="fia-vid-ext-btn" href="${v.url}" target="_blank" rel="noopener">▶ Ver video explicativo (9 seg)</a></div>`;
    }

    const stepsHtml = v.pasos.map((p, idx) => `<li><span class="fia-vid-num">${idx + 1}</span><span>${p}</span></li>`).join('');

    body.innerHTML = `
      <span class="fia-vid-badge">🎬 ${v.badge}</span>
      <div class="fia-vid-title">${v.titulo}</div>
      ${mediaHtml}
      <ul class="fia-vid-steps">${stepsHtml}</ul>
      <div class="fia-vid-foot">
        <a class="fia-vid-guide-link" href="guia-completa.html" target="_blank" rel="noopener">📖 Ver guía completa</a>
        <a class="fia-vid-guide-link" href="https://wa.me/5493435344597?text=Hola%2C%20necesito%20ayuda%20para%20empezar%20con%20FiscoIA" target="_blank" rel="noopener">💬 Ayuda por WhatsApp</a>
      </div>
    `;
  }

  function ensureModal() {
    injectStyles();
    if (document.getElementById('fia-vid-overlay')) return;
    const ov = document.createElement('div');
    ov.id = 'fia-vid-overlay';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = `
      <div id="fia-vid-modal">
        <div class="fia-vid-head">
          <strong>🎬 Tutoriales rápidos de FiscoIA</strong>
          <button type="button" class="fia-vid-close" id="fia-vid-close-btn" aria-label="Cerrar">✕</button>
        </div>
        <div class="fia-vid-tabs">
          ${FISCOIA_TUTORIAL_VIDEOS.map((v, i) => `<button type="button" class="fia-vid-tab${i === 0 ? ' active' : ''}" data-vid-idx="${i}">${v.tab}</button>`).join('')}
        </div>
        <div class="fia-vid-body" id="fia-vid-body"></div>
      </div>
    `;
    document.body.appendChild(ov);

    ov.addEventListener('click', (e) => {
      if (e.target === ov) closeModal();
    });
    document.getElementById('fia-vid-close-btn').addEventListener('click', closeModal);
    ov.querySelectorAll('.fia-vid-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentIdx = Number(btn.getAttribute('data-vid-idx')) || 0;
        renderModalContent();
      });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && ov.classList.contains('open')) closeModal();
    });
  }

  function openModal(idx) {
    ensureModal();
    if (typeof idx === 'number' && idx >= 0 && idx < FISCOIA_TUTORIAL_VIDEOS.length) {
      currentIdx = idx;
    }
    renderModalContent();
    document.getElementById('fia-vid-overlay').classList.add('open');
  }

  function closeModal() {
    const ov = document.getElementById('fia-vid-overlay');
    if (ov) {
      ov.classList.remove('open');
      // Pausar videos/iframes al cerrar
      const body = document.getElementById('fia-vid-body');
      if (body) body.innerHTML = '';
    }
  }

  window.FiscoVideos = { open: openModal, close: closeModal, list: FISCOIA_TUTORIAL_VIDEOS };
})();
