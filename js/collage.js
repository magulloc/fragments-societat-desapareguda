/**
 * COLLAGE.JS
 *
 * Gestiona el visor interactiu del collage de la vista lliure:
 * l'enquadrament complet, el zoom, el desplaçament i la inèrcia.
 * Adapta els controls i les instruccions al dispositiu i facilita
 * la navegació per teclat i l'accés a les fitxes de les peces.
 */

// Límits i paràmetres del zoom, el desplaçament i la inèrcia.
const ZOOM_MIN = 1;
const ZOOM_MAX = 4;
const FACTOR_ZOOM = 1.35;
const SENSIBILITAT_RODA = 0.0018;
const PAS_DESPLACAMENT = 100;
const LLINDAR_ARROSSEGAMENT = 5;
const TOLERANCIA_ZOOM = 0.001;
const ATENUACIO_INERCIA = 155;
const SUAVITAT_MOVIMENT = 95;
const VELOCITAT_MIN = 0.025;
const VELOCITAT_MAX = 2.5;

/**
 * Inicialitza el visor del collage i els controls d'exploració de la vista lliure.
 */
export function inicialitzarCollage() {

    // ============================================================
    // CONFIGURACIÓ DEL VISOR I ESTAT DE LA INTERACCIÓ
    // ============================================================

    // Recupera el collage, els controls de zoom i els elements de navegació i ajuda.
    const visor = document.querySelector(".collage-visor");
    const llenc = visor?.querySelector(".collage-llenc");
    const arxiu = visor?.closest(".vista-lliure");
    const botoMenys = document.querySelector("#zoom-menys");
    const botoMes = document.querySelector("#zoom-mes");
    const botoCompleta = document.querySelector("#vista-completa");
    const botoSobre = document.querySelector("#obrir-presentacio");
    const instruccions = document.querySelector("#instruccions-collage");
    if (!visor || !llenc || !arxiu || !botoMenys || !botoMes ||
        !botoCompleta || !botoSobre || !instruccions) return;

    // Detecta les preferències de moviment reduït i les condicions d’interacció tàctil.
    const movimentReduit = matchMedia("(prefers-reduced-motion: reduce)");
    const interaccioTactil = matchMedia("(max-width: 700px), (pointer: coarse)");

    // Desa l’escala d’enquadrament complet i les dimensions del visor i del llenç.
    let escalaBase = 1;
    let ampladaVisor = 0, alcadaVisor = 0;
    let ampladaLlenc = 0, alcadaLlenc = 0;

    // Separem l’estat de destinació de l’estat visual interpolat.
    let objectiu = { zoom: 1, x: 0, y: 0 };
    let actual = { ...objectiu };

    // Manté l’estat del moviment, l’arrossegament i l’enquadrament del collage.
    let velocitatX = 0, velocitatY = 0;
    let fotograma = 0, instantAnterior = 0;
    let arrossegament = null;
    let impedirClic = false;
    let vistaCompleta = null;

    // ============================================================
    // FUNCIONS AUXILIARS I LÍMITS DEL MOVIMENT
    // ============================================================

    /**
     * Restringeix un valor a l’interval indicat.
     */
    function limitar(valor, minim, maxim) {
        return Math.max(minim, Math.min(maxim, valor));
    }

    /**
     * Atura el moviment residual del collage després d’un arrossegament.
     */
    function aturarInercia() {
        velocitatX = velocitatY = 0;
    }

    /**
     * Comprova si es pot interactuar amb el collage: la secció no és inert
     * i no hi ha cap diàleg obert.
     */
    function visorActiu() {
        return !arxiu.inert && !document.querySelector("dialog[open]");
    }

    /**
     * Limita el zoom i el desplaçament del collage perquè el llenç
     * no es pugui allunyar més enllà dels límits del visor.
     */
    function limitarEstat(estat) {
        estat.zoom = limitar(estat.zoom, ZOOM_MIN, ZOOM_MAX);
        // Calcula fins on es pot desplaçar el llenç ampliat en cada eix.
        const escala = escalaBase * estat.zoom;
        const limitX = Math.max(0, (ampladaLlenc * escala - ampladaVisor) / 2);
        const limitY = Math.max(0, (alcadaLlenc * escala - alcadaVisor) / 2);
        estat.x = limitar(estat.x, -limitX, limitX);
        estat.y = limitar(estat.y, -limitY, limitY);
    }

    // ============================================================
    // ENQUADRAMENT, INSTRUCCIONS I CONTROLS
    // ============================================================

    /**
     * Distingeix entre l’enquadrament complet i el collage ampliat.
     * Actualitza les instruccions quan canvia l’enquadrament.
     */
    function actualitzarMode() {
        // Espera que el zoom real i el de destinació arribin al mínim abans d’activar la vista completa.
        const completa = objectiu.zoom <= ZOOM_MIN + TOLERANCIA_ZOOM &&
            actual.zoom <= ZOOM_MIN + TOLERANCIA_ZOOM;
        if (completa === vistaCompleta) return;
        vistaCompleta = completa;
        actualitzarInstruccions();
    }

    /**
     * Mostra les instruccions d’exploració adequades a l’enquadrament
     * del collage i a les condicions d’interacció tàctil o amb ratolí i teclat.
     */
    function actualitzarInstruccions() {
        if (interaccioTactil.matches) {
            instruccions.textContent = vistaCompleta
                ? "+ per apropar-te · contorn lluminós: fitxa disponible."
                : "Arrossega per desplaçar-te · + i − per canviar el zoom · contorn lluminós: fitxa disponible.";
        } else {
            instruccions.textContent = vistaCompleta
                ? "Roda o + per apropar-te · contorn lluminós: fitxa disponible."
                : "Arrossega o utilitza els cursors del teclat · roda per canviar el zoom · contorn lluminós: fitxa disponible.";
        }
    }

    /**
     * Aplica el zoom i la posició del collage al llenç i actualitza
     * la disponibilitat dels controls i l’indicador d’arrossegament.
     */
    function mostrarEstat() {
        limitarEstat(actual);
        llenc.style.transform = `translate(calc(-50% + ${actual.x}px), ` +
            `calc(-50% + ${actual.y}px)) scale(${escalaBase * actual.zoom})`;
        actualitzarMode();
        // Desactiva els controls quan s’arriba als límits del zoom o a la vista completa.
        botoMenys.disabled = objectiu.zoom <= ZOOM_MIN + TOLERANCIA_ZOOM;
        botoMes.disabled = objectiu.zoom >= ZOOM_MAX - TOLERANCIA_ZOOM;
        botoCompleta.disabled = vistaCompleta;
        visor.classList.toggle("pot-arrossegar", !vistaCompleta);
    }

    // ============================================================
    // ANIMACIÓ I INÈRCIA DEL COLLAGE
    // ============================================================

    /**
     * Anima el zoom i el desplaçament del collage amb suavitat i inèrcia.
     * Atura les actualitzacions quan el moviment ha finalitzat.
     */
    function animar(instant) {
        fotograma = 0;
        const interval = instantAnterior ? Math.min(40, instant - instantAnterior) : 16;
        instantAnterior = instant;
        if (!visorActiu() || movimentReduit.matches) aturarInercia();
        // Manté el desplaçament després de deixar anar el collage i en redueix progressivament la velocitat.
        if (!arrossegament && Math.abs(velocitatX) + Math.abs(velocitatY) > VELOCITAT_MIN) {
            objectiu.x += velocitatX * interval;
            objectiu.y += velocitatY * interval;
            const atenuacio = Math.exp(-interval / ATENUACIO_INERCIA);
            velocitatX *= atenuacio;
            velocitatY *= atenuacio;
        }
        limitarEstat(objectiu);
        // Aplica el moviment immediat durant l’arrossegament o quan cal evitar animacions; altrament, el suavitza.
        const factor = movimentReduit.matches || arrossegament?.mogut || !visorActiu()
            ? 1 : 1 - Math.exp(-interval / SUAVITAT_MOVIMENT);
        for (const camp of ["x", "y", "zoom"]) {
            actual[camp] += (objectiu[camp] - actual[camp]) * factor;
        }
        // Comprova si encara queda moviment pendent abans de programar un altre fotograma.
        const diferencia = Math.abs(actual.x - objectiu.x) + Math.abs(actual.y - objectiu.y) +
            Math.abs(actual.zoom - objectiu.zoom) * 150;
        const continua = diferencia > 0.04 || (!arrossegament &&
            Math.abs(velocitatX) + Math.abs(velocitatY) > VELOCITAT_MIN);
        if (continua) {
            mostrarEstat();
            programarMoviment();
        } else {
            actual = { ...objectiu };
            if (!arrossegament) aturarInercia();
            instantAnterior = 0;
            mostrarEstat();
        }
    }

    /**
     * Programa l’actualització del collage abans del següent repintat,
     * sense duplicar fotogrames pendents.
     */
    function programarMoviment() {
        if (!fotograma) fotograma = requestAnimationFrame(animar);
    }

    // ============================================================
    // AJUST DE LES DIMENSIONS I GESTIÓ DEL ZOOM
    // ============================================================

    /**
     * Recalcula l’escala de referència perquè el collage complet càpiga
     * al visor quan canvien les dimensions del visor o del llenç.
     */
    function ajustarCollage() {
        ampladaVisor = visor.clientWidth;
        alcadaVisor = visor.clientHeight;
        ampladaLlenc = llenc.offsetWidth;
        alcadaLlenc = llenc.offsetHeight;
        if (!ampladaVisor || !alcadaVisor || !ampladaLlenc || !alcadaLlenc) return;
        // Escull l’escala que permet veure tota la retícula sense retallar-la.
        escalaBase = Math.min(ampladaVisor / ampladaLlenc, alcadaVisor / alcadaLlenc);
        limitarEstat(objectiu);
        mostrarEstat();
        programarMoviment();
    }

    /**
     * Amplia o redueix el collage mantenint el punt de referència del zoom
     * (sota el cursor o al centre del visor per defecte).
     */
    function modificarZoom(factor, x = 0, y = 0) {
        if (!visorActiu() || arrossegament?.mogut) return;
        aturarInercia();
        const nouZoom = limitar(objectiu.zoom * factor, ZOOM_MIN, ZOOM_MAX);
        // Ajusta la posició del llenç perquè el punt de referència no es desplaci en fer zoom.
        const relacio = nouZoom / objectiu.zoom;
        objectiu.x = x - (x - objectiu.x) * relacio;
        objectiu.y = y - (y - objectiu.y) * relacio;
        objectiu.zoom = nouZoom;
        limitarEstat(objectiu);
        actualitzarMode();
        programarMoviment();
    }

    /**
     * Retorna el collage a l’enquadrament complet i centrat.
     */
    function restablirVistaCompleta() {
        if (arrossegament?.mogut) return;
        aturarInercia();
        objectiu = { zoom: ZOOM_MIN, x: 0, y: 0 };
        programarMoviment();
    }

    /**
     * Controla el zoom del collage amb la roda del ratolí, respectant
     * els gestos de zoom propis del navegador.
     */
    function gestionarRoda(event) {
        if (event.ctrlKey || event.metaKey || !visorActiu() || event.deltaY === 0) return;
        event.preventDefault();
        const rect = visor.getBoundingClientRect();
        // Normalitza les unitats de la roda per obtenir un zoom coherent entre dispositius.
        const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? alcadaVisor : 1);
        modificarZoom(Math.exp(-limitar(delta, -300, 300) * SENSIBILITAT_RODA),
            event.clientX - rect.left - ampladaVisor / 2,
            event.clientY - rect.top - alcadaVisor / 2);
    }

    // ============================================================
    // NAVEGACIÓ PER TECLAT I VISIBILITAT DEL FOCUS
    // ============================================================

    /**
     * Desplaça el collage ampliat en la direcció indicada per una fletxa.
     * Retorna si la tecla correspon a una direcció de desplaçament.
     */
    function desplacarCollage(tecla) {
        const direccions = {
            ArrowLeft: [PAS_DESPLACAMENT, 0], ArrowRight: [-PAS_DESPLACAMENT, 0],
            ArrowUp: [0, PAS_DESPLACAMENT], ArrowDown: [0, -PAS_DESPLACAMENT]
        };
        const direccio = direccions[tecla];
        if (!direccio) return false;
        aturarInercia();
        objectiu.x += direccio[0];
        objectiu.y += direccio[1];
        limitarEstat(objectiu);
        programarMoviment();
        return true;
    }

    /**
     * Gestiona el zoom i el desplaçament amb el teclat, i permet tornar
     * a la presentació amb la fletxa amunt des de l’enquadrament complet.
     */
    function gestionarTeclat(event) {
        if (!visorActiu() || event.defaultPrevented || event.ctrlKey || event.altKey ||
            event.metaKey || event.shiftKey || arrossegament?.mogut) return;
        // Les fletxes funcionen amb el focus al collage o als controls.
        // Si el focus és al document, només quan el collage és completament visible.
        const rect = arxiu.getBoundingClientRect();
        const arxiuVisible = rect.top >= -10 && rect.bottom <= window.innerHeight + 10;
        if (!arxiu.contains(event.target) && !(document.activeElement === document.body && arxiuVisible)) return;
        // Assigna les fletxes i les tecles de zoom segons l’enquadrament del collage.
        if (event.key === "ArrowUp" && vistaCompleta) {
            event.preventDefault();
            botoSobre.click();
        } else if (!vistaCompleta && desplacarCollage(event.key)) {
            event.preventDefault();
        } else if (event.key === "+" || event.key === "=") {
            event.preventDefault();
            modificarZoom(FACTOR_ZOOM);
        } else if (event.key === "-") {
            event.preventDefault();
            modificarZoom(1 / FACTOR_ZOOM);
        }
    }

    /**
     * Calcula el desplaçament necessari en un eix perquè la peça amb focus
     * sigui visible dins del visor, o quedi centrada si és massa gran.
     */
    function calcularDesplacamentFocus(inici, fi, limitInici, limitFi) {
        if (fi - inici > limitFi - limitInici) return (limitInici + limitFi - inici - fi) / 2;
        if (inici < limitInici) return limitInici - inici;
        if (fi > limitFi) return limitFi - fi;
        return 0;
    }

    /**
     * Desplaça el collage ampliat perquè la fotografia que rep el focus
     * mitjançant la navegació per teclat quedi visible.
     */
    function mostrarPecaEnfocada(event) {
        if (!event.target.matches(".collage-objecte:focus-visible") || vistaCompleta) return;
        aturarInercia();
        objectiu = { ...actual };
        const peca = event.target.getBoundingClientRect();
        const area = visor.getBoundingClientRect();
        // Corregeix la posició del llenç si la fotografia enfocada queda fora del visor.
        objectiu.x += calcularDesplacamentFocus(peca.left, peca.right, area.left, area.right);
        objectiu.y += calcularDesplacamentFocus(peca.top, peca.bottom, area.top, area.bottom);
        limitarEstat(objectiu);
        actual = { ...objectiu };
        mostrarEstat();
    }

    // ============================================================
    // DESPLAÇAMENT DEL COLLAGE PER ARROSSEGAMENT
    // ============================================================

    /**
     * Prepara el desplaçament del collage ampliat amb el ratolí o el dit.
     */
    function iniciarArrossegament(event) {
        impedirClic = false;
        if (!visorActiu() || !event.isPrimary || event.button !== 0 || vistaCompleta) return;
        aturarInercia();
        objectiu = { ...actual };
        arrossegament = {
            id: event.pointerId, iniciX: event.clientX, iniciY: event.clientY,
            x: event.clientX, y: event.clientY, instant: performance.now(), mogut: false
        };
    }

    /**
     * Desplaça el collage seguint el gest del visitant i calcula la velocitat
     * necessària per continuar el moviment amb inèrcia.
     */
    function gestionarArrossegament(event) {
        if (!arrossegament || event.pointerId !== arrossegament.id) return;
        const d = arrossegament;
        // Un petit moviment encara es considera un clic, no un arrossegament.
        if (!d.mogut && Math.hypot(event.clientX - d.iniciX, event.clientY - d.iniciY) < LLINDAR_ARROSSEGAMENT) return;
        // Captura el punter quan el gest ja és un arrossegament, perquè continuï fora del visor.
        if (!d.mogut) {
            d.mogut = true;
            visor.setPointerCapture(event.pointerId);
            visor.classList.add("arrossegant");
        }
        const ara = performance.now();
        const interval = Math.max(8, ara - d.instant);
        const dx = event.clientX - d.x, dy = event.clientY - d.y;
        objectiu.x += dx;
        objectiu.y += dy;
        // Estimem la velocitat del gest per continuar el moviment amb inèrcia.
        velocitatX = limitar(dx / interval, -VELOCITAT_MAX, VELOCITAT_MAX) * 0.8;
        velocitatY = limitar(dy / interval, -VELOCITAT_MAX, VELOCITAT_MAX) * 0.8;
        d.x = event.clientX;
        d.y = event.clientY;
        d.instant = ara;
        limitarEstat(objectiu);
        programarMoviment();
    }

    /**
     * Finalitza el gest de desplaçament, determina si es manté la inèrcia
     * i evita que l’arrossegament obri accidentalment una fitxa.
     */
    function finalitzarArrossegament(event) {
        // En pantalles tàctils, la captura implícita passa de la peça al visor.
        // Només la pèrdua de captura del mateix visor finalitza el gest.
        if (event.type === "lostpointercapture" && event.target !== visor) return;
        if (!arrossegament || event.pointerId !== arrossegament.id) return;
        // Evita obrir una fitxa després d’arrossegar i conserva la inèrcia només si el gest ho permet.
        impedirClic = arrossegament.mogut;
        if (!arrossegament.mogut || event.type !== "pointerup" ||
            performance.now() - arrossegament.instant > 100 || movimentReduit.matches) aturarInercia();
        arrossegament = null;
        visor.classList.remove("arrossegant");
        programarMoviment();
        setTimeout(() => { impedirClic = false; }, 100);
    }

    // ============================================================
    // GESTIÓ DELS ESDEVENIMENTS DEL COLLAGE
    // ============================================================

    // Gestiona els botons de reducció, ampliació i retorn a la vista completa.
    botoMenys.addEventListener("click", () => modificarZoom(1 / FACTOR_ZOOM));
    botoMes.addEventListener("click", () => modificarZoom(FACTOR_ZOOM));
    botoCompleta.addEventListener("click", restablirVistaCompleta);

    // Permet explorar el collage amb el teclat i mantenir visible la peça enfocada.
    window.addEventListener("keydown", gestionarTeclat);
    visor.addEventListener("focusin", mostrarPecaEnfocada);

    // Permet apropar o allunyar el collage amb la roda del ratolí.
    visor.addEventListener("wheel", gestionarRoda, { passive: false });

    // Gestiona l’inici, el moviment i la finalització de l’arrossegament del collage.
    visor.addEventListener("pointerdown", iniciarArrossegament);
    window.addEventListener("pointermove", gestionarArrossegament);
    window.addEventListener("pointerup", finalitzarArrossegament);
    window.addEventListener("pointercancel", finalitzarArrossegament);
    visor.addEventListener("lostpointercapture", finalitzarArrossegament);

    // Evita obrir fitxes accidentalment després d’arrossegar i atura el moviment en seleccionar una peça.
    visor.addEventListener("click", event => {
        if (impedirClic && event.detail !== 0) {
            event.preventDefault();
            event.stopImmediatePropagation();
            impedirClic = false;
        } else if (event.target.closest("[data-peca]")) {
            // No continuem movent el collage sota una fitxa oberta.
            aturarInercia();
            objectiu = { ...actual };
        }
    }, true);

    // Adapta el moviment i les instruccions si canvien les preferències o el tipus d’interacció.
    movimentReduit.addEventListener("change", () => {
        if (movimentReduit.matches) aturarInercia();
        programarMoviment();
    });

    interaccioTactil.addEventListener("change", actualitzarInstruccions);

    // Reajusta l’enquadrament complet quan canvien les dimensions del visor o de la retícula.
    const observador = new ResizeObserver(ajustarCollage);
    observador.observe(visor);
    observador.observe(llenc);
    
    // ============================================================
    // CONFIGURACIÓ INICIAL DEL COLLAGE
    // ============================================================

    // Ajusta el collage al visor i aplica l’enquadrament inicial en carregar la pàgina.
    ajustarCollage();
}
