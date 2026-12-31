/**
 * ENTRADA.JS
 *
 * Gestiona l'accés a la presentació de l'exposició i el retorn al recorregut expositiu des de les dues modalitats de visita.
 *
 * Vista lliure: controla la transició animada entre la presentació i el collage, adaptant-la a les condicions de visualització
 * i a les preferències d'accessibilitat del visitant.
 *
 * Vista guiada: gestiona l'obertura i el tancament de la presentació sense perdre la posició del visitant dins del recorregut.
 *
 * També gestiona la persistència de l'estat de la presentació durant la sessió i el trasllat del focus del teclat.
 */

const LLINDAR_INTRO = 0.88;                                                             // Progrés a partir del qual la introducció deixa de ser interactiva.
const TOLERANCIA_FINAL = 2;                                                             // Marge en píxels per considerar assolit el final del desplaçament.

/**
 * Inicialitza la introducció segons el tipus de visita.
 * En la visita lliure, gestiona la transició al collage.
 * Manté les seccions en flux normal quan no es poden animar.
 */
export function inicialitzarEntrada() {
    // ============================================================
    // CONFIGURACIÓ DE LA VISTA LLIURE
    // ============================================================

    // Consulta l'atribut data-vista del body de l'HTML actiu.
    // Si el valor és "guiada", inicialitza la presentació guiada i finalitza la funció. 
    // En cas contrari, continua amb el procés d'inicialització de la visita lliure.
    if (document.body.dataset.vista === "guiada") {
        inicialitzarPresentacioGuiada();
        return;
    }

    // Localitza i emmagatzema les referències als elements del DOM de la pàgina 
    // visita lliure necessaris per gestionar la introducció i la transició al collage.
    // L'operador ?. permet cercar elements descendents només
    // si l'element pare localitzat prèviament existeix.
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

    // Detecta la preferència de l'usuari de reduir les animacions.    
    const movimentReduit = matchMedia("(prefers-reduced-motion: reduce)");
    // Defineix les condicions per utilitzar la introducció sense transició animada: amplada <= 700px, alçada <= 620px o preferència de moviment reduït.
    const vistaSimple = matchMedia("(max-width: 700px), (max-height: 620px), (prefers-reduced-motion: reduce)");

    let animada = false;            // Indica si està habilitada la transició animada entre la introducció i el collage.
    let alcadaCapcalera = 0;        // Alçada de la capçalera de navegació si és sticky, per compensar l'espai que ocupa.
    let fotograma = 0;              // Identificador de l'actualització visual pendent, per evitar càlculs repetits durant l'scroll.
    let focusDesti = null;          // Indica on traslladar el focus del teclat quan s'arribi a la secció de destinació.
    let entradaVista = false;       // Indica si ja s'ha vist la introducció durant la sessió, per evitar mostrar-la repetidament.

    // ============================================================
    // PERSISTÈNCIA DE L’ESTAT DE LA PRESENTACIÓ
    // ============================================================

    // Consulta la clau "entrada-exposicio-vista" de sessionStorage per determinar si el visitant ja ha vist la introducció durant
    // la sessió actual. Si la clau no existeix, entradaVista serà false. Si es produeix un error d'accés, es manté el valor inicial false.
    try { entradaVista = sessionStorage.getItem("entrada-exposicio-vista") === "si"; } 
    catch (error) { console.warn("No s'ha pogut recuperar l'estat de la introducció.", error); }

    /**
     * Registra que el visitant ja ha vist la introducció per evitar
     * mostrar-la novament quan torni a la visita lliure durant la sessió.
     */
    function recordarEntrada() {
        // Si la introducció ja consta com a vista, evita tornar a registrar-la.
        if (entradaVista) return;
        entradaVista = true;

        // Desa l'estat a sessionStorage perquè es conservi en navegar
        // entre la visita lliure i la visita guiada.
        try { sessionStorage.setItem("entrada-exposicio-vista", "si"); } 
        catch (error) { console.warn("No s'ha pogut desar l'estat de la introducció.", error); }
    }

    // ============================================================
    // FUNCIONS AUXILIARS DE CÀLCUL
    // ============================================================

    /**
     * Rep un valor numèric i limita el progrés de la transició
     * animada a l'interval [0, 1] (del 0 % al 100 %).
     */
    function limitarProgres(valor) {
        return Math.max(0, Math.min(1, valor));
    }

    /**
     * Calcula la posició vertical d'un element respecte de l'inici
     * del document, sumant el desplaçament actual de la pàgina
     * a la posició de l'element respecte del viewport.
     */
    function posicioDocument(element) {
        return window.scrollY + element.getBoundingClientRect().top;
    }

    /**
     * Calcula la coordenada vertical del document fins a la qual
     * cal desplaçar-se per accedir al collage, tenint en compte
     * si la transició animada està habilitada i l'alçada de la capçalera.
     */
    function posicioArxiu() {
        if (animada) {
            // Calcula la posició final del tram de desplaçament animat.
            return posicioDocument(recorregut) + recorregut.offsetHeight -
                escenari.offsetHeight - alcadaCapcalera;
        }

        // Calcula la posició del collage en el flux normal del document.
        return posicioDocument(arxiu) - alcadaCapcalera;
    }

    // ============================================================
    // GESTIÓ DE LA TRANSICIÓ ENTRE LA PRESENTACIÓ I EL COLLAGE
    // ============================================================

    /**
     * Actualitza l'estat visual i interactiu de la introducció i del
     * collage en funció de la posició de l'scroll i de si està
     * habilitada la transició animada entre les dues seccions.
     */
    function actualitzarEscena() {
        fotograma = 0;
        let arxiuVisible;

        // Mode animat: dimensions suficients del viewport i sense preferència de moviment reduït.
        if (animada) {
            const distancia = recorregut.offsetHeight - escenari.offsetHeight;                                  // Distància de l'scroll necessari per completar la transició.
            const desplacament = alcadaCapcalera - recorregut.getBoundingClientRect().top;                      // Distància recorreguda dins del tram animat.
            const finalAssolit = distancia > 0 && desplacament >= distancia - TOLERANCIA_FINAL;                 // Comprova si s'ha arribat al final, aplicant el marge de tolerància.
            const progres = finalAssolit ? 1 : distancia > 0 ? limitarProgres(desplacament / distancia) : 0;    // Calcula la proporció completada de la transició (entre 0 i 1), evitant una possible divisió per zero.
            const alcada = escenari.offsetHeight;

            // Actualitza les variables CSS que controlen l'aspecte de la transició.
            escenari.style.setProperty("--opacitat-intro", 1 - limitarProgres(progres / 0.88));                 // La introducció desapareix progressivament fins al 88 % de la transició.
            escenari.style.setProperty("--desplacament-intro", `${-progres * alcada * 0.29}px`);                // Desplaça la introducció cap amunt fins al 29 % de l'alçada de l'escenari.
            escenari.style.setProperty("--opacitat-arxiu", limitarProgres((progres - 0.08) / 0.88));            // El collage apareix progressivament entre el 8 % i el 96 % de la transició.
            escenari.style.setProperty("--desplacament-arxiu", `${(1 - progres) * alcada * 0.28}px`);           // Desplaça el collage des del 28 % de l'alçada de l'escenari per sota de la seva posició definitiva fins a assolir-la.

            // Controla la interactivitat de la introducció i del collage segons el progrés de la transició.
            intro.inert = progres >= LLINDAR_INTRO;                     // Desactiva la interacció amb la introducció quan aquesta deixa de ser visible (88 % de la transició).
            arxiu.inert = !finalAssolit;                                // Impedeix interactuar amb el collage fins que finalitzi la transició.
            arxiuVisible = !arxiu.inert;                                // Registra si el collage ja està disponible per interactuar-hi.
            } 

        // Mode simplificat: viewport de dimensions reduïdes o preferència de moviment reduït. Sense animació, manté les dues seccions interactives i comprova si s'ha arribat al collage.    
        else {
            intro.inert = false;
            arxiu.inert = false;
            arxiuVisible = arxiu.getBoundingClientRect().top <= alcadaCapcalera + 8;
        }

        // Registra la introducció com a vista quan el visitant arriba al collage.
        if (arxiuVisible) recordarEntrada();                                    

        // Trasllada el focus del teclat a la secció de destinació un cop completat el desplaçament, sense provocar un nou scroll.
        if (focusDesti === "arxiu" && arxiuVisible) {
            focusDesti = null;
            visor.focus({ preventScroll: true });
        } else if (focusDesti === "intro" && window.scrollY <= 3) {
            focusDesti = null;
            titol.focus({ preventScroll: true });
        }
    }

    /**
     * Programa l'actualització visual de l'escena abans del següent
     * repintat de la pantalla, evitant programar noves actualitzacions
     * mentre n'hi hagi una de pendent.
     */
    function programarActualitzacio() {
        if (!fotograma) fotograma = requestAnimationFrame(actualitzarEscena);
    }

    /**
     * Adapta la introducció a les condicions de visualització de la pàgina.
     * Calcula l'espai disponible i determina si es pot habilitar la
     * transició animada sense comprometre la lectura dels continguts.
     */
    function ajustarEntrada() {
        // Calcula l'alçada de la capçalera sticky i comunica el valor al CSS.
        const capcaleraFixa = getComputedStyle(capcalera).position === "sticky";
        alcadaCapcalera = capcaleraFixa ? capcalera.offsetHeight : 0;
        recorregut.style.setProperty("--capcalera-real", `${alcadaCapcalera}px`);

        // Calcula l'alçada necessària per mostrar íntegrament la introducció.
        const estil = getComputedStyle(intro);
        const alcadaNecessaria = contingutIntro.offsetHeight +
            parseFloat(estil.paddingTop) + parseFloat(estil.paddingBottom);

        // Habilita l'animació si les condicions de visualització ho permeten i el contingut cap al viewport.
        animada = !vistaSimple.matches && alcadaNecessaria <= window.innerHeight - alcadaCapcalera;

        // Aplica el mode de visualització mitjançant una classe CSS i programa l'actualització de l'escena.
        recorregut.classList.toggle("entrada-animada", animada);
        programarActualitzacio();
    }

    // ============================================================
    // DESPLAÇAMENT ENTRE LA PRESENTACIÓ I EL COLLAGE
    // ============================================================

    /**
     * Desplaça la pàgina fins a la introducció o el collage.
     * Permet controlar si el desplaçament és progressiu o instantani
     * i si cal traslladar el focus del teclat a la secció de destinació.
     */
    function anarA(desti, animar = true, moureFocus = true) {
        // Determina la destinació del focus i la coordenada vertical del desplaçament.
        focusDesti = moureFocus ? desti : null;
        const top = desti === "intro" ? 0 : posicioArxiu();

        // Executa el desplaçament respectant la preferència de moviment reduït de l'usuari.
        window.scrollTo({
            top: Math.max(0, top),
            behavior: animar && !movimentReduit.matches ? "smooth" : "instant"
        });

        programarActualitzacio();
    }


    // ============================================================
    // GESTIÓ DELS ESDEVENIMENTS DE LA VISTA LLIURE
    // ============================================================

    // Gestiona el clic de l'enllaç "Explora l'exposició".  
    botoEntrar.addEventListener("click", event => {
        event.preventDefault();
        anarA("arxiu");
    });

    // Gestiona el clic de l'enllaç "Sobre l'exposició".
    botoSobre.addEventListener("click", event => {
        event.preventDefault();
        anarA("intro");
    });

    window.addEventListener("scroll", programarActualitzacio, { passive: true });               // Actualitza l'escena quan el visitant fa scroll.
    window.addEventListener("resize", ajustarEntrada);                                          // Recalcula el mode de visualització quan canvien les dimensions del viewport.
    vistaSimple.addEventListener("change", ajustarEntrada);                                     // Recalcula el mode de visualització quan canvia el resultat de la consulta vistaSimple.
    window.addEventListener("pageshow", programarActualitzacio);                                // Actualitza l'escena quan el navegador mostra o recupera la pàgina.

    // Cancel·la el trasllat pendent del focus si el visitant intervé manualment durant el desplaçament.
    window.addEventListener("wheel", () => { focusDesti = null; }, { passive: true });
    window.addEventListener("touchstart", () => { focusDesti = null; }, { passive: true });
    window.addEventListener("keydown", () => { focusDesti = null; });

    // Comprova si es pot mantenir la transició animada entre la presentació i el collage
    // quan canvien les dimensions de la capçalera o del contingut de la presentació.
    const observador = new ResizeObserver(ajustarEntrada);
    observador.observe(capcalera);
    observador.observe(contingutIntro);


    // ============================================================
    // CONFIGURACIÓ INICIAL DE LA VISTA LLIURE
    // ============================================================

    // Determina si la transició entre la presentació i el collage
    // es pot mostrar de manera animada en carregar la pàgina.
    ajustarEntrada();


    // Identifica si el visitant accedeix a la vista lliure, recarrega la pàgina
    // o hi retorna mitjançant l'historial del navegador.
    const tipusNavegacio = performance.getEntriesByType("navigation")[0]?.type;

    // Mostra la presentació si l'adreça URL ho sol·licita explícitament.
    if (location.hash === "#benvinguda") {
        anarA("intro", false, false);

    // Accedeix directament al collage si l'adreça URL ho sol·licita
    // o si el visitant torna a la vista lliure després d'haver vist la presentació.
    } else if (location.hash === "#arxiu" ||
        (entradaVista && !location.hash && tipusNavegacio === "navigate")) {
        anarA("arxiu", false, false);
    }

    // Aplica immediatament l'estat visual i interactiu de la presentació
    // i del collage en carregar la pàgina, evitant una actualització redundant.
    if (fotograma) cancelAnimationFrame(fotograma);
    actualitzarEscena();
}

/**
 * Mostra la presentació general sobre la vista guiada sense navegar a una
 * altra pàgina. El desplaçament de la presentació és independent del document.
 */
function inicialitzarPresentacioGuiada() {
    // ============================================================
    // CONFIGURACIÓ DE LA PRESENTACIÓ GUIADA
    // ============================================================

    // Localitza els elements necessaris per obrir la presentació sobre el recorregut guiat i retornar-hi.
    const capcalera = document.querySelector(".arxiu-capcalera");
    const vista = document.querySelector(".vista-guiada");
    const presentacio = document.querySelector("#presentacio-guiada");
    const intro = presentacio?.querySelector(".benvinguda");
    const titol = presentacio?.querySelector("#titol-benvinguda-guiada");
    const botoContinuar = presentacio?.querySelector("#continuar-guia");
    const botoSobre = document.querySelector("#obrir-presentacio");

    if (!capcalera || !vista || !presentacio || !intro || !titol ||
        !botoContinuar || !botoSobre) return;

    // Detecta la preferència del visitant de reduir les animacions.
    const movimentReduit = matchMedia("(prefers-reduced-motion: reduce)");
    let posicioOriginal = null;     // Posició del recorregut guiat abans d’obrir la presentació.
    let fotograma = 0;              // Identificador de l’actualització visual pendent.
    let temporitzador = 0;          // Identificador del tancament automàtic pendent.

    // ============================================================
    // GESTIÓ DE LA PRESENTACIÓ I DEL RETORN AL RECORREGUT
    // ============================================================

    /**
     * Adapta el panell de presentació a l’espai disponible sota la capçalera.
     * Manté la introducció fixa només si hi cap íntegrament.
     */
    function ajustarPresentacio() {
        if (presentacio.hidden) return;
        // Comunica l’alçada de la capçalera al CSS i determina si la introducció pot quedar fixa.
        presentacio.style.setProperty("--capcalera-real", `${capcalera.offsetHeight}px`);
        presentacio.classList.toggle("presentacio-fixa", intro.offsetHeight <= presentacio.clientHeight + 1);
        programarActualitzacio();
    }

    /**
     * Tanca la presentació i permet reprendre la visita guiada al mateix punt.
     * Retorna el focus del teclat a l’enllaç "Sobre l’exposició".
     */
    function tancarPresentacio() {
        if (presentacio.hidden) return;
        // Cancel·la el tancament automàtic i l’actualització visual que puguin quedar pendents.
        clearTimeout(temporitzador);
        if (fotograma) cancelAnimationFrame(fotograma);
        fotograma = 0;
        // Oculta la presentació, reactiva el recorregut i actualitza l’estat accessible de l’enllaç.
        presentacio.hidden = true;
        vista.inert = false;
        document.documentElement.classList.remove("presentacio-guiada-oberta");
        botoSobre.setAttribute("aria-expanded", "false");
        // Recupera la posició del recorregut anterior a l’obertura de la presentació.
        if (posicioOriginal) {
            window.scrollTo({ ...posicioOriginal, behavior: "instant" });
        }
        posicioOriginal = null;
        botoSobre.focus({ preventScroll: true });
    }

    /**
     * Actualitza la desaparició progressiva de la presentació durant l’scroll
     * i programa el retorn automàtic al recorregut quan s’arriba al final.
     */
    function actualitzarPresentacio() {
        fotograma = 0;
        if (presentacio.hidden) return;
        // Calcula el progrés de la transició un cop s’ha pogut llegir tota la presentació.
        const inici = Math.max(0, intro.offsetHeight - presentacio.clientHeight);
        const final = presentacio.scrollHeight - presentacio.clientHeight;
        const progres = Math.max(0, Math.min(1,
            (presentacio.scrollTop - inici) / Math.max(1, final - inici)));

        // Aplica la desaparició i el desplaçament cap amunt, excepte amb moviment reduït.
        if (!movimentReduit.matches) {
            intro.style.setProperty("--opacitat-presentacio", 1 - progres);
            intro.style.setProperty("--desplacament-presentacio", `${-progres * presentacio.clientHeight * 0.29}px`);
        } else {
            intro.style.removeProperty("--opacitat-presentacio");
            intro.style.removeProperty("--desplacament-presentacio");
        }

        // Retarda el retorn al recorregut 120 ms en arribar al final del panell.
        // Reinicia el temporitzador en cada actualització per evitar un retorn prematur.
        clearTimeout(temporitzador);
        if (final > 0 && presentacio.scrollTop >= final - TOLERANCIA_FINAL) {
            temporitzador = setTimeout(tancarPresentacio, 120);
        }
    }

    /**
     * Programa l’actualització visual de la presentació abans del següent
     * repintat, evitant duplicar actualitzacions pendents.
     */
    function programarActualitzacio() {
        if (!fotograma) fotograma = requestAnimationFrame(actualitzarPresentacio);
    }

    /**
     * Obre la presentació sobre la visita guiada amb un scroll independent.
     * Conserva la posició del recorregut i impedeix interactuar-hi mentre és obert el panell.
     */
    function obrirPresentacio() {
        if (!presentacio.hidden) return;
        // Desa la posició del recorregut per poder reprendre la visita al mateix punt.
        posicioOriginal = { left: window.scrollX, top: window.scrollY };
        // Activa el panell superposat, desactiva el recorregut i actualitza l’estat accessible de l’enllaç.
        document.documentElement.classList.add("presentacio-guiada-oberta");
        vista.inert = true;
        botoSobre.setAttribute("aria-expanded", "true");
        // Restableix l’aspecte inicial de la presentació abans de mostrar-la.
        intro.style.removeProperty("--opacitat-presentacio");
        intro.style.removeProperty("--desplacament-presentacio");
        // Mostra la presentació des del principi, adapta el panell i trasllada el focus al títol.
        presentacio.hidden = false;
        presentacio.scrollTop = 0;
        ajustarPresentacio();
        titol.focus({ preventScroll: true });
    }

    // ============================================================
    // GESTIÓ DELS ESDEVENIMENTS DE LA PRESENTACIÓ GUIADA
    // ============================================================
 
    botoSobre.addEventListener("click", obrirPresentacio);                                  // Obre la presentació amb l’enllaç "Sobre l’exposició".
    botoContinuar.addEventListener("click", tancarPresentacio);                             // Tanca la presentació i reprèn el recorregut amb el botó de continuar.
    
    // Actualitza la transició en desplaçar-se pel panell, també amb la roda del ratolí.
    presentacio.addEventListener("scroll", programarActualitzacio, { passive: true });
    presentacio.addEventListener("wheel", programarActualitzacio, { passive: true });

    // Permet tancar la presentació amb la tecla Escape i reprendre la visita guiada.
    window.addEventListener("keydown", event => {
        if (!presentacio.hidden && event.key === "Escape") {
            event.preventDefault();
            tancarPresentacio();
        }
    });

    // Adapta el panell quan canvia la mida de la finestra o la preferència de moviment reduït.
    window.addEventListener("resize", ajustarPresentacio);
    movimentReduit.addEventListener("change", ajustarPresentacio);

    // Adapta el panell si canvia l’alçada de la capçalera, quan el navegador admet ResizeObserver.
    if ("ResizeObserver" in window) new ResizeObserver(ajustarPresentacio).observe(capcalera);
}
