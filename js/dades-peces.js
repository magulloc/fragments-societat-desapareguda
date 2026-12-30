/**
 * Ordre de navegació de les fitxes arqueològiques,
 * segons el recorregut narratiu de la vista guiada.
 */
export const ORDRE_FITXES = Object.freeze([
    "INV-004", // P-18
    "INV-002", // Llauna
    "INV-006", // Patinet
    "INV-001", // Bicicleta estàtica
    "INV-007", // Calçat de cinc dits
    "INV-003", // Anella
    "INV-005"  // Banc individual
]);

// Memòria cau de les peticions de les fitxes.
const fitxesEnMemoria = new Map();


/**
 * Recupera i valida les dades del JSON d'una peça arqueològica.
 *
 * @param {string} codi - Codi d'inventari de la peça.
 * @returns {Promise<Object>} Dades de la peça.
 */
async function obtenirDadesPeca(codi) {

    const resposta = await fetch(`dades/peces/${codi}.json`);

    if (!resposta.ok) {
        throw new Error(`No es pot carregar ${codi}.json (HTTP ${resposta.status}).`);
    }

    const peca = await resposta.json();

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
export async function carregarPeca(codi) {

    if (!ORDRE_FITXES.includes(codi)) {
        throw new Error("Codi de peça desconegut: " + codi);
    }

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