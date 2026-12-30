const LLINDAR_REORDENACIO = 6;
const DURADA_REORDENACIO = 480;
const DURADA_DIPOSIT = 230;
const MARGE_POSICIO = 0.09;
const TECLAT_ANTERIOR = ["ArrowLeft", "ArrowUp"];
const TECLAT_SEGUENT = ["ArrowRight", "ArrowDown"];

/** Reubica les peces en la retícula fixa, només en vista completa. */
export function inicialitzarOrdre() {
    const visor = document.querySelector(".collage-visor");
    const llenc = visor?.querySelector(".collage-llenc");
    const arxiu = visor?.closest(".vista-lliure");
    const estat = document.querySelector("#ordre-estat");
    const botoSobre = document.querySelector("#obrir-presentacio");
    if (!visor || !llenc || !arxiu || !estat || !botoSobre) return;

    const movimentReduit = matchMedia("(prefers-reduced-motion: reduce)");
    let ordre = [...llenc.children];
    const posicions = ordre.map(peca => [...peca.classList].find(classe =>
        /^mosaic-(petit|gran)-/.test(classe)));
    if (posicions.some(posicio => !posicio) || new Set(posicions).size !== ordre.length) return;

    const animacions = new Map();
    let arrossegament = null;
    let impedirClic = false;

    function vistaCompleta() {
        return visor.dataset.enquadrament === "complet" && !arxiu.inert &&
            !document.querySelector("dialog[open]");
    }

    function anunciarPosicio(peca) {
        estat.textContent = `${peca.dataset.inventari} a la posició ${ordre.indexOf(peca) + 1} de ${ordre.length}.`;
    }

    function actualitzarFocus() {
        const completa = vistaCompleta();
        for (const peca of ordre) {
            // Les peces sense fitxa només són parades del teclat quan es poden reordenar.
            if (!peca.hasAttribute("data-peca")) {
                if (completa) {
                    peca.tabIndex = 0;
                    peca.setAttribute("role", "group");
                    peca.setAttribute("aria-label", `${peca.dataset.inventari}. ${peca.querySelector("img").alt}`);
                } else {
                    peca.removeAttribute("tabindex");
                    peca.removeAttribute("role");
                    peca.removeAttribute("aria-label");
                }
            }
            if (completa) {
                peca.setAttribute("aria-keyshortcuts", "Shift+ArrowLeft Shift+ArrowRight Shift+ArrowUp Shift+ArrowDown");
            } else {
                peca.removeAttribute("aria-keyshortcuts");
            }
        }
        if (!completa && !arxiu.inert && !document.querySelector("dialog[open]") &&
            document.activeElement?.matches(".collage-objecte:not([data-peca])")) {
            visor.focus({ preventScroll: true });
        }
    }

    function aturarAnimacions() {
        for (const animacio of animacions.values()) animacio.cancel();
        animacions.clear();
    }

    /** FLIP: la transició comença en la posició visual actual de cada peça. */
    function aplicarOrdre(nouOrdre) {
        const inicials = new Map(ordre.map(peca => [peca, peca.getBoundingClientRect()]));
        aturarAnimacions();
        ordre = nouOrdre;
        ordre.forEach((peca, index) => {
            peca.classList.remove(...posicions);
            peca.classList.add(posicions[index]);
        });

        const escala = llenc.getBoundingClientRect().width / llenc.offsetWidth;
        if (movimentReduit.matches || !escala || !Number.isFinite(escala)) return;
        for (const peca of ordre) {
            if (peca === arrossegament?.peca) continue;
            const inicial = inicials.get(peca);
            const final = peca.getBoundingClientRect();
            if (!final.width || !final.height) continue;
            const x = (inicial.left - final.left) / escala;
            const y = (inicial.top - final.top) / escala;
            const escalaX = inicial.width / final.width;
            const escalaY = inicial.height / final.height;
            if (Math.abs(x) + Math.abs(y) < 0.1 &&
                Math.abs(escalaX - 1) + Math.abs(escalaY - 1) < 0.01) continue;
            const animacio = peca.animate([
                { transform: `translate(${x}px, ${y}px) scale(${escalaX}, ${escalaY})`, transformOrigin: "top left" },
                { transform: "none", transformOrigin: "top left" }
            ], { duration: DURADA_REORDENACIO, easing: "cubic-bezier(.16, 1, .3, 1)" });
            animacions.set(peca, animacio);
            animacio.onfinish = () => {
                if (animacions.get(peca) === animacio) animacions.delete(peca);
            };
        }
    }

    function mourePeca(peca, desti) {
        const origen = ordre.indexOf(peca);
        if (origen < 0 || desti === origen || desti < 0 || desti >= ordre.length) return false;
        const nouOrdre = [...ordre];
        nouOrdre.splice(origen, 1);
        nouOrdre.splice(desti, 0, peca);
        aplicarOrdre(nouOrdre);
        return true;
    }

    // L'ordre del DOM ha de coincidir amb el visual per mantenir la navegació amb Tab.
    function sincronitzarDOM() {
        const focusAnterior = document.activeElement;
        ordre.forEach((peca, index) => {
            if (llenc.children[index] !== peca) llenc.insertBefore(peca, llenc.children[index]);
        });
        if (llenc.contains(focusAnterior) && document.activeElement !== focusAnterior && !arxiu.inert) {
            focusAnterior.focus({ preventScroll: true });
        }
    }

    function localitzarPosicio(x, y) {
        const rectangle = llenc.getBoundingClientRect();
        const escala = rectangle.width / llenc.offsetWidth;
        if (!escala || !Number.isFinite(escala)) return -1;
        const xLocal = (x - rectangle.left) / escala;
        const yLocal = (y - rectangle.top) / escala;
        // Usem les cel·les de destinació, no les posicions intermèdies de l'animació.
        return ordre.findIndex(peca => {
            const marge = Math.min(peca.offsetWidth, peca.offsetHeight) * MARGE_POSICIO;
            return xLocal >= peca.offsetLeft + marge && xLocal <= peca.offsetLeft + peca.offsetWidth - marge &&
                yLocal >= peca.offsetTop + marge && yLocal <= peca.offsetTop + peca.offsetHeight - marge;
        });
    }

    function crearFantasma(dades) {
        const rectangle = dades.peca.getBoundingClientRect();
        const fantasma = document.createElement("div");
        fantasma.className = "ordre-fantasma";
        if (dades.peca.hasAttribute("data-peca")) fantasma.classList.add("amb-fitxa");
        fantasma.setAttribute("aria-hidden", "true");
        fantasma.inert = true;
        fantasma.append(dades.peca.querySelector("img").cloneNode(true),
            dades.peca.querySelector(".inventari").cloneNode(true));
        fantasma.style.width = `${rectangle.width}px`;
        fantasma.style.height = `${rectangle.height}px`;
        fantasma.style.left = `${rectangle.left}px`;
        fantasma.style.top = `${rectangle.top}px`;
        document.body.append(fantasma);
        dades.fantasma = fantasma;
        dades.offsetX = dades.iniciX - rectangle.left;
        dades.offsetY = dades.iniciY - rectangle.top;
    }

    function retirarFantasma(dades, cancelat) {
        const fantasma = dades.fantasma;
        if (!fantasma) return;
        if (cancelat || movimentReduit.matches) {
            fantasma.remove();
            return;
        }
        const inicial = fantasma.getBoundingClientRect();
        const final = dades.peca.getBoundingClientRect();
        const animacio = fantasma.animate([
            { left: `${inicial.left}px`, top: `${inicial.top}px`, width: `${inicial.width}px`, height: `${inicial.height}px`, opacity: 1 },
            { left: `${final.left}px`, top: `${final.top}px`, width: `${final.width}px`, height: `${final.height}px`, opacity: 0.7 }
        ], { duration: DURADA_DIPOSIT, easing: "cubic-bezier(.2, .8, .2, 1)" });
        animacio.finished.then(() => fantasma.remove(), () => fantasma.remove());
    }

    function finalitzar(cancelat = false) {
        if (!arrossegament) return;
        const dades = arrossegament;
        if (dades.mogut) {
            impedirClic = true;
            if (cancelat) aplicarOrdre(dades.ordreInicial);
            sincronitzarDOM();
            dades.peca.classList.remove("peca-en-moviment");
            retirarFantasma(dades, cancelat);
            if (cancelat) estat.textContent = "Moviment cancel·lat.";
            else anunciarPosicio(dades.peca);
        }
        arrossegament = null;
        visor.classList.remove("ordenant-peca");
        if (visor.hasPointerCapture(dades.id)) visor.releasePointerCapture(dades.id);
    }

    function iniciarArrossegament(event) {
        impedirClic = false;
        const peca = event.target.closest(".collage-objecte");
        if (!vistaCompleta() || !peca || !event.isPrimary || event.button !== 0 || arrossegament) return;
        arrossegament = {
            peca, id: event.pointerId, iniciX: event.clientX, iniciY: event.clientY,
            mogut: false, ordreInicial: [...ordre], fantasma: null
        };
    }

    function gestionarArrossegament(event) {
        if (!arrossegament || event.pointerId !== arrossegament.id) return;
        const dades = arrossegament;
        if (!vistaCompleta()) { finalitzar(true); return; }
        if (!dades.mogut) {
            if (Math.hypot(event.clientX - dades.iniciX, event.clientY - dades.iniciY) < LLINDAR_REORDENACIO) return;
            dades.mogut = true;
            visor.setPointerCapture(event.pointerId);
            visor.classList.add("ordenant-peca");
            crearFantasma(dades);
            dades.peca.classList.add("peca-en-moviment");
        }
        dades.fantasma.style.left = `${event.clientX - dades.offsetX}px`;
        dades.fantasma.style.top = `${event.clientY - dades.offsetY}px`;
        const posicio = localitzarPosicio(event.clientX, event.clientY);
        if (posicio >= 0) mourePeca(dades.peca, posicio);
        event.preventDefault();
        event.stopImmediatePropagation();
    }

    function acabarArrossegament(event) {
        // En pantalles tàctils, la captura implícita passa de la peça al visor.
        // Només la pèrdua de captura del mateix visor finalitza el gest.
        if (event.type === "lostpointercapture" && event.target !== visor) return;
        if (!arrossegament || event.pointerId !== arrossegament.id) return;
        const mogut = arrossegament.mogut;
        finalitzar(event.type !== "pointerup");
        if (mogut) {
            event.preventDefault();
            event.stopImmediatePropagation();
        }
    }

    function gestionarTeclat(event) {
        if (event.key === "Escape" && arrossegament) {
            finalitzar(true);
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        if (!vistaCompleta() || arrossegament || !event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
        const anterior = TECLAT_ANTERIOR.includes(event.key);
        if (!anterior && !TECLAT_SEGUENT.includes(event.key)) return;
        const peca = event.target.closest(".collage-objecte");
        if (!peca) return;
        event.preventDefault();
        event.stopPropagation();
        if (mourePeca(peca, ordre.indexOf(peca) + (anterior ? -1 : 1))) sincronitzarDOM();
        anunciarPosicio(peca);
    }

    function actualitzarMode() {
        if (!vistaCompleta()) {
            finalitzar(true);
            aturarAnimacions();
        }
        actualitzarFocus();
    }

    visor.addEventListener("enquadrament-canviat", actualitzarMode);
    visor.addEventListener("pointerdown", iniciarArrossegament, true);
    window.addEventListener("pointermove", gestionarArrossegament, true);
    window.addEventListener("pointerup", acabarArrossegament, true);
    window.addEventListener("pointercancel", acabarArrossegament, true);
    visor.addEventListener("lostpointercapture", acabarArrossegament, true);
    visor.addEventListener("click", event => {
        if (event.detail !== 0 && impedirClic) {
            event.preventDefault();
            event.stopImmediatePropagation();
            impedirClic = false;
        }
    }, true);
    visor.addEventListener("keydown", gestionarTeclat, true);
    // Escape també ha de cancel·lar una reordenació iniciada sense focus al visor.
    window.addEventListener("keydown", event => {
        if (event.key === "Escape" && arrossegament) gestionarTeclat(event);
    });
    botoSobre.addEventListener("click", () => finalitzar(true));
    window.addEventListener("blur", () => finalitzar(true));
    movimentReduit.addEventListener("change", () => {
        if (movimentReduit.matches) aturarAnimacions();
    });
    new MutationObserver(actualitzarMode).observe(arxiu, { attributes: true, attributeFilter: ["inert"] });
    actualitzarMode();
}
