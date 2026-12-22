// Editorial text of the embedded report: the parts that cannot be derived from the data.
// Edit this file by hand. actualizar_panel.py never touches it.
// Everything else in the report (counts, findings, versions, dates, environment, case lists, criteria states) comes from DATOS.
// Elements with data-texto="<key>" show the value of that key (arrays are joined with « · »).
var INFORME_TEXTOS = {
    // Current version of the user manual (manual_usuario). It is not part of the testing CSVs.
    versionManual: 'Pendiente: no se ha recibido un manual de la versión offline',

    // Header and section 1.
    autor: {
        nombre: 'Ingeniero Civil Informático',
        firma: 'Ingeniero Civil Informático - Asesor Estratégico'
    },
    // Hosting of the tested environment; the environment name itself comes from the last iteration.
    plataformaEntorno: 'App de escritorio Electron con base local SQLite cifrada',

    // Standards: section 1, section 3, report footnote and page footer.
    normas: ['ISO/IEC/IEEE 29119 (partes 2 y 3)', 'ISO/IEC 25010:2023', 'IEEE 1012', 'Ley 21.719 (Chile)', 'Guía de seguridad para desarrollo y revisión'],

    // Section 1: document type according to ISO/IEC/IEEE 29119-3.
    tipoDocumento: 'Informe de finalización de pruebas (Test Completion Report, ISO/IEC/IEEE 29119-3)',

    // Line under each section title: the part of the standards that the section covers.
    norma: {
        s1: 'ISO/IEC/IEEE 29119-3 · Informe de finalización: información específica del documento (identificación, emisor, versión)',
        s2: 'ISO/IEC/IEEE 29119-3 · Informe de finalización: introducción (alcance y referencias; la base de prueba es el manual de usuario)',
        s3: 'ISO/IEC/IEEE 29119-3 · Informe de finalización: resumen de las pruebas realizadas',
        s4: 'ISO/IEC/IEEE 29119-3 · Informe de finalización: resumen de las pruebas realizadas (entornos de prueba)',
        s5: 'ISO/IEC/IEEE 29119-3 · Informe de finalización: evaluación de la finalización de las pruebas',
        s6: 'ISO/IEC/IEEE 29119-3 · Informe de finalización: medidas de prueba (resultados de ejecución)',
        s7: 'ISO/IEC/IEEE 29119-3 · Medidas de prueba (incidentes) · ISO/IEC 25010 · Características de calidad del producto',
        s8: 'ISO/IEC/IEEE 29119-3 · Medidas de prueba: incidentes de documentación, separados de los defectos del producto',
        s9: 'ISO/IEC 25010 · Flexibilidad (adaptabilidad a distintos dispositivos y tamaños de pantalla)',
        s10: 'Guía de seguridad para desarrollo y revisión (secciones 1 a 5 y ficha «Control revisado») · ISO/IEC 25010 · Seguridad (confidencialidad, integridad, autenticidad y responsabilidad)',
        s11: 'ISO/IEC/IEEE 29119-3 · Informe de finalización: desviaciones respecto de lo planificado, factores que bloquearon el avance y riesgos residuales',
        s12: 'ISO/IEC/IEEE 29119-3 · Informe de finalización: evaluación frente a los criterios de salida del plan de pruebas'
    },

    // Sections 2 and 10: products excluded from the scope.
    exclusiones: [
        { elemento: 'Pruebas de carga', motivo: 'exigen un ambiente dedicado', razon: 'No hay ambiente de pruebas dedicado para carga o estrés.' },
        { elemento: 'Servidores reales', motivo: 'la configuración recibida apunta a servidores prod', razon: 'La sincronización se probó con un servidor simulado. Lo real queda pendiente hasta contar con un ambiente y una cuenta de prueba.' },
        { elemento: 'Windows', motivo: 'el equipo todavía no entrega el instalador', razon: 'La app se probó en Linux; el instalador, la actualización y los PDF en Windows quedan pendientes.' }
    ],

    // Section 10: other items not tested that are not test cases.
    noProbadoOtros: [
        { elemento: 'Inicio de sesión automatizado', estado: 'Por diseño', razon: 'El tester ingresa manualmente; las credenciales no se escriben en scripts ni en los datos.' }
    ],

    // Section 3.
    metodologia: [
        'Testing exploratorio guiado por la aplicación en ejecución y el alcance definido en el plan de pruebas',
        'Ejecución asistida con Playwright sobre la app de escritorio (Electron): ventanas, capturas, consola y red',
        'Clasificación de hallazgos por tipo ({tipos}) y severidad ({severidades})',
        'Clasificación de los defectos por característica de calidad del producto (ISO/IEC 25010)',
        'Trazabilidad caso → hallazgo → evidencia',
        'Revisión de controles según la Guía de seguridad para desarrollo y revisión, con registro separado de lo verificado en código, en la suite automática y en la app instalada',
        'Evidencia mínima: rutas, estados HTTP y efecto observado; nunca contraseñas, tokens, cookies ni datos personales (revisar_secretos.py antes de cada commit)',
        'Pruebas con escritura: solo en la base local de una copia de trabajo, con datos marcados «PRUEBA QA IT-0X»; la suite corta las escrituras a los servidores',
        'Normas de referencia: {normas}'
    ],
    herramientas: [
        ['Playwright Test (03_TESTING/pruebas)', 'Suite automática sobre la app de escritorio (Electron)'],
        ['herramientas/revisar_secretos.py', 'Revisión del repositorio antes de cada commit: correos, RUT, JWT, tokens y contraseñas'],
        ['HTML + CSS + JavaScript', 'Plataforma de reporte tipo Allure Report'],
        ['CSV', 'Fuente de datos de casos, hallazgos y ejecuciones']
    ],

    // Section 9.
    webMovil: {
        web: {},
        sinCaso: [{ elemento: 'MedFull Offline', web: 'App de escritorio', movil: 'No aplica: no hay versión móvil' }]
    },

    // Section 11, exit criteria.
    criterios: {
        ejecucion: 'Todos los casos del alcance ejecutados',
        criticos: 'Defectos críticos corregidos',
        regresion: {
            nombre: 'Pruebas de regresión aprobadas',
            estado: 'NO APLICA',
            evidencia: 'Ninguna iteración reprobó correcciones todavía'
        },
        seguridad: 'Controles de seguridad de la guía sin hallazgos graves',
        documentacion: 'Documentación actualizada',
        evidencias: 'Evidencias archivadas'
    },

    // Section 11, steps required before a release.
    pasosLiberacion: [
        'corrección de los defectos críticos',
        're-prueba de los casos que fallan',
        'corrección de los controles de seguridad con hallazgo y verificación de los pendientes que requieren autorización (sección 10)',
        'validación de los defectos normales abiertos',
        'nueva ronda de regresión completa'
    ]
};
