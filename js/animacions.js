/**
 * Inicialitza les animacions d'aparició progressiva de les peces
 * de la vista guiada.
 * Respecta la preferència de reducció del moviment de l'usuari.
 */
export function inicialitzarAnimacions() {
    const vistaGuiada = document.querySelector(".vista-guiada");
    if (!vistaGuiada) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;

    const elements = vistaGuiada.querySelectorAll(
        ".guia-peca-imatge, .guia-peca-text"
    );

    const observador = new IntersectionObserver(entrades => {
        entrades.forEach(entrada => {
            if (entrada.isIntersecting) {
                entrada.target.classList.add("guia-element-visible");
                observador.unobserve(entrada.target);
            }
        });
    }, {
        threshold: 0.1,
        rootMargin: "0px 0px -40px 0px"
    });

    vistaGuiada.classList.add("animacions-scroll-actives");
    elements.forEach(element => observador.observe(element));
}