const CLAU_ENTRADA_VISTA = "entrada-exposicio-vista";
const LLINDAR_INTRO = 0.88;
const TOLERANCIA_FINAL = 2;

/**
 * Gestiona la introducció integrada i la transició al collage.
 * Manté les seccions en flux normal quan no es poden animar.
 */
export function inicialitzarEntrada() {
    if (document.body.dataset.vista === "guiada") {
        inicialitzarPresentacioGuiada();
        return;
    }

    const capcalera = document.querySelector(".arxiu-capcalera");
    const recorregut = document.querySelector("#recorregut-lliure");
    const escenari = recorregut?.querySelector(".escenari-entrada");
    const intro = document.querySelector("#benvinguda");
    const contingutIntro = intro?.querySelector(".benvinguda-contingut");
    const titol = document.querySelector("#titol-benvinguda");
    const arxiu = document.querySelector("#arxiu");
    const visor = arxiu?.querySelector(".collage-visor");
    const botoEntrar = document.querySelector("#entrar-arxiu");
    const botoSobre = document.querySelector("#obrir-presentacio");

    if (!capcalera || !recorregut || !escenari || !intro || !contingutIntro ||
        !titol || !arxiu || !visor || !botoEntrar || !botoSobre) return;

    const movimentReduit = matchMedia("(prefers-reduced-motion: reduce)");
    const vistaSimple = matchMedia("(max-width: 700px), (max-height: 620px), (prefers-reduced-motion: reduce)");

    let animada = false;
    let alcadaCapcalera = 0;
    let fotograma = 0;
    let focusDesti = null;
    let entradaVista = false;

    // Conservem la preferència de no repetir la introducció durant la sessió.
    try {
        entradaVista = sessionStorage.getItem(CLAU_ENTRADA_VISTA) === "si";
    } catch (error) {
        console.warn("No s'ha pogut recuperar l'estat de la introducció.", error);
    }

    function recordarEntrada() {
        if (entradaVista) return;
        entradaVista = true;
        try {
            sessionStorage.setItem(CLAU_ENTRADA_VISTA, "si");
        } catch (error) {
            console.warn("No s'ha pogut desar l'estat de la introducció.", error);
        }
    }

    function limitarProgres(valor) {
        return Math.max(0, Math.min(1, valor));
    }

    function posicioDocument(element) {
        return window.scrollY + element.getBoundingClientRect().top;
    }

    function posicioArxiu() {
        if (animada) {
            return posicioDocument(recorregut) + recorregut.offsetHeight -
                escenari.offsetHeight - alcadaCapcalera;
        }
        return posicioDocument(arxiu) - alcadaCapcalera;
    }

    function actualitzarEscena() {
        fotograma = 0;
        let arxiuVisible;

        if (animada) {
            const distancia = recorregut.offsetHeight - escenari.offsetHeight;
            const desplacament = alcadaCapcalera - recorregut.getBoundingClientRect().top;
            const finalAssolit = distancia > 0 && desplacament >= distancia - TOLERANCIA_FINAL;
            const progres = finalAssolit ? 1 : distancia > 0 ? limitarProgres(desplacament / distancia) : 0;
            const alcada = escenari.offsetHeight;

            escenari.style.setProperty("--opacitat-intro", 1 - limitarProgres(progres / 0.88));
            escenari.style.setProperty("--desplacament-intro", `${-progres * alcada * 0.29}px`);
            escenari.style.setProperty("--opacitat-arxiu", limitarProgres((progres - 0.08) / 0.88));
            escenari.style.setProperty("--desplacament-arxiu", `${(1 - progres) * alcada * 0.28}px`);

            intro.inert = progres >= LLINDAR_INTRO;
            arxiu.inert = !finalAssolit;
            arxiuVisible = !arxiu.inert;
        } else {
            intro.inert = false;
            arxiu.inert = false;
            arxiuVisible = arxiu.getBoundingClientRect().top <= alcadaCapcalera + 8;
        }

        if (arxiuVisible) recordarEntrada();

        // Només traslladem el focus quan el visitant ha activat un enllaç.
        if (focusDesti === "arxiu" && arxiuVisible) {
            focusDesti = null;
            visor.focus({ preventScroll: true });
        } else if (focusDesti === "intro" && window.scrollY <= 3) {
            focusDesti = null;
            titol.focus({ preventScroll: true });
        }
    }

    function programarActualitzacio() {
        if (!fotograma) fotograma = requestAnimationFrame(actualitzarEscena);
    }

    function ajustarEntrada() {
        const capcaleraFixa = getComputedStyle(capcalera).position === "sticky";
        alcadaCapcalera = capcaleraFixa ? capcalera.offsetHeight : 0;
        recorregut.style.setProperty("--capcalera-real", `${alcadaCapcalera}px`);

        // Si el text no cap a l'escena (p. ex. amb text ampliat),
        // prioritzem la lectura i desactivem el mecanisme animat.
        const estil = getComputedStyle(intro);
        const alcadaNecessaria = contingutIntro.offsetHeight +
            parseFloat(estil.paddingTop) + parseFloat(estil.paddingBottom);
        animada = !vistaSimple.matches && alcadaNecessaria <= window.innerHeight - alcadaCapcalera;
        recorregut.classList.toggle("entrada-animada", animada);
        programarActualitzacio();
    }

    function anarA(desti, animar = true, moureFocus = true) {
        focusDesti = moureFocus ? desti : null;
        const top = desti === "intro" ? 0 : posicioArxiu();
        window.scrollTo({
            top: Math.max(0, top),
            behavior: animar && !movimentReduit.matches ? "smooth" : "instant"
        });
        programarActualitzacio();
    }

    botoEntrar.addEventListener("click", event => {
        event.preventDefault();
        anarA("arxiu");
    });

    botoSobre.addEventListener("click", event => {
        event.preventDefault();
        anarA("intro");
    });

    window.addEventListener("scroll", programarActualitzacio, { passive: true });
    window.addEventListener("resize", ajustarEntrada);
    vistaSimple.addEventListener("change", ajustarEntrada);
    window.addEventListener("pageshow", programarActualitzacio);

    // Si l'usuari interromp el desplaçament, no canviem el focus més endavant.
    window.addEventListener("wheel", () => { focusDesti = null; }, { passive: true });
    window.addEventListener("touchstart", () => { focusDesti = null; }, { passive: true });
    window.addEventListener("keydown", () => { focusDesti = null; });

    const observador = new ResizeObserver(ajustarEntrada);
    observador.observe(capcalera);
    observador.observe(contingutIntro);

    ajustarEntrada();

    // Un enllaç explícit a la introducció té prioritat sobre l'estat de sessió.
    const tipusNavegacio = performance.getEntriesByType("navigation")[0]?.type;
    if (location.hash === "#benvinguda") {
        anarA("intro", false, false);
    } else if (location.hash === "#arxiu" ||
        (entradaVista && !location.hash && tipusNavegacio === "navigate")) {
        anarA("arxiu", false, false);
    }
}

/**
 * Mostra la presentació general sobre la vista guiada sense navegar a una
 * altra pàgina. El desplaçament de la presentació és independent del document.
 */
function inicialitzarPresentacioGuiada() {
    const capcalera = document.querySelector(".arxiu-capcalera");
    const vista = document.querySelector(".vista-guiada");
    const presentacio = document.querySelector("#presentacio-guiada");
    const intro = presentacio?.querySelector(".benvinguda");
    const titol = presentacio?.querySelector("#titol-benvinguda-guiada");
    const botoContinuar = presentacio?.querySelector("#continuar-guia");
    const botoSobre = document.querySelector("#obrir-presentacio");

    if (!capcalera || !vista || !presentacio || !intro || !titol ||
        !botoContinuar || !botoSobre) return;

    const movimentReduit = matchMedia("(prefers-reduced-motion: reduce)");
    let posicioOriginal = null;
    let fotograma = 0;
    let temporitzador = 0;

    function ajustarPresentacio() {
        if (presentacio.hidden) return;
        presentacio.style.setProperty("--capcalera-real", `${capcalera.offsetHeight}px`);
        presentacio.classList.toggle("presentacio-fixa", intro.offsetHeight <= presentacio.clientHeight + 1);
        programarActualitzacio();
    }

    function tancarPresentacio() {
        if (presentacio.hidden) return;
        clearTimeout(temporitzador);
        if (fotograma) cancelAnimationFrame(fotograma);
        fotograma = 0;
        presentacio.hidden = true;
        vista.inert = false;
        document.documentElement.classList.remove("presentacio-guiada-oberta");
        botoSobre.setAttribute("aria-expanded", "false");
        if (posicioOriginal) {
            window.scrollTo({ ...posicioOriginal, behavior: "instant" });
        }
        posicioOriginal = null;
        botoSobre.focus({ preventScroll: true });
    }

    function actualitzarPresentacio() {
        fotograma = 0;
        if (presentacio.hidden) return;
        const inici = Math.max(0, intro.offsetHeight - presentacio.clientHeight);
        const final = presentacio.scrollHeight - presentacio.clientHeight;
        const progres = Math.max(0, Math.min(1,
            (presentacio.scrollTop - inici) / Math.max(1, final - inici)));

        if (!movimentReduit.matches) {
            intro.style.setProperty("--opacitat-presentacio", 1 - progres);
            intro.style.setProperty("--desplacament-presentacio", `${-progres * presentacio.clientHeight * 0.29}px`);
        } else {
            intro.style.removeProperty("--opacitat-presentacio");
            intro.style.removeProperty("--desplacament-presentacio");
        }

        // Esperem que acabi el gest abans de tornar a habilitar l'scroll del fons.
        clearTimeout(temporitzador);
        if (final > 0 && presentacio.scrollTop >= final - TOLERANCIA_FINAL) {
            temporitzador = setTimeout(tancarPresentacio, 120);
        }
    }

    function programarActualitzacio() {
        if (!fotograma) fotograma = requestAnimationFrame(actualitzarPresentacio);
    }

    function obrirPresentacio() {
        if (!presentacio.hidden) return;
        posicioOriginal = { left: window.scrollX, top: window.scrollY };
        document.documentElement.classList.add("presentacio-guiada-oberta");
        vista.inert = true;
        botoSobre.setAttribute("aria-expanded", "true");
        intro.style.removeProperty("--opacitat-presentacio");
        intro.style.removeProperty("--desplacament-presentacio");
        presentacio.hidden = false;
        presentacio.scrollTop = 0;
        ajustarPresentacio();
        titol.focus({ preventScroll: true });
    }

    botoSobre.addEventListener("click", obrirPresentacio);
    botoContinuar.addEventListener("click", tancarPresentacio);
    presentacio.addEventListener("scroll", programarActualitzacio, { passive: true });
    presentacio.addEventListener("wheel", programarActualitzacio, { passive: true });
    window.addEventListener("keydown", event => {
        if (!presentacio.hidden && event.key === "Escape") {
            event.preventDefault();
            tancarPresentacio();
        }
    });
    window.addEventListener("resize", ajustarPresentacio);
    movimentReduit.addEventListener("change", ajustarPresentacio);
    if ("ResizeObserver" in window) new ResizeObserver(ajustarPresentacio).observe(capcalera);
}
