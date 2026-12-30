import { ORDRE_FITXES, carregarPeca } from "./dades-peces.js";
import { activarTancamentExterior } from "./modal.js";

/**
 * Inicialitza la finestra modal de les fitxes arqueològiques
 * i gestiona la visualització i la navegació entre peces.
 */
export function inicialitzarFitxes() {

    const modalFitxa = document.querySelector("#modal-fitxa");

    if (!modalFitxa) return;

    const fitxaTitol = document.querySelector("#fitxa-titol");
    const fitxaImatge = document.querySelector("#fitxa-imatge");
    const fitxaDescripcio = document.querySelector("#fitxa-descripcio");
    const fitxaHipotesi = document.querySelector("#fitxa-hipotesi");
    const botoAnterior = document.querySelector("#fitxa-anterior");
    const botoSeguent = document.querySelector("#fitxa-seguent");
    const indicador = document.querySelector("#fitxa-indicador");
    const botoTancarFitxa = document.querySelector("#tancar-fitxa");
    const contingutText = document.querySelector(".fitxa-informacio");

    const contingutFitxa = modalFitxa.querySelector(".fitxa-contingut");
    if (!fitxaTitol || !fitxaImatge || !fitxaDescripcio || !fitxaHipotesi ||
        !botoAnterior || !botoSeguent || !indicador || !botoTancarFitxa ||
        !contingutText || !contingutFitxa) return;

    const pantallaEstreta = matchMedia("(max-width: 700px)");
    let activadorOriginal = null;
    let posicioOriginal = null;
    let indexActual = 0;
    let peticioActual = 0;

    // Només la regió que es desplaça ha d'entrar al recorregut del teclat.
    function ajustarFocusLectura() {
        if (pantallaEstreta.matches) {
            contingutFitxa.tabIndex = 0;
            contingutText.removeAttribute("tabindex");
        } else {
            contingutFitxa.removeAttribute("tabindex");
            contingutText.tabIndex = 0;
        }
    }

    pantallaEstreta.addEventListener("change", ajustarFocusLectura);
    ajustarFocusLectura();

    function restablirLectura() {
        contingutText.scrollTop = 0;
        contingutFitxa.scrollTop = 0;
    }

    /**
     * Prepara el contingut de la fitxa abans de carregar les dades.
     *
     * @param {string} codi - Codi d'inventari de la peça.
     */
    function prepararFitxa(codi) {
        fitxaTitol.textContent = codi;
        fitxaImatge.hidden = true;
        fitxaImatge.alt = "";
        fitxaDescripcio.textContent = "Carregant la fitxa...";
        fitxaHipotesi.textContent = "";
        restablirLectura();
    }

    /**
     * Actualitza l'indicador de posició i els botons de navegació.
     */
    function actualitzarNavegacio() {
        indicador.textContent = `${indexActual + 1} de ${ORDRE_FITXES.length}`;
        botoAnterior.disabled = indexActual === 0;
        botoSeguent.disabled = indexActual === ORDRE_FITXES.length - 1;
    }

    /**
     * Mostra les dades de la peça arqueològica a la fitxa.
     *
     * @param {Object} peca - Dades de la peça arqueològica.
     */
    function mostrarDadesPeca(peca) {
        fitxaTitol.textContent = peca.inventari;
        fitxaImatge.src = peca.imatge;
        fitxaImatge.alt = peca.alt;
        fitxaImatge.hidden = false;
        fitxaDescripcio.textContent = peca.descripcio;
        fitxaHipotesi.textContent = peca.hipotesi;
        restablirLectura();
    }

    /**
     * Coordina la càrrega i la visualització de la fitxa seleccionada.
     *
     * @param {string} codi - Codi d'inventari de la peça.
     */
    async function mostrarFitxa(codi) {

        const nouIndex = ORDRE_FITXES.indexOf(codi);
        if (nouIndex < 0) return;

        indexActual = nouIndex;

        // Evitem que una petició anterior substitueixi la fitxa actual.
        const aquestaPeticio = ++peticioActual;

        prepararFitxa(codi);
        actualitzarNavegacio();

        // Obrim la modal abans de completar la càrrega de les dades.
        if (!modalFitxa.open) {
            const espaiBarra = window.innerWidth - document.documentElement.clientWidth;
            document.body.style.setProperty("--espai-barra-modal", `${espaiBarra}px`);
            modalFitxa.showModal();
        }

        try {

            const peca = await carregarPeca(codi);

            if (aquestaPeticio !== peticioActual || !modalFitxa.open) return;

            mostrarDadesPeca(peca);

        } catch (error) {

            if (aquestaPeticio !== peticioActual || !modalFitxa.open) return;

            console.error("Error en carregar la fitxa:", error);

            fitxaDescripcio.textContent =
                "No s'ha pogut carregar la fitxa. Torna-ho a intentar més tard.";

            fitxaHipotesi.textContent = "";
        }
    }

    // Obertura de fitxes des del mosaic i la vista guiada.
    document.addEventListener("click", event => {

        const activador = event.target.closest("[data-peca]");
        if (!activador) return;

        const codi = activador.dataset.peca;
        if (!ORDRE_FITXES.includes(codi)) return;

        event.preventDefault();
        if (!modalFitxa.open) {
            activadorOriginal = activador;
            posicioOriginal = { x: window.scrollX, y: window.scrollY };
        }
        mostrarFitxa(codi);
    });

    // Navegació entre fitxes.
    botoAnterior.addEventListener("click", () => {
        if (indexActual > 0) {
            mostrarFitxa(ORDRE_FITXES[indexActual - 1]);
        }
    });

    botoSeguent.addEventListener("click", () => {
        if (indexActual < ORDRE_FITXES.length - 1) {
            mostrarFitxa(ORDRE_FITXES[indexActual + 1]);
        }
    });

    // Tancament de la finestra i invalidació de peticions pendents.
    botoTancarFitxa.addEventListener("click", () => modalFitxa.close());

    modalFitxa.addEventListener("close", () => {
        peticioActual++;
        document.body.style.removeProperty("--espai-barra-modal");
        if (posicioOriginal) {
            window.scrollTo({ left: posicioOriginal.x, top: posicioOriginal.y, behavior: "instant" });
        }
        if (activadorOriginal?.isConnected) activadorOriginal.focus({ preventScroll: true });
        posicioOriginal = null;
        activadorOriginal = null;
    });

    activarTancamentExterior(modalFitxa);
}
