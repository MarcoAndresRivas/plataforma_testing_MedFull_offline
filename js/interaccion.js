// Page interaction: section navigation, evidence lightbox and table filters.
// Functions here are called from onclick attributes in index.html.

let lightboxImages = [];
let lightboxIndex = 0;

// v3: el menú marca la sección por data-sec, así goto() funciona igual desde el menú, los chips o un enlace.
function goto(seccion) {
    document.querySelectorAll('.page-section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(function(n) {
        var activo = n.dataset.sec === seccion;
        n.classList.toggle('active', activo);
        if (activo) n.setAttribute('aria-current', 'page'); else n.removeAttribute('aria-current');
    });
    document.getElementById('sec-' + seccion).classList.add('active');
    if (!restaurandoVista) escribirHash(seccion === 'categories' ? hashHallazgos() : '#' + (NOMBRE_SECCION[seccion] || seccion));
    var main = document.querySelector('.main');
    if (main) main.scrollTop = 0;
    window.scrollTo(0, 0);
}

function abrirLightbox(ruta, caption) {
    lightboxImages = [];
    document.querySelectorAll('.ev-card img, .ev-thumb').forEach(function(img) {
        lightboxImages.push({ src: img.src, alt: img.alt });
    });
    var actual = lightboxImages.findIndex(function(i) { return i.src.includes(ruta); });
    lightboxIndex = actual >= 0 ? actual : 0;
    mostrarLightbox(lightboxIndex);
}

function mostrarLightbox(idx) {
    if (lightboxImages.length === 0) return;
    idx = Math.max(0, Math.min(idx, lightboxImages.length - 1));
    lightboxIndex = idx;
    var img = document.getElementById('lightbox-img');
    var cap = document.getElementById('lightbox-caption');
    img.src = lightboxImages[idx].src;
    img.alt = lightboxImages[idx].alt;
    cap.textContent = lightboxImages[idx].alt || '';
    var lb = document.getElementById('lightbox');
    if (!lb.classList.contains('active')) {
        lightboxOpener = document.activeElement;
        lb.classList.add('active');
        lb.querySelector('.lightbox-close').focus();
    }
}

var lightboxOpener = null;

function cerrarLightbox() {
    var lb = document.getElementById('lightbox');
    if (!lb.classList.contains('active')) return;
    lb.classList.remove('active');
    if (lightboxOpener && document.contains(lightboxOpener)) lightboxOpener.focus();
    lightboxOpener = null;
}

function lightboxPrev() {
    mostrarLightbox(lightboxIndex - 1);
}

function lightboxNext() {
    mostrarLightbox(lightboxIndex + 1);
}

document.addEventListener('keydown', function(e) {
    var lb = document.getElementById('lightbox');
    if (lb.classList.contains('active')) {
        if (e.key === 'Escape') { cerrarLightbox(); return; }
        if (e.key === 'ArrowLeft') { lightboxPrev(); return; }
        if (e.key === 'ArrowRight') { lightboxNext(); return; }
        if (e.key === 'Tab') {
            // El foco se queda dentro del visor mientras está abierto.
            var btns = lb.querySelectorAll('button');
            var primero = btns[0], ultimo = btns[btns.length - 1];
            if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
            else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
        }
        return;
    }
    // Miniaturas y tarjetas de evidencia: Enter o Espacio equivalen al clic.
    var t = e.target;
    if ((e.key === 'Enter' || e.key === ' ') && t.matches && t.matches('.ev-card, .ev-thumb')) {
        e.preventDefault();
        t.click();
    }
});

document.getElementById('lightbox').addEventListener('click', function(e) {
    if (e.target === this) cerrarLightbox();
});

function filtrarTabla(tablaId, filtros) {
    var filas = document.querySelectorAll('#' + tablaId + ' tbody tr');
    filas.forEach(function(row) {
        var mostrar = true;
        filtros.forEach(function(filtro) {
            var val = filtro.value.toLowerCase().trim();
            if (val === 'todos' || val === 'todas' || val === '') return;
            var text = row.textContent.toLowerCase();
            if (!text.includes(val)) mostrar = false;
        });
        row.style.display = mostrar ? '' : 'none';
    });
}

document.querySelectorAll('#filtro-sistema, #filtro-modulo, #filtro-estado').forEach(function(el) {
    el.addEventListener('change', function() {
        filtrarTabla('tabla-suites', document.querySelectorAll('#filtro-sistema, #filtro-modulo, #filtro-estado, #filtro-buscar'));
    });
});
document.getElementById('filtro-buscar').addEventListener('input', function() {
    filtrarTabla('tabla-suites', document.querySelectorAll('#filtro-sistema, #filtro-modulo, #filtro-estado, #filtro-buscar'));
});

// Findings filters compare the item's data-* attributes, so words inside titles or retest notes never match a filter by accident.
// Only the free-text search looks at the item text.
var FILTROS_HAL = { sev: ['filtro-hal-sev', 'Todas'], mod: ['filtro-hal-mod', 'Todos'], corrige: ['filtro-hal-corrige', 'Todos'],
    verif: ['filtro-hal-verif', 'Todas'], sub: ['filtro-hal-sub', 'Todos'], estado: ['filtro-hal-estado', 'Activos'], reprueba: ['filtro-hal-reprueba', 'Todas'], buscar: ['filtro-hal-buscar', ''] };
function aplicarFiltrosHallazgos() {
    var v = {};
    Object.keys(FILTROS_HAL).forEach(function(k) { var el = document.getElementById(FILTROS_HAL[k][0]); v[k] = el ? el.value.trim() : FILTROS_HAL[k][1]; });
    var buscar = v.buscar.toLowerCase(), visibles = 0, total = 0;
    document.querySelectorAll('#lista-hallazgos .hal-item').forEach(function(item) {
        var ok = (v.sev === 'Todas' || item.dataset.sev === v.sev) &&
            (v.mod === 'Todos' || item.dataset.mod === v.mod) &&
            (v.corrige === 'Todos' || item.dataset.corrige.split('|').indexOf(v.corrige) !== -1) &&
            (v.verif === 'Todas' || item.dataset.verif === v.verif) &&
            (v.sub === 'Todos' || item.dataset.sub === v.sub) &&
            (v.estado === 'Todos' || (v.estado === 'Activos' ? item.dataset.activo === '1' : item.dataset.estado === v.estado)) &&
            (v.reprueba === 'Todas' || item.dataset.reprueba === v.reprueba) &&
            (!buscar || item.textContent.toLowerCase().indexOf(buscar) !== -1);
        item.hidden = !ok;
        total++;
        if (ok) visibles++;
    });
    var cuenta = document.getElementById('hal-visibles');
    if (cuenta) cuenta.textContent = 'Mostrando ' + visibles + ' de ' + total;
    var vacio = document.getElementById('hal-vacio');
    if (vacio) vacio.hidden = visibles > 0;
    // Los hallazgos cerrados nunca se borran: con el filtro por defecto («Activos») se avisa cómo verlos.
    var aviso = document.getElementById('hal-aviso-filtro');
    if (aviso) aviso.hidden = v.estado !== 'Activos';
    if (!restaurandoVista) guardarVistaEnUrl();
}
function fijarFiltrosHallazgos(valores) {
    Object.keys(FILTROS_HAL).forEach(function(k) {
        var el = document.getElementById(FILTROS_HAL[k][0]);
        if (el) el.value = valores[k] !== undefined ? valores[k] : FILTROS_HAL[k][1];
    });
    aplicarFiltrosHallazgos();
}
Object.keys(FILTROS_HAL).forEach(function(k) {
    var el = document.getElementById(FILTROS_HAL[k][0]);
    if (el) el.addEventListener(k === 'buscar' ? 'input' : 'change', aplicarFiltrosHallazgos);
});

function irALista() {
    var lista = document.getElementById('bloque-lista');
    if (lista) lista.scrollIntoView({ block: 'start' });
}
function verHallazgosCerrados() {
    goto('categories');
    fijarFiltrosHallazgos({ estado: 'Todos' });
    irALista();
}
function filtrarHallazgosPorSeveridad(severidad) {
    goto('categories');
    fijarFiltrosHallazgos({ sev: severidad, estado: 'Activos' });
    irALista();
}
function filtrarHallazgosPorModulo(modulo) {
    goto('categories');
    fijarFiltrosHallazgos({ mod: modulo, estado: 'Activos' });
    irALista();
}
function limpiarFiltrosHallazgos() {
    fijarFiltrosHallazgos({});
}
// Abre la ficha de un hallazgo en la lista (o su alerta, si se pide y existe).
function abrirHallazgo(id, preferirAlerta) {
    goto('categories');
    var alerta = preferirAlerta && document.getElementById('alerta-' + id);
    if (alerta) { alerta.scrollIntoView({ block: 'start' }); return; }
    fijarFiltrosHallazgos({ estado: 'Todos' });
    var item = document.getElementById('hal-' + id);
    if (!item) return;
    item.open = true;
    escribirHash('#hallazgos/' + id);
    item.scrollIntoView({ block: 'start' });
    var fila = item.querySelector('summary');
    if (fila) fila.focus({ preventScroll: true });
}
function irAAlertas() {
    goto('categories');
    var a = document.getElementById('r-alertas');
    if (a) a.scrollIntoView({ block: 'start' });
}
function abrirLightboxDesdeFila(element) {
    const row = element.closest('tr');
    if (row) {
        const imgs = row.querySelectorAll('.ev-thumb');
        if (imgs.length > 0) {
            abrirLightbox(imgs[0].src, imgs[0].alt);
            return;
        }
    }
    const idCell = element.closest('tr').querySelector('td code');
    if (idCell) {
        alert('ID: ' + idCell.textContent + '\nSin evidencia disponible para este hallazgo.');
    } else {
        alert('Sin evidencia disponible.');
    }
}
function filtrarHallazgosPorModuloDesdeFila(element) {
    const row = element.closest('tr');
    if (row) {
        const modCell = row.querySelector('td:nth-child(1)');
        const modulo = modCell ? modCell.textContent.trim() : '';
        filtrarHallazgosPorModulo(modulo);
    }
}

// ===== v3, fase 1: vistas compartibles por URL =====
// #hallazgos?sev=Normal&corrige=Backend%20(API) aplica filtros; #hallazgos/OFF-HAL-001 abre una ficha; #resumen, #informe… abren secciones.
var NOMBRE_SECCION = { categories: 'hallazgos', overview: 'resumen', suites: 'casos', timeline: 'cronologia', behaviors: 'comportamientos',
    evidencias: 'evidencias', graphs: 'graficos', executors: 'ejecutores', environment: 'entorno', 'informe-final': 'informe' };
// true hasta que la página lee la URL al abrirse: así el primer render no borra los filtros del enlace.
var restaurandoVista = true;
function escribirHash(h) {
    if (location.hash === h) return;
    try { history.replaceState(null, '', h || location.pathname); } catch (e) { location.hash = h; }
}
function hashHallazgos() {
    var partes = [];
    Object.keys(FILTROS_HAL).forEach(function(k) {
        var el = document.getElementById(FILTROS_HAL[k][0]);
        if (el && el.value.trim() !== FILTROS_HAL[k][1]) partes.push(k + '=' + encodeURIComponent(el.value.trim()));
    });
    return '#hallazgos' + (partes.length ? '?' + partes.join('&') : '');
}
function guardarVistaEnUrl() {
    var sec = document.getElementById('sec-categories');
    if (sec && sec.classList.contains('active')) escribirHash(hashHallazgos());
}
function restaurarVistaDesdeUrl() {
    var h = decodeURIComponent(location.hash.replace(/^#/, ''));
    if (!h) { restaurandoVista = false; return; }
    restaurandoVista = true;
    try {
        var ficha = /^hallazgos\/(OFF-HAL-\d+)$/.exec(h);
        if (ficha) { restaurandoVista = false; abrirHallazgo(ficha[1]); return; }
        var m = /^([a-z-]+)(?:\?(.*))?$/.exec(h);
        if (!m) return;
        var seccion = Object.keys(NOMBRE_SECCION).find(function(k) { return NOMBRE_SECCION[k] === m[1]; });
        if (!seccion) return;
        goto(seccion);
        if (seccion === 'categories') {
            var valores = {};
            (location.hash.split('?')[1] || '').split('&').filter(Boolean).forEach(function(par) {
                var kv = par.split('='); if (FILTROS_HAL[kv[0]]) valores[kv[0]] = decodeURIComponent(kv[1] || '');
            });
            fijarFiltrosHallazgos(valores);
            if (Object.keys(valores).length) irALista();
        }
    } finally { restaurandoVista = false; }
}
function avisar(texto) {
    var a = document.getElementById('aviso-copia');
    if (!a) return;
    a.textContent = texto; a.hidden = false;
    clearTimeout(avisar.t); avisar.t = setTimeout(function() { a.hidden = true; }, 4000);
}
function copiarTexto(texto, ok) {
    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(texto).then(function() { avisar(ok); }, function() { avisar('No se pudo copiar. Copia el texto desde la barra de direcciones.'); });
    } else {
        avisar('Este navegador no permite copiar desde la página. Copia la dirección desde la barra del navegador.');
    }
}
function copiarEnlace() {
    guardarVistaEnUrl();
    copiarTexto(location.href, 'Enlace de esta vista copiado. Quien lo abra verá los mismos filtros.');
}
function copiarPlan() {
    if (typeof DATOS === 'undefined' || !DATOS) return;
    copiarTexto(textoPlan(DATOS), 'Plan de reprueba copiado como texto.');
}
window.addEventListener('hashchange', restaurarVistaDesdeUrl);

function copiarComando(boton) {
    copiarTexto(boton.getAttribute('data-comando'), 'Comando copiado. Pégalo en PowerShell, en la carpeta 03_TESTING\\pruebas.');
}
