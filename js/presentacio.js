import { activarTancamentExterior } from "./modal.js";

const CLAU_PRESENTACIO_VISTA = "presentacio-vista";

/**
 * Inicialitza la finestra modal de presentació de l'exposició
 * i gestiona la seva visualització durant la sessió.
 */
export function inicialitzarPresentacio() {

    const modalPresentacio = document.querySelector("#modal-presentacio");
    const botoSobre = document.querySelector("#obrir-presentacio");
    const botonsTancar = document.querySelectorAll("[data-tancar-presentacio]");

    if (!modalPresentacio || !botoSobre) return;

    function obrirPresentacio() {
    if (!modalPresentacio.open) {
        modalPresentacio.showModal();
    }
}

    function tancarPresentacio() {
        modalPresentacio.close();
    }

    botoSobre.addEventListener("click", obrirPresentacio);

    botonsTancar.forEach(boto => {
        boto.addEventListener("click", tancarPresentacio);
    });

    modalPresentacio.addEventListener("close", () => {
        try {
            sessionStorage.setItem(CLAU_PRESENTACIO_VISTA, "si");
        } catch (error) {
            console.warn("No s'ha pogut desar l'estat de la presentació.", error);
        }
    });

    activarTancamentExterior(modalPresentacio);

    // La presentació només s'obre automàticament a la vista lliure
    // si encara no s'ha tancat durant la sessió actual.
    let presentacioVista = null;

    try {
        presentacioVista = sessionStorage.getItem(CLAU_PRESENTACIO_VISTA);
    } catch (error) {
        console.warn("No s'ha pogut recuperar l'estat de la presentació.", error);
    }

    if (document.body.dataset.vista === "lliure" && presentacioVista !== "si") {
        obrirPresentacio();
    }
}