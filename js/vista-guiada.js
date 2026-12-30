const CONDICIONS_ANIMACIO = "(min-width: 1050px) and (min-height: 720px) and (prefers-reduced-motion: no-preference)";
const INICI_LECTURA = 0.63;
const POSICIO_LECTURA = 0.78;
const INICI_TRANSICIO = 0.87;
const TEMPS_INTERPOLACIO = 145;
const TOLERANCIA_POSICIO = 0.0004;

function limitar(valor, minim = 0, maxim = 1) {
    return Math.min(maxim, Math.max(minim, valor));
}

function interpolar(inici, final, progres) {
    return inici + (final - inici) * progres;
}

function suavitzar(progres, inici, final) {
    const t = limitar((progres - inici) / (final - inici));
    return t * t * t * (t * (t * 6 - 15) + 10);
}

function actualitzarVariables(element, variables) {
    for (const [nom, valor] of Object.entries(variables)) {
        element.style.setProperty(`--${nom}`, valor);
    }
}

const vw = valor => `${valor}vw`;
const percentatge = valor => `${valor}%`;
const px = valor => `${valor}px`;

/**
 * Motor de recorregut reversible. Les escenes defineixen el tipus de
 * composició i la durada relativa al marcatge, no en una llista paral·lela.
 * Sense moviment o en pantalles petites, els continguts queden en flux normal.
 */
export function inicialitzarVistaGuiada() {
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

    let duradaTotal = 0;
    const escenes = [...visor.querySelectorAll('.scene')].map(element => {
        const durada = Number(element.dataset.durada);
        const escena = {
            element,
            escenari: element.querySelector('.stage'),
            boto: element.querySelector('.consulta-fitxa'),
            tipus: element.dataset.motion,
            inici: duradaTotal,
            durada
        };
        duradaTotal += durada;
        return escena;
    });
    if (!escenes.length || escenes.some(escena => !escena.escenari ||
        !Number.isFinite(escena.durada) || escena.durada <= 0)) return;

    const trams = [...recorregut.querySelectorAll('.rail-dots i')];
    const textProgres = recorregut.querySelector('.rail-caption');
    const media = matchMedia(CONDICIONS_ANIMACIO);
    let fotograma = 0;
    let instantAnterior = null;
    let posicio = null;
    let indexActual = 0;
    let animada = false;

    // Les composicions són funcions de la posició: també funcionen en sentit invers.
    function dibuixarEscena(escena, progres, opacitat, capa, activa) {
        const { element, escenari, tipus, boto } = escena;
        const visible = opacitat > 0.001;
        const llegible = activa && opacitat > 0.7;
        const consulta = llegible && progres >= INICI_LECTURA;

        if ((!llegible || (boto && !consulta && document.activeElement === boto)) &&
            element.contains(document.activeElement)) {
            recorregut.focus({ preventScroll: true });
        }
        element.inert = !llegible;
        actualitzarVariables(element, {
            alpha: opacitat,
            visible: visible ? 'visible' : 'hidden',
            layer: capa,
            consulta: consulta ? 1 : 0
        });
        if (boto) boto.disabled = !consulta;
        if (!visible) return;

        const t = suavitzar(progres, 0.08, 0.42);
        const variables = {
            text: suavitzar(progres, 0.36, 0.53),
            p1: suavitzar(progres, 0.44, 0.60),
            p2: suavitzar(progres, 0.54, 0.70),
            zoom: 1,
            'image-alpha': 1
        };

        switch (tipus) {
            case 'macro': {
                const alcada = Math.min(73, 0.48 * innerWidth / (4 / 3) / visor.offsetHeight * 100);
                Object.assign(variables, {
                    ax: vw(interpolar(50, 29, t)), ay: percentatge(interpolar(50, 48, t)),
                    aw: vw(interpolar(100, 48, t)), ah: percentatge(interpolar(100, alcada, t)),
                    zoom: interpolar(2.8, 1, suavitzar(progres, 0, 0.40)), origin: '50% 48%',
                    tx: vw(57), ty: percentatge(48), tw: vw(35)
                });
                break;
            }
            case 'horizontal': {
                const viatge = suavitzar(progres, 0, 0.46);
                Object.assign(variables, {
                    dx: vw(interpolar(25, -42, viatge)), 'detail-alpha': 1 - suavitzar(progres, 0.32, 0.49),
                    ax: vw(interpolar(77, 28, viatge)), ay: percentatge(48), aw: vw(46), ah: percentatge(73),
                    tx: vw(interpolar(105, 55, viatge)), ty: percentatge(48), tw: vw(38),
                    text: suavitzar(progres, 0.30, 0.49)
                });
                break;
            }
            case 'wipe': {
                const revelacio = suavitzar(progres, 0, 0.24);
                const moviment = suavitzar(progres, 0.22, 0.47);
                Object.assign(variables, {
                    ax: vw(interpolar(50, 66, moviment)), ay: percentatge(50),
                    aw: vw(interpolar(100, 68, moviment)), ah: percentatge(100),
                    zoom: interpolar(1.16, 1, moviment), wipe: percentatge(100 * (1 - revelacio)),
                    tx: vw(interpolar(-44, 5, moviment)), ty: percentatge(50), tw: vw(39),
                    text: suavitzar(progres, 0.28, 0.48)
                });
                break;
            }
            case 'split': {
                const unio = suavitzar(progres, 0, 0.27);
                const moviment = suavitzar(progres, 0.21, 0.48);
                Object.assign(variables, {
                    ax: vw(50), ay: percentatge(interpolar(50, 30, moviment)),
                    aw: vw(interpolar(55, 43, moviment)), ah: percentatge(interpolar(78, 44, moviment)),
                    gap: px(interpolar(-innerWidth * 0.22, 0, unio)),
                    tx: vw(7), ty: percentatge(55), tw: vw(86),
                    text: suavitzar(progres, 0.36, 0.53)
                });
                break;
            }
            case 'anatomia': {
                const detall = suavitzar(progres, 0.02, 0.47);
                const alcada = Math.min(70, 0.46 * innerWidth / (4 / 3) / visor.offsetHeight * 100);
                Object.assign(variables, {
                    ax: vw(interpolar(48, 28, detall)), ay: percentatge(48),
                    aw: vw(interpolar(83, 46, detall)), ah: percentatge(interpolar(91, alcada, detall)),
                    zoom: interpolar(2.4, 1, detall), origin: '50% 70%',
                    tx: vw(56), ty: percentatge(49), tw: vw(36)
                });
                break;
            }
            case 'anella': {
                const ampliacio = suavitzar(progres, 0.04, 0.50);
                const alcada = Math.min(71, 0.52 * innerWidth / (4 / 3) / visor.offsetHeight * 100);
                Object.assign(variables, {
                    ax: vw(interpolar(49, 68, ampliacio)), ay: percentatge(50),
                    aw: vw(interpolar(13, 52, ampliacio)), ah: percentatge(interpolar(18, alcada, ampliacio)),
                    tx: vw(7), ty: percentatge(49), tw: vw(35),
                    text: suavitzar(progres, 0.36, 0.55)
                });
                break;
            }
            case 'solitud': {
                const moviment = suavitzar(progres, 0, 0.56);
                const alcada = Math.min(60, 0.34 * innerWidth / (4 / 3) / visor.offsetHeight * 100);
                Object.assign(variables, {
                    ax: vw(interpolar(32, 25, moviment)), ay: percentatge(51),
                    aw: vw(interpolar(38, 34, moviment)), ah: percentatge(alcada),
                    'image-alpha': suavitzar(progres, 0, 0.24),
                    tx: vw(58), ty: percentatge(49), tw: vw(34),
                    text: suavitzar(progres, 0.32, 0.56)
                });
                break;
            }
            case 'conclusio': {
                Object.assign(variables, {
                    text: suavitzar(progres, 0.02, 0.30),
                    p1: suavitzar(progres, 0.22, 0.48),
                    p2: suavitzar(progres, 0.43, 0.70)
                });
                break;
            }
            case 'type': {
                const canvi = suavitzar(progres, 0.12, 0.43);
                Object.assign(variables, {
                    motif: (1 - suavitzar(progres, 0.20, 0.43)) * suavitzar(progres, 0, 0.10),
                    ts: interpolar(0.82, 1.5, canvi), text: suavitzar(progres, 0.32, 0.49),
                    p1: suavitzar(progres, 0.38, 0.54), p2: suavitzar(progres, 0.48, 0.64),
                    p3: suavitzar(progres, 0.59, 0.73)
                });
                break;
            }
        }
        actualitzarVariables(escenari, variables);
    }

    function dibuixarRecorregut() {
        indexActual = 0;
        for (let i = 1; i < escenes.length; i++) {
            if (posicio >= escenes[i].inici) indexActual = i;
        }
        const actual = escenes[indexActual];
        const progres = limitar((posicio - actual.inici) / actual.durada);
        const transicio = indexActual < escenes.length - 1 ? suavitzar(progres, INICI_TRANSICIO, 1) : 0;
        const final = indexActual === escenes.length - 1 && progres >= 0.75;
        if (textProgres) {
            const text = final ? 'Fi del recorregut' : 'Desplaça’t per continuar ↓';
            if (textProgres.textContent.trim() !== text) textProgres.textContent = text;
        }
        escenes.forEach((escena, i) => {
            if (i === indexActual) dibuixarEscena(escena, progres, 1 - transicio, 1, true);
            else if (i === indexActual + 1 && transicio > 0) dibuixarEscena(escena, 0, transicio, 2, false);
            else dibuixarEscena(escena, 0, 0, 0, false);
            trams[i]?.style.setProperty('--fill', limitar((posicio - escena.inici) / escena.durada));
        });
    }

    function renderitzar(instant) {
        fotograma = 0;
        const longitudPagina = document.documentElement.scrollHeight - innerHeight;
        indicador.style.transform = `scaleX(${longitudPagina > 0 ? limitar(scrollY / longitudPagina) : 0})`;
        if (!animada || modal?.open || visor.offsetHeight === 0) {
            instantAnterior = null;
            return;
        }
        const dt = instantAnterior === null ? 16.7 : Math.min(instant - instantAnterior, 50);
        instantAnterior = instant;
        intro.style.setProperty('--intro-y', px(-Math.min(scrollY, innerHeight) * 0.20));
        const objectiu = limitar((capcalera.offsetHeight - recorregut.getBoundingClientRect().top) /
            visor.offsetHeight, 0, duradaTotal);
        if (posicio === null || Math.abs(posicio - objectiu) > 3) posicio = objectiu;
        else posicio = interpolar(posicio, objectiu, 1 - Math.exp(-dt / TEMPS_INTERPOLACIO));
        if (Math.abs(posicio - objectiu) < TOLERANCIA_POSICIO) posicio = objectiu;
        dibuixarRecorregut();
        if (posicio !== objectiu) programarFotograma();
        else instantAnterior = null;
    }

    function programarFotograma() {
        if (!fotograma) fotograma = requestAnimationFrame(renderitzar);
    }

    function ajustarMode() {
        vista.style.setProperty('--header', px(capcalera.offsetHeight));
        animada = media.matches;
        vista.classList.toggle('guia-animada', animada);
        if (animada) {
            recorregut.style.setProperty('--travel', px(visor.offsetHeight * duradaTotal));
        } else {
            recorregut.style.removeProperty('--travel');
            intro.style.removeProperty('--intro-y');
            escenes.forEach(({ element, boto }) => {
                element.inert = false;
                if (boto) boto.disabled = false;
            });
        }
        posicio = null;
        programarFotograma();
    }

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
    vista.addEventListener('keydown', event => {
        if (!animada || modal?.open || event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) return;
        const ambFitxa = escenes.filter(escena => escena.boto);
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

    media.addEventListener('change', ajustarMode);
    addEventListener('scroll', programarFotograma, { passive: true });
    addEventListener('resize', ajustarMode);
    if ('ResizeObserver' in window) new ResizeObserver(ajustarMode).observe(capcalera);
    ajustarMode();
}
