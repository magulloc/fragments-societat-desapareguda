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

/** Gestiona el visor, el zoom focalitzat i el desplaçament del collage. */
export function inicialitzarCollage() {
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

    const movimentReduit = matchMedia("(prefers-reduced-motion: reduce)");
    const interaccioTactil = matchMedia("(max-width: 700px), (pointer: coarse)");
    let escalaBase = 1;
    let ampladaVisor = 0, alcadaVisor = 0;
    let ampladaLlenc = 0, alcadaLlenc = 0;
    let objectiu = { zoom: 1, x: 0, y: 0 };
    let actual = { ...objectiu };
    let velocitatX = 0, velocitatY = 0;
    let fotograma = 0, instantAnterior = 0;
    let arrossegament = null;
    let impedirClic = false;
    let vistaCompleta = null;

    function limitar(valor, minim, maxim) {
        return Math.max(minim, Math.min(maxim, valor));
    }

    function aturarInercia() {
        velocitatX = velocitatY = 0;
    }

    function visorActiu() {
        return !arxiu.inert && !document.querySelector("dialog[open]");
    }

    function limitarEstat(estat) {
        estat.zoom = limitar(estat.zoom, ZOOM_MIN, ZOOM_MAX);
        const escala = escalaBase * estat.zoom;
        const limitX = Math.max(0, (ampladaLlenc * escala - ampladaVisor) / 2);
        const limitY = Math.max(0, (alcadaLlenc * escala - alcadaVisor) / 2);
        estat.x = limitar(estat.x, -limitX, limitX);
        estat.y = limitar(estat.y, -limitY, limitY);
    }

    function actualitzarMode() {
        const completa = objectiu.zoom <= ZOOM_MIN + TOLERANCIA_ZOOM &&
            actual.zoom <= ZOOM_MIN + TOLERANCIA_ZOOM;
        if (completa === vistaCompleta) return;
        vistaCompleta = completa;
        visor.classList.toggle("vista-completa", completa);
        visor.dataset.enquadrament = completa ? "complet" : "ampliat";
        actualitzarInstruccions();
        // Notifiquem el mòdul de reordenació quan canvia el mode.
        visor.dispatchEvent(new Event("enquadrament-canviat"));
    }

    function actualitzarInstruccions() {
        if (interaccioTactil.matches) {
            instruccions.textContent = vistaCompleta
                ? "Arrossega les fotos per reubicar-les · + i − per canviar el zoom · contorn lluminós: fitxa disponible."
                : "Arrossega per desplaçar-te · + i − per canviar el zoom · contorn lluminós: fitxa disponible.";
        } else {
            instruccions.textContent = vistaCompleta
                ? "Arrossega les fotos per reubicar-les (teclat: Tab, Majúscules + fletxes) · roda per apropar-te · contorn lluminós: fitxa disponible."
                : "Arrossega o utilitza els cursors del teclat · roda per canviar el zoom · contorn lluminós: fitxa disponible.";
        }
    }

    function mostrarEstat() {
        limitarEstat(actual);
        llenc.style.transform = `translate(calc(-50% + ${actual.x}px), ` +
            `calc(-50% + ${actual.y}px)) scale(${escalaBase * actual.zoom})`;
        actualitzarMode();
        botoMenys.disabled = objectiu.zoom <= ZOOM_MIN + TOLERANCIA_ZOOM;
        botoMes.disabled = objectiu.zoom >= ZOOM_MAX - TOLERANCIA_ZOOM;
        botoCompleta.disabled = vistaCompleta;
        visor.classList.toggle("pot-arrossegar", !vistaCompleta);
    }

    // Un sol bucle d'animació quan hi ha moviment; s'atura en repòs.
    function animar(instant) {
        fotograma = 0;
        const interval = instantAnterior ? Math.min(40, instant - instantAnterior) : 16;
        instantAnterior = instant;
        if (!visorActiu() || movimentReduit.matches) aturarInercia();
        if (!arrossegament && Math.abs(velocitatX) + Math.abs(velocitatY) > VELOCITAT_MIN) {
            objectiu.x += velocitatX * interval;
            objectiu.y += velocitatY * interval;
            const atenuacio = Math.exp(-interval / ATENUACIO_INERCIA);
            velocitatX *= atenuacio;
            velocitatY *= atenuacio;
        }
        limitarEstat(objectiu);
        const factor = movimentReduit.matches || arrossegament?.mogut || !visorActiu()
            ? 1 : 1 - Math.exp(-interval / SUAVITAT_MOVIMENT);
        for (const camp of ["x", "y", "zoom"]) {
            actual[camp] += (objectiu[camp] - actual[camp]) * factor;
        }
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

    function programarMoviment() {
        if (!fotograma) fotograma = requestAnimationFrame(animar);
    }

    function ajustarCollage() {
        ampladaVisor = visor.clientWidth;
        alcadaVisor = visor.clientHeight;
        ampladaLlenc = llenc.offsetWidth;
        alcadaLlenc = llenc.offsetHeight;
        if (!ampladaVisor || !alcadaVisor || !ampladaLlenc || !alcadaLlenc) return;
        escalaBase = Math.min(ampladaVisor / ampladaLlenc, alcadaVisor / alcadaLlenc);
        limitarEstat(objectiu);
        mostrarEstat();
        programarMoviment();
    }

    /** Conserva el punt sota el cursor quan canvia l'escala. */
    function modificarZoom(factor, x = 0, y = 0) {
        if (!visorActiu() || arrossegament?.mogut || visor.classList.contains("ordenant-peca")) return;
        aturarInercia();
        const nouZoom = limitar(objectiu.zoom * factor, ZOOM_MIN, ZOOM_MAX);
        const relacio = nouZoom / objectiu.zoom;
        objectiu.x = x - (x - objectiu.x) * relacio;
        objectiu.y = y - (y - objectiu.y) * relacio;
        objectiu.zoom = nouZoom;
        limitarEstat(objectiu);
        actualitzarMode();
        programarMoviment();
    }

    function restablirVistaCompleta() {
        if (arrossegament?.mogut || visor.classList.contains("ordenant-peca")) return;
        aturarInercia();
        objectiu = { zoom: ZOOM_MIN, x: 0, y: 0 };
        programarMoviment();
    }

    function gestionarRoda(event) {
        if (event.ctrlKey || event.metaKey || !visorActiu() || event.deltaY === 0) return;
        event.preventDefault();
        const rect = visor.getBoundingClientRect();
        const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? alcadaVisor : 1);
        modificarZoom(Math.exp(-limitar(delta, -300, 300) * SENSIBILITAT_RODA),
            event.clientX - rect.left - ampladaVisor / 2,
            event.clientY - rect.top - alcadaVisor / 2);
    }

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

    function gestionarTeclat(event) {
        if (!visorActiu() || event.defaultPrevented || event.ctrlKey || event.altKey ||
            event.metaKey || event.shiftKey || arrossegament?.mogut ||
            visor.classList.contains("ordenant-peca")) return;
        // Les fletxes funcionen amb el focus al collage o als controls.
        // Si el focus és al document, només quan el collage és completament visible.
        const rect = arxiu.getBoundingClientRect();
        const arxiuVisible = rect.top >= -10 && rect.bottom <= window.innerHeight + 10;
        if (!arxiu.contains(event.target) && !(document.activeElement === document.body && arxiuVisible)) return;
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

    function calcularDesplacamentFocus(inici, fi, limitInici, limitFi) {
        if (fi - inici > limitFi - limitInici) return (limitInici + limitFi - inici - fi) / 2;
        if (inici < limitInici) return limitInici - inici;
        if (fi > limitFi) return limitFi - fi;
        return 0;
    }

    function mostrarPecaEnfocada(event) {
        if (!event.target.matches(".collage-objecte:focus-visible") || vistaCompleta) return;
        aturarInercia();
        objectiu = { ...actual };
        const peca = event.target.getBoundingClientRect();
        const area = visor.getBoundingClientRect();
        objectiu.x += calcularDesplacamentFocus(peca.left, peca.right, area.left, area.right);
        objectiu.y += calcularDesplacamentFocus(peca.top, peca.bottom, area.top, area.bottom);
        limitarEstat(objectiu);
        actual = { ...objectiu };
        mostrarEstat();
    }

    function iniciarArrossegament(event) {
        impedirClic = false;
        if (!visorActiu() || !event.isPrimary || event.button !== 0 || vistaCompleta ||
            visor.classList.contains("ordenant-peca")) return;
        aturarInercia();
        objectiu = { ...actual };
        arrossegament = {
            id: event.pointerId, iniciX: event.clientX, iniciY: event.clientY,
            x: event.clientX, y: event.clientY, instant: performance.now(), mogut: false
        };
    }

    function gestionarArrossegament(event) {
        if (!arrossegament || event.pointerId !== arrossegament.id) return;
        const d = arrossegament;
        if (!d.mogut && Math.hypot(event.clientX - d.iniciX, event.clientY - d.iniciY) < LLINDAR_ARROSSEGAMENT) return;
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
        velocitatX = limitar(dx / interval, -VELOCITAT_MAX, VELOCITAT_MAX) * 0.8;
        velocitatY = limitar(dy / interval, -VELOCITAT_MAX, VELOCITAT_MAX) * 0.8;
        d.x = event.clientX;
        d.y = event.clientY;
        d.instant = ara;
        limitarEstat(objectiu);
        programarMoviment();
    }

    function finalitzarArrossegament(event) {
        // En pantalles tàctils, la captura implícita passa de la peça al visor.
        // Només la pèrdua de captura del mateix visor finalitza el gest.
        if (event.type === "lostpointercapture" && event.target !== visor) return;
        if (!arrossegament || event.pointerId !== arrossegament.id) return;
        impedirClic = arrossegament.mogut;
        if (!arrossegament.mogut || event.type !== "pointerup" ||
            performance.now() - arrossegament.instant > 100 || movimentReduit.matches) aturarInercia();
        arrossegament = null;
        visor.classList.remove("arrossegant");
        programarMoviment();
        setTimeout(() => { impedirClic = false; }, 100);
    }

    botoMenys.addEventListener("click", () => modificarZoom(1 / FACTOR_ZOOM));
    botoMes.addEventListener("click", () => modificarZoom(FACTOR_ZOOM));
    botoCompleta.addEventListener("click", restablirVistaCompleta);
    window.addEventListener("keydown", gestionarTeclat);
    visor.addEventListener("focusin", mostrarPecaEnfocada);
    visor.addEventListener("wheel", gestionarRoda, { passive: false });
    visor.addEventListener("pointerdown", iniciarArrossegament);
    window.addEventListener("pointermove", gestionarArrossegament);
    window.addEventListener("pointerup", finalitzarArrossegament);
    window.addEventListener("pointercancel", finalitzarArrossegament);
    visor.addEventListener("lostpointercapture", finalitzarArrossegament);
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
    movimentReduit.addEventListener("change", () => {
        if (movimentReduit.matches) aturarInercia();
        programarMoviment();
    });
    interaccioTactil.addEventListener("change", actualitzarInstruccions);
    const observador = new ResizeObserver(ajustarCollage);
    observador.observe(visor);
    observador.observe(llenc);
    ajustarCollage();
}
