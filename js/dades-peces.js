/**
 * DADES-PECES.JS
 *
 * Defineix l’ordre de consulta de les fitxes arqueològiques i centralitza
 * la càrrega i validació dels fitxers JSON de les peces. Conserva les
 * peticions en memòria durant la càrrega de la pàgina per evitar descàrregues repetides.
 */

/**
 * Ordre de navegació de les fitxes arqueològiques,
 * segons el recorregut narratiu de la vista guiada.
 */
// ============================================================
// ORDRE DE CONSULTA DE LES FITXES
// ============================================================
export const ORDRE_FITXES = Object.freeze([
    "INV-004", // P-18
    "INV-002", // Llauna
    "INV-006", // Patinet
    "INV-001", // Bicicleta estàtica
    "INV-007", // Calçat de cinc dits
    "INV-003", // Anella
    "INV-005"  // Banc individual
]);

// Memòria cau de promeses: reutilitza tant les peticions en curs com
// les dades que ja s’han recuperat.
// ============================================================
// MEMÒRIA CAU DE LES DADES
// ============================================================
const fitxesEnMemoria = new Map();

/**
 * Recupera i valida les dades del JSON d'una peça arqueològica.
 *
 * @param {string} codi - Codi d'inventari de la peça.
 * @returns {Promise<Object>} Dades de la peça.
 */
// ============================================================
// CÀRREGA I VALIDACIÓ DEL JSON
// ============================================================
async function obtenirDadesPeca(codi) {
    // Sol·licita el JSON corresponent al codi d’inventari seleccionat.
    const resposta = await fetch(`dades/peces/${codi}.json`);

    if (!resposta.ok) {
        throw new Error(`No es pot carregar ${codi}.json (HTTP ${resposta.status}).`);
    }

    const peca = await resposta.json();

    // Comprova que el JSON correspon a la peça i conté la imatge i els textos necessaris.
    if (!peca || typeof peca !== "object" ||
        peca.inventari !== codi ||
        !["imatge", "alt", "descripcio", "hipotesi"].every(camp =>
            typeof peca[camp] === "string" && peca[camp].trim() !== "")) {
        throw new Error(`Dades incompletes o invàlides a ${codi}.json.`);
    }

    return peca;
}

/**
 * Proporciona les dades d'una peça arqueològica.
 * Reutilitza les peticions emmagatzemades en memòria cau.
 *
 * @param {string} codi - Codi d'inventari de la peça.
 * @returns {Promise<Object>} Dades de la peça.
 */
// ============================================================
// ACCÉS A LES DADES DES DE LES FITXES
// ============================================================
export async function carregarPeca(codi) {
    // Evita sol·licitar fitxes que no formen part del catàleg consultable.
    if (!ORDRE_FITXES.includes(codi)) {
        throw new Error("Codi de peça desconegut: " + codi);
    }

    // Només inicia una petició si la peça encara no està en memòria.
    if (!fitxesEnMemoria.has(codi)) {

        const peticio = obtenirDadesPeca(codi).catch(error => {

            // Eliminem les peticions fallides per permetre nous intents.
            fitxesEnMemoria.delete(codi);
            throw error;
        });

        fitxesEnMemoria.set(codi, peticio);
    }

    return fitxesEnMemoria.get(codi);
}
