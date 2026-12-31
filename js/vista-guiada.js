/**
 * VISTA-GUIADA.JS
 *
 * Gestiona el recorregut narratiu de la vista guiada mitjançant el scroll.
 * Calcula les composicions visuals, l’aparició dels textos i les transicions
 * entre escenes, així com el progrés i l’accés a les fitxes amb el teclat.
 * Ofereix una versió estàtica quan les condicions no permeten l’animació.
 */

// Les condicions han de coincidir amb les consultes de mitjans del CSS.
// ============================================================
// PARÀMETRES DEL RECORREGUT ANIMAT
// ============================================================
const CONDICIONS_ANIMACIO = "(min-width: 1050px) and (min-height: 720px) and (prefers-reduced-motion: no-preference)";
// Llindars normalitzats (0–1) de cada escena: consulta, lectura i transició.
const INICI_LECTURA = 0.63;
const POSICIO_LECTURA = 0.78;
const INICI_TRANSICIO = 0.87;
// Temps en ms: resposta del moviment al scroll i aparició autònoma del text.
const TEMPS_INTERPOLACIO = 100;
const TEMPS_APARICIO_TEXT = 3000;
// Inici de la lectura un cop la composició visual està preparada.
const INICI_TEXT = {
    macro: 0.42, horizontal: 0.46, wipe: 0.47, split: 0.48,
    anatomia: 0.47, anella: 0.50, solitud: 0.56,
    type: 0.43, conclusio: 0.02
};
const TOLERANCIA_POSICIO = 0.0004;

// ============================================================
// FUNCIONS AUXILIARS DE CÀLCUL I CSS
// ============================================================
/**
 * Manté els valors de progrés dins dels límits del tram corresponent.
 */
function limitar(valor, minim = 0, maxim = 1) {
    return Math.min(maxim, Math.max(minim, valor));
}

/**
 * Calcula un valor intermedi de posició, mida o escala durant una animació.
 */
function interpolar(inici, final, progres) {
    return inici + (final - inici) * progres;
}

// Corba smootherstep: evita canvis bruscos als extrems de cada tram.
/**
 * Suavitza l’inici i el final dels moviments de les composicions visuals.
 */
function suavitzar(progres, inici, final) {
    const t = limitar((progres - inici) / (final - inici));
    return t * t * t * (t * (t * 6 - 15) + 10);
}

// El JS calcula la composició; el CSS aplica les variables a cada element.
/**
 * Transmet al CSS els valors calculats per representar cada escena.
 */
function actualitzarVariables(element, variables) {
    for (const [nom, valor] of Object.entries(variables)) {
        element.style.setProperty(`--${nom}`, valor);
    }
}

/**
 * Expressa una dimensió en unitats relatives a l’amplada del viewport.
 */
const vw = valor => `${valor}vw`;
/**
 * Expressa una dimensió o posició com a percentatge.
 */
const percentatge = valor => `${valor}%`;
/**
 * Expressa una dimensió o posició en píxels.
 */
const px = valor => `${valor}px`;

/**
 * Motor de recorregut reversible. Les escenes defineixen el tipus de
 * composició i la durada relativa al marcatge, no en una llista paral·lela.
 * Sense moviment o en pantalles petites, els continguts queden en flux normal.
 */
export function inicialitzarVistaGuiada() {
    // ============================================================
    // CONFIGURACIÓ DE LA VISTA GUIADA
    // ============================================================
    const vista = document.querySelector('.vista-guiada');
    if (!vista) return;

    const recorregut = vista.querySelector('.sequence');
    const visor = recorregut?.querySelector('.viewport');
    const capcalera = document.querySelector('header.arxiu-capcalera');
    const indicador = vista.querySelector('#progress');
    const intro = vista.querySelector('.guia-intro');
    const inici = vista.querySelector('#comencar-recorregut');
    const modal = document.querySelector('#modal-fitxa');
    if (!recorregut || !visor || !capcalera || !indicador || !intro || !inici) return;

    // Convertim les durades relatives del marcatge en intervals consecutius.
    // ============================================================
    // DEFINICIÓ DELS TRAMS DEL RECORREGUT
    // ============================================================
    let duradaTotal = 0;
    const escenes = [...visor.querySelectorAll('.scene')].map(element => {
        const durada = Number(element.dataset.durada);
        const escena = {
            element,
            escenari: element.querySelector('.stage'),
            boto: element.querySelector('.consulta-fitxa'),
            tipus: element.dataset.motion,
            inici: duradaTotal,
            durada,
            estatVisual: null,
            ompliment: null
        };
        duradaTotal += durada;
        return escena;
    });
    if (!escenes.length || escenes.some(escena => !escena.escenari ||
        !Number.isFinite(escena.durada) || escena.durada <= 0)) return;

    // Els accessos a fitxes no canvien durant la visita.
    // ============================================================
    // ESTAT DEL RECORREGUT I INDICADORS
    // ============================================================
    const ambFitxa = escenes.filter(escena => escena.boto);
    const trams = [...recorregut.querySelectorAll('.rail-dots i')];
    const textProgres = recorregut.querySelector('.rail-caption');
    let ultimTextProgres = textProgres?.textContent.trim();
    const media = matchMedia(CONDICIONS_ANIMACIO);
    let fotograma = 0;
    let ultimProgresPagina = null;
    let instantAnterior = null;
    // Posició visual interpolada; null força la sincronització amb el scroll.
    let posicio = null;
    let indexActual = 0;
    let animada = false;
    // Estat temporal independent de la posició de les fotografies.
    let indexText = -1;
    let progresText = 0;

    // Les composicions són funcions de la posició: també funcionen en sentit invers.
    // ============================================================
    // COMPOSICIÓ VISUAL DE LES ESCENES
    // ============================================================
    /**
     * Actualitza la composició, el text, la visibilitat i l’accés a la fitxa d’una escena
     * segons el progrés del visitant i les dimensions de la pantalla.
     */
    function dibuixarEscena(escena, progres, opacitat, capa, activa, aparicioText, amplada, alcadaVisor) {
        const { element, escenari, tipus, boto } = escena;
        const visible = opacitat > 0.001;
        const llegible = activa && opacitat > 0.7;
        const consulta = llegible && progres >= INICI_LECTURA;
        const anterior = escena.estatVisual;

        // Les escenes ocultes ja inicialitzades no requereixen noves escriptures.
        if (!visible && anterior && anterior.opacitat === opacitat &&
            anterior.capa === capa && anterior.llegible === llegible &&
            anterior.consulta === consulta) return;

        // Retirem el focus abans de desactivar una escena o el seu botó.
        if ((!llegible || (boto && !consulta && document.activeElement === boto)) &&
            element.contains(document.activeElement)) {
            recorregut.focus({ preventScroll: true });
        }
        if (!anterior || anterior.llegible !== llegible) element.inert = !llegible;
        if (!anterior || anterior.consulta !== consulta) {
            if (boto) boto.disabled = !consulta;
            element.style.setProperty('--consulta', consulta ? 1 : 0);
        }
        if (!anterior || anterior.opacitat !== opacitat) {
            element.style.setProperty('--alpha', opacitat);
            element.style.setProperty('--visible', visible ? 'visible' : 'hidden');
        }
        if (!anterior || anterior.capa !== capa) element.style.setProperty('--layer', capa);
        escena.estatVisual = { opacitat, capa, llegible, consulta, progres, aparicioText, amplada, alcadaVisor };
        if (!visible) return;

        // El text continua animant-se en repòs sense recalcular la fotografia.
        const abansVisible = anterior && anterior.opacitat > 0.001;
        if (!abansVisible || anterior.aparicioText !== aparicioText) {
            actualitzarVariables(escenari, {
                text: suavitzar(aparicioText, 0, 0.45),
                p1: suavitzar(aparicioText, 0.18, 0.68),
                p2: suavitzar(aparicioText, 0.38, 0.88),
                p3: suavitzar(aparicioText, 0.55, 1)
            });
        }
        if (abansVisible && anterior.progres === progres &&
            anterior.amplada === amplada && anterior.alcadaVisor === alcadaVisor) return;

        const t = suavitzar(progres, 0.08, 0.42);
        const variables = { zoom: 1, 'image-alpha': 1 };

        // Cada composició defineix les trajectòries i dimensions pròpies.
        switch (tipus) {
            // Comença amb un detall ampliat i revela la fotografia amb espai per al text.
            case 'macro': {
                const alcada = Math.min(73, 0.48 * amplada / (4 / 3) / alcadaVisor * 100);
                Object.assign(variables, {
                    ax: vw(interpolar(50, 29, t)), ay: percentatge(interpolar(50, 48, t)),
                    aw: vw(interpolar(100, 48, t)), ah: percentatge(interpolar(100, alcada, t)),
                    zoom: interpolar(2.8, 1, suavitzar(progres, 0, 0.40)), origin: '50% 48%',
                    tx: vw(57), ty: percentatge(48), tw: vw(35)
                });
                break;
            }
            // Desplaça el detall, la fotografia i el text horitzontalment.
            case 'horizontal': {
                const viatge = suavitzar(progres, 0, 0.46);
                Object.assign(variables, {
                    dx: vw(interpolar(25, -42, viatge)), 'detail-alpha': 1 - suavitzar(progres, 0.32, 0.49),
                    ax: vw(interpolar(77, 28, viatge)), ay: percentatge(48), aw: vw(46), ah: percentatge(73),
                    tx: vw(interpolar(105, 55, viatge)), ty: percentatge(48), tw: vw(38)
                });
                break;
            }
            // Revela la fotografia progressivament i obre espai per al text.
            case 'wipe': {
                const revelacio = suavitzar(progres, 0, 0.24);
                const moviment = suavitzar(progres, 0.22, 0.47);
                Object.assign(variables, {
                    ax: vw(interpolar(50, 66, moviment)), ay: percentatge(50),
                    aw: vw(interpolar(100, 68, moviment)), ah: percentatge(100),
                    zoom: interpolar(1.16, 1, moviment), wipe: percentatge(100 * (1 - revelacio)),
                    tx: vw(interpolar(-44, 5, moviment)), ty: percentatge(50), tw: vw(39)
                });
                break;
            }
            // Apropa les parts de la composició i ajusta la fotografia per a la lectura.
            case 'split': {
                const unio = suavitzar(progres, 0, 0.27);
                const moviment = suavitzar(progres, 0.21, 0.48);
                Object.assign(variables, {
                    ax: vw(50), ay: percentatge(interpolar(50, 30, moviment)),
                    aw: vw(interpolar(55, 43, moviment)), ah: percentatge(interpolar(78, 44, moviment)),
                    gap: px(interpolar(-amplada * 0.22, 0, unio)),
                    tx: vw(7), ty: percentatge(55), tw: vw(86)
                });
                break;
            }
            // Redueix l’ampliació del detall fins a mostrar la peça amb el text al costat.
            case 'anatomia': {
                const detall = suavitzar(progres, 0.02, 0.47);
                const alcada = Math.min(70, 0.46 * amplada / (4 / 3) / alcadaVisor * 100);
                Object.assign(variables, {
                    ax: vw(interpolar(48, 28, detall)), ay: percentatge(48),
                    aw: vw(interpolar(83, 46, detall)), ah: percentatge(interpolar(91, alcada, detall)),
                    zoom: interpolar(2.4, 1, detall), origin: '50% 70%',
                    tx: vw(56), ty: percentatge(49), tw: vw(36)
                });
                break;
            }
            // Amplia la fotografia i la desplaça per deixar espai al text.
            case 'anella': {
                const ampliacio = suavitzar(progres, 0.04, 0.50);
                const alcada = Math.min(71, 0.52 * amplada / (4 / 3) / alcadaVisor * 100);
                Object.assign(variables, {
                    ax: vw(interpolar(49, 68, ampliacio)), ay: percentatge(50),
                    aw: vw(interpolar(13, 52, ampliacio)), ah: percentatge(interpolar(18, alcada, ampliacio)),
                    tx: vw(7), ty: percentatge(49), tw: vw(35)
                });
                break;
            }
            // Fa aparèixer la fotografia i l’ajusta dins de la composició.
            case 'solitud': {
                const moviment = suavitzar(progres, 0, 0.56);
                const alcada = Math.min(60, 0.34 * amplada / (4 / 3) / alcadaVisor * 100);
                Object.assign(variables, {
                    ax: vw(interpolar(32, 25, moviment)), ay: percentatge(51),
                    aw: vw(interpolar(38, 34, moviment)), ah: percentatge(alcada),
                    'image-alpha': suavitzar(progres, 0, 0.24),
                    tx: vw(58), ty: percentatge(49), tw: vw(34)
                });
                break;
            }
            // Transforma la composició tipogràfica i esvaeix el motiu visual.
            case 'type': {
                const canvi = suavitzar(progres, 0.12, 0.43);
                Object.assign(variables, {
                    motif: (1 - suavitzar(progres, 0.20, 0.43)) * suavitzar(progres, 0, 0.10),
                    ts: interpolar(0.82, 1.5, canvi)
                });
                break;
            }
        }
        actualitzarVariables(escenari, variables);
    }

    // ============================================================
    // PROGRÉS NARRATIU I APARICIÓ DEL TEXT
    // ============================================================
    /**
     * Determina l’escena actual, anima els textos i actualitza els indicadors del recorregut.
     * Retorna si encara queda text per animar.
     */
    function dibuixarRecorregut(dt, reiniciarText, amplada, alcadaVisor) {
        indexActual = 0;
        for (let i = 1; i < escenes.length; i++) {
            if (posicio >= escenes[i].inici) indexActual = i;
        }
        const actual = escenes[indexActual];
        const progres = limitar((posicio - actual.inici) / actual.durada);
        // El text té un progrés propi; mai modifica la posició del scroll.
        const llindar = INICI_TEXT[actual.tipus] ?? 0.50;
        if (indexText !== indexActual || reiniciarText) {
            indexText = indexActual;
            // En arribar des del teclat o en retrocedir des de l'escena següent,
            // la posició de lectura ha de mostrar el text complet.
            progresText = progres >= POSICIO_LECTURA - 0.002 ? 1 : 0;
        }
        // Avancem el rellotge del text encara que el scroll estigui aturat.
        const pasText = dt / TEMPS_APARICIO_TEXT;
        const objectiuText = progres >= llindar ? 1 : 0;
        if (objectiuText === 1) {
            progresText = limitar(progresText + pasText);
        } else {
            // En retrocedir, amaguem el text abans de recompondre la fotografia.
            progresText = Math.min(limitar(progresText - 2 * pasText),
                limitar((progres - llindar + 0.10) / 0.10));
        }
        // Només la transició final barreja l’escena actual i la següent.
        const transicio = indexActual < escenes.length - 1 ? suavitzar(progres, INICI_TRANSICIO, 1) : 0;
        const final = indexActual === escenes.length - 1 && progres >= 0.75;
        if (textProgres) {
            const text = final ? 'Fi del recorregut' : 'Desplaça’t per continuar ↓';
            if (ultimTextProgres !== text) {
                textProgres.textContent = text;
                ultimTextProgres = text;
            }
        }
        escenes.forEach((escena, i) => {
            if (i === indexActual) dibuixarEscena(escena, progres, 1 - transicio, 1, true, progresText, amplada, alcadaVisor);
            else if (i === indexActual + 1 && transicio > 0) dibuixarEscena(escena, 0, transicio, 2, false, 0, amplada, alcadaVisor);
            else dibuixarEscena(escena, 0, 0, 0, false, 0, amplada, alcadaVisor);
            // Els trams completats o encara no visitats mantenen el seu valor.
            const ompliment = limitar((posicio - escena.inici) / escena.durada);
            if (escena.ompliment !== ompliment) {
                trams[i]?.style.setProperty('--fill', ompliment);
                escena.ompliment = ompliment;
            }
        });
        return progresText !== objectiuText;
    }

    // Un únic fotograma actualitza el progrés global i, si escau, les escenes.
    // La interpolació exponencial suavitza el scroll sense governar-lo.
    // ============================================================
    // ACTUALITZACIÓ DEL RECORREGUT AMB EL SCROLL
    // ============================================================
    /**
     * Actualitza la barra de progrés i les escenes a partir de la posició del scroll,
     * suavitzant el moviment i mantenint l’aparició del text quan el visitant s’atura.
     */
    function renderitzar(instant) {
        fotograma = 0;
        const longitudPagina = document.documentElement.scrollHeight - innerHeight;
        const progresPagina = longitudPagina > 0 ? limitar(scrollY / longitudPagina) : 0;
        if (progresPagina !== ultimProgresPagina) {
            indicador.style.transform = `scaleX(${progresPagina})`;
            ultimProgresPagina = progresPagina;
        }
        if (!animada || modal?.open) {
            instantAnterior = null;
            return;
        }
        // Llegim les dimensions una sola vegada abans de modificar les escenes.
        const alcadaVisor = visor.offsetHeight;
        const amplada = innerWidth;
        if (alcadaVisor === 0) {
            instantAnterior = null;
            return;
        }
        // Limitem l’interval per evitar salts grans després d’una interrupció.
        const dt = instantAnterior === null ? 16.7 : Math.min(instant - instantAnterior, 50);
        instantAnterior = instant;
        // Traduïm la distància recorreguda en unitats de durada d’escena.
        const objectiu = limitar((capcalera.offsetHeight - recorregut.getBoundingClientRect().top) /
            alcadaVisor, 0, duradaTotal);
        const reiniciarText = posicio === null || Math.abs(posicio - objectiu) > 3;
        if (reiniciarText) posicio = objectiu;
        else posicio = interpolar(posicio, objectiu, 1 - Math.exp(-dt / TEMPS_INTERPOLACIO));
        if (Math.abs(posicio - objectiu) < TOLERANCIA_POSICIO) posicio = objectiu;
        const textPendent = dibuixarRecorregut(dt, reiniciarText, amplada, alcadaVisor);
        // El bucle continua mentre queda moviment o text per animar.
        if (posicio !== objectiu || textPendent) programarFotograma();
        else instantAnterior = null;
    }

    /**
     * Programa una actualització visual abans del repintat, sense duplicar les pendents.
     */
    function programarFotograma() {
        if (!fotograma) fotograma = requestAnimationFrame(renderitzar);
    }

    // La versió estàtica manté tots els continguts i accessos en flux normal.
    // ============================================================
    // ADAPTACIÓ DEL RECORREGUT A LA PANTALLA
    // ============================================================
    /**
     * Decideix si la visita guiada es mostra animada o en flux normal segons la pantalla
     * i la preferència de moviment reduït, i recalcula la longitud del recorregut.
     */
    function ajustarMode() {
        vista.style.setProperty('--header', px(capcalera.offsetHeight));
        animada = media.matches;
        // El canvi de mode o dimensions invalida l'estat visual anterior.
        escenes.forEach(escena => { escena.estatVisual = null; });
        vista.classList.toggle('guia-animada', animada);
        if (animada) {
            recorregut.style.setProperty('--travel', px(visor.offsetHeight * duradaTotal));
        } else {
            recorregut.style.removeProperty('--travel');
            escenes.forEach(({ element, boto }) => {
                element.inert = false;
                if (boto) boto.disabled = false;
            });
        }
        posicio = null;
        programarFotograma();
    }

    // El teclat salta al punt de lectura i sincronitza el motor abans del focus.
    // ============================================================
    // NAVEGACIÓ ACCESSIBLE ENTRE FITXES
    // ============================================================
    /**
     * Porta el visitant al punt de lectura d’una escena i situa el focus al seu accés a la fitxa.
     */
    function anarALectura(escena) {
        const top = scrollY + recorregut.getBoundingClientRect().top - capcalera.offsetHeight;
        const destinacio = top + visor.offsetHeight * (escena.inici + escena.durada * POSICIO_LECTURA);
        scrollTo({ top: destinacio, behavior: 'instant' });
        posicio = null;
        if (fotograma) cancelAnimationFrame(fotograma);
        renderitzar(performance.now());
        escena.boto?.focus({ preventScroll: true });
    }

    // Amb Tab, els accessos de les escenes amagades no desapareixen del recorregut:
    // portem el visitant directament a la posició de lectura abans de donar-los el focus.
    // ============================================================
    // GESTIÓ DELS ESDEVENIMENTS
    // ============================================================
    vista.addEventListener('keydown', event => {
        if (!animada || modal?.open || event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) return;
        const actiu = document.activeElement;
        const index = ambFitxa.findIndex(escena => escena.boto === actiu);
        let desti = null;
        if (actiu === inici && !event.shiftKey) desti = ambFitxa[0];
        else if (index >= 0) {
            desti = ambFitxa[index + (event.shiftKey ? -1 : 1)];
            if (!desti && event.shiftKey) {
                event.preventDefault();
                inici.focus();
            }
        } else if (actiu === recorregut) {
            const escenaActual = escenes[indexActual];
            desti = event.shiftKey
                ? ambFitxa.filter(escena => escena.inici <= escenaActual.inici).at(-1)
                : ambFitxa.find(escena => escena.inici >= escenaActual.inici);
        }
        if (desti) {
            event.preventDefault();
            anarALectura(desti);
        }
    });

    // El mòdul de fitxes restaura la posició i el focus; reprenem el recorregut.
    modal?.addEventListener('close', programarFotograma);

    // Recalcula el mode quan canvien les condicions de visualització.
    media.addEventListener('change', ajustarMode);
    // Actualitza el recorregut quan el visitant es desplaça.
    addEventListener('scroll', programarFotograma, { passive: true });
    // Adapta el recorregut quan canvia la mida de la finestra.
    addEventListener('resize', ajustarMode);
    // Recalcula l’espai del recorregut si canvia l’alçada de la capçalera.
    if ('ResizeObserver' in window) new ResizeObserver(ajustarMode).observe(capcalera);
    // ============================================================
    // CONFIGURACIÓ INICIAL
    // ============================================================
    ajustarMode();
}
