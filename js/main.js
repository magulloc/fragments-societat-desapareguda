import { inicialitzarEntrada } from "./entrada.js";
import { inicialitzarCollage } from "./collage.js";
import { inicialitzarFitxes } from "./fitxes.js";
import { inicialitzarVistaGuiada } from "./vista-guiada.js";

// Punt d'entrada compartit: cada mòdul comprova si la seva vista existeix.
// L'ordre permet que la presentació i el collage estiguin preparats abans
// d'activar les fitxes i el motor de la visita guiada.
inicialitzarEntrada();
inicialitzarCollage();
inicialitzarFitxes();
inicialitzarVistaGuiada();
