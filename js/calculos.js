// Business rules and statistics computed from DATOS (no DOM access).
// Keep these rules in sync with the report rules documented in LEEME.md.

// ===== Data-driven rendering: every table, list and card below is built from DATOS =====
// To add an iteration, update the CSVs in datos and run actualizar_panel.py.
var ORDEN_SEVERIDAD = ['Bloqueante', 'Crítica', 'Normal', 'Menor', 'Trivial'];
function comparar(a, b) { return a < b ? -1 : (a > b ? 1 : 0); }
function contar(lista, clave) {
    var c = {};
    lista.forEach(function(x) { var k = clave(x); c[k] = (c[k] || 0) + 1; });
    return c;
}
function numIteracion(id) { return parseInt(String(id).replace(/\D/g, ''), 10) || 0; }
function iteracionesOrdenadas(d) {
    return d.iteraciones.slice().sort(function(a, b) { return numIteracion(a.id) - numIteracion(b.id); });
}
function ultimosResultados(d) {
    var u = {};
    d.ejecucion.forEach(function(e) {
        var p = u[e.caso];
        if (!p || numIteracion(e.iteracion) >= numIteracion(p.iteracion)) u[e.caso] = e;
    });
    return u;
}
function hallazgosActivos(d) { return d.hallazgos.filter(esHallazgoActivo); }
var EXTENSIONES_IMAGEN = /\.(png|jpe?g|gif|webp)$/i;

// Acepta también «IT-10 (01/12/2026, build …):» (texto extra tras una coma), para no perder la reprueba.
var PATRON_NOTA_IT = /(IT-\d{2}) \((\d{2}\/\d{2}(?:\/\d{4})?)(?:,[^)]*)?\):\s*/g;
function historialReprueba(h) {
    var nota = String(h.nota_estado || ''), marcas = [], m;
    PATRON_NOTA_IT.lastIndex = 0;
    while ((m = PATRON_NOTA_IT.exec(nota))) marcas.push({ it: m[1], fecha: m[2], ini: m.index, fin: PATRON_NOTA_IT.lastIndex });
    return marcas.map(function(x, i) {
        var texto = nota.slice(x.fin, i + 1 < marcas.length ? marcas[i + 1].ini : nota.length).trim();
        var r = /^([^:.;]{2,24}):\s*/.exec(texto);
        return { it: x.it, fecha: x.fecha, resultado: r ? r[1].trim() : '', texto: r ? texto.slice(r[0].length) : texto };
    });
}
function ultimaReprueba(h) {
    var hist = historialReprueba(h), ultima = null;
    hist.forEach(function(x) { if (!ultima || numIteracion(x.it) >= numIteracion(ultima.it)) ultima = x; });
    return ultima;
}
function resultadoBase(r) { return String(r || '').replace(/\s*\(.*\)\s*$/, '').trim(); }
function movimientosUltimaIteracion(d) {
    var orden = iteracionesOrdenadas(d);
    return movimientosIteracion(d, orden[orden.length - 1] || {});
}
function movimientosIteracion(d, it) {
    var reprobados = [], conteo = {};
    d.hallazgos.forEach(function(h) {
        historialReprueba(h).forEach(function(x) {
            if (x.it !== it.id) return;
            var base = resultadoBase(x.resultado) || 'Sin resultado';
            reprobados.push({ hallazgo: h, reprueba: x, resultado: base });
            conteo[base] = (conteo[base] || 0) + 1;
        });
    });
    reprobados.sort(function(a, b) { return comparar(a.hallazgo.id, b.hallazgo.id); });
    return { iteracion: it, reprobados: reprobados, conteo: conteo,
             nuevos: d.hallazgos.filter(function(h) { return h.detectado_en === it.id; }).sort(function(a, b) { return comparar(a.id, b.id); }),
             ejecuciones: d.ejecucion.filter(function(e) { return e.iteracion === it.id; }).length };
}
function desgloseReprueba(conteo) {
    return Object.keys(conteo).sort(function(a, b) { return conteo[b] - conteo[a]; })
        .map(function(k) { return k + ': ' + conteo[k]; }).join(' · ');
}
var REPRUEBA_CORREGIDO = ['Corregido', 'No se reproduce'], REPRUEBA_PERSISTE = ['Persiste', 'Reaparece'];
// A Descartado finding that persists is an accepted risk: it is reported, but it does not fail the regression.
// «Aceptado» (team decision) also counts as an accepted risk.
function esRiesgoAceptado(r) {
    return r.resultado === 'Aceptado' || (r.hallazgo.estado === 'Descartado' && REPRUEBA_PERSISTE.indexOf(r.resultado) !== -1);
}
function evaluarRegresion(d, it) {
    var m = movimientosIteracion(d, it);
    var aceptados = m.reprobados.filter(esRiesgoAceptado);
    var evaluables = m.reprobados.filter(function(r) { return !esRiesgoAceptado(r); });
    var conteo = contar(evaluables, function(r) { return r.resultado; });
    var cuenta = function(lista) { return lista.reduce(function(s, k) { return s + (conteo[k] || 0); }, 0); };
    var n = evaluables.length, ok = cuenta(REPRUEBA_CORREGIDO), persisten = cuenta(REPRUEBA_PERSISTE);
    return { it: it, n: n, ok: ok, conteo: conteo, aceptados: aceptados,
             estado: !n ? null : (ok === n ? 'CUMPLE' : (persisten && !ok ? 'NO CUMPLE' : 'PARCIAL')) };
}
function criterioRegresion(d) {
    var orden = iteracionesOrdenadas(d), ultima = orden[orden.length - 1];
    if (!ultima) return null;
    var fecha = function(it) { return (it.fecha || '').split('-').reverse().join('/'); };
    var nota = function(r) {
        return r.aceptados.length ? ' Riesgos aceptados que siguen igual: ' + r.aceptados.map(function(x) { return x.hallazgo.id; }).join(', ') + '.' : '';
    };
    var r = evaluarRegresion(d, ultima);
    if (r.n) return { estado: r.estado, evidencia: ultima.id + ' (' + fecha(ultima) + ') reprobó ' + r.n + ' hallazgos: ' +
                      desgloseReprueba(r.conteo) + '. Corregidos: ' + r.ok + '.' + nota(r) };
    // The last iteration re-tested no corrections: report the most recent one that did.
    for (var i = orden.length - 2; i >= 0; i--) {
        var p = evaluarRegresion(d, orden[i]);
        if (!p.n) continue;
        return { estado: p.estado, evidencia: ultima.id + ' no reprobó correcciones.' + nota(r) + ' Última regresión: ' + p.it.id + ' (' + fecha(p.it) +
                 ') reprobó ' + p.n + ' hallazgos: ' + desgloseReprueba(p.conteo) + '. Corregidos: ' + p.ok + '.' +
                 (p.aceptados.length ? ' Además, ' + p.aceptados.length + ' riesgos aceptados por el equipo (' + p.aceptados.map(function(x) { return x.hallazgo.id; }).join(', ') + ').' : '') };
    }
    return null;
}

// ===== Security controls (controles.csv, Guía de seguridad para desarrollo y revisión) =====
var ESTADOS_CONTROL = ['Verificado', 'Hallazgo', 'Pendiente de verificación', 'No aplica'];
function controles(d) { return (d.controles || []).slice().sort(function(a, b) { return comparar(a.id, b.id); }); }
function resumenControles(d) {
    var lista = controles(d), secciones = [], porSeccion = {};
    lista.forEach(function(c) {
        if (!porSeccion[c.seccion]) { porSeccion[c.seccion] = { seccion: c.seccion, total: 0, estados: {} }; secciones.push(porSeccion[c.seccion]); }
        var s = porSeccion[c.seccion];
        s.total++;
        s.estados[c.estado] = (s.estados[c.estado] || 0) + 1;
    });
    var vias = {};
    ['codigo', 'automatizada', 'desplegado'].forEach(function(v) { vias[v] = contar(lista, function(c) { return c[v]; }); });
    return { lista: lista, total: lista.length, estados: contar(lista, function(c) { return c.estado; }), secciones: secciones, vias: vias };
}
// Active security findings: those linked to controls with «Hallazgo» plus any active finding classified as Seguridad.
function hallazgosDeControles(d) {
    var porId = {}, vistos = {};
    d.hallazgos.forEach(function(h) { porId[h.id] = h; });
    var hs = d.hallazgos.filter(function(h) { return esHallazgoActivo(h) && h.caracteristica_calidad === 'Seguridad'; });
    hs.forEach(function(h) { vistos[h.id] = true; });
    controles(d).filter(function(c) { return c.estado === 'Hallazgo'; }).forEach(function(c) {
        rutasLista(c.hallazgos).forEach(function(id) {
            var h = porId[id];
            if (h && !vistos[id] && esHallazgoActivo(h)) { vistos[id] = true; hs.push(h); }
        });
    });
    return hs.sort(function(a, b) { return ORDEN_SEVERIDAD.indexOf(a.severidad) - ORDEN_SEVERIDAD.indexOf(b.severidad) || comparar(a.id, b.id); });
}
function rutasLista(v) { return String(v || '').split(',').map(function(x) { return x.trim(); }).filter(Boolean); }
function criterioSeguridad(d) {
    var r = resumenControles(d);
    if (!r.total) return null;
    var n = function(e) { return r.estados[e] || 0; };
    var hs = hallazgosDeControles(d);
    var graves = hs.filter(function(h) { return ['Bloqueante', 'Crítica', 'Normal'].indexOf(h.severidad) !== -1; });
    var estado = graves.length ? 'NO CUMPLE' : (n('Hallazgo') || n('Pendiente de verificación') ? 'PARCIAL' : 'CUMPLE');
    return { estado: estado, graves: graves, resumen: r,
             evidencia: r.total + ' controles de la guía: ' + n('Verificado') + ' verificados, ' + n('Hallazgo') + ' con hallazgo, ' +
                        n('Pendiente de verificación') + ' pendientes de verificación y ' + n('No aplica') + ' no aplican' +
                        (graves.length ? '. Hallazgos de severidad Normal o mayor: ' + graves.map(function(h) { return h.id; }).join(', ') : '') + ' (sección 10)' };
}
// Pending controls grouped by guide section (for section 11).
function controlesPendientesPorSeccion(d) {
    var grupos = {}, orden = [];
    controles(d).filter(function(c) { return c.estado === 'Pendiente de verificación'; }).forEach(function(c) {
        var k = c.seccion;
        if (!grupos[k]) { grupos[k] = { seccion: k, ids: [], controles: [] }; orden.push(k); }
        grupos[k].ids.push(c.id);
        grupos[k].controles.push(c);
    });
    return orden.map(function(k) { return grupos[k]; });
}
function esImagen(ruta) { return EXTENSIONES_IMAGEN.test(ruta); }
function fechaDDMMAAAA(f) {
    var dos = function(n) { return (n < 10 ? '0' : '') + n; };
    return dos(f.getDate()) + '/' + dos(f.getMonth() + 1) + '/' + f.getFullYear();
}
function defectosGraves(d) {
    return hallazgosActivos(d).filter(function(h) {
        return h.tipo === 'Defecto' && (h.severidad === 'Bloqueante' || h.severidad === 'Crítica');
    });
}
function conteoResultados(ejecuciones) {
    var c = { total: ejecuciones.length };
    ejecuciones.forEach(function(e) { var r = (e.resultado || '').trim(); c[r] = (c[r] || 0) + 1; });
    return function(r) { return c[r] || 0; };
}
function severidadesPresentes(activos) {
    var c = contar(activos, function(h) { return h.severidad; });
    return ORDEN_SEVERIDAD.filter(function(s) { return s !== 'Bloqueante' || c[s]; }).map(function(s) {
        return { sev: s, n: c[s] || 0, items: activos.filter(function(h) { return h.severidad === s; }) };
    });
}
var SIN_PROBAR = ['Sin ejecutar', 'No ejecutado', 'Bloqueado', 'Fuera de alcance'];
function semaforoModulos(d) {
    var u = ultimosResultados(d), m = {};
    function mod(n) {
        if (!m[n]) m[n] = { nombre: n, casos: 0, sistema: '', abiertos: {}, defectos: [], resultados: {}, activos: 0 };
        return m[n];
    }
    d.casos.forEach(function(c) {
        var x = mod(c.modulo);
        x.casos++;
        x.sistema = c.sistema;
        var r = u[c.id] ? u[c.id].resultado : 'Sin ejecutar';
        x.resultados[r] = (x.resultados[r] || 0) + 1;
    });
    d.hallazgos.forEach(function(h) {
        var x = mod(h.modulo);
        x.sistema = h.sistema;
        if (esHallazgoActivo(h)) {
            x.activos++;
            if (h.tipo === 'Defecto') {
                x.abiertos[h.severidad] = (x.abiertos[h.severidad] || 0) + 1;
                x.defectos.push(h);
            }
        }
    });
    return Object.keys(m).map(function(k) {
        var x = m[k];
        if (x.abiertos['Bloqueante'] || x.abiertos['Crítica']) x.color = 'rojo';
        else if (x.abiertos['Normal']) x.color = 'amarillo';
        // Verde solo si algún caso del módulo se ejecutó de verdad; si ninguno, «Sin probar».
        else if (Object.keys(x.resultados).some(function(r) { return SIN_PROBAR.indexOf(r) === -1; })) x.color = 'verde';
        else x.color = 'gris';
        return x;
    }).sort(function(a, b) {
        return ((a.sistema !== 'MedFull Offline') - (b.sistema !== 'MedFull Offline')) || comparar(a.nombre, b.nombre);
    });
}
var ESTADOS_ACTIVOS = ['Abierto', 'Por confirmar'];
function esHallazgoActivo(h) {
    return ESTADOS_ACTIVOS.indexOf(h.estado) !== -1;
}
function calcularEstadisticas(datos) {
    var st = {};
    function sumar(k) { st[k] = (st[k] || 0) + 1; }
    st['casos.total'] = datos.casos.length;
    datos.casos.forEach(function(c) { sumar('casos.mod.' + c.modulo); });
    st['ejec.total'] = datos.ejecucion.length;
    datos.ejecucion.forEach(function(e) { sumar('ejec.res.' + (e.resultado || '').trim()); });
    var ultima = ultimosResultados(datos);
    st['ult.total'] = Object.keys(ultima).length;
    Object.keys(ultima).forEach(function(c) { sumar('ult.res.' + (ultima[c].resultado || '').trim()); });
    var activos = datos.hallazgos.filter(esHallazgoActivo);
    st['hal.total'] = datos.hallazgos.length;
    st['hal.activos'] = activos.length;
    st['hal.inactivos'] = datos.hallazgos.length - activos.length;
    activos.forEach(function(h) {
        sumar('hal.sev.' + (h.severidad || 'Sin clasificar'));
        sumar('hal.mod.' + h.modulo);
    });
    st['it.total'] = datos.iteraciones.length;
    var its = iteracionesOrdenadas(datos), ultimaIt = its[its.length - 1] || {};
    st['it.rango'] = its.length ? its[0].id + ' a ' + ultimaIt.id : '—';
    st['it.ultima'] = ultimaIt.id || '—';
    st['it.ultima.version'] = ultimaIt.version || '—';
    st['it.ultima.fecha'] = (ultimaIt.fecha || '').split('-').reverse().join('/');
    st['informe.fecha'] = fechaDDMMAAAA(new Date());
    st['it.ultima.ambiente'] = ultimaIt.ambiente || '—';
    st['it.ultima.sistema'] = ultimaIt.sistema || '—';
    st['it.ultima.cuenta'] = (ultimaIt.cuenta || '—').split(';').map(function(s) { return s.trim(); }).join(' / ');
    var ids = datos.casos.map(function(c) { return c.id; }).sort(comparar);
    st['casos.rango'] = ids.length ? ids[0] + ' a ' + ids[ids.length - 1] : '—';
    var sistemas = {}, modulos = {};
    datos.casos.forEach(function(c) { sistemas[c.sistema] = true; modulos[c.modulo] = true; });
    st['sistemas.total'] = Object.keys(sistemas).length;
    st['sistemas.lista'] = Object.keys(sistemas).sort(comparar).join(', ');
    st['modulos.total'] = Object.keys(modulos).length;
    st['modulos.lista'] = Object.keys(modulos).sort(comparar).join(', ');
    st['ev.total'] = (datos.archivos_evidencia || []).filter(function(f) { return EXTENSIONES_IMAGEN.test(f); }).length;
    st['ev.archivos'] = (datos.archivos_evidencia || []).length;
    st['ev.otros'] = st['ev.archivos'] - st['ev.total'];
    var activos = hallazgosActivos(datos), evH = datos.hallazgo_evidencias || {};
    // «No probado» no cuenta: el hallazgo sigue sin una reprueba real.
    st['hal.sin_reprueba'] = activos.filter(function(h) {
        return !historialReprueba(h).some(function(x) { return resultadoBase(x.resultado) !== 'No probado'; });
    }).length;
    st['hal.graves'] = activos.filter(function(h) { return SEVERIDADES_GRAVES.indexOf(h.severidad) !== -1; }).length;
    st['hal.graves.texto'] = textoGraves(st['hal.graves']);
    st['hal.por_confirmar'] = activos.filter(function(h) { return h.verificacion === 'Impacto por confirmar'; }).length;
    st['hal.defectos_sin_evidencia'] = activos.filter(function(h) { return h.tipo === 'Defecto' && !(evH[h.id] || []).length; }).length;
    return st;
}
function obtenerDatosGraficos() {
    if (!DATOS) return null;
    const casos = DATOS.casos;
    const hallazgos = DATOS.hallazgos.filter(esHallazgoActivo);
    const ejecucion = DATOS.ejecucion;
    const casosPorModulo = {};
    casos.forEach(function(c) {
        const m = c.modulo || 'Sin modulo';
        casosPorModulo[m] = (casosPorModulo[m] || 0) + 1;
    });
    const hallazgosPorSeveridad = {};
    hallazgos.forEach(function(h) {
        const s = h.severidad || 'Sin clasificar';
        hallazgosPorSeveridad[s] = (hallazgosPorSeveridad[s] || 0) + 1;
    });
    const tendencia = {};
    ejecucion.forEach(function(e) {
        const it = e.iteracion;
        const res = e.resultado ? e.resultado.trim().toLowerCase() : '';
        if (!tendencia[it]) tendencia[it] = { pasa: 0, total: 0 };
        tendencia[it].total++;
        if (res === 'pasa') tendencia[it].pasa++;
    });
    return {
        casosPorModulo: casosPorModulo,
        hallazgosPorSeveridad: hallazgosPorSeveridad,
        tendencia: tendencia,
        totales: {
            casos: casos.length,
            hallazgos: hallazgos.length,
            iteraciones: Object.keys(tendencia).length
        }
    };
}
function resumenDocumentacion(d) {
    var doc = d.hallazgos.filter(function(h) { return h.tipo === 'Documentación'; });
    var activos = doc.filter(esHallazgoActivo).sort(function(a, b) { return comparar(a.id, b.id); });
    return { total: doc.length, activos: activos, porEstado: contar(doc, function(h) { return h.estado; }) };
}
var RESULTADOS_SIN_EJECUTAR = ['No ejecutado', 'Bloqueado'];
function evaluarCriteriosSalida(d) {
    var ultima = ultimosResultados(d);
    var res = function(id) { return ultima[id] ? (ultima[id].resultado || '').trim() : ''; };
    var enAlcance = d.casos.filter(function(c) { return res(c.id) !== 'Fuera de alcance'; });
    var sinEjecutar = enAlcance.filter(function(c) {
        return !ultima[c.id] || RESULTADOS_SIN_EJECUTAR.indexOf(res(c.id)) !== -1;
    }).map(function(c) { return c.id; }).sort(comparar);
    var fallan = enAlcance.filter(function(c) { return res(c.id) === 'Falla'; }).length;
    var normales = hallazgosActivos(d).filter(function(h) { return h.tipo === 'Defecto' && h.severidad === 'Normal'; }).length;
    return { enAlcance: enAlcance.length, sinEjecutar: sinEjecutar, fallan: fallan, graves: defectosGraves(d),
             normales: normales, documentacion: resumenDocumentacion(d) };
}
function clasificacionHallazgos(d) {
    var tipos = {}, sevs = {};
    d.hallazgos.forEach(function(h) { if (h.tipo) tipos[h.tipo] = true; if (h.severidad) sevs[h.severidad] = true; });
    return { tipos: Object.keys(tipos).sort(comparar), severidades: ORDEN_SEVERIDAD.filter(function(s) { return sevs[s]; }) };
}
function ejemplosPorSeveridad(d, max) {
    return severidadesPresentes(hallazgosActivos(d)).map(function(g) {
        var ej = g.items.slice().sort(function(a, b) {
            return ((a.tipo !== 'Defecto') - (b.tipo !== 'Defecto')) || comparar(a.id, b.id);
        }).slice(0, max);
        return { sev: g.sev, n: g.n, ejemplos: ej };
    });
}
var SIN_CARACTERISTICA = 'Sin clasificar';
var CARACTERISTICA_2023 = { 'Usabilidad': 'Capacidad de interacción', 'Portabilidad': 'Flexibilidad' };
function caracteristicaPrincipal(h) {
    var c = String(h.caracteristica_calidad || '').replace(/\s*\(.*$/, '').trim();
    return c ? (CARACTERISTICA_2023[c] || c) : SIN_CARACTERISTICA;
}
function defectosPorCaracteristica(d) {
    var defectos = hallazgosActivos(d).filter(function(h) { return h.tipo === 'Defecto'; });
    var sevs = ORDEN_SEVERIDAD.filter(function(s) { return defectos.some(function(h) { return h.severidad === s; }); });
    if (defectos.some(function(h) { return ORDEN_SEVERIDAD.indexOf(h.severidad) < 0; })) sevs.push('');
    var grupos = {};
    defectos.forEach(function(h) {
        var g = grupos[caracteristicaPrincipal(h)] = grupos[caracteristicaPrincipal(h)] || { total: 0, porSeveridad: {} };
        var s = ORDEN_SEVERIDAD.indexOf(h.severidad) < 0 ? '' : h.severidad;
        g.total++;
        g.porSeveridad[s] = (g.porSeveridad[s] || 0) + 1;
    });
    var filas = Object.keys(grupos).map(function(c) {
        return { caracteristica: c, total: grupos[c].total, porSeveridad: grupos[c].porSeveridad };
    }).sort(function(a, b) {
        return ((a.caracteristica === SIN_CARACTERISTICA) - (b.caracteristica === SIN_CARACTERISTICA)) ||
            (b.total - a.total) || comparar(a.caracteristica, b.caracteristica);
    });
    return { severidades: sevs, filas: filas, total: defectos.length,
             sinClasificar: grupos[SIN_CARACTERISTICA] ? grupos[SIN_CARACTERISTICA].total : 0 };
}
var PATRON_MOVIL = /m[oó]vil/i;
function casosMoviles(d) {
    var ultima = ultimosResultados(d), porId = {};
    d.hallazgos.forEach(function(h) { porId[h.id] = h; });
    return d.casos.filter(function(c) { return PATRON_MOVIL.test(c.titulo); })
        .sort(function(a, b) { return comparar(a.id, b.id); })
        .map(function(c) {
            var e = ultima[c.id];
            var hs = (e && e.hallazgos ? e.hallazgos.split(',') : []).map(function(s) { return s.trim(); })
                .filter(function(id) { return porId[id] && esHallazgoActivo(porId[id]); })
                .map(function(id) { return porId[id]; });
            return { caso: c, resultado: e ? (e.resultado || '').trim() : '', nota: e ? (e.nota || '').trim() : '', hallazgos: hs };
        });
}
function hallazgoPrincipal(hs) {
    var rango = function(h) { var i = ORDEN_SEVERIDAD.indexOf(h.severidad); return i === -1 ? ORDEN_SEVERIDAD.length : i; };
    return hs.slice().sort(function(a, b) { return (rango(a) - rango(b)) || comparar(a.id, b.id); })[0] || null;
}
function casosNoProbados(d) {
    var ultima = ultimosResultados(d), grupos = {}, orden = [];
    d.casos.slice().sort(function(a, b) { return comparar(a.id, b.id); }).forEach(function(c) {
        var e = ultima[c.id], r = e ? (e.resultado || '').trim() : 'Sin ejecución';
        if (e && r !== 'Fuera de alcance' && RESULTADOS_SIN_EJECUTAR.indexOf(r) === -1) return;
        var nota = e && e.nota ? e.nota.trim() : 'Sin ejecución registrada.';
        var k = r + '|' + nota;
        if (!grupos[k]) { grupos[k] = { resultado: r, nota: nota, ids: [], modulos: [] }; orden.push(k); }
        grupos[k].ids.push(c.id);
        if (grupos[k].modulos.indexOf(c.modulo) === -1) grupos[k].modulos.push(c.modulo);
    });
    return orden.map(function(k) { return grupos[k]; });
}

// ===== v3: hallazgos que requieren atención =====
// Graves: Bloqueante o Crítica activos, de cualquier tipo. Van en la caja «Requieren atención».
// Seguridad en observación: activos de Seguridad con severidad Normal (no graves). Van debajo, en una lista corta.
var SEVERIDADES_GRAVES = ['Bloqueante', 'Crítica'];
var ORDEN_SEVERIDAD_LISTA = ['Bloqueante', 'Crítica', 'Alta', 'Normal', 'Menor', 'Trivial', ''];
var ORDEN_PRIORIDAD = ['Alta', 'Media', 'Baja', ''];
function rango(lista, v) { var i = lista.indexOf(v || ''); return i === -1 ? lista.length : i; }
function compararHallazgos(a, b) {
    return (esHallazgoActivo(b) - esHallazgoActivo(a)) ||
        (rango(ORDEN_SEVERIDAD_LISTA, a.severidad) - rango(ORDEN_SEVERIDAD_LISTA, b.severidad)) ||
        (rango(ORDEN_PRIORIDAD, a.prioridad) - rango(ORDEN_PRIORIDAD, b.prioridad)) ||
        comparar(a.id, b.id);
}
function hallazgosOrdenados(d) { return d.hallazgos.slice().sort(compararHallazgos); }
function esGrave(h) { return SEVERIDADES_GRAVES.indexOf(h.severidad) !== -1; }
function esSeguridad(h) { return String(h.caracteristica_calidad || '').indexOf('Seguridad') !== -1; }
function alertasAtencion(d) { return hallazgosActivos(d).filter(esGrave).sort(compararHallazgos); }
function seguridadEnObservacion(d) {
    return hallazgosActivos(d).filter(function(h) { return esSeguridad(h) && !esGrave(h) && h.severidad === 'Normal'; }).sort(compararHallazgos);
}
function porConfirmar(h) { return h.verificacion === 'Impacto por confirmar'; }
// Estado de revisión de un hallazgo respecto de la última iteración: si se volvió a mirar en ella o no.
function revisionEnUltimaIteracion(d, h) {
    var its = iteracionesOrdenadas(d), ultima = (its[its.length - 1] || {}).id, u = ultimaReprueba(h);
    if (!ultima) return { estado: 'sin-datos', texto: '' };
    if (u && u.it === ultima) return { estado: 'revisado', texto: 'Reprobado en ' + ultima + (u.resultado ? ': ' + u.resultado : '') };
    if (h.detectado_en === ultima) return { estado: 'nuevo', texto: 'Detectado en ' + ultima + ' (la iteración más reciente)' };
    return { estado: 'pendiente', texto: 'No se volvió a probar en ' + ultima + (u ? '; última reprueba ' + u.it : '; nunca reprobado') };
}
function textoGraves(n) { return n === 0 ? 'Sin críticos' : n + (n === 1 ? ' crítico' : ' críticos'); }

// ===== v3, fase 1: subestados calculados y plan «Para revisar» =====
// El estado guardado (Abierto, Verificado, Descartado) no cambia; el subestado se calcula de las repruebas.
var SUBESTADOS = ['Regresión', 'Nuevo', 'En curso', 'Sin reprobar', 'Verificado', 'Aceptado', 'Descartado'];
function subestado(d, h) {
    var its = iteracionesOrdenadas(d), ultima = its[its.length - 1] || {}, penultima = its[its.length - 2] || {};
    var u = ultimaReprueba(h), base = u ? resultadoBase(u.resultado) : '';
    if (base === 'Reaparece') return 'Regresión';
    if (h.estado === 'Descartado') {
        var aceptado = historialReprueba(h).some(function(x) { return esRiesgoAceptado({ resultado: resultadoBase(x.resultado), hallazgo: h }); });
        return aceptado ? 'Aceptado' : 'Descartado';
    }
    if (!esHallazgoActivo(h)) return 'Verificado';
    if (h.detectado_en === ultima.id) return 'Nuevo';
    // «No probado» no cuenta como reprueba: el hallazgo no se volvió a mirar.
    var reciente = historialReprueba(h).some(function(x) {
        return (x.it === ultima.id || x.it === penultima.id) && resultadoBase(x.resultado) !== 'No probado';
    });
    return reciente ? 'En curso' : 'Sin reprobar';
}
// Orden en que se reprueba al empezar una iteración. Cada hallazgo aparece una vez, en el primer grupo que le corresponde.
function planParaRevisar(d) {
    var grupos = [
        { grupo: 'graves', nombre: 'Críticos y bloqueantes', motivo: 'Se reprueban primero.', items: [] },
        { grupo: 'regresion', nombre: 'Regresiones', motivo: 'Estaban corregidos y volvieron.', items: [] },
        { grupo: 'seguridad', nombre: 'Seguridad, severidad normal', motivo: 'Riesgo abierto sin demostrar que sea crítico.', items: [] },
        { grupo: 'nuevo', nombre: 'Nuevos de la última iteración', motivo: 'Confirmar que se reproducen.', items: [] },
        { grupo: 'sinreprobar', nombre: 'Sin reprobar', motivo: 'Sin una reprueba real en ' + (iteracionesOrdenadas(d).slice(-2).map(function(i) { return i.id; }).join(' ni ') || 'las últimas iteraciones') + '.', items: [] }
    ];
    var por = {}; grupos.forEach(function(g) { por[g.grupo] = g; });
    d.hallazgos.slice().sort(compararHallazgos).forEach(function(h) {
        var s = subestado(d, h);
        if (s === 'Regresión') por.regresion.items.push(h);
        else if (!esHallazgoActivo(h)) return;
        else if (esGrave(h)) por.graves.items.push(h);
        else if (esSeguridad(h) && h.severidad === 'Normal') por.seguridad.items.push(h);
        else if (s === 'Nuevo') por.nuevo.items.push(h);
        else if (s === 'Sin reprobar') por.sinreprobar.items.push(h);
    });
    return grupos;
}
