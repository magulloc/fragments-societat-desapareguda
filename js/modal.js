/**
 * Permet tancar una finestra modal clicant fora dels seus límits.
 *
 * @param {HTMLDialogElement} modal - Finestra modal.
 */
export function activarTancamentExterior(modal) {
    if (!modal) return;

    modal.addEventListener("click", event => {
        if (event.target !== modal) return;

        const rect = modal.getBoundingClientRect();

        const fora = event.clientX < rect.left ||
                     event.clientX > rect.right ||
                     event.clientY < rect.top ||
                     event.clientY > rect.bottom;

        if (fora) modal.close();
    });
}
