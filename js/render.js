// Builds every table, card, chart and counter of the page from DATOS.
// Entry point: the DOMContentLoaded listener at the end of this file.

// ===== SISTEMA DE GRAFICOS =====
let datosGraficos = null;

// v3: escala de severidad coherente (rojo > naranjo > ámbar > neutro > tenue).
var BADGE_SEVERIDAD = { 'Bloqueante': 'badge-rojo', 'Crítica': 'badge-rojo', 'Alta': 'badge-naranjo', 'Normal': 'badge-amarillo', 'Menor': 'badge-gris', 'Trivial': 'badge-tenue' };
var BADGE_RESULTADO = {
    'Pasa': ['badge-verde', 'Pasa'],
    'Pasa con observaciones': ['badge-amarillo', 'Obs.'],
    'Parcial': ['badge-amarillo', 'Parcial'],
    'Falla': ['badge-rojo', 'Falla'],
    'Bloqueado': ['badge-gris', 'Bloq.'],
    'No ejecutado': ['badge-gris', 'No ejec.'],
    'Fuera de alcance': ['badge-gris', 'Fuera'],
    'Pendiente': ['badge-amarillo', 'Pendiente']
};
var SEMAFORO = {
    rojo: { badge: 'badge-rojo', texto: '🔴 Crítico', mayus: '🔴 CRÍTICO', color: 'var(--danger)' },
    amarillo: { badge: 'badge-amarillo', texto: '🟡 Amarillo', mayus: '🟡 AMARILLO', color: 'var(--warning)' },
    verde: { badge: 'badge-verde', texto: '🟢 Verde', mayus: '🟢 VERDE', color: 'var(--success)' },
    gris: { badge: 'badge-gris', texto: '⚪ Sin probar', mayus: '⚪ SIN PROBAR', color: 'var(--text-muted)' }
};

function esc(v) {
    return String(v === undefined || v === null ? '' : v)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\"/g, '&quot;');
}
function setHTML(id, html) {
    var el = document.getElementById(id);
    if (el) el.innerHTML = html;
}
function badgeResultado(r) {
    var b = BADGE_RESULTADO[r] || ['badge-gris', r || 'Sin ejecutar'];
    return '<span class="badge ' + b[0] + '">' + esc(b[1]) + '</span>';
}
function badgeSeveridad(s, texto) {
    if (!s) return '<span class="badge badge-gris"></span>';
    return '<span class="badge ' + (BADGE_SEVERIDAD[s] || 'badge-gris') + '" onclick="filtrarHallazgosPorSeveridad(\'' + esc(s) + '\')" style="cursor:pointer;">' + esc(texto || s) + '</span>';
}
function miniaturas(rutas, alt, max) {
    if (!rutas || !rutas.length) return '<span class="ev-none">—</span>';
    return rutas.slice(0, max).map(function(r) {
        if (esImagen(r)) return '<img src="' + esc(r) + '" onclick="abrirLightbox(this.src, this.alt)" class="ev-thumb" role="button" tabindex="0" loading="lazy" alt="' + esc(alt) + '">';
        var ext = (/\\.([a-z0-9]+)$/i.exec(r) || ['', 'archivo'])[1].toUpperCase();
        return '<a class="ev-file" href="' + esc(r) + '" target="_blank" rel="noopener" title="' + esc(r.replace(/^.*\//, '')) + '">📄 ' + esc(ext) + '</a>';
    }).join('') + (rutas.length > max ? '<span class="ev-more">+' + (rutas.length - max) + '</span>' : '');
}
var CLASE_REPRUEBA = { 'Persiste': 'badge-rojo', 'Reaparece': 'badge-rojo', 'Corregido': 'badge-verde', 'No se reproduce': 'badge-verde',
    'Cambió': 'badge-amarillo', 'No probado': 'badge-gris' };
function celdaReprueba(h) {
    var hist = historialReprueba(h), u = ultimaReprueba(h);
    if (!u) return '<span class="badge badge-gris">Sin reprueba</span>';
    var clase = CLASE_REPRUEBA[u.resultado] || 'badge-azul';
    var html = '<div class="reprueba"><span class="badge ' + clase + '">' + esc(u.it) + (u.resultado ? ' · ' + esc(u.resultado) : '') + '</span>' +
        '<span class="reprueba-fecha">' + esc(u.fecha) + '</span><div class="reprueba-texto">' + esc(recortar(u.texto, 140)) + '</div>';
    if (hist.length > 1 || u.texto.length > 140) {
        html += '<details class="reprueba-hist"><summary>Historial (' + hist.length + ')</summary><ul>' + hist.map(function(x) {
            return '<li><strong>' + esc(x.it) + '</strong> (' + esc(x.fecha) + ')' + (x.resultado ? ' · ' + esc(x.resultado) : '') + ': ' + esc(x.texto) + '</li>';
        }).join('') + '</ul></details>';
    }
    return html + '</div>';
}
function renderSemaforoOverview(d) {
    setHTML('r-semaforo', semaforoModulos(d).map(function(x) {
        var s = SEMAFORO[x.color];
        return '<tr><td><strong>' + esc(x.nombre) + '</strong></td><td><span class="badge ' + s.badge + '">' + s.texto +
            '</span></td><td>' + x.casos + ' casos · ' + x.activos + ' hallazgos</td></tr>';
    }).join('\n'));
}
function renderSeveridades(d) {
    var grupos = severidadesPresentes(hallazgosActivos(d));
    setHTML('r-severidad-overview', grupos.map(function(g) {
        var ids = g.items.slice(0, 3).map(function(h) { return h.id; }).join(', ');
        return '<tr><td>' + badgeSeveridad(g.sev) + '</td><td><strong>' + g.n + '</strong></td><td>' +
            (ids ? ids + (g.n > 3 ? ', etc.' : '') : '—') + '</td></tr>';
    }).join('\n'));
    setHTML('r-severidad-categorias', grupos.map(function(g) {
        var ej = g.items.slice(0, 3).map(function(h) { return esc(h.id + ': ' + h.titulo.slice(0, 60)); }).join('; ');
        var evH = d.hallazgo_evidencias || {};
        var porIt = contar(g.items, function(h) { var u = ultimaReprueba(h); return u ? u.it : 'Sin reprueba'; });
        var sinEv = g.items.filter(function(h) { return h.tipo === 'Defecto' && !(evH[h.id] || []).length; }).length;
        var seg = Object.keys(porIt).sort(function(a, b) { return numIteracion(b) - numIteracion(a); }).map(function(k) {
            return '<span class="seg-chip' + (k === 'Sin reprueba' ? ' seg-alerta' : '') + '">' + esc(k) + ': ' + porIt[k] + '</span>';
        }).join(' ') + (sinEv ? ' <span class="seg-chip seg-alerta">Defectos sin evidencia: ' + sinEv + '</span>' : '');
        return '<tr><td>' + badgeSeveridad(g.sev) + '</td><td><strong>' + g.n + '</strong></td><td>' + (ej || '—') +
            '<div class="seg-col"><span class="seg-titulo">Última reprueba:</span> ' + seg + '</div></td><td><span class="badge badge-gris" onclick="filtrarHallazgosPorSeveridad(\'' + esc(g.sev) + '\')" style="cursor:pointer;">Revisar</span></td></tr>';
    }).join('\n'));
    var porModulo = contar(hallazgosActivos(d), function(h) { return h.modulo; });
    setHTML('r-modulos-categorias', Object.keys(porModulo).sort(comparar).map(function(mod) {
        return '<tr><td>' + esc(mod) + '</td><td><strong>' + porModulo[mod] +
            '</strong></td><td><span class="badge badge-gris" onclick="filtrarHallazgosPorModuloDesdeFila(this)" style="cursor:pointer;">Ver detalle</span></td></tr>';
    }).join('\n'));
    grupos.forEach(function(g) {
        var el = document.getElementById('r-inf-sev-' + g.sev);
        if (el) el.textContent = g.items.slice(0, 2).map(function(h) { return h.id; }).join(', ') + (g.n > 2 ? ', etc.' : '') || '—';
    });
}
function renderIteraciones(d) {
    var barra = function(color, n, total) {
        var w = n && total ? (100 * n / total) + '%' : '1%';
        return '<div style="flex:1; background:#e5e7eb; border-radius:4px; height:6px;"><div style="background:' + color + '; height:6px; width:' + w + '; border-radius:4px;"></div></div>';
    };
    var tarjetas = [], linea = [];
    iteracionesOrdenadas(d).forEach(function(it) {
        var ej = d.ejecucion.filter(function(e) { return e.iteracion === it.id; });
        var c = conteoResultados(ej), total = ej.length;
        tarjetas.push('<div class="card" style="padding:16px;">\n' +
            '<div style="display:flex; justify-content:space-between; margin-bottom:8px;"><div style="font-weight:700; color:var(--primary);">' + esc(it.id) + '</div><div style="font-size:11px; color:var(--text-muted);">' + esc(it.fecha) + '</div></div>\n' +
            '<div style="font-size:12px; color:var(--text-muted); margin-bottom:8px;">' + esc(it.sistema) + ' · ' + esc(it.version) + '</div>\n' +
            '<div style="display:flex; gap:4px;">\n' + barra('var(--success)', c('Pasa'), total) + '\n' +
            barra('var(--warning)', c('Pasa con observaciones'), total) + '\n' + barra('var(--danger)', c('Falla'), total) + '\n</div>\n' +
            '<div style="font-size:11px; margin-top:6px; color:var(--text-muted);">' +
            (total ? c('Pasa') + ' pasa · ' + c('Pasa con observaciones') + ' obs · ' + c('Parcial') + ' parcial · ' + c('Falla') + ' falla' : 'Sin ejecuciones de casos') +
            '</div>\n</div>');
        var punto = c('Falla') ? 'var(--danger)' : (total ? 'var(--warning)' : 'var(--text-muted)');
        var resumen = it.resumen || '';
        linea.push('<div style="display:flex; align-items:center; gap:12px; padding:16px; border-bottom:1px solid var(--border);"><div style="width:10px;height:10px;border-radius:50%;background:' + punto + ';"></div><div style="flex:1;">' +
            '<div style="font-weight:600;color:var(--text-main);">' + esc(it.id) + ' · ' + esc(it.fecha) + '</div>' +
            '<div style="font-size:12px;color:var(--text-muted);">' + esc(it.sistema) + ', ' + esc(it.version) + ', ' + esc(it.cuenta) + '</div>' +
            '<div style="font-size:12px;color:var(--text-muted);">' + esc(it.alcance) + '</div>' +
            '<div style="font-size:11px; color:var(--text-muted); margin-top:4px;">' + c('Pasa') + ' pasa · ' + c('Pasa con observaciones') + ' obs · ' + c('Parcial') + ' parcial · ' + c('Falla') + ' falla · ' +
            c('No ejecutado') + ' no ejec. · ' + c('Fuera de alcance') + ' fuera · ' + c('Bloqueado') + ' bloqueo</div>' +
            '<div style="font-size:12px; margin-top:4px;">' + esc(resumen.slice(0, 200)) + (resumen.length > 200 ? '...' : '') + '</div></div></div>');
    });
    setHTML('r-iteraciones', tarjetas.join('\n'));
    setHTML('r-timeline', linea.join('\n'));
}
function renderSuites(d) {
    var u = ultimosResultados(d), ev = d.caso_evidencias || {};
    setHTML('r-suites', d.casos.map(function(c) {
        return '<tr><td><code>' + esc(c.id) + '</code></td><td>' + esc(c.titulo) + '</td><td>' + esc(c.sistema) + '</td><td>' + esc(c.modulo) +
            '</td><td>' + esc(c.seccion_manual || '—') + '</td><td><span class="badge badge-gris">' + esc(c.tipo) + '</span></td><td>' +
            badgeResultado(u[c.id] ? u[c.id].resultado : '') + '</td><td>' + esc(c.id_anterior || '—') +
            '</td><td class="ev-col">' + miniaturas(ev[c.id], c.id, 3) + '</td></tr>';
    }).join('\n'));
}
function renderHallazgos(d) {
    var ev = d.hallazgo_evidencias || {};
    setHTML('r-hallazgos', d.hallazgos.map(function(h) {
        var u = ultimaReprueba(h), activo = esHallazgoActivo(h), sinEv = !(ev[h.id] || []).length;
        var attrs = ' data-sev="' + esc(h.severidad) + '" data-mod="' + esc(h.modulo) + '" data-estado="' + esc(h.estado) +
            '" data-activo="' + (activo ? '1' : '0') + '" data-reprueba="' + esc(u ? u.it : 'Sin reprueba') + '"';
        var evCelda = activo && sinEv && h.tipo === 'Defecto' ? '<span class="badge badge-amarillo" title="Defecto activo sin captura">Sin evidencia</span>' : miniaturas(ev[h.id], h.id, 2);
        return '<tr' + attrs + '><td><code>' + esc(h.id) + '</code></td><td>' + esc(h.titulo) + '</td><td>' + badgeSeveridad(h.severidad) + '</td><td>' + esc(h.modulo) +
            '</td><td>' + esc(h.estado) + '</td><td class="col-reprueba">' + celdaReprueba(h) + '</td><td>' + esc(h.casos || '—') + '</td><td class="ev-col">' + evCelda + '</td></tr>';
    }).join('\n'));
}
function renderBehaviors(d) {
    var u = ultimosResultados(d), porModulo = {};
    d.casos.forEach(function(c) { (porModulo[c.modulo] = porModulo[c.modulo] || []).push(c); });
    setHTML('r-behaviors', Object.keys(porModulo).sort(comparar).map(function(mod) {
        var casos = porModulo[mod].slice().sort(function(a, b) { return comparar(a.id, b.id); });
        var items = casos.slice(0, 12).map(function(c) {
            return '<li style="margin-bottom:6px;">' + badgeResultado(u[c.id] ? u[c.id].resultado : '') + ' ' + esc(c.id) + ': ' + esc(c.titulo) + '</li>';
        });
        if (casos.length > 12) items.push('<li style="margin-bottom:6px; color:var(--text-muted); font-style:italic;">... y ' + (casos.length - 12) + ' casos más</li>');
        return '<h3 style="margin-top:24px;">' + esc(mod) + ' (' + casos.length + ' casos)</h3><ul style="list-style:none; padding-left:0;">\n' + items.join('\n') + '\n</ul>';
    }).join('\n'));
}
function renderEntornos(d) {
    var its = iteracionesOrdenadas(d);
    setHTML('r-executors', its.map(function(it) {
        return '<tr><td>' + esc(it.id) + '</td><td>' + esc(it.fecha) + '</td><td>' + esc(it.cuenta) + '</td><td>' + esc(it.sistema) + '</td><td>' + esc(it.version) + '</td><td>' + esc(it.modo) + '</td></tr>';
    }).join('\n'));
    setHTML('r-environment', its.map(function(it) {
        return '<tr><td>' + esc(it.id) + '</td><td>' + esc(it.sistema) + '</td><td>' + esc(it.version) + '</td><td>' + esc(it.ambiente) + '</td><td>' + esc(it.cuenta) + '</td><td>' + esc(it.alcance) + '</td></tr>';
    }).join('\n'));
    setHTML('r-inf-entorno', its.map(function(it) {
        return '<tr><td><code>' + esc(it.id) + '</code></td><td>' + esc(it.sistema) + '</td><td>' + esc(it.version) + '</td><td>' + esc(it.ambiente) + '</td><td>' + esc(it.cuenta) + '</td><td>' + esc(it.modo) + '</td></tr>';
    }).join('\n'));
}
function renderGaleria(d) {
    var archivos = (d.archivos_evidencia || []).filter(function(f) { return EXTENSIONES_IMAGEN.test(f); });
    var grupos = {};
    archivos.forEach(function(f) {
        var m = /^EV-IT(\d+)/.exec(f), clave, etiqueta;
        if (/^EV-A/.test(f)) { clave = '0'; etiqueta = 'EV-A (AleskaAdmin)'; }
        else if (m) { clave = '1-' + ('000' + m[1]).slice(-3); etiqueta = 'EV-IT' + m[1] + ' (Iteración ' + parseInt(m[1], 10) + ')'; }
        else if (/^EV-P/.test(f)) { clave = '2'; etiqueta = 'EV-P (Informe Final)'; }
        else { clave = '3'; etiqueta = 'Otras'; }
        (grupos[clave] = grupos[clave] || { etiqueta: etiqueta, archivos: [] }).archivos.push(f);
    });
    setHTML('r-galeria', Object.keys(grupos).sort(comparar).map(function(k) {
        var g = grupos[k];
        return '<h3 style="margin-top:24px;">' + esc(g.etiqueta) + ' (' + g.archivos.length + ' imágenes)</h3><div class="evidence-grid">\n' +
            g.archivos.map(function(f) {
                var r = '03_TESTING/evidencias/' + f;
                return '<div class="ev-card" role="button" tabindex="0" aria-label="Agrandar ' + esc(f) + '" onclick="abrirLightbox(\'' + esc(r) + '\', \'' + esc(f) + '\')"><img src="' + esc(r) + '" alt="' + esc(f) +
                    '" loading="lazy"><div class="ev-card-info"><div class="ev-card-name">' + esc(f) + '</div><div class="ev-card-tipo">Clic para agrandar</div></div></div>';
            }).join('\n') + '\n</div>';
    }).join('\n'));
}
function renderInformeModulos(d) {
    var sem = semaforoModulos(d);
    setHTML('r-inf-semaforo', sem.map(function(x) {
        var s = SEMAFORO[x.color], detalle;
        var graves = x.defectos.filter(function(h) { return h.severidad === 'Bloqueante' || h.severidad === 'Crítica'; });
        if (x.color === 'rojo') detalle = graves.map(function(h) { return h.id + ': ' + h.titulo.slice(0, 50); }).join('; ');
        else if (x.color === 'amarillo') detalle = (x.abiertos['Normal'] || 0) + ' defectos normales activos';
        else if (x.color === 'verde') detalle = 'Sin defectos críticos ni normales activos';
        else detalle = 'Sin casos de prueba';
        return '<div class="semaforo-item-inf"><div class="semaforo-dot-inf" style="background: ' + s.color + ';"></div><div>' +
            '<div style="font-weight:700; color: var(--text-main);">' + esc(x.nombre) + '</div>' +
            '<div style="font-size: 12px; color: var(--text-muted);">' + s.mayus + '</div>' +
            '<div style="font-size: 11px; color: var(--text-muted);">' + esc(detalle) + '</div></div></div>';
    }).join('\n'));
    setHTML('r-inf-resultados', sem.filter(function(x) { return x.casos; }).map(function(x) {
        var s = SEMAFORO[x.color], r = function(k) { return x.resultados[k] || 0; };
        return '<tr><td><strong>' + esc(x.nombre) + '</strong></td><td>' + x.casos + '</td><td>' + r('Pasa') + '</td><td>' + r('Pasa con observaciones') +
            '</td><td>' + r('Parcial') + '</td><td>' + r('Falla') + '</td><td><span class="badge ' + s.badge + '">' + s.texto + '</span></td></tr>';
    }).join('\n'));
    var u = ultimosResultados(d);
    var fallan = d.casos.filter(function(c) { return u[c.id] && u[c.id].resultado === 'Falla'; }).sort(function(a, b) { return comparar(a.id, b.id); });
    setHTML('r-inf-fallan', fallan.length ? fallan.map(function(c) {
        return '<tr><td><code>' + esc(c.id) + '</code></td><td>' + esc(c.titulo) + '</td><td>' + esc(c.modulo) + '</td><td>' + esc(u[c.id].hallazgos || '—') + '</td></tr>';
    }).join('\n') : '<tr><td colspan="4">Ningún caso tiene «Falla» como último resultado.</td></tr>');
    var graves = defectosGraves(d);
    setHTML('r-inf-decision', graves.length
        ? '<div class="alert-rojo-inf" style="margin-top: 20px;"><strong>🔴 Decisión de liberación: NO APROBADO</strong><br>Hay ' + graves.length +
          (graves.length === 1 ? ' defecto crítico activo que impide' : ' defectos críticos activos que impiden') + ' la liberación a producción: ' +
          graves.map(function(h) { return esc(h.id + ' (' + h.titulo.slice(0, 60) + ')'); }).join('; ') + '. Se requiere corrección y re-prueba antes del despliegue.</div>'
        : '<div class="alert-amarillo-inf" style="margin-top: 20px;"><strong>🟡 Sin defectos críticos activos</strong><br>La decisión de liberación depende de los criterios de salida (sección 12).</div>');
}
function renderFiltros(d) {
    function opciones(id, valores) {
        var sel = document.getElementById(id);
        if (!sel) return;
        var primera = sel.options[0] ? sel.options[0].outerHTML : '';
        sel.innerHTML = primera + valores.map(function(v) { return '<option>' + esc(v) + '</option>'; }).join('');
    }
    function distintos(lista, clave) {
        var s = {};
        lista.forEach(function(x) { if (clave(x)) s[clave(x)] = true; });
        return Object.keys(s).sort(comparar);
    }
    opciones('filtro-sistema', distintos(d.casos, function(c) { return c.sistema; }));
    opciones('filtro-modulo', distintos(d.casos, function(c) { return c.modulo; }));
    opciones('filtro-hal-sev', distintos(d.hallazgos, function(h) { return h.severidad; }));
    opciones('filtro-hal-mod', distintos(d.hallazgos, function(h) { return h.modulo; }));
    opciones('filtro-hal-estado', ['Activos'].concat(distintos(d.hallazgos, function(h) { return h.estado; })));
    var its = distintos(d.hallazgos, function(h) { var u = ultimaReprueba(h); return u ? u.it : ''; })
        .sort(function(a, b) { return numIteracion(b) - numIteracion(a); });
    opciones('filtro-hal-reprueba', its.concat(['Sin reprueba']));
}
function recortar(texto, max) {
    texto = String(texto || '');
    if (texto.length <= max) return texto;
    var corte = texto.lastIndexOf(' ', max);
    return texto.slice(0, corte > max * 0.6 ? corte : max).replace(/[\s,;:.]+$/, '') + '…';
}
function idConAnterior(h) {
    return '<code>' + esc(h.id) + '</code>' + (h.id_anterior ? '<br><small style="color: var(--text-muted);">' + esc(h.id_anterior) + '</small>' : '');
}
function renderInformeDocumentacion(d) {
    var r = resumenDocumentacion(d);
    var n = function(estado) { return r.porEstado[estado] || 0; };
    setHTML('r-inf-doc-intro', 'Los siguientes hallazgos corresponden a inconsistencias activas entre el Manual de Usuario y la aplicación ' +
        '<span data-stat="it.ultima.version"></span>. Se presentan aparte porque requieren actualización del manual, no corrección de código.');
    setHTML('r-inf-doc', r.activos.length ? r.activos.map(function(h) {
        return '<tr><td>' + idConAnterior(h) + '</td><td>' + esc(h.titulo) + '</td><td>' + esc(h.modulo) +
            '</td><td><span class="badge badge-azul" onclick="filtrarHallazgosPorSeveridad(\'Documentación\')" style="cursor:pointer;">Documentación</span></td><td>' +
            esc(h.estado) + '</td></tr>';
    }).join('\n') : '<tr><td colspan="5">No hay hallazgos de documentación activos.</td></tr>');
    setHTML('r-inf-doc-resumen', '<div class="' + (r.activos.length ? 'alert-amarillo-inf' : 'alert-verde-inf') + '"><strong>Resumen:</strong> ' +
        r.total + ' diferencias de documentación registradas: ' + (r.total - r.activos.length) + ' resueltas (' + n('Corregido') + ' corregidas en el manual) y ' + r.activos.length +
        ' pendientes (' + n('Abierto') + ' abiertas, ' + n('Por confirmar') + ' por confirmar). Manual vigente: ' + esc(INFORME_TEXTOS.versionManual) + '.</div>');
}
function renderInformeConclusion(d) {
    var c = evaluarCriteriosSalida(d), t = INFORME_TEXTOS.criterios, doc = c.documentacion;
    var badge = { 'CUMPLE': 'badge-verde', 'PARCIAL': 'badge-amarillo', 'NO CUMPLE': 'badge-rojo' };
    var lista = function(hs) { return hs.map(function(h) { return h.id + (h.id_anterior ? ' (' + h.id_anterior.split(',')[0] + ')' : ''); }).join(', '); };
    var filas = [
        [t.ejecucion, c.sinEjecutar.length ? 'NO CUMPLE' : 'CUMPLE',
         c.sinEjecutar.length ? c.sinEjecutar.length + ' de ' + c.enAlcance + ' casos sin ejecutar o bloqueados: ' + c.sinEjecutar.slice(0, 8).join(', ') + (c.sinEjecutar.length > 8 ? '…' : '')
                              : 'Los ' + c.enAlcance + ' casos del alcance tienen resultado'],
        [t.criticos, c.graves.length ? 'NO CUMPLE' : 'CUMPLE',
         c.graves.length ? lista(c.graves) + ' sin resolver' : 'Sin defectos críticos activos'],
        (function() { var r = criterioRegresion(d); return [t.regresion.nombre, r ? r.estado : t.regresion.estado, r ? r.evidencia : t.regresion.evidencia]; })(),
        [t.documentacion, doc.activos.length ? 'PARCIAL' : 'CUMPLE',
         INFORME_TEXTOS.versionManual + ': ' + (doc.total - doc.activos.length) + ' de ' + doc.total + ' diferencias resueltas' +
         (doc.activos.length ? ', ' + doc.activos.length + ' pendientes (sección 8)' : '')],
        [t.evidencias, 'CUMPLE', '<span data-stat="ev.total"></span> capturas en carpeta evidencias/']
    ];
    var seg = criterioSeguridad(d);
    if (seg) filas.splice(2, 0, [t.seguridad, seg.estado, seg.evidencia]);
    setHTML('r-inf-criterios', filas.map(function(f) {
        var evidencia = f[2].indexOf('<span') === 0 ? f[2] : esc(f[2]);
        return '<tr><td>' + esc(f[0]) + '</td><td><span class="badge ' + badge[f[1]] + '">' + esc(f[1]) + '</span></td><td>' + evidencia + '</td></tr>';
    }).join('\n'));
    var textoSeg = seg && seg.estado !== 'CUMPLE'
        ? ' Controles de seguridad: ' + (seg.resumen.estados['Hallazgo'] || 0) + ' con hallazgo y ' + (seg.resumen.estados['Pendiente de verificación'] || 0) +
          ' pendientes de verificación (sección 10)' + (seg.graves.length ? '; requieren corrección ' + seg.graves.map(function(h) { return h.id; }).join(', ') : '') + '.'
        : '';
    var p = INFORME_TEXTOS.pasosLiberacion.map(function(x, i) { return '(' + (i + 1) + ') ' + esc(x); });
    var pasos = p.length > 1 ? p.slice(0, -1).join(', ') + ' y ' + p[p.length - 1] : p.join('');
    var html;
    if (c.graves.length) {
        html = '<div class="alert-rojo-inf" style="margin-top: 20px;"><strong>🔴 RECOMENDACIÓN: NO LIBERAR A PRODUCCIÓN</strong><br>' +
            (c.graves.length === 1 ? 'El defecto crítico ' : 'Los defectos críticos ') +
            c.graves.map(function(h) { return esc(h.id + ' (' + recortar(h.titulo, 80) + ')'); }).join('; ') +
            (c.graves.length === 1 ? ' impide' : ' impiden') + ' el despliegue.' + esc(textoSeg) + (pasos ? ' Se requiere: ' + pasos + '.' : '') + '</div>';
    } else if (c.normales || c.fallan) {
        html = '<div class="alert-amarillo-inf" style="margin-top: 20px;"><strong>🟡 RECOMENDACIÓN: LIBERAR CON CONDICIONES</strong><br>' +
            'No hay defectos críticos activos, pero quedan ' + c.normales + ' defectos normales activos y ' + c.fallan +
            ' casos con «Falla» como último resultado.' + esc(textoSeg) + (pasos ? ' Se recomienda: ' + pasos + '.' : '') + '</div>';
    } else if (seg && seg.estado === 'NO CUMPLE') {
        html = '<div class="alert-amarillo-inf" style="margin-top: 20px;"><strong>🟡 RECOMENDACIÓN: LIBERAR CON CONDICIONES</strong><br>' +
            'No hay defectos críticos ni normales activos, pero hay controles de seguridad con hallazgo.' + esc(textoSeg) + '</div>';
    } else {
        html = '<div class="alert-verde-inf" style="margin-top: 20px;"><strong>🟢 RECOMENDACIÓN: APTO PARA LIBERAR</strong><br>' +
            'No hay defectos críticos ni normales activos, y ningún caso tiene «Falla» como último resultado.</div>';
    }
    setHTML('r-inf-recomendacion', html);
}
function unirConY(lista) {
    return lista.length > 1 ? lista.slice(0, -1).join(', ') + ' y ' + lista[lista.length - 1] : lista.join('');
}
function renderInformeAlcanceMetodo(d) {
    var t = INFORME_TEXTOS, ex = t.exclusiones;
    setHTML('r-inf-exclusiones', ex.length
        ? '<div class="alert-amarillo-inf"><strong>Excluidos del alcance:</strong> ' +
          esc(unirConY(ex.map(function(x) { return x.elemento; }))) + (ex.length > 1 ? ' se consideran' : ' se considera') +
          ' fuera de alcance para esta iteración. ' + esc(unirConY(ex.map(function(x) { return x.elemento + ' ' + x.motivo; }))) + '.</div>'
        : '');
    var cl = clasificacionHallazgos(d);
    var valores = { tipos: cl.tipos.join(', '), severidades: cl.severidades.join(', '), normas: t.normas.join(', ') };
    setHTML('r-inf-metodologia', t.metodologia.map(function(m) {
        return '<li>' + esc(m.replace(/\{(\w+)\}/g, function(x, k) { return valores[k] !== undefined ? valores[k] : x; })) + '</li>';
    }).join('\n'));
    setHTML('r-inf-herramientas', t.herramientas.map(function(h) {
        return '<tr><td><strong>' + esc(h[0]) + '</strong></td><td>' + esc(h[1]) + '</td></tr>';
    }).join('\n'));
    setHTML('r-inf-resumen-intro', defectosGraves(d).length
        ? '<strong>No se recomienda liberar a producción</strong> mientras existan defectos críticos sin resolver.'
        : 'No hay defectos críticos activos; la decisión de liberación se detalla al final de esta sección.');
}
function renderInformeUltimaIteracion(d) {
    var m = movimientosUltimaIteracion(d), it = m.iteracion;
    var fila = function(campo, valor) { return '<tr><td><strong>' + esc(campo) + '</strong></td><td>' + valor + '</td></tr>'; };
    var chips = Object.keys(m.conteo).sort(function(a, b) { return m.conteo[b] - m.conteo[a]; }).map(function(k) {
        return '<span class="badge ' + (CLASE_REPRUEBA[k] || 'badge-azul') + '">' + esc(k) + ': ' + m.conteo[k] + '</span>';
    }).join(' ');
    var html = '<table class="tabla-informe"><thead><tr><th style="width:30%">Campo</th><th style="width:70%">Valor</th></tr></thead><tbody>' +
        fila('Iteración', esc((it.id || '—') + ' - ' + (it.fecha || '').split('-').reverse().join('/'))) +
        fila('Modo y cuenta', esc((it.modo || '—') + ' · ' + (it.cuenta || '—'))) +
        fila('Alcance', esc(it.alcance || '—')) +
        fila('Resumen', esc(it.resumen || '—')) +
        fila('Ejecuciones de casos', m.ejecuciones ? m.ejecuciones + ' registros' : 'Ninguna: ronda de reprueba sin casos nuevos') +
        fila('Hallazgos nuevos registrados', m.nuevos.length ? esc(m.nuevos.map(function(h) { return h.id; }).join(', ')) : 'Ninguno') +
        fila('Hallazgos reprobados', m.reprobados.length ? m.reprobados.length + ' &nbsp;' + chips : 'Ninguno') +
        '</tbody></table>';
    setHTML('r-inf-ultima', html);
    var detalle = '<p>' + esc(it.id || '—') + ' no reprobó hallazgos.</p>';
    if (m.reprobados.length) {
        detalle = '<table class="tabla-informe"><thead><tr>' +
            '<th style="width:12%">Hallazgo</th><th style="width:11%">Severidad</th><th style="width:30%">Título</th><th style="width:13%">Resultado</th><th style="width:34%">Detalle</th>' +
            '</tr></thead><tbody>' + m.reprobados.map(function(r) {
                var h = r.hallazgo;
                return '<tr><td><strong>' + esc(h.id) + '</strong></td><td>' + (h.severidad ? badgeSeveridad(h.severidad) : '—') + '</td><td>' +
                    esc(recortar(h.titulo, 90)) + '</td><td><span class="badge ' + (CLASE_REPRUEBA[r.resultado] || 'badge-azul') + '">' +
                    esc(r.reprueba.resultado || r.resultado) + '</span></td><td>' + esc(recortar(r.reprueba.texto, 160)) + '</td></tr>';
            }).join('') + '</tbody></table>';
    }
    setHTML('r-inf-reprueba', detalle);
    var reg = criterioRegresion(d);
    setHTML('r-inf-conclusion-ultima', it.id ? 'La última iteración, <strong>' + esc(it.id) + '</strong>, ' +
        (m.reprobados.length ? 'reprobó ' + m.reprobados.length + (m.reprobados.length === 1 ? ' hallazgo (' : ' hallazgos (') + esc(desgloseReprueba(m.conteo)) + ')' : 'no registró reprueba de hallazgos') +
        ', registró ' + m.ejecuciones + ' ejecuciones de casos y ' + m.nuevos.length + ' hallazgos nuevos' +
        (reg ? '; criterio de regresión: <strong>' + esc(reg.estado) + '</strong>.' : '.') : '');
}
function renderInformeSeveridadEjemplos(d) {
    setHTML('r-inf-sev-ejemplos', ejemplosPorSeveridad(d, 3).map(function(g) {
        var ej = g.ejemplos.map(function(h) {
            return esc(h.id + (h.id_anterior ? ' (' + h.id_anterior.split(',')[0].trim() + ')' : '') + ': ' + recortar(h.titulo, 60));
        }).join('; ');
        return '<tr><td>' + badgeSeveridad(g.sev) + '</td><td><strong>' + g.n + '</strong></td><td>' + (ej || '—') + '</td></tr>';
    }).join('\n'));
}
function renderInformeCalidad(d) {
    var r = defectosPorCaracteristica(d);
    setHTML('r-inf-calidad-head', '<tr><th style="width:34%">Característica (ISO/IEC 25010)</th><th>Defectos activos</th>' +
        r.severidades.map(function(s) { return '<th>' + esc(s || 'Sin severidad') + '</th>'; }).join('') + '</tr>');
    setHTML('r-inf-calidad', r.filas.length ? r.filas.map(function(f) {
        return '<tr><td>' + (f.caracteristica === SIN_CARACTERISTICA ? '<em>' + esc(f.caracteristica) + '</em>' : '<strong>' + esc(f.caracteristica) + '</strong>') +
            '</td><td><strong>' + f.total + '</strong></td>' +
            r.severidades.map(function(s) { return '<td>' + (f.porSeveridad[s] || '—') + '</td>'; }).join('') + '</tr>';
    }).join('\n') : '<tr><td colspan="' + (2 + r.severidades.length) + '">No hay defectos activos.</td></tr>');
    setHTML('r-inf-calidad-nota', r.sinClasificar
        ? '<div class="alert-amarillo-inf"><strong>Nota:</strong> ' + r.sinClasificar + ' de ' + r.total +
          ' defectos activos no tienen característica de calidad asignada en <code>hallazgos.csv</code> (columna <code>caracteristica_calidad</code>).</div>'
        : '');
}
function renderInformeMovil(d) {
    var wm = INFORME_TEXTOS.webMovil, casos = casosMoviles(d), todos = [];
    var filas = casos.map(function(m) {
        var c = m.caso, elemento = c.titulo.replace(/\s+en ancho m[oó]vil$/i, '');
        todos = todos.concat(m.hallazgos);
        var detalle = m.hallazgos.length ? m.hallazgos.map(function(h) { return recortar(h.descripcion || h.titulo, 160); }).join(' ')
                                         : (m.nota || (m.resultado ? 'Sin hallazgos activos' : 'Sin ejecución registrada'));
        var ref = c.id + (m.resultado ? ' ' + m.resultado : '') + (m.hallazgos.length ? ', ' + m.hallazgos.map(function(h) { return h.id; }).join(', ') : '');
        return '<tr><td><strong>' + esc(elemento) + '</strong></td><td>' + esc(wm.web[c.id] || '—') + '</td><td>' +
            esc(detalle.replace(/\.$/, '') + ' (' + ref + ')') + '</td></tr>';
    }).concat(wm.sinCaso.map(function(x) {
        return '<tr><td><strong>' + esc(x.elemento) + '</strong></td><td>' + esc(x.web) + '</td><td>' + esc(x.movil) + '</td></tr>';
    }));
    setHTML('r-inf-movil', filas.join('\n'));
    var p = hallazgoPrincipal(todos);
    setHTML('r-inf-movil-alerta', p
        ? '<div class="' + (p.severidad === 'Bloqueante' || p.severidad === 'Crítica' ? 'alert-rojo-inf' : 'alert-amarillo-inf') + '"><strong>Hallazgo principal en móvil: ' +
          esc(p.id + (p.id_anterior ? ' (' + p.id_anterior.split(',')[0].trim() + ')' : '') + ', severidad ' + (p.severidad || 'sin clasificar')) + ':</strong> ' +
          esc(p.titulo + (p.casos ? ' (' + p.casos + ')' : '') + '.') + (p.accion_sugerida ? ' Acción sugerida: ' + esc(p.accion_sugerida) : '') + '</div>'
        : '<div class="alert-verde-inf"><strong>Sin hallazgos activos en móvil' + (casos.length ? '' : ' (no hay casos móviles)') + '.</strong></div>');
}
function renderInformeNoProbado(d) {
    var t = INFORME_TEXTOS;
    var fila = function(elemento, razon, estado) {
        return '<tr><td><strong>' + esc(elemento) + '</strong></td><td>' + esc(razon) + '</td><td>' +
            '<span class="badge ' + (BADGE_RESULTADO[estado] || ['badge-gris'])[0] + '">' + esc(estado) + '</span></td></tr>';
    };
    setHTML('r-inf-no-probado', t.exclusiones.map(function(x) { return fila(x.elemento, x.razon, 'Fuera de alcance'); })
        .concat(casosNoProbados(d).map(function(g) { return fila(g.ids.join(', ') + ' (' + g.modulos.join(', ') + ')', g.nota, g.resultado); }))
        .concat(movimientosUltimaIteracion(d).reprobados.filter(function(r) { return r.resultado === 'No probado'; }).map(function(r) {
            return fila(r.hallazgo.id + ' (' + r.hallazgo.modulo + ')', 'Reprueba de ' + r.reprueba.it + ': ' + r.reprueba.texto, 'No probado');
        }))
        .concat(controlesPendientesPorSeccion(d).map(function(g) {
            return fila('Seguridad: ' + g.seccion.replace(/^\d+\.\s*/, '') + ' (' + g.ids.join(', ') + ')',
                'Controles pendientes de verificación: ' + g.controles.map(function(c) { var t = c.control; return /^[A-ZÁÉÍÓÚ][a-záéíóú]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t; }).join('; ') +
                '. No se probaron porque necesitan autorización, datos de prueba o evidencia del equipo; lo que requiere cada uno está en su ficha (sección 10.3).', 'Pendiente');
        }))
        .concat(t.noProbadoOtros.map(function(x) { return fila(x.elemento, x.razon, x.estado); }))
        .join('\n'));
}
// ===== Section 10: security controls (controles.csv) =====
var BADGE_CONTROL = { 'Verificado': 'badge-verde', 'Hallazgo': 'badge-rojo', 'Pendiente de verificación': 'badge-amarillo', 'Pendiente': 'badge-amarillo', 'No aplica': 'badge-gris' };
var CLASE_FICHA = { 'Verificado': 'est-verificado', 'Hallazgo': 'est-hallazgo', 'Pendiente de verificación': 'est-pendiente' };
function badgeControl(e) {
    return '<span class="badge ' + (BADGE_CONTROL[e] || 'badge-gris') + '">' + esc(e === 'Pendiente de verificación' ? 'Pendiente' : (e || '—')) + '</span>';
}
function listaHallazgos(v) {
    var ids = rutasLista(v);
    return ids.length ? ids.map(function(id) { return '<strong>' + esc(id) + '</strong>'; }).join(', ') : '—';
}
function renderInformeControles(d) {
    var r = resumenControles(d);
    if (!r.total) {
        setHTML('r-inf-seg-intro', 'No hay controles registrados (03_TESTING/datos/controles.csv).');
        return;
    }
    var n = function(e) { return r.estados[e] || 0; };
    var fechas = r.lista.map(function(c) { return c.revisado_en; }).filter(function(x, i, a) { return x && a.indexOf(x) === i; }).sort(function(x, y) { return numIteracion(x) - numIteracion(y); });
    setHTML('r-inf-seg-intro', 'Revisión de los controles de la <strong>Guía de seguridad para desarrollo y revisión</strong> ' +
        '(autorización y aislamiento, recuperación de contraseña, sesión, navegador y transporte, evidencia y entrega). ' +
        'Cada control tiene un caso permitido, un caso denegado y su evidencia, en el formato «Control revisado» de la guía. ' +
        'Revisado en ' + esc(unirConY(fechas)) + '. Los controles pendientes no se probaron a propósito: exigen autorización, datos de prueba o evidencia del equipo, y cada uno indica qué hace falta.');
    var tarjeta = function(valor, color, etiqueta, sub) {
        return '<div class="stat-card-inf"><div class="valor" style="color:' + color + ';">' + valor + '</div><div class="etiqueta">' + etiqueta + '</div><div class="sub">' + sub + '</div></div>';
    };
    setHTML('r-inf-seg-tarjetas',
        tarjeta(r.total, 'var(--primary-dark)', 'Controles revisados', r.secciones.length + ' secciones de la guía') +
        tarjeta(n('Verificado'), 'var(--success)', 'Verificados', 'con evidencia reproducible') +
        tarjeta(n('Hallazgo'), 'var(--danger)', 'Con hallazgo', hallazgosDeControles(d).length + ' hallazgos activos asociados') +
        tarjeta(n('Pendiente de verificación'), 'var(--warning)', 'Pendientes', 'requieren autorización o al equipo') +
        tarjeta(n('No aplica'), 'var(--text-muted)', 'No aplican', 'con motivo'));
    var total = { total: 0, estados: {} };
    setHTML('r-inf-seg-secciones', r.secciones.map(function(s) {
        total.total += s.total;
        var celda = function(e) { total.estados[e] = (total.estados[e] || 0) + (s.estados[e] || 0); return '<td>' + (s.estados[e] ? badgeControl(e).replace(/>[^<]*</, '>' + s.estados[e] + '<') : '—') + '</td>'; };
        return '<tr><td><strong>' + esc(s.seccion) + '</strong></td><td>' + s.total + '</td>' + ESTADOS_CONTROL.map(celda).join('') + '</tr>';
    }).join('\n') + '<tr><td><strong>Total</strong></td><td><strong>' + total.total + '</strong></td>' +
        ESTADOS_CONTROL.map(function(e) { return '<td><strong>' + (total.estados[e] || 0) + '</strong></td>'; }).join('') + '</tr>');
    var seccionActual = '';
    setHTML('r-inf-seg-matriz', r.lista.map(function(c) {
        var cab = '';
        if (c.seccion !== seccionActual) {
            seccionActual = c.seccion;
            cab = '<tr><td colspan="7" style="background:#f8fafc;"><strong>' + esc(c.seccion) + '</strong></td></tr>';
        }
        return cab + '<tr><td><strong>' + esc(c.id) + '</strong></td><td>' + esc(c.control) + '</td><td>' + badgeControl(c.codigo) + '</td><td>' +
            badgeControl(c.automatizada) + '</td><td>' + badgeControl(c.desplegado) + '</td><td>' + badgeControl(c.estado) + '</td><td>' + listaHallazgos(c.hallazgos) + '</td></tr>';
    }).join('\n'));
    var vias = function(v) {
        var x = r.vias[v], k = function(e) { return x[e] || 0; };
        return k('Verificado') + ' verificado' + (k('Verificado') === 1 ? '' : 's') + ', ' + k('Hallazgo') + ' con hallazgo, ' + k('Pendiente') + ' pendiente' + (k('Pendiente') === 1 ? '' : 's') + ' y ' + k('No aplica') + ' no aplica' + (k('No aplica') === 1 ? '' : 'n');
    };
    var hs = hallazgosDeControles(d);
    setHTML('r-inf-seg-alerta',
        '<div class="alert-amarillo-inf"><strong>Lectura de la matriz.</strong> Código: ' + vias('codigo') + '. Prueba automatizada: ' + vias('automatizada') +
        '. Entorno desplegado: ' + vias('desplegado') + '.</div>' +
        (hs.length ? '<div class="alert-rojo-inf"><strong>Hallazgos de seguridad activos (' + hs.length + '):</strong> ' + hs.map(function(h) {
            return esc(h.id) + ' ' + (h.severidad ? '(' + esc(h.severidad) + ')' : '') + ': ' + esc(recortar(h.titulo, 90));
        }).join('; ') + '.</div>' : ''));
    var fila = function(campo, valor) { return '<tr><th>' + esc(campo) + '</th><td>' + valor + '</td></tr>'; };
    seccionActual = '';
    setHTML('r-inf-seg-fichas', r.lista.map(function(c) {
        var cab = '';
        if (c.seccion !== seccionActual) { seccionActual = c.seccion; cab = '<div class="seg-seccion-titulo">' + esc(c.seccion) + '</div>'; }
        var ev = rutasLista(c.evidencia).map(function(x) { return x.replace(/^.*\//, ''); });
        var evid = (ev.length ? '<div class="ev-list">' + ev.map(esc).join('<br>') + '</div>' : '') +
            (c.casos ? 'Casos: ' + esc(c.casos) + '. ' : '') + (c.hallazgos ? 'Hallazgos: ' + esc(c.hallazgos) + '.' : '') ||
            '—';
        return cab + '<div class="ficha-control ' + (CLASE_FICHA[c.estado] || '') + '"><div class="ficha-cab"><strong>' + esc(c.id + ' · ' + c.control) + '</strong>' +
            '<span class="vias"><span class="via">Código ' + badgeControl(c.codigo) + '</span><span class="via">Automatizada ' + badgeControl(c.automatizada) +
            '</span><span class="via">Entorno ' + badgeControl(c.desplegado) + '</span><span class="via"><strong>Estado</strong> ' + badgeControl(c.estado) + '</span></span></div><table>' +
            fila('Funcionalidad, entrada y recurso protegido', esc(c.funcionalidad_recurso)) +
            fila('Permiso o regla esperada', esc(c.regla_esperada)) +
            fila('Versión y entorno comprobados', esc(c.version_entorno)) +
            fila('Caso permitido y resultado', esc(c.caso_permitido)) +
            fila('Caso denegado o fallo de dependencia y efecto observado', esc(c.caso_denegado)) +
            fila('Evidencia reproducible', evid) +
            fila('Acción pendiente y criterio para cerrarla', esc(c.accion_criterio_cierre || '—') + (c.requiere ? '<br><em>Requiere: ' + esc(c.requiere) + '</em>' : '')) +
            '</table></div>';
    }).join('\n'));
}
function aplicarTextos() {
    if (typeof INFORME_TEXTOS === 'undefined') return;
    document.querySelectorAll('[data-texto]').forEach(function(el) {
        var v = el.getAttribute('data-texto').split('.').reduce(function(o, k) { return o && o[k]; }, INFORME_TEXTOS);
        el.textContent = Array.isArray(v) ? v.join(' · ') : (v === undefined ? '' : v);
    });
}
function renderizarPanel() {
    if (typeof DATOS === 'undefined' || !DATOS) return;
    [renderFiltros, renderFiltrosV3, renderAlertas, renderParaRevisar, renderDistribucion, renderListaHallazgos, renderSemaforoOverview, renderSeveridades, renderIteraciones, renderSuites,
     renderBehaviors, renderEntornos, renderGaleria, renderInformeModulos, renderInformeUltimaIteracion, renderInformeAlcanceMetodo, renderInformeSeveridadEjemplos, renderInformeCalidad,
     renderInformeDocumentacion, renderInformeMovil, renderInformeControles, renderInformeNoProbado, renderInformeConclusion].forEach(function(fn) {
        try { fn(DATOS); } catch (err) { console.error('Error al generar el panel (' + fn.name + '):', err); }
    });
    if (typeof aplicarFiltrosHallazgos === 'function') aplicarFiltrosHallazgos();
}
function aplicarEstadisticas() {
    if (typeof DATOS === 'undefined' || !DATOS) return;
    var st = calcularEstadisticas(DATOS);
    document.querySelectorAll('[data-stat]').forEach(function(el) {
        var k = el.getAttribute('data-stat');
        el.textContent = st[k] !== undefined ? st[k] : 0;
    });
}
function dibujarGraficoModulos(datos) {
    const svg = document.getElementById('svg-modulos');
    if (!svg || !datos) return;
    const items = Object.entries(datos.casosPorModulo).sort(function(a, b) { return b[1] - a[1]; });
    const total = datos.totales.casos;
    const max = Math.max.apply(null, items.map(function(item) { return item[1]; }));
    const barWidth = 45;
    const gap = 20;
    const topOffset = 50;
    const bottomOffset = 70;
    svg.innerHTML = '';
    svg.innerHTML += '<line x1="70" y1="330" x2="620" y2="330" stroke="#e5e7eb" stroke-width="2"/>';
    svg.innerHTML += '<line x1="70" y1="50" x2="70" y2="330" stroke="#e5e7eb" stroke-width="2"/>';
    items.forEach(function(item, i) {
        const modulo = item[0];
        const valor = item[1];
        const x = 70 + i * (barWidth + gap);
        const barHeight = (valor / max) * 260;
        const y = 330 - barHeight;
        const color = modulo === 'Configuración' ? '#dc2626' : (modulo === 'Ficha clínica' || modulo === 'Ingresos' ? '#f59e0b' : '#1e3a8a');
        const pct = ((valor / total) * 100).toFixed(1);
        svg.innerHTML += '<rect x="' + x + '" y="' + y + '" width="' + barWidth + '" height="' + barHeight + '" fill="' + color + '" rx="4" onmouseover="mostrarTooltip(event, \'' + modulo.replace(/'/g, "\\'") + '\', ' + valor + ', ' + pct + ')" onmouseout="ocultarTooltip()" style="cursor:pointer;"/>';
        svg.innerHTML += '<text x="' + (x + barWidth/2) + '" y="348" font-size="11" fill="#6b7280" text-anchor="middle">' + modulo + '</text>';
        svg.innerHTML += '<text x="' + (x + barWidth/2) + '" y="' + (y - 6) + '" font-size="11" fill="#374151" font-weight="bold" text-anchor="middle">' + valor + '</text>';
    });
}
function dibujarGraficoSeveridad(datos) {
    const svg = document.getElementById('svg-severidad');
    if (!svg || !datos) return;
    const items = Object.entries(datos.hallazgosPorSeveridad).sort(function(a, b) { return b[1] - a[1]; });
    const total = datos.totales.hallazgos;
    const max = Math.max.apply(null, items.map(function(item) { return item[1]; }));
    const barWidth = 90;
    const gap = 30;
    const topOffset = 50;
    const bottomOffset = 60;
    const colores = {
        'Critica': '#dc2626',
        'Normal': '#6b7280',
        'Menor': '#f59e0b',
        'Trivial': '#e5e7eb',
        'Documentacion': '#2563eb'
    };
    svg.innerHTML = '';
    svg.innerHTML += '<line x1="70" y1="340" x2="620" y2="340" stroke="#e5e7eb" stroke-width="2"/>';
    svg.innerHTML += '<line x1="70" y1="50" x2="70" y2="340" stroke="#e5e7eb" stroke-width="2"/>';
    items.forEach(function(item, i) {
        const sev = item[0];
        const valor = item[1];
        const x = 70 + i * (barWidth + gap);
        const barHeight = (valor / max) * 260;
        const y = 340 - barHeight;
        const color = colores[sev] || '#94a3b8';
        const pct = ((valor / total) * 100).toFixed(1);
        svg.innerHTML += '<rect x="' + x + '" y="' + y + '" width="' + barWidth + '" height="' + barHeight + '" fill="' + color + '" rx="4" onmouseover="mostrarTooltip(event, \'' + sev.replace(/'/g, "\\'") + '\', ' + valor + ', ' + pct + ')" onmouseout="ocultarTooltip()" style="cursor:pointer;"/>';
        svg.innerHTML += '<text x="' + (x + barWidth/2) + '" y="358" font-size="11" fill="#6b7280" text-anchor="middle">' + sev + '</text>';
        svg.innerHTML += '<text x="' + (x + barWidth/2) + '" y="' + (y - 6) + '" font-size="12" fill="#374151" font-weight="bold" text-anchor="middle">' + valor + '</text>';
    });
}
function dibujarGraficoIteraciones(datos) {
    const svg = document.getElementById('svg-iteraciones');
    if (!svg || !datos) return;
    const items = Object.entries(datos.tendencia).sort(function(a, b) { return a[0].localeCompare(b[0]); });
    const chartWidth = 800, chartHeight = 260;
    const topOffset = 50;
    const bottomOffset = 60;
    const leftOffset = 90;
    svg.innerHTML = '';
    svg.innerHTML += '<line x1="' + leftOffset + '" y1="340" x2="890" y2="340" stroke="#e5e7eb" stroke-width="2"/>';
    svg.innerHTML += '<line x1="' + leftOffset + '" y1="50" x2="' + leftOffset + '" y2="340" stroke="#e5e7eb" stroke-width="2"/>';
    items.forEach(function(item, i) {
        const it = item[0];
        const stats = item[1];
        const x = leftOffset + (i / Math.max(items.length - 1, 1)) * chartWidth;
        const pct = stats.total > 0 ? (stats.pasa / stats.total) * 100 : 0;
        const y = 340 - (pct / 100) * chartHeight;
        if (i > 0) {
            const prev = items[i - 1];
            const prevPct = prev[1].total > 0 ? (prev[1].pasa / prev[1].total) * 100 : 0;
            const prevX = leftOffset + ((i - 1) / Math.max(items.length - 1, 1)) * chartWidth;
            const prevY = 340 - (prevPct / 100) * chartHeight;
            svg.innerHTML += '<line x1="' + prevX + '" y1="' + prevY + '" x2="' + x + '" y2="' + y + '" stroke="#1e3a8a" stroke-width="3"/>';
        }
        svg.innerHTML += '<circle cx="' + x + '" cy="' + y + '" r="5" fill="#1e3a8a" onmouseover="mostrarTooltip(event, \'' + it.replace(/'/g, "\\'") + '\', ' + stats.pasa + ', ' + pct.toFixed(1) + ')" onmouseout="ocultarTooltip()" style="cursor:pointer;"/>';
        svg.innerHTML += '<text x="' + x + '" y="360" font-size="10" fill="#6b7280" text-anchor="middle">' + it + '</text>';
        svg.innerHTML += '<text x="' + x + '" y="' + (y - 8) + '" font-size="10" fill="#374151" font-weight="bold" text-anchor="middle">' + pct.toFixed(0) + '%</text>';
    });
    [0, 25, 50, 75, 100].forEach(function(pct) {
        const y = 340 - (pct / 100) * chartHeight;
        svg.innerHTML += '<text x="' + (leftOffset - 10) + '" y="' + (y + 4) + '" font-size="10" fill="#6b7280" text-anchor="end">' + pct + '%</text>';
    });
}
function generarGraficos() {
    datosGraficos = obtenerDatosGraficos();
    if (!datosGraficos) {
        alert('No hay datos disponibles');
        return;
    }
    document.getElementById('badge-mod-total').textContent = datosGraficos.totales.casos + ' casos';
    document.getElementById('badge-hal-total').textContent = datosGraficos.totales.hallazgos + ' hallazgos activos';
    document.getElementById('badge-it-total').textContent = datosGraficos.totales.iteraciones + ' iteraciones';
    dibujarGraficoModulos(datosGraficos);
    dibujarGraficoSeveridad(datosGraficos);
    dibujarGraficoIteraciones(datosGraficos);
}
var tooltipEl = null;
function mostrarTooltip(event, etiqueta, valor, pct) {
    if (!tooltipEl) {
        tooltipEl = document.createElement('div');
        tooltipEl.className = 'svg-tooltip';
        document.body.appendChild(tooltipEl);
    }
    tooltipEl.textContent = etiqueta + ': ' + valor + ' (' + pct.toFixed(1) + '%)';
    tooltipEl.style.opacity = '1';
    tooltipEl.style.left = (event.clientX + 15) + 'px';
    tooltipEl.style.top = (event.clientY + 15) + 'px';
}
function ocultarTooltip() {
    if (tooltipEl) tooltipEl.style.opacity = '0';
}
window.addEventListener('DOMContentLoaded', function() {
    renderizarPanel();
    aplicarEstadisticas();
    aplicarTextos();
    if (typeof restaurarVistaDesdeUrl === 'function') restaurarVistaDesdeUrl();
    setTimeout(function() {
        if (typeof DATOS !== 'undefined' && DATOS) {
            generarGraficos();
        }
    }, 500);
});

// ===== v3: hallazgos como sección principal =====
var BADGE_VERIFICACION = { 'Confirmado': 'badge-confirmado', 'Impacto por confirmar': 'badge-amarillo' };
function badgeSev(s) {
    return '<span class="badge ' + (BADGE_SEVERIDAD[s] || 'badge-tenue') + '">' + esc(s || 'Sin severidad') + '</span>';
}
function badgeVerif(v) {
    if (!v) return '<span class="badge badge-tenue">Sin indicar</span>';
    return '<span class="badge ' + (BADGE_VERIFICACION[v] || 'badge-gris') + '">' + esc(v) + '</span>';
}
function nombreEvidencia(r) { return String(r).replace(/^.*\//, ''); }
function enlacesEvidencia(rutas) {
    if (!rutas || !rutas.length) return '<span class="ev-none">Sin evidencia</span>';
    return '<ul class="ev-lista">' + rutas.map(function(r) {
        var n = esc(nombreEvidencia(r));
        return '<li>' + (esImagen(r)
            ? '<button type="button" class="ev-enlace" onclick="abrirLightbox(\'' + esc(r) + '\', \'' + n + '\')">' + n + '</button>'
            : '<a class="ev-enlace" href="' + esc(r) + '" target="_blank" rel="noopener">' + n + '</a>') + '</li>';
    }).join('') + '</ul>';
}
function celdaRepruebaCorta(h) {
    var u = ultimaReprueba(h);
    if (!u) return '<span class="badge badge-tenue">Sin reprueba</span>';
    return '<span class="badge ' + (CLASE_REPRUEBA[resultadoBase(u.resultado)] || 'badge-azul') + '">' + esc(u.it) + (u.resultado ? ' · ' + esc(resultadoBase(u.resultado)) : '') + '</span>';
}
function textoNotaPorConfirmar(h) {
    return porConfirmar(h)
        ? 'Se trata como ' + esc(String(h.severidad).toLowerCase()) + ' hasta confirmar el impacto. Si al confirmarlo resulta menor, la severidad baja y se deja registrado.'
        : '';
}
function renderAlertas(d) {
    var graves = alertasAtencion(d), seg = seguridadEnObservacion(d), ev = d.hallazgo_evidencias || {};
    var its = iteracionesOrdenadas(d), ultima = (its[its.length - 1] || {}).id || '';
    var cab = '<div class="alertas-cab"><h3 class="alertas-titulo" id="titulo-alertas">' +
        (graves.length ? 'Requieren atención' : 'Sin hallazgos críticos abiertos') + '</h3>' +
        '<p>' + (graves.length
            ? 'Hallazgos críticos o bloqueantes abiertos. Son los primeros que se vuelven a revisar en cada iteración.'
            : (ultima ? 'No hay hallazgos críticos ni bloqueantes abiertos después de ' + esc(ultima) + '.' : 'Todavía no hay iteraciones registradas.')) + '</p></div>';
    var tarjetas = graves.map(function(h) {
        var rev = revisionEnUltimaIteracion(d, h), nota = textoNotaPorConfirmar(h);
        return '<article class="alerta" id="alerta-' + esc(h.id) + '">' +
            '<div class="alerta-meta">' + badgeSev(h.severidad) + badgeVerif(h.verificacion) +
            '<span class="alerta-ref"><code>' + esc(h.id) + '</code> · ' + esc(h.modulo) + ' · detectado en ' + esc(h.detectado_en) + '</span></div>' +
            '<h4 class="alerta-hallazgo">' + esc(h.titulo) + '</h4>' +
            '<p class="alerta-explica">' + esc(h.fundamento || h.descripcion) + '</p>' +
            (nota ? '<p class="alerta-nota">' + nota + '</p>' : '') +
            '<dl class="alerta-datos">' +
            '<div><dt>Quién corrige</dt><dd>' + esc(h.corrige_en || 'Sin indicar') + '</dd></div>' +
            '<div><dt>Qué hacer</dt><dd>' + esc(h.accion_sugerida || 'Sin indicar') + '</dd></div>' +
            '<div><dt>Revisión</dt><dd class="rev-' + rev.estado + '">' + esc(rev.texto) + '</dd></div>' +
            '<div><dt>Evidencia</dt><dd>' + enlacesEvidencia(ev[h.id]) + '</dd></div></dl>' +
            '<button type="button" class="btn-sec" onclick="abrirHallazgo(\'' + esc(h.id) + '\')">Ver ficha completa</button>' +
            '</article>';
    }).join('');
    var obs = seg.length ? '<div class="observacion"><h4 class="observacion-titulo">Seguridad, severidad normal (' + seg.length + ')</h4>' +
        '<p>Abiertos y sin riesgo crítico demostrado. Se reprueban en cada iteración junto con los críticos.</p><ul>' + seg.map(function(h) {
            return '<li><button type="button" class="obs-item" onclick="abrirHallazgo(\'' + esc(h.id) + '\')"><code>' + esc(h.id) + '</code>' +
                '<span class="obs-tit">' + esc(h.titulo) + '</span><span class="obs-quien">' + esc(h.corrige_en || '') + '</span>' +
                (porConfirmar(h) ? badgeVerif(h.verificacion) : '') + '</button></li>';
        }).join('') + '</ul></div>' : '';
    var chip = document.getElementById('chip-criticos');
    if (chip) chip.classList.toggle('hay-graves', graves.length > 0);
    setHTML('r-alertas', '<section class="alertas' + (graves.length ? '' : ' alertas-calma') + '" aria-labelledby="titulo-alertas">' + cab + tarjetas + obs + '</section>');

    // Resumen: versión corta con enlace a la ficha.
    var corta = graves.length ? '<section class="alertas alertas-compacta" aria-labelledby="titulo-alertas-res">' +
        '<div class="alertas-cab"><h3 class="alertas-titulo" id="titulo-alertas-res">Requieren atención</h3></div><ul class="alertas-filas">' +
        graves.map(function(h) {
            return '<li>' + badgeSev(h.severidad) + badgeVerif(h.verificacion) + '<code>' + esc(h.id) + '</code><span class="obs-tit">' + esc(h.titulo) +
                '</span><button type="button" class="btn-sec" onclick="abrirHallazgo(\'' + esc(h.id) + '\', true)">Ver alerta</button></li>';
        }).join('') + '</ul>' +
        (seg.length ? '<p class="alertas-pie">Además hay ' + seg.length + ' hallazgos de seguridad de severidad normal abiertos. <button type="button" class="enlace" onclick="irAAlertas()">Ver lista</button></p>' : '') +
        '</section>' : '';
    setHTML('r-alertas-resumen', corta);

    // Informe, sección 5: versión imprimible.
    var inf = graves.length ? '<div class="alertas-inf"><h3>Alertas que requieren atención</h3>' + graves.map(function(h) {
        var rev = revisionEnUltimaIteracion(d, h), nota = textoNotaPorConfirmar(h);
        var fila = function(c, v) { return '<tr><th>' + c + '</th><td>' + v + '</td></tr>'; };
        return '<table class="tabla-alerta-inf"><caption><code>' + esc(h.id) + '</code> ' + esc(h.titulo) + '</caption><tbody>' +
            fila('Severidad', badgeSev(h.severidad) + ' ' + badgeVerif(h.verificacion) + (nota ? '<div class="alerta-nota">' + nota + '</div>' : '')) +
            fila('Qué significa', esc(h.fundamento || h.descripcion)) +
            fila('Quién corrige', esc(h.corrige_en || 'Sin indicar')) +
            fila('Qué hacer', esc(h.accion_sugerida || 'Sin indicar')) +
            fila('Revisión', esc(rev.texto)) +
            fila('Evidencia', (ev[h.id] || []).map(function(r) { return '<code>' + esc(nombreEvidencia(r)) + '</code>'; }).join('<br>') || 'Sin evidencia') +
            '</tbody></table>';
    }).join('') + (seg.length ? '<p class="nota-seg">También siguen abiertos ' + seg.length + ' hallazgos de seguridad de severidad normal: ' +
        esc(seg.map(function(h) { return h.id; }).join(', ')) + '. Se detallan en la sección 10.</p>' : '') + '</div>' : '';
    setHTML('r-inf-alertas', inf);
}
function renderDistribucion(d) {
    var activos = hallazgosActivos(d), c = contar(activos, function(h) { return h.severidad || ''; });
    var segs = ORDEN_SEVERIDAD_LISTA.filter(function(s) { return c[s]; });
    setHTML('r-hal-dist', segs.map(function(s) {
        var clase = 'sev-' + (s ? s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase() : 'ninguna');
        return '<button type="button" class="dist-seg ' + clase + '" style="flex-grow:' + c[s] + '" onclick="filtrarHallazgosPorSeveridad(\'' + esc(s || 'Sin severidad') + '\')"' +
            ' title="Ver los ' + c[s] + ' hallazgos activos de severidad ' + esc(s || 'sin indicar') + '"><span class="dist-n">' + c[s] + '</span><span class="dist-l">' + esc(s || 'Sin severidad') + '</span></button>';
    }).join(''));
}
function renderListaHallazgos(d) {
    var ev = d.hallazgo_evidencias || {};
    setHTML('lista-hallazgos', hallazgosOrdenados(d).map(function(h) {
        var u = ultimaReprueba(h), activo = esHallazgoActivo(h), evs = ev[h.id] || [], hist = historialReprueba(h), sub = subestado(d, h);
        var attrs = ' data-sev="' + esc(h.severidad || 'Sin severidad') + '" data-mod="' + esc(h.modulo) + '" data-estado="' + esc(h.estado) +
            '" data-activo="' + (activo ? '1' : '0') + '" data-reprueba="' + esc(u ? u.it : 'Sin reprueba') +
            '" data-corrige="' + esc(rolesCorrige(h).join('|')) + '" data-verif="' + esc(h.verificacion || 'Sin indicar') + '" data-sub="' + esc(sub) + '"';
        var bloque = function(t, v) { return v ? '<div class="det-bloque"><h5>' + t + '</h5>' + v + '</div>' : ''; };
        var historial = hist.length ? '<ol class="det-hist">' + hist.slice().reverse().map(function(x) {
            return '<li><strong>' + esc(x.it) + '</strong> <span class="det-fecha">' + esc(x.fecha) + '</span>' + (x.resultado ? ' · ' + esc(x.resultado) : '') + '<br>' + esc(x.texto) + '</li>';
        }).join('') + '</ol>' : '<p class="det-texto">Sin reprueba registrada.</p>';
        var miniat = evs.filter(esImagen).slice(0, 4).map(function(r) {
            return '<img src="' + esc(r) + '" class="ev-thumb ev-thumb-l" role="button" tabindex="0" loading="lazy" alt="' + esc(h.id + ' · ' + nombreEvidencia(r)) + '" onclick="abrirLightbox(this.src, this.alt)">';
        }).join('');
        var sinEv = activo && !evs.length && h.tipo === 'Defecto';
        return '<details class="hal-item' + (activo ? '' : ' hal-cerrado') + (esGrave(h) && activo ? ' hal-grave' : '') + '" id="hal-' + esc(h.id) + '"' + attrs + '>' +
            '<summary class="hal-fila"><span class="hal-c-sev">' + badgeSev(h.severidad) + '</span><code class="hal-c-id">' + esc(h.id) + '</code>' +
            '<span class="hal-c-tit"><span class="hal-tit">' + esc(h.titulo) + '</span><span class="hal-meta"><span class="sub sub-' + claseSub(sub) + '">' + esc(sub) + '</span> · ' + esc(h.modulo) +
            (h.corrige_en ? ' · ' + esc(h.corrige_en) : '') + '</span></span>' +
            '<span class="hal-c-verif">' + (h.tipo === 'Defecto' || h.verificacion ? badgeVerif(h.verificacion) : '<span class="badge badge-tenue">' + esc(h.tipo) + '</span>') + '</span>' +
            '<span class="hal-c-rep">' + celdaRepruebaCorta(h) + '</span>' +
            '<span class="hal-c-ev' + (sinEv ? ' ev-falta' : '') + '" title="' + (sinEv ? 'Defecto activo sin evidencia' : evs.length + ' evidencias') + '">' + (sinEv ? 'Falta' : evs.length) + '</span></summary>' +
            '<div class="hal-detalle"><div class="det-col">' +
            bloque('Qué se observó', '<p class="det-texto">' + esc(h.descripcion) + '</p>') +
            bloque('Por qué importa', h.fundamento ? '<p class="det-texto">' + esc(h.fundamento) + '</p>' : '') +
            bloque('Qué hacer', h.accion_sugerida ? '<p class="det-texto">' + esc(h.accion_sugerida) + '</p>' : '') +
            '<dl class="det-datos"><div><dt>Tipo</dt><dd>' + esc(h.tipo) + '</dd></div><div><dt>Prioridad</dt><dd>' + esc(h.prioridad || '—') + '</dd></div>' +
            '<div><dt>Estado</dt><dd>' + esc(h.estado) + '</dd></div><div><dt>Detectado en</dt><dd>' + esc(h.detectado_en || '—') + '</dd></div>' +
            '<div><dt>Característica</dt><dd>' + esc(h.caracteristica_calidad || '—') + '</dd></div><div><dt>Casos</dt><dd>' + esc(h.casos || '—') + '</dd></div>' +
            (h.id_anterior ? '<div><dt>ID anterior</dt><dd>' + esc(h.id_anterior) + '</dd></div>' : '') + '</dl>' +
            '</div><div class="det-col">' + bloque('Prueba automática', bloquePrueba(d, h)) + bloque('Reprueba (más reciente primero)', historial) +
            bloque('Evidencias', (miniat ? '<div class="det-miniaturas">' + miniat + '</div>' : '') + enlacesEvidencia(evs)) +
            '</div></div></details>';
    }).join(''));
}
function renderFiltrosV3(d) {
    function opciones(id, valores) {
        var sel = document.getElementById(id);
        if (!sel) return;
        var primera = sel.options[0] ? sel.options[0].outerHTML : '';
        sel.innerHTML = primera + valores.map(function(v) { return '<option>' + esc(v) + '</option>'; }).join('');
    }
    function distintos(clave) {
        var s = {};
        d.hallazgos.forEach(function(h) { s[clave(h)] = true; });
        return Object.keys(s);
    }
    opciones('filtro-hal-sev', distintos(function(h) { return h.severidad || 'Sin severidad'; })
        .sort(function(a, b) { return rango(ORDEN_SEVERIDAD_LISTA, a === 'Sin severidad' ? '' : a) - rango(ORDEN_SEVERIDAD_LISTA, b === 'Sin severidad' ? '' : b); }));
    var roles = {};
    d.hallazgos.forEach(function(h) { rolesCorrige(h).forEach(function(r) { roles[r] = true; }); });
    opciones('filtro-hal-corrige', Object.keys(roles).sort(comparar));
    opciones('filtro-hal-verif', distintos(function(h) { return h.verificacion || 'Sin indicar'; }).sort(comparar));
    opciones('filtro-hal-sub', distintos(function(h) { return subestado(d, h); }).sort(function(a, b) { return SUBESTADOS.indexOf(a) - SUBESTADOS.indexOf(b); }));
    var estado = document.getElementById('filtro-hal-estado');
    if (estado) { estado.innerHTML = '<option>Activos</option><option>Todos</option>' + distintos(function(h) { return h.estado; }).sort(comparar).map(function(v) { return '<option>' + esc(v) + '</option>'; }).join(''); }
}

function claseSub(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '-'); }
// Vista «Para revisar»: el plan de reprueba de la próxima iteración, en orden.
function renderParaRevisar(d) {
    var grupos = planParaRevisar(d), its = iteracionesOrdenadas(d), ultima = (its[its.length - 1] || {}).id || '';
    var total = grupos.reduce(function(n, g) { return n + g.items.length; }, 0);
    var filas = grupos.filter(function(g) { return g.items.length; }).map(function(g, i) {
        return '<li class="plan-grupo"><span class="plan-orden">' + (i + 1) + '</span><div class="plan-cuerpo"><div class="plan-cab"><strong>' + esc(g.nombre) +
            '</strong><span class="plan-n">' + g.items.length + '</span><span class="plan-motivo">' + esc(g.motivo) + '</span></div><div class="plan-ids">' +
            g.items.map(function(h) {
                return '<button type="button" class="plan-id" title="' + esc(h.titulo) + '" onclick="abrirHallazgo(\'' + esc(h.id) + '\')">' + esc(h.id) + '</button>';
            }).join('') + '</div></div></li>';
    }).join('');
    setHTML('r-para-revisar', '<div class="lista-cab"><h3 class="bloque-titulo" id="titulo-plan">Para revisar en la próxima iteración</h3>' +
        '<button type="button" class="btn-sec" onclick="copiarPlan()">Copiar plan como texto</button></div>' +
        '<p class="plan-intro">' + total + ' hallazgos, en el orden en que conviene reprobarlos' + (ultima ? ' después de ' + esc(ultima) : '') + '. Clic en un ID para abrir su ficha.</p>' +
        '<ol class="plan">' + filas + '</ol>');
}
function textoPlan(d) {
    var its = iteracionesOrdenadas(d), ultima = (its[its.length - 1] || {}).id || '';
    return 'Plan de reprueba después de ' + ultima + '\n' + planParaRevisar(d).filter(function(g) { return g.items.length; }).map(function(g, i) {
        return '\n' + (i + 1) + '. ' + g.nombre + ' (' + g.items.length + ')\n' + g.items.map(function(h) {
            return '   [ ] ' + h.id + ' · ' + (h.severidad || 'Sin severidad') + ' · ' + h.titulo;
        }).join('\n');
    }).join('\n') + '\n';
}

// «Frontend y Backend (API)» cuenta para los dos: el filtro Quién corrige muestra cada rol por separado.
function rolesCorrige(h) { return h.corrige_en ? h.corrige_en.split(/\s+y\s+/).map(function(r) { return r.trim(); }) : ['Sin indicar']; }

// v3: bloque «Prueba automática» de la ficha. Sale de pruebas.csv (resumir_pruebas.py): qué prueba lo comprueba,
// el resultado de la última corrida y el comando para repetirla después de un arreglo.
var CLASE_PRUEBA = { 'Pasa': 'badge-verde', 'Falla': 'badge-rojo', 'Omitida': 'badge-gris' };
var SIGNIFICA_PRUEBA = {
    'Falla': 'La comprobación sigue detectando el problema.',
    'Pasa': 'La comprobación ya no detecta el problema; falta registrarlo como verificado en una iteración.',
    'Omitida': 'No se pudo comprobar en esa corrida.'
};
// El significado depende del estado del hallazgo: una prueba que pasa en un hallazgo ya verificado confirma que sigue
// corregido; una que falla en un verificado es una posible regresión.
function significaPrueba(resultado, h) {
    var activo = ['Abierto', 'En progreso', 'Reabierto'].indexOf(h.estado) >= 0;
    if (resultado === 'Pasa' && h.estado === 'Verificado') return 'La comprobación confirma que sigue corregido.';
    if (resultado === 'Pasa' && !activo) return 'La comprobación no detecta el problema.';
    if (resultado === 'Falla' && h.estado === 'Verificado') return 'Atención: la comprobación vuelve a detectar el problema en un hallazgo verificado (posible regresión).';
    if (resultado === 'Falla' && !activo) return 'La comprobación detecta el problema (hallazgo descartado o aceptado).';
    return SIGNIFICA_PRUEBA[resultado] || '';
}
function bloquePrueba(d, h) {
    var ps = (d.pruebas || []).filter(function(p) { return p.hallazgo === h.id; });
    if (!ps.length) return '<p class="det-texto det-tenue">Sin prueba automática: se revisa a mano en cada iteración.</p>';
    return ps.map(function(p) {
        return '<div class="prueba-auto">' +
            '<div class="prueba-cab"><span class="badge ' + (CLASE_PRUEBA[p.resultado] || 'badge-gris') + '">' + esc(p.resultado) + '</span>' +
            '<span class="prueba-cuando">' + esc(p.iteracion) + (p.fecha ? ' · ' + esc(fechaCorta(p.fecha)) : '') + '</span></div>' +
            '<p class="prueba-nombre">' + esc(p.prueba) + '</p>' +
            '<p class="prueba-archivo"><code>' + esc(p.archivo) + ':' + esc(p.linea) + '</code> · proyecto ' + esc(p.proyecto) + '</p>' +
            (p.detalle ? '<p class="prueba-detalle">' + esc(p.detalle) + '</p>' : '') +
            '<p class="prueba-significa">' + esc(significaPrueba(p.resultado, h)) + '</p>' +
            '<div class="prueba-comando"><code>' + esc(p.comando) + '</code><button type="button" class="btn-sec btn-mini" data-comando="' + esc(p.comando) + '" onclick="copiarComando(this)">Copiar comando</button></div>' +
            '<p class="prueba-ayuda">PowerShell, en la carpeta <code>03_TESTING\\pruebas</code>. La primera vez: <code>npm run instalar</code> y <code>npm run login</code>.</p>' +
            '</div>';
    }).join('');
}
function fechaCorta(f) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(f || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : f; }
