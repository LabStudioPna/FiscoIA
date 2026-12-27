/* ==========================================================================
   FISCOIA v2.6 — CARPETAS POR CLIENTE Y MES (HISTORIAL ACUMULADO + ZIP PC)
   Cada factura del Chat o de Lotes se suma automáticamente al mes del cliente.
   100% local en el navegador (0 almacenamiento en VPS) + descarga Excel / ZIP.
   ========================================================================== */
(function () {
  if (window.FiscoCarpetas) return;

  const ACTIVE_KEY = 'fiscoIA_clienteActivoId';
  const MESES_ES = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];

  let carpetaAbiertaId = null;
  let mesSeleccionado = null;
  let filtroTexto = '';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeFilename(s) {
    return String(s || 'Sin_Nombre')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60) || 'Cliente';
  }

  function fmtARS(n) {
    return '$ ' + Number(n || 0).toLocaleString('es-AR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function parseNumero(v) {
    if (typeof v === 'number' && !isNaN(v)) return v;
    const s = String(v || '0').trim();
    if (!s) return 0;
    // Detect Argentine format 1.234,56 vs US 1234.56
    if (s.includes(',') && s.includes('.')) {
      return Number(s.replace(/\./g, '').replace(',', '.').replace(/[^0-9.-]/g, '')) || 0;
    }
    if (s.includes(',')) {
      return Number(s.replace(',', '.').replace(/[^0-9.-]/g, '')) || 0;
    }
    return Number(s.replace(/[^0-9.-]/g, '')) || 0;
  }

  function detectarPeriodoYM(fechaStr, fallbackIso) {
    const s = String(fechaStr || '').trim();
    // YYYY-MM-DD or YYYY/MM/DD
    let m = s.match(/^(\d{4})[-/](\d{1,2})/);
    if (m) return `${m[1]}-${m[2].padStart(2, '0')}`;
    // DD/MM/YYYY or DD-MM-YYYY
    m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
    if (m) return `${m[3]}-${m[2].padStart(2, '0')}`;
    // Fallback timestamp
    const d = fallbackIso ? new Date(fallbackIso) : new Date();
    if (!isNaN(d.getTime())) {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    }
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }

  function labelPeriodo(ym) {
    const m = String(ym || '').match(/^(\d{4})-(\d{2})$/);
    if (!m) return ym || 'Sin período';
    const idx = Math.max(0, Math.min(11, Number(m[2]) - 1));
    return `${MESES_ES[idx]} ${m[1]}`;
  }

  // Normaliza fiscoIA_clientes (soporta objeto {id: {...}} o array)
  function getClientesMap() {
    try {
      const raw = JSON.parse(localStorage.getItem('fiscoIA_clientes') || '{}');
      if (Array.isArray(raw)) {
        const map = {};
        raw.forEach((c) => { if (c && c.id) map[c.id] = c; });
        return map;
      }
      return raw && typeof raw === 'object' ? raw : {};
    } catch (_) {
      return {};
    }
  }

  function getClientesLista() {
    return Object.values(getClientesMap()).sort((a, b) =>
      String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es')
    );
  }

  function getHistorial() {
    try {
      const arr = JSON.parse(localStorage.getItem('fiscoIA_analisisHistory') || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveHistorial(arr) {
    localStorage.setItem('fiscoIA_analisisHistory', JSON.stringify(arr));
  }

  function crearClienteRapido(nombre, cuit, email) {
    const cleanName = String(nombre || '').trim();
    if (!cleanName) return null;
    const id = 'cli_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    if (typeof window.guardarCliente === 'function') {
      window.guardarCliente(id, {
        nombre: cleanName,
        cuit: String(cuit || '').trim(),
        email: String(email || '').trim(),
        telefono: '',
        domicilio: '',
        notas: 'Carpeta creada desde Legajos Mensuales'
      });
    } else {
      const map = getClientesMap();
      map[id] = {
        id,
        nombre: cleanName,
        cuit: String(cuit || '').trim(),
        email: String(email || '').trim(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        totalAnalisis: 0,
        montoTotalProcesado: 0
      };
      localStorage.setItem('fiscoIA_clientes', JSON.stringify(map));
    }
    setClienteActivo(id);
    if (typeof window.mostrarPanelClientes === 'function') {
      try { window.mostrarPanelClientes(); } catch (_) {}
    }
    return id;
  }

  function getClienteActivoId() {
    const id = localStorage.getItem(ACTIVE_KEY) || '';
    const map = getClientesMap();
    return id && map[id] ? id : '';
  }

  function setClienteActivo(id) {
    const clean = String(id || '').trim();
    if (clean) localStorage.setItem(ACTIVE_KEY, clean);
    else localStorage.removeItem(ACTIVE_KEY);
    syncSelectoresCliente();
  }

  function syncSelectoresCliente() {
    const lista = getClientesLista();
    const activeId = getClienteActivoId();

    // 1. Selector en el Chat
    const chatSel = document.getElementById('chat-cliente-activo-select');
    if (chatSel) {
      chatSel.innerHTML =
        '<option value="">Sin carpeta activa (elegí cliente para sumar automático)</option>' +
        lista.map((c) =>
          `<option value="${esc(c.id)}" ${c.id === activeId ? 'selected' : ''}>📁 ${esc(c.nombre)}${c.cuit ? ' (' + esc(c.cuit) + ')' : ''}</option>`
        ).join('');
    }
    const verBtn = document.getElementById('chat-ver-carpeta-btn');
    if (verBtn) {
      verBtn.style.display = activeId ? 'inline-flex' : 'none';
    }

    // 2. Selector en Carga por Lote (repara compatibilidad objeto/array)
    const batchSel = document.getElementById('batch-cliente-select');
    if (batchSel) {
      const currentVal = batchSel.value || activeId;
      batchSel.innerHTML =
        '<option value="">— Cliente opcional (si elegís uno, suma a su carpeta mensual) —</option>' +
        lista.map((c) =>
          `<option value="${esc(c.id)}" ${c.id === currentVal ? 'selected' : ''}>📁 ${esc(c.nombre)}${c.cuit ? ' (' + esc(c.cuit) + ')' : ''}</option>`
        ).join('');
    }
  }

  // Toast discreto de confirmación
  function mostrarToastCarpeta(msg, clienteId, periodo) {
    let box = document.getElementById('fia-carpeta-toast');
    if (!box) {
      box = document.createElement('div');
      box.id = 'fia-carpeta-toast';
      box.style.cssText =
        'position:fixed;left:50%;bottom:24px;transform:translateX(-50%) translateY(20px);z-index:9998;' +
        'background:rgba(10,24,22,.96);border:1px solid rgba(52,211,153,.45);color:#EAF0F8;' +
        'padding:11px 16px;border-radius:12px;font-family:Inter,system-ui,sans-serif;font-size:13px;' +
        'display:flex;align-items:center;gap:12px;box-shadow:0 16px 40px rgba(0,0,0,.55);' +
        'opacity:0;pointer-events:none;transition:opacity .25s ease,transform .25s ease;max-width:calc(100vw - 24px);';
      document.body.appendChild(box);
    }
    box.innerHTML =
      `<span>${esc(msg)}</span>` +
      (clienteId
        ? `<button type="button" id="fia-toast-open-btn" style="background:#10B981;color:#03150E;border:none;border-radius:7px;padding:5px 10px;font-weight:700;font-size:12px;cursor:pointer;white-space:nowrap;">Ver carpeta →</button>`
        : '');
    box.style.opacity = '1';
    box.style.pointerEvents = 'auto';
    box.style.transform = 'translateX(-50%) translateY(0)';
    const btn = box.querySelector('#fia-toast-open-btn');
    if (btn) {
      btn.onclick = () => {
        box.style.opacity = '0';
        box.style.pointerEvents = 'none';
        abrirCarpetaCliente(clienteId, periodo);
      };
    }
    clearTimeout(box._t);
    box._t = setTimeout(() => {
      box.style.opacity = '0';
      box.style.pointerEvents = 'none';
      box.style.transform = 'translateX(-50%) translateY(20px)';
    }, 5200);
  }

  // Registro centralizado (evita duplicados y mantiene compatibilidad con CRM)
  function registrarFacturaEnCarpeta(clienteId, item, opciones) {
    if (!clienteId || !item) return null;
    const clientes = getClientesMap();
    const cli = clientes[clienteId];
    if (!cli) return null;

    const fecha = String(item.fecha || new Date().toLocaleDateString('es-AR')).trim();
    const periodo = detectarPeriodoYM(fecha, item.timestamp);
    const neto = parseNumero(item.neto);
    const iva = parseNumero(item.iva);
    const percepciones = parseNumero(item.percepciones);
    const retIva = parseNumero(item.retencionIVA || (item.retenciones && item.retenciones.iva) || 0);
    const retGan = parseNumero(item.retencionGanancias || (item.retenciones && item.retenciones.ganancias) || 0);
    const retTotal = parseNumero(item.retencionesTotal || (typeof item.retenciones === 'number' ? item.retenciones : 0)) || (retIva + retGan);
    const total = parseNumero(item.total) || (neto + iva + percepciones);
    const archivo = String(item.archivo || '').trim();
    const emisor = String(item.emisor || item.concepto || 'Comprobante').trim();
    const cuit = String(item.cuit || '').trim();
    const tipoComprobante = String(item.tipoComprobante || item.tipo || 'Comprobante').trim();
    const puntoVenta = String(item.puntoVenta || '').trim();
    const numero = String(item.numero || '').trim();

    const historial = getHistorial();
    const fp = `${clienteId}|${periodo}|${archivo.toLowerCase()}|${total.toFixed(2)}|${fecha}`;
    const existe = historial.some((h) => h.fingerprint === fp);
    if (existe) return { duplicado: true, periodo, clienteNombre: cli.nombre };

    const registro = {
      id: `analisis_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      fingerprint: fp,
      clienteId,
      periodo,
      fechaComprobante: fecha,
      timestamp: new Date().toISOString(),
      origen: (opciones && opciones.origen) || 'chat',
      tipo: tipoComprobante,
      archivo,
      datos: {
        emisor,
        cuit,
        tipoComprobante,
        puntoVenta,
        numero,
        concepto: String(item.concepto || emisor).trim(),
        neto,
        iva,
        percepciones,
        total,
        retenciones: { iva: retIva, ganancias: retGan, total: retTotal }
      },
      notas: String(item.notas || item.observaciones || '').trim()
    };

    historial.push(registro);
    saveHistorial(historial);

    // Actualizar contadores del cliente en CRM
    cli.totalAnalisis = historial.filter((h) => h.clienteId === clienteId).length;
    cli.montoTotalProcesado = historial
      .filter((h) => h.clienteId === clienteId)
      .reduce((s, h) => s + parseNumero(h.datos && h.datos.total), 0);
    cli.ultimoAnalisis = registro.timestamp;
    cli.updatedAt = registro.timestamp;
    clientes[clienteId] = cli;
    localStorage.setItem('fiscoIA_clientes', JSON.stringify(clientes));

    // Sincronizar con Drive por cliente si el contador lo tiene activado
    if (typeof window.enviarAnalisisAPlanillaDelCliente === 'function') {
      try {
        window.enviarAnalisisAPlanillaDelCliente(clienteId, {
          id: registro.id,
          timestamp: registro.timestamp,
          tipo: registro.tipo,
          archivo: registro.archivo,
          datos: registro.datos
        });
      } catch (_) {}
    }

    if (!opciones || !opciones.silencioso) {
      mostrarToastCarpeta(`📁 Sumada a "${cli.nombre}" (${labelPeriodo(periodo)})`, clienteId, periodo);
    }

    // Refrescar vista si el usuario está en la pestaña Carpetas
    const panel = document.getElementById('panel-carpetas');
    if (panel && panel.classList.contains('active')) {
      render();
    }
    return { duplicado: false, registro, periodo, clienteNombre: cli.nombre };
  }

  function autoRegistrarDesdeChat(datos, fileName) {
    const clienteId = getClienteActivoId();
    if (!clienteId || !datos) return null;
    const neto = parseNumero(datos.neto);
    const iva = parseNumero(datos.iva);
    const total = parseNumero(datos.total);
    // Solo sumar si hay archivo o importes reales detectados
    if (!fileName && neto === 0 && iva === 0 && total === 0) return null;
    return registrarFacturaEnCarpeta(clienteId, {
      archivo: fileName || 'Consulta_Chat',
      fecha: datos.fecha || new Date().toLocaleDateString('es-AR'),
      emisor: datos.emisor && datos.emisor !== 'N/A' ? datos.emisor : (datos.tipo || 'Comprobante'),
      cuit: datos.cuit && datos.cuit !== 'N/A' ? datos.cuit : '',
      tipoComprobante: datos.tipo && datos.tipo !== 'N/A' ? datos.tipo : 'Factura',
      numero: datos.numero || '',
      concepto: datos.concepto || (datos.emisor && datos.emisor !== 'N/A' ? datos.emisor : 'Factura'),
      neto,
      iva,
      percepciones: parseNumero(datos.percepciones),
      retencionIVA: parseNumero(datos.retIva),
      retencionGanancias: parseNumero(datos.retGan),
      total
    }, { origen: 'chat' });
  }

  function autoRegistrarDesdeLote(row) {
    if (!row || row.error) return null;
    const batchSel = document.getElementById('batch-cliente-select');
    const clienteId = (batchSel && batchSel.value) || getClienteActivoId();
    if (!clienteId) return null;
    return registrarFacturaEnCarpeta(clienteId, {
      archivo: row.archivo || '',
      fecha: row.fecha || new Date().toLocaleDateString('es-AR'),
      emisor: row.emisor || row.archivo || 'Proveedor',
      cuit: row.cuit || '',
      tipoComprobante: row.tipo || 'Comprobante',
      puntoVenta: row.puntoVenta || '',
      numero: row.numero || '',
      concepto: row.concepto || row.emisor || '',
      neto: row.neto,
      iva: row.iva,
      percepciones: row.percepciones,
      retencionesTotal: row.retenciones,
      total: row.total,
      observaciones: row.observaciones || ''
    }, { origen: 'lote', silencioso: true });
  }

  // Normaliza una fila del historial (soporta análisis viejos y nuevos)
  function normRow(h) {
    const d = h.datos || {};
    const periodo = h.periodo || detectarPeriodoYM(h.fechaComprobante || d.fecha, h.timestamp);
    const fecha = h.fechaComprobante || d.fecha || (h.timestamp ? new Date(h.timestamp).toLocaleDateString('es-AR') : '');
    const retObj = d.retenciones && typeof d.retenciones === 'object' ? d.retenciones : {};
    const retTotal = parseNumero(retObj.total || (parseNumero(retObj.iva) + parseNumero(retObj.ganancias)) || (typeof d.retenciones === 'number' ? d.retenciones : 0));
    return {
      id: h.id,
      clienteId: h.clienteId,
      periodo,
      fecha,
      origen: h.origen || 'chat',
      archivo: h.archivo || '',
      emisor: d.emisor || d.concepto || 'Comprobante',
      cuit: d.cuit || '',
      tipo: d.tipoComprobante || h.tipo || 'Factura',
      puntoVenta: d.puntoVenta || '',
      numero: d.numero || '',
      concepto: d.concepto || d.emisor || '',
      neto: parseNumero(d.neto),
      iva: parseNumero(d.iva),
      percepciones: parseNumero(d.percepciones),
      retenciones: retTotal,
      total: parseNumero(d.total),
      notas: h.notas || ''
    };
  }

  function agruparPorMes(rows) {
    const grupos = {};
    rows.forEach((r) => {
      if (!grupos[r.periodo]) grupos[r.periodo] = [];
      grupos[r.periodo].push(r);
    });
    return grupos;
  }

  function calcularTotales(rows) {
    return rows.reduce(
      (acc, r) => {
        acc.cantidad += 1;
        acc.neto += r.neto;
        acc.iva += r.iva;
        acc.percepciones += r.percepciones;
        acc.retenciones += r.retenciones;
        acc.total += r.total;
        return acc;
      },
      { cantidad: 0, neto: 0, iva: 0, percepciones: 0, retenciones: 0, total: 0 }
    );
  }

  // =========================================================================
  // GENERADORES DE ARCHIVOS (EXCEL, ARCA TXT, XUBIO/COLPPY, TANGO, ZIP)
  // =========================================================================
  function buildWorkbookBytes(cliente, periodo, rows) {
    if (typeof XLSX === 'undefined') throw new Error('Librería Excel no disponible');
    const tot = calcularTotales(rows);
    const wb = XLSX.utils.book_new();

    const compSheetData = rows.map((r) => ({
      Fecha: r.fecha,
      Periodo: r.periodo,
      Tipo: r.tipo,
      PuntoVenta: r.puntoVenta,
      Numero: r.numero,
      Emisor: r.emisor,
      CUIT: r.cuit,
      Concepto: r.concepto,
      Neto: Number(r.neto.toFixed(2)),
      IVA: Number(r.iva.toFixed(2)),
      Percepciones: Number(r.percepciones.toFixed(2)),
      Retenciones: Number(r.retenciones.toFixed(2)),
      Total: Number(r.total.toFixed(2)),
      Origen: r.origen,
      Archivo: r.archivo,
      Notas: r.notas
    }));
    const ws1 = XLSX.utils.json_to_sheet(compSheetData.length ? compSheetData : [{ Mensaje: 'Sin comprobantes en este período' }]);
    XLSX.utils.book_append_sheet(wb, ws1, 'Comprobantes');

    const ws2 = XLSX.utils.json_to_sheet([
      { Campo: 'Cliente', Valor: cliente.nombre },
      { Campo: 'CUIT Cliente', Valor: cliente.cuit || '-' },
      { Campo: 'Período', Valor: `${labelPeriodo(periodo)} (${periodo})` },
      { Campo: 'Cantidad de comprobantes', Valor: tot.cantidad },
      { Campo: 'Neto acumulado', Valor: Number(tot.neto.toFixed(2)) },
      { Campo: 'IVA acumulado', Valor: Number(tot.iva.toFixed(2)) },
      { Campo: 'Percepciones acumuladas', Valor: Number(tot.percepciones.toFixed(2)) },
      { Campo: 'Retenciones acumuladas', Valor: Number(tot.retenciones.toFixed(2)) },
      { Campo: 'Total del mes', Valor: Number(tot.total.toFixed(2)) },
      { Campo: 'Generado por', Valor: 'FiscoIA — Legajo Mensual' }
    ]);
    XLSX.utils.book_append_sheet(wb, ws2, 'Resumen_Mensual');

    return XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  }

  function buildArcaTxt(rows) {
    const padNum = (v, len) => String(Math.round(Math.abs(Number(v || 0)) * 100)).padStart(len, '0').slice(-len);
    return rows.map((r) => {
      const m = String(r.fecha || '').match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
      const f = m ? `${m[3]}${m[2].padStart(2, '0')}${m[1].padStart(2, '0')}` : `${r.periodo.replace('-', '')}01`;
      const tipo = /A/i.test(r.tipo) ? '001' : (/B/i.test(r.tipo) ? '006' : '011');
      const pv = String(r.puntoVenta || '1').replace(/\D/g, '').padStart(5, '0').slice(-5);
      const nro = String(r.numero || '1').replace(/\D/g, '').padStart(20, '0').slice(-20);
      const cuit = String(r.cuit || '').replace(/\D/g, '').padStart(20, '0').slice(-20);
      const nom = String(r.emisor || 'PROVEEDOR').toUpperCase().slice(0, 30).padEnd(30, ' ');
      return `${f}${tipo}${pv}${nro}80${cuit}${nom}${padNum(r.total, 15)}${padNum(r.neto, 15)}${padNum(r.iva, 15)}${padNum(r.percepciones, 15)}PES0001000000`;
    }).join('\r\n');
  }

  function buildXubioCsv(rows) {
    const q = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    const head = ['Fecha', 'Tipo Comprobante', 'Punto Venta', 'Numero', 'Proveedor', 'CUIT', 'Neto Gravado', 'IVA', 'Percepciones', 'Retenciones', 'Total', 'Observaciones'].join(';');
    const lines = rows.map((r) => [
      q(r.fecha), q(r.tipo), q(r.puntoVenta), q(r.numero), q(r.emisor), q(r.cuit),
      r.neto.toFixed(2).replace('.', ','), r.iva.toFixed(2).replace('.', ','),
      r.percepciones.toFixed(2).replace('.', ','), r.retenciones.toFixed(2).replace('.', ','),
      r.total.toFixed(2).replace('.', ','), q(r.notas)
    ].join(';'));
    return '\uFEFF' + [head].concat(lines).join('\r\n');
  }

  function buildTangoCsv(rows) {
    const q = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    const head = ['FECHA_EMIS', 'T_COMP', 'N_COMP', 'CUIT_PROV', 'RAZON_SOC', 'IMP_GRAV', 'IMP_IVA', 'IMP_PERC', 'IMP_TOT'].join(';');
    const lines = rows.map((r) => [
      q(r.fecha), q(r.tipo), q(`${r.puntoVenta || '0001'}-${r.numero || '00000001'}`),
      q(r.cuit), q(r.emisor),
      r.neto.toFixed(2), r.iva.toFixed(2), r.percepciones.toFixed(2), r.total.toFixed(2)
    ].join(';'));
    return '\uFEFF' + [head].concat(lines).join('\r\n');
  }

  function buildResumenTxt(cliente, periodo, rows) {
    const tot = calcularTotales(rows);
    return [
      `FISCOIA — LEGAJO MENSUAL DE CLIENTE`,
      `==================================================`,
      `Cliente: ${cliente.nombre}`,
      `CUIT: ${cliente.cuit || 'Sin cargar'}`,
      `Período: ${labelPeriodo(periodo)} (${periodo})`,
      `Generado: ${new Date().toLocaleString('es-AR')}`,
      ``,
      `TOTALES ACUMULADOS DEL MES:`,
      `- Comprobantes registrados: ${tot.cantidad}`,
      `- Neto gravado acumulado:   ${fmtARS(tot.neto)}`,
      `- IVA acumulado:            ${fmtARS(tot.iva)}`,
      `- Percepciones acumuladas:  ${fmtARS(tot.percepciones)}`,
      `- Retenciones acumuladas:   ${fmtARS(tot.retenciones)}`,
      `- TOTAL DEL MES:            ${fmtARS(tot.total)}`,
      ``,
      `DETALLE DE COMPROBANTES:`,
      ...rows.map((r, i) => `${i + 1}. [${r.fecha}] ${r.tipo} ${r.puntoVenta ? r.puntoVenta + '-' : ''}${r.numero} | ${r.emisor} (${r.cuit || '-'}) | Neto ${fmtARS(r.neto)} | IVA ${fmtARS(r.iva)} | Total ${fmtARS(r.total)}`)
    ].join('\r\n');
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 1000);
  }

  function descargarExcelMes(clienteId, periodo) {
    const cli = getClientesMap()[clienteId];
    if (!cli) return;
    const rows = getHistorial().filter((h) => h.clienteId === clienteId).map(normRow).filter((r) => r.periodo === periodo);
    if (!rows.length) { alert('No hay facturas registradas en este mes.'); return; }
    const bytes = buildWorkbookBytes(cli, periodo, rows);
    triggerDownload(
      new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      `${safeFilename(cli.nombre)}_${periodo}.xlsx`
    );
  }

  async function descargarZipMes(clienteId, periodo) {
    if (typeof JSZip === 'undefined') { alert('JSZip no está cargado.'); return; }
    const cli = getClientesMap()[clienteId];
    if (!cli) return;
    const rows = getHistorial().filter((h) => h.clienteId === clienteId).map(normRow).filter((r) => r.periodo === periodo);
    if (!rows.length) { alert('No hay facturas registradas en este mes.'); return; }

    const zip = new JSZip();
    const folderName = `${safeFilename(cli.nombre)}_${periodo}`;
    const folder = zip.folder(folderName);
    folder.file(`Comprobantes_${periodo}.xlsx`, buildWorkbookBytes(cli, periodo, rows));
    folder.file(`Libro_IVA_Digital_ARCA_${periodo}.txt`, buildArcaTxt(rows));
    folder.file(`Importar_Xubio_Colppy_${periodo}.csv`, buildXubioCsv(rows));
    folder.file(`Importar_Tango_${periodo}.csv`, buildTangoCsv(rows));
    folder.file(`Resumen_Mensual_${periodo}.txt`, buildResumenTxt(cli, periodo, rows));

    const blob = await zip.generateAsync({ type: 'blob' });
    triggerDownload(blob, `${folderName}.zip`);
  }

  async function descargarTodoHistorialCliente(clienteId) {
    if (typeof JSZip === 'undefined') { alert('JSZip no está cargado.'); return; }
    const cli = getClientesMap()[clienteId];
    if (!cli) return;
    const rows = getHistorial().filter((h) => h.clienteId === clienteId).map(normRow);
    if (!rows.length) { alert('Esta carpeta todavía no tiene facturas registradas.'); return; }

    const grupos = agruparPorMes(rows);
    const zip = new JSZip();
    const root = zip.folder(safeFilename(cli.nombre));
    Object.keys(grupos).sort().forEach((per) => {
      const sub = root.folder(per);
      const list = grupos[per];
      sub.file(`Comprobantes_${per}.xlsx`, buildWorkbookBytes(cli, per, list));
      sub.file(`Libro_IVA_Digital_ARCA_${per}.txt`, buildArcaTxt(list));
      sub.file(`Importar_Xubio_Colppy_${per}.csv`, buildXubioCsv(list));
      sub.file(`Importar_Tango_${per}.csv`, buildTangoCsv(list));
      sub.file(`Resumen_Mensual_${per}.txt`, buildResumenTxt(cli, per, list));
    });

    const blob = await zip.generateAsync({ type: 'blob' });
    triggerDownload(blob, `Legajo_Completo_${safeFilename(cli.nombre)}.zip`);
  }

  async function descargarTodoEstudioMes(periodo) {
    if (typeof JSZip === 'undefined') { alert('JSZip no está cargado.'); return; }
    const clientes = getClientesMap();
    const allRows = getHistorial().map(normRow).filter((r) => !periodo || r.periodo === periodo);
    if (!allRows.length) { alert('Todavía no hay facturas guardadas en carpetas para ese período.'); return; }

    const zip = new JSZip();
    const perTag = periodo || 'Todo_El_Historial';
    const root = zip.folder(`FiscoIA_Estudio_${perTag}`);

    const porCliente = {};
    allRows.forEach((r) => {
      if (!porCliente[r.clienteId]) porCliente[r.clienteId] = [];
      porCliente[r.clienteId].push(r);
    });

    const resumenGlobal = [];
    Object.keys(porCliente).forEach((cid) => {
      const cli = clientes[cid] || { id: cid, nombre: cid, cuit: '' };
      const cRows = porCliente[cid];
      const tot = calcularTotales(cRows);
      resumenGlobal.push({
        Cliente: cli.nombre,
        CUIT: cli.cuit || '-',
        Periodo: perTag,
        Comprobantes: tot.cantidad,
        Neto: Number(tot.neto.toFixed(2)),
        IVA: Number(tot.iva.toFixed(2)),
        Percepciones: Number(tot.percepciones.toFixed(2)),
        Retenciones: Number(tot.retenciones.toFixed(2)),
        Total: Number(tot.total.toFixed(2))
      });

      const grupos = agruparPorMes(cRows);
      const cFolder = root.folder(safeFilename(cli.nombre));
      Object.keys(grupos).sort().forEach((per) => {
        const target = periodo ? cFolder : cFolder.folder(per);
        const list = grupos[per];
        target.file(`Comprobantes_${per}.xlsx`, buildWorkbookBytes(cli, per, list));
        target.file(`Libro_IVA_Digital_ARCA_${per}.txt`, buildArcaTxt(list));
        target.file(`Importar_Xubio_Colppy_${per}.csv`, buildXubioCsv(list));
        target.file(`Importar_Tango_${per}.csv`, buildTangoCsv(list));
        target.file(`Resumen_Mensual_${per}.txt`, buildResumenTxt(cli, per, list));
      });
    });

    if (typeof XLSX !== 'undefined' && resumenGlobal.length) {
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(resumenGlobal), 'Resumen_Estudio');
      root.file(`00_Resumen_General_${perTag}.xlsx`, XLSX.write(wb, { bookType: 'xlsx', type: 'array' }));
    }

    const blob = await zip.generateAsync({ type: 'blob' });
    triggerDownload(blob, `FiscoIA_Estudio_${perTag}.zip`);
  }

  function eliminarComprobante(id) {
    if (!confirm('¿Eliminar este comprobante del historial mensual del cliente?')) return;
    const hist = getHistorial().filter((h) => h.id !== id);
    saveHistorial(hist);
    render();
  }

  function abrirModalNuevoCliente() {
    const nombre = prompt('Nombre o Razón Social de la nueva carpeta de cliente:\n(Ej: Kiosco Sarmiento o Distribuidora Paraná SRL)');
    if (!nombre || !nombre.trim()) return;
    const cuit = prompt('CUIT del cliente (opcional, podés dejarlo vacío):') || '';
    const id = crearClienteRapido(nombre.trim(), cuit.trim(), '');
    if (id) {
      carpetaAbiertaId = id;
      mesSeleccionado = null;
      render();
      mostrarToastCarpeta(`✓ Carpeta "${nombre.trim()}" creada y seleccionada como activa`, id, null);
    }
  }

  function abrirModalFacturaManual(clienteId) {
    const cli = getClientesMap()[clienteId];
    if (!cli) return;
    const emisor = prompt(`Agregar factura manual a "${cli.nombre}"\n1/4 · Proveedor / Emisor:`);
    if (!emisor || !emisor.trim()) return;
    const fecha = prompt('2/4 · Fecha del comprobante (DD/MM/AAAA):', new Date().toLocaleDateString('es-AR')) || new Date().toLocaleDateString('es-AR');
    const netoStr = prompt('3/4 · Importe Neto gravado (solo números, ej: 100000):', '0') || '0';
    const ivaStr = prompt('4/4 · Importe IVA (solo números, ej: 21000):', '0') || '0';
    const neto = parseNumero(netoStr);
    const iva = parseNumero(ivaStr);
    registrarFacturaEnCarpeta(clienteId, {
      archivo: 'Carga_Manual',
      fecha,
      emisor: emisor.trim(),
      tipoComprobante: iva > 0 ? 'FC-A' : 'FC-C',
      neto,
      iva,
      total: neto + iva
    }, { origen: 'manual' });
    mesSeleccionado = detectarPeriodoYM(fecha);
    render();
  }

  function abrirCarpetaCliente(clienteId, periodo) {
    carpetaAbiertaId = clienteId;
    mesSeleccionado = periodo || null;
    if (typeof window.switchTab === 'function') window.switchTab('carpetas');
    render();
  }

  // =========================================================================
  // RENDERIZADO DEL PANEL "📁 CARPETAS"
  // =========================================================================
  function render() {
    syncSelectoresCliente();
    const root = document.getElementById('panel-carpetas');
    if (!root) return;

    const clientes = getClientesLista();
    const historialNorm = getHistorial().map(normRow);

    // Todos los meses existentes en el estudio
    const mesesEstudio = Array.from(new Set(historialNorm.map((r) => r.periodo))).sort().reverse();

    if (carpetaAbiertaId) {
      const cli = getClientesMap()[carpetaAbiertaId];
      if (!cli) {
        carpetaAbiertaId = null;
      } else {
        renderVistaCliente(root, cli, historialNorm.filter((r) => r.clienteId === cli.id));
        return;
      }
    }

    // VISTA NIVEL 1: GRILLA DE CARPETAS POR CLIENTE
    const filtrados = clientes.filter((c) => {
      if (!filtroTexto) return true;
      const q = filtroTexto.toLowerCase();
      return String(c.nombre || '').toLowerCase().includes(q) || String(c.cuit || '').toLowerCase().includes(q);
    });

    const totalFacturasEstudio = historialNorm.length;
    const totalMontoEstudio = historialNorm.reduce((s, r) => s + r.total, 0);

    root.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:14px;padding-bottom:14px;border-bottom:1px solid var(--border);">
        <div>
          <div class="section-title" style="margin-bottom:4px;">📁 Carpetas por Cliente y Mes</div>
          <div style="font-size:12.5px;color:var(--text-dim);">
            Cada factura que analizás en el <strong>Chat</strong> o en <strong>Lotes (50 PDFs)</strong> se suma automáticamente al mes del cliente elegido · <strong>${totalFacturasEstudio}</strong> comprobantes acumulados (${fmtARS(totalMontoEstudio)})
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <button type="button" id="carp-btn-nuevo" style="background:linear-gradient(135deg,#10B981,#059669);color:#03150E;border:none;border-radius:9px;padding:9px 14px;font-size:12.5px;font-weight:700;cursor:pointer;">+ Nueva Carpeta</button>
          ${mesesEstudio.length ? `
            <select id="carp-mes-estudio" style="background:var(--surface2);color:var(--text);border:1px solid var(--border);border-radius:9px;padding:8px 10px;font-size:12.5px;">
              <option value="">Todos los meses</option>
              ${mesesEstudio.map((m) => `<option value="${esc(m)}">${esc(labelPeriodo(m))}</option>`).join('')}
            </select>
            <button type="button" id="carp-btn-zip-estudio" style="background:var(--surface2);color:var(--text);border:1px solid rgba(52,211,153,.4);border-radius:9px;padding:8px 13px;font-size:12.5px;font-weight:600;cursor:pointer;">📦 Descargar Estudio (.ZIP)</button>
          ` : ''}
        </div>
      </div>

      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
        <input type="search" id="carp-search" value="${esc(filtroTexto)}" placeholder="Buscar carpeta por nombre o CUIT..." style="flex:1;min-width:220px;background:var(--surface2);border:1px solid var(--border);border-radius:9px;padding:9px 13px;color:var(--text);font-size:13px;">
        <span style="font-size:12px;color:var(--text-dim);">Guardado 100% local en tu navegador · Bajá a tu PC cuando quieras</span>
      </div>

      ${filtrados.length === 0 ? `
        <div style="background:var(--surface2);border:1px dashed var(--border);border-radius:14px;padding:34px 20px;text-align:center;">
          <div style="font-size:32px;margin-bottom:8px;">📁</div>
          <div style="font-weight:700;font-size:15px;color:var(--text);margin-bottom:6px;">Todavía no creaste carpetas de clientes</div>
          <div style="font-size:13px;color:var(--text-dim);max-width:460px;margin:0 auto 16px;">Creá una carpeta para cada cliente de tu estudio. Luego, cada factura que pase por el agente o por Lotes se irá sumando sola a su historial mensual lista para descargar en Excel o ZIP.</div>
          <button type="button" id="carp-btn-nuevo-empty" style="background:linear-gradient(135deg,#10B981,#059669);color:#03150E;border:none;border-radius:9px;padding:10px 18px;font-size:13px;font-weight:700;cursor:pointer;">+ Crear mi primera carpeta de cliente</button>
        </div>
      ` : `
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px;">
          ${filtrados.map((c) => {
            const cRows = historialNorm.filter((r) => r.clienteId === c.id);
            const tot = calcularTotales(cRows);
            const meses = Object.keys(agruparPorMes(cRows)).sort().reverse();
            const esActivo = c.id === getClienteActivoId();
            return `
              <div class="carpeta-card" data-cid="${esc(c.id)}" style="background:var(--surface2);border:1px solid ${esActivo ? '#10B981' : 'var(--border)'};border-radius:14px;padding:16px;display:flex;flex-direction:column;justify-content:space-between;gap:12px;cursor:pointer;transition:transform .16s ease,border-color .16s ease;">
                <div>
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:8px;">
                    <span style="font-size:22px;">📁</span>
                    ${esActivo ? '<span style="background:rgba(16,185,129,.16);color:#34D399;font-size:10.5px;font-weight:700;padding:3px 8px;border-radius:999px;">ACTIVO EN CHAT</span>' : `<button type="button" class="btn-activar-carp" data-cid="${esc(c.id)}" style="background:transparent;border:1px solid var(--border);color:var(--text-dim);font-size:10.5px;padding:3px 8px;border-radius:999px;cursor:pointer;">Usar en chat</button>`}
                  </div>
                  <div style="font-weight:700;font-size:15px;color:var(--text);margin-bottom:2px;">${esc(c.nombre)}</div>
                  <div style="font-size:11.5px;color:var(--text-dim);font-family:var(--mono,monospace);">${c.cuit ? 'CUIT ' + esc(c.cuit) : 'Sin CUIT cargado'}</div>
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;padding-top:10px;border-top:1px solid var(--border);font-size:12px;">
                  <div><span style="color:var(--text-dim);display:block;font-size:10.5px;">Comprobantes</span><strong style="color:var(--text);">${tot.cantidad} (${meses.length} ${meses.length === 1 ? 'mes' : 'meses'})</strong></div>
                  <div style="text-align:right;"><span style="color:var(--text-dim);display:block;font-size:10.5px;">Total acumulado</span><strong style="color:#34D399;">${fmtARS(tot.total)}</strong></div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `}
    `;

    const btnN = root.querySelector('#carp-btn-nuevo');
    if (btnN) btnN.onclick = abrirModalNuevoCliente;
    const btnNE = root.querySelector('#carp-btn-nuevo-empty');
    if (btnNE) btnNE.onclick = abrirModalNuevoCliente;
    const btnZE = root.querySelector('#carp-btn-zip-estudio');
    if (btnZE) {
      btnZE.onclick = () => {
        const sel = root.querySelector('#carp-mes-estudio');
        descargarTodoEstudioMes(sel ? sel.value : '');
      };
    }
    const search = root.querySelector('#carp-search');
    if (search) {
      search.oninput = (e) => {
        filtroTexto = e.target.value;
        render();
        const s2 = document.getElementById('carp-search');
        if (s2) { s2.focus(); s2.setSelectionRange(s2.value.length, s2.value.length); }
      };
    }
    root.querySelectorAll('.btn-activar-carp').forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation();
        setClienteActivo(b.dataset.cid);
        render();
      };
    });
    root.querySelectorAll('.carpeta-card').forEach((card) => {
      card.onclick = () => {
        carpetaAbiertaId = card.dataset.cid;
        mesSeleccionado = null;
        render();
      };
    });
  }

  function renderVistaCliente(root, cli, allRows) {
    const grupos = agruparPorMes(allRows);
    const meses = Object.keys(grupos).sort().reverse();
    if (!mesSeleccionado || !grupos[mesSeleccionado]) {
      mesSeleccionado = meses[0] || detectarPeriodoYM('');
    }
    const rowsMes = grupos[mesSeleccionado] || [];
    const totMes = calcularTotales(rowsMes);
    const esActivo = cli.id === getClienteActivoId();

    root.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;padding-bottom:14px;border-bottom:1px solid var(--border);">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <button type="button" id="carp-volver" style="background:var(--surface2);border:1px solid var(--border);color:var(--text);border-radius:8px;padding:7px 12px;font-size:12.5px;font-weight:600;cursor:pointer;">← Todas las carpetas</button>
          <div>
            <div style="font-size:17px;font-weight:800;color:var(--text);">📁 ${esc(cli.nombre)}</div>
            <div style="font-size:11.5px;color:var(--text-dim);">${cli.cuit ? 'CUIT ' + esc(cli.cuit) + ' · ' : ''}${allRows.length} comprobantes en ${meses.length} ${meses.length === 1 ? 'mes' : 'meses'}</div>
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" id="carp-set-activo" style="background:${esActivo ? 'rgba(16,185,129,.18)' : 'var(--surface2)'};border:1px solid ${esActivo ? '#10B981' : 'var(--border)'};color:${esActivo ? '#34D399' : 'var(--text)'};border-radius:8px;padding:8px 12px;font-size:12px;font-weight:600;cursor:pointer;">${esActivo ? '✓ Activo en Chat y Lotes' : 'Activar para sumar facturas'}</button>
          <button type="button" id="carp-add-manual" style="background:var(--surface2);border:1px solid var(--border);color:var(--text);border-radius:8px;padding:8px 12px;font-size:12px;font-weight:600;cursor:pointer;">+ Factura manual</button>
          ${allRows.length ? `<button type="button" id="carp-zip-todo-cli" style="background:var(--surface2);border:1px solid rgba(96,165,250,.4);color:#93C5FD;border-radius:8px;padding:8px 12px;font-size:12px;font-weight:600;cursor:pointer;">🗂️ Todo el historial (.ZIP)</button>` : ''}
        </div>
      </div>

      <!-- SUBCARPETAS POR MES -->
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <span style="font-size:12px;color:var(--text-dim);font-weight:600;">Meses:</span>
        ${meses.length ? meses.map((m) => `
          <button type="button" class="carp-mes-tab" data-mes="${esc(m)}" style="background:${m === mesSeleccionado ? 'linear-gradient(135deg,#10B981,#059669)' : 'var(--surface2)'};color:${m === mesSeleccionado ? '#03150E' : 'var(--text)'};border:1px solid ${m === mesSeleccionado ? '#10B981' : 'var(--border)'};border-radius:999px;padding:6px 13px;font-size:12px;font-weight:700;cursor:pointer;">
            📂 ${esc(labelPeriodo(m))} (${grupos[m].length})
          </button>
        `).join('') : `<span style="font-size:12.5px;color:var(--text-dim);">Aún sin facturas cargadas — activá esta carpeta y subí facturas en el Chat o en Lotes.</span>`}
      </div>

      <!-- KPIs ACUMULADOS DEL MES -->
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;">
        <div style="background:var(--surface2);border:1px solid var(--border);border-radius:12px;padding:13px;">
          <div style="font-size:11px;color:var(--text-dim);text-transform:uppercase;">Facturas (${esc(labelPeriodo(mesSeleccionado))})</div>
          <div style="font-size:20px;font-weight:800;color:var(--text);margin-top:3px;">${totMes.cantidad}</div>
        </div>
        <div style="background:var(--surface2);border:1px solid var(--border);border-radius:12px;padding:13px;">
          <div style="font-size:11px;color:var(--text-dim);text-transform:uppercase;">Neto acumulado</div>
          <div style="font-size:18px;font-weight:800;color:var(--text);margin-top:3px;">${fmtARS(totMes.neto)}</div>
        </div>
        <div style="background:var(--surface2);border:1px solid var(--border);border-radius:12px;padding:13px;">
          <div style="font-size:11px;color:var(--text-dim);text-transform:uppercase;">IVA acumulado</div>
          <div style="font-size:18px;font-weight:800;color:#60A5FA;margin-top:3px;">${fmtARS(totMes.iva)}</div>
        </div>
        <div style="background:var(--surface2);border:1px solid var(--border);border-radius:12px;padding:13px;">
          <div style="font-size:11px;color:var(--text-dim);text-transform:uppercase;">Perc. / Retenciones</div>
          <div style="font-size:18px;font-weight:800;color:#FBBF24;margin-top:3px;">${fmtARS(totMes.percepciones + totMes.retenciones)}</div>
        </div>
        <div style="background:rgba(16,185,129,.12);border:1px solid rgba(52,211,153,.4);border-radius:12px;padding:13px;">
          <div style="font-size:11px;color:#34D399;text-transform:uppercase;font-weight:700;">Total del mes</div>
          <div style="font-size:19px;font-weight:800;color:#34D399;margin-top:3px;">${fmtARS(totMes.total)}</div>
        </div>
      </div>

      <!-- ACCIONES DE DESCARGA A LA PC -->
      ${rowsMes.length ? `
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;background:var(--surface2);border:1px solid var(--border);border-radius:12px;padding:12px 14px;">
          <span style="font-size:12.5px;font-weight:700;color:var(--text);">Descargar ${esc(labelPeriodo(mesSeleccionado))} a tu PC:</span>
          <button type="button" id="carp-dl-xlsx" style="background:linear-gradient(135deg,#10B981,#059669);color:#03150E;border:none;border-radius:8px;padding:8px 14px;font-size:12.5px;font-weight:700;cursor:pointer;">📊 Excel del mes (.xlsx)</button>
          <button type="button" id="carp-dl-zip" style="background:linear-gradient(135deg,#2563EB,#1D4ED8);color:#fff;border:none;border-radius:8px;padding:8px 14px;font-size:12.5px;font-weight:700;cursor:pointer;">📦 ZIP completo (Excel + ARCA TXT + Xubio + Tango)</button>
        </div>

        <div style="overflow-x:auto;border:1px solid var(--border);border-radius:12px;background:var(--surface2);">
          <table style="width:100%;border-collapse:collapse;font-size:12.5px;min-width:680px;">
            <thead>
              <tr style="background:var(--surface);border-bottom:1px solid var(--border);text-align:left;color:var(--text-dim);font-size:11px;text-transform:uppercase;">
                <th style="padding:10px 12px;">Fecha</th>
                <th style="padding:10px 12px;">Comprobante</th>
                <th style="padding:10px 12px;">Emisor / CUIT</th>
                <th style="padding:10px 12px;text-align:right;">Neto</th>
                <th style="padding:10px 12px;text-align:right;">IVA</th>
                <th style="padding:10px 12px;text-align:right;">Total</th>
                <th style="padding:10px 12px;text-align:center;">Origen</th>
                <th style="padding:10px 10px;"></th>
              </tr>
            </thead>
            <tbody>
              ${rowsMes.slice().reverse().map((r) => `
                <tr style="border-bottom:1px solid var(--border);">
                  <td style="padding:9px 12px;white-space:nowrap;">${esc(r.fecha)}</td>
                  <td style="padding:9px 12px;white-space:nowrap;"><strong>${esc(r.tipo)}</strong>${r.numero ? ' ' + esc((r.puntoVenta ? r.puntoVenta + '-' : '') + r.numero) : ''}</td>
                  <td style="padding:9px 12px;">${esc(r.emisor)}${r.cuit ? '<div style="font-size:11px;color:var(--text-dim);">' + esc(r.cuit) + '</div>' : ''}</td>
                  <td style="padding:9px 12px;text-align:right;white-space:nowrap;">${fmtARS(r.neto)}</td>
                  <td style="padding:9px 12px;text-align:right;white-space:nowrap;color:#60A5FA;">${fmtARS(r.iva)}</td>
                  <td style="padding:9px 12px;text-align:right;white-space:nowrap;font-weight:700;color:#34D399;">${fmtARS(r.total)}</td>
                  <td style="padding:9px 12px;text-align:center;"><span style="font-size:10.5px;padding:2px 7px;border-radius:999px;background:var(--surface);border:1px solid var(--border);">${esc(r.origen)}</span></td>
                  <td style="padding:9px 10px;text-align:center;"><button type="button" class="carp-del-row" data-rid="${esc(r.id)}" title="Quitar del historial" style="background:none;border:none;color:#F87171;cursor:pointer;font-size:14px;">🗑️</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : `
        <div style="background:var(--surface2);border:1px dashed var(--border);border-radius:12px;padding:26px;text-align:center;color:var(--text-dim);font-size:13px;">
          No hay comprobantes en ${esc(labelPeriodo(mesSeleccionado))}. Dejá esta carpeta activa, analizá una factura en el Chat o en Lotes y aparecerá sumada acá al instante.
        </div>
      `}
    `;

    root.querySelector('#carp-volver').onclick = () => { carpetaAbiertaId = null; render(); };
    root.querySelector('#carp-set-activo').onclick = () => { setClienteActivo(cli.id); render(); };
    root.querySelector('#carp-add-manual').onclick = () => abrirModalFacturaManual(cli.id);
    const btnAll = root.querySelector('#carp-zip-todo-cli');
    if (btnAll) btnAll.onclick = () => descargarTodoHistorialCliente(cli.id);
    const btnXlsx = root.querySelector('#carp-dl-xlsx');
    if (btnXlsx) btnXlsx.onclick = () => descargarExcelMes(cli.id, mesSeleccionado);
    const btnZip = root.querySelector('#carp-dl-zip');
    if (btnZip) btnZip.onclick = () => descargarZipMes(cli.id, mesSeleccionado);
    root.querySelectorAll('.carp-mes-tab').forEach((b) => {
      b.onclick = () => { mesSeleccionado = b.dataset.mes; render(); };
    });
    root.querySelectorAll('.carp-del-row').forEach((b) => {
      b.onclick = () => eliminarComprobante(b.dataset.rid);
    });
  }

  // Inicializar listeners de barra del Chat
  function init() {
    syncSelectoresCliente();
    const chatSel = document.getElementById('chat-cliente-activo-select');
    if (chatSel) {
      chatSel.addEventListener('change', () => setClienteActivo(chatSel.value));
    }
    const newBtn = document.getElementById('chat-nueva-carpeta-btn');
    if (newBtn) {
      newBtn.addEventListener('click', abrirModalNuevoCliente);
    }
    const verBtn = document.getElementById('chat-ver-carpeta-btn');
    if (verBtn) {
      verBtn.addEventListener('click', () => {
        const cid = getClienteActivoId();
        if (cid) abrirCarpetaCliente(cid, null);
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.FiscoCarpetas = {
    render,
    syncSelectoresCliente,
    getClienteActivoId,
    setClienteActivo,
    registrarFacturaEnCarpeta,
    autoRegistrarDesdeChat,
    autoRegistrarDesdeLote,
    abrirCarpetaCliente,
    abrirModalNuevoCliente,
    descargarExcelMes,
    descargarZipMes,
    descargarTodoHistorialCliente,
    descargarTodoEstudioMes
  };
})();
