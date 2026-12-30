// Configuració del collage
const ZOOM_MIN = 1;
const ZOOM_MAX = 3;
const PAS_ZOOM = 0.25;
const LLINDAR_ARROSSEGAMENT = 5;
const PAS_DESPLACAMENT = 60;



/**
 * Inicialitza el collage de la vista lliure i gestiona
 * l'ajust de dimensions, el zoom i l'arrossegament.
 */
export function inicialitzarCollage() {

    const visorCollage = document.querySelector(".collage-visor");
    const llencCollage = document.querySelector(".collage-llenc");

    const botoZoomMes = document.querySelector("#zoom-mes");
    const botoZoomMenys = document.querySelector("#zoom-menys");
    const botoVistaCompleta = document.querySelector("#vista-completa");
    const botonsDesplacament = document.querySelectorAll(".controls-desplacament [data-desplacament]");

    if (!visorCollage || !llencCollage) return;

    // Estat de visualització
    let escalaBase = 1;
    let zoom = ZOOM_MIN;
    let desplacamentX = 0;
    let desplacamentY = 0;

    // Estat de la interacció
    let arrossegament = null;
    let impedirClic = false;


    /**
     * Restringeix un valor a un interval determinat.
     *
     * @param {number} valor - Valor que volem limitar.
     * @param {number} minim - Límit inferior.
     * @param {number} maxim - Límit superior.
     * @returns {number} Valor limitat.
     */
    function limitarValor(valor, minim, maxim) {
        return Math.max(minim, Math.min(maxim, valor));
    }


    /* =========================================================
       FUNCIONS DE VISUALITZACIÓ
       ========================================================= */

    // Limita el desplaçament del collage a l'àrea visible
    function limitarDesplacament() {

        // Dimensions del llenç després d'aplicar el zoom
        const ampladaActual = llencCollage.offsetWidth * escalaBase * zoom;
        const alcadaActual = llencCollage.offsetHeight * escalaBase * zoom;

        // Desplaçament màxim permès en cada direcció
        const limitX = Math.max(0, (ampladaActual - visorCollage.clientWidth) / 2);
        const limitY = Math.max(0, (alcadaActual - visorCollage.clientHeight) / 2);

        // Mantenim els desplaçaments dins dels límits
        desplacamentX = limitarValor(desplacamentX, -limitX, limitX);
        desplacamentY = limitarValor(desplacamentY, -limitY, limitY);
    }

    // Actualitza la transformació del collage
    function actualitzarCollage() {
        
        limitarDesplacament();
        const escalaFinal = escalaBase * zoom;

        llencCollage.style.transform =
            `translate(calc(-50% + ${desplacamentX}px),
                       calc(-50% + ${desplacamentY}px))
             scale(${escalaFinal})`;

        // Actualitzem l'estat dels botons
        botoZoomMenys.disabled = zoom <= ZOOM_MIN;
        botoZoomMes.disabled = zoom >= ZOOM_MAX;

        botonsDesplacament.forEach(boto => {
            boto.disabled = zoom <= ZOOM_MIN;
        });

        botoVistaCompleta.disabled =
            zoom === ZOOM_MIN &&
            desplacamentX === 0 &&
            desplacamentY === 0;

        visorCollage.classList.toggle("pot-arrossegar", zoom > ZOOM_MIN);       
    }


    // Calcula l'escala necessària per encaixar el collage
    function ajustarCollage() {

        const ampladaVisor = visorCollage.clientWidth;
        const alcadaVisor = visorCollage.clientHeight;

        const ampladaLlenc = llencCollage.offsetWidth;
        const alcadaLlenc = llencCollage.offsetHeight;

        escalaBase = Math.min(
            ampladaVisor / ampladaLlenc,
            alcadaVisor / alcadaLlenc
        );

        actualitzarCollage();
    }


    /**
     * Modifica el nivell de zoom respectant els límits establerts.
     *
     * @param {number} variacio - Increment o reducció del zoom.
     */
    function modificarZoom(variacio) {
        zoom = limitarValor(zoom + variacio, ZOOM_MIN, ZOOM_MAX);
        actualitzarCollage();
    }


    // Recupera la vista completa del collage.
    function restablirVistaCompleta() {
        zoom = ZOOM_MIN;
        desplacamentX = 0;
        desplacamentY = 0;

        actualitzarCollage();
    }


    /* =========================================================
       FUNCIONS D'INTERACCIÓ
       ========================================================= */

    /**
     * Desplaça la vista en la direcció indicada, amb teclat o botons.
     *
     * @param {string} direccio - Direcció identificada com una tecla de fletxa.
     * @returns {boolean} Si s'ha gestionat la direcció.
     */
    function desplacarCollage(direccio) {
        if (zoom <= ZOOM_MIN) return false;

        switch (direccio) {
            case "ArrowLeft":
                desplacamentX += PAS_DESPLACAMENT;
                break;
            case "ArrowRight":
                desplacamentX -= PAS_DESPLACAMENT;
                break;
            case "ArrowUp":
                desplacamentY += PAS_DESPLACAMENT;
                break;
            case "ArrowDown":
                desplacamentY -= PAS_DESPLACAMENT;
                break;
            default:
                return false;
        }

        actualitzarCollage();
        return true;
    }

    /**
     * Permet explorar el collage amb les tecles de direcció.
     */
    function gestionarTeclat(event) {
        if (event.target !== visorCollage || zoom <= ZOOM_MIN) return;
        if (event.ctrlKey || event.altKey || event.metaKey) return;

        if (desplacarCollage(event.key)) event.preventDefault();
    }

    /**
     * Calcula el desplaçament necessari per mostrar un element
     * dins dels límits del visor en un dels seus eixos.
     */
    function calcularDesplacamentFocus(inici, fi, limitInici, limitFi) {
        if (fi - inici > limitFi - limitInici) {
            return (limitInici + limitFi - inici - fi) / 2;
        }

        if (inici < limitInici) return limitInici - inici;
        if (fi > limitFi) return limitFi - fi;

        return 0;
    }

    /**
     * Desplaça el collage per mostrar la peça que rep
     * el focus durant la navegació amb teclat.
     */
    function mostrarPecaEnfocada(event) {
        const peca = event.target;

        if (!peca.matches(".mosaic-interactiu:focus-visible")) return;

        const rectVisor = visorCollage.getBoundingClientRect();
        const rectPeca = peca.getBoundingClientRect();

        desplacamentX += calcularDesplacamentFocus(
            rectPeca.left,
            rectPeca.right,
            rectVisor.left,
            rectVisor.right
        );

        desplacamentY += calcularDesplacamentFocus(
            rectPeca.top,
            rectPeca.bottom,
            rectVisor.top,
            rectVisor.bottom
        );

        actualitzarCollage();
    }

    // Gestiona el zoom amb la roda del ratolí.
    function gestionarRoda(event) {
        if (event.ctrlKey) return;

        event.preventDefault();

        const variacio = -Math.sign(event.deltaY) * PAS_ZOOM;

        modificarZoom(variacio);
    }

    // Registra l'inici d'un possible arrossegament.
    function iniciarArrossegament(event) {
        if (zoom <= ZOOM_MIN || !event.isPrimary || event.button !== 0) {
            return;
        }

        arrossegament = {
            id: event.pointerId,
            iniciX: event.clientX,
            iniciY: event.clientY,
            desplacamentInicialX: desplacamentX,
            desplacamentInicialY: desplacamentY,
            mogut: false
        };
    }

    // Actualitza la posició del collage durant l'arrossegament.
    function gestionarArrossegament(event) {
        if (!arrossegament || event.pointerId !== arrossegament.id) {
            return;
        }

        const diferenciaX = event.clientX - arrossegament.iniciX;
        const diferenciaY = event.clientY - arrossegament.iniciY;

        if (!arrossegament.mogut &&
            Math.hypot(diferenciaX, diferenciaY) < LLINDAR_ARROSSEGAMENT) {
            return;
        }

        arrossegament.mogut = true;
        visorCollage.classList.add("arrossegant");

        desplacamentX = arrossegament.desplacamentInicialX + diferenciaX;
        desplacamentY = arrossegament.desplacamentInicialY + diferenciaY;

        actualitzarCollage();
    }

    // Finalitza l'arrossegament i restableix l'estat.
    function finalitzarArrossegament(event) {
        if (!arrossegament || event.pointerId !== arrossegament.id) {
            return;
        }

        if (arrossegament.mogut) {
            impedirClic = true;

            setTimeout(() => {
                impedirClic = false;
            }, 0);
        }

        arrossegament = null;
        visorCollage.classList.remove("arrossegant");
    }

    // Evita obrir una fitxa accidentalment després d'arrossegar.
    function evitarClicAccidental(event) {
        if (impedirClic) {
            event.preventDefault();
            event.stopImmediatePropagation();
            impedirClic = false;
        }
    }


    /* =========================================================
       REGISTRE DELS ESDEVENIMENTS
       ========================================================= */

    // Controls de visualització
    botoZoomMes.addEventListener("click", () => modificarZoom(PAS_ZOOM));
    botoZoomMenys.addEventListener("click", () => modificarZoom(-PAS_ZOOM));
    botoVistaCompleta.addEventListener("click", restablirVistaCompleta);

    botonsDesplacament.forEach(boto => {
        boto.addEventListener("click", () => desplacarCollage(boto.dataset.desplacament));
    });

    // Navegació amb teclat
    visorCollage.addEventListener("keydown", gestionarTeclat);
    visorCollage.addEventListener("focusin", mostrarPecaEnfocada);

    visorCollage.addEventListener("wheel", gestionarRoda, { passive: false });

    // Arrossegament
    visorCollage.addEventListener("pointerdown", iniciarArrossegament);
    window.addEventListener("pointermove", gestionarArrossegament);
    window.addEventListener("pointerup", finalitzarArrossegament);
    window.addEventListener("pointercancel", finalitzarArrossegament);

    visorCollage.addEventListener("click", evitarClicAccidental, true);

    // Canvis de dimensions
    window.addEventListener("resize", ajustarCollage);

    // Ajust inicial
    ajustarCollage();
}
