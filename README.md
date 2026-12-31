# Fragments d'una societat desapareguda

Exposició arqueològica digital fictícia situada l'any 3026. El projecte planteja com els arqueòlegs del futur podrien interpretar erròniament objectes quotidians del segle XXI. Mitjançant aquestes interpretacions, l'exposició combina el registre museístic i el rigor pseudocientífic amb l'humor, la ironia i la crítica social.

Projecte desenvolupat en el marc de l'assignatura **IA generativa per a la creació multimèdia** del Grau de Multimèdia de la Universitat Oberta de Catalunya (UOC).

## Accés a l'exposició

**[Visita l'exposició](https://magulloc.github.io/fragments-societat-desapareguda/)**

El web està publicat mitjançant GitHub Pages i és accessible sense necessitat d'instal·lar cap programa ni iniciar sessió a GitHub.

L'exposició ofereix dues modalitats de visita:

- **Vista lliure:** exploració d'un collage de 25 fotografies, amb zoom, desplaçament i accés a set fitxes arqueològiques. La composició s'adapta a les pantalles estretes en orientació vertical.
- **Vista guiada:** recorregut narratiu de deu escenes que combina la presentació de les peces amb textos de reflexió sobre la societat del segle XXI. Les composicions fotogràfiques responen al desplaçament vertical de la pàgina amb una interpolació breu. Els textos, un cop iniciada la seva aparició, progressen autònomament sense modificar la posició del visitant. En pantalles petites o quan es prefereix reduir el moviment, es mostra una versió estàtica.

Les fitxes arqueològiques s'obren a pantalla completa i permeten navegar entre les set peces. L'opció «Sobre l'exposició» permet recuperar la presentació des de les dues modalitats.

## Execució en local

**Important:** no s'ha d'obrir directament l'arxiu `index.html` des de l'explorador de fitxers. El projecte utilitza mòduls de JavaScript i carrega les fitxes arqueològiques des d'arxius JSON mitjançant `fetch()`. Per funcionar correctament, cal executar-lo a través d'un servidor HTTP local.

Durant el desenvolupament s'ha utilitzat Visual Studio Code amb l'extensió Live Server. Per executar el projecte en aquest entorn:

1. Descomprimir l'arxiu ZIP del projecte, si escau.
2. Obrir la carpeta completa del projecte amb Visual Studio Code.
3. Instal·lar l'extensió Live Server, si no està instal·lada.
4. Fer clic amb el botó dret sobre `index.html` i seleccionar **Open with Live Server**.
5. Accedir a l'exposició des del navegador.

També es pot utilitzar qualsevol altre servidor HTTP local adequat.

## Tecnologies utilitzades

- HTML5 i CSS per a l'estructura i el disseny visual.
- JavaScript modular per a les funcionalitats interactives.
- JSON per emmagatzemar independentment les dades de les fitxes arqueològiques.
- WebP com a format de les fotografies optimitzades per a l'ús web.
- GitHub Pages per a la publicació del producte.

## Organització del codi

- `index.html` i `vista-guiada.html`: estructura i contingut de les dues modalitats de visita.
- `css/styles.css`: identitat visual, composicions, estats interactius i adaptació a les dimensions de pantalla.
- `js/main.js`: punt d'entrada comú dels mòduls JavaScript.
- `js/entrada.js`: presentació de l'exposició i recuperació del recorregut.
- `js/collage.js`: zoom i desplaçament del collage.
- `js/vista-guiada.js`: composicions animades, interpolació del moviment i aparició autònoma dels textos.
- `js/fitxes.js` i `js/dades-peces.js`: consulta de fitxes, navegació, validació de dades i memòria cau de peticions.
- `dades/peces/`: set fitxes arqueològiques en format JSON.
- `img/`: fotografies i logotip; `favicon.svg`: icona del web.

El projecte funciona sense biblioteques externes ni procés de compilació. Els paràmetres d'interpolació i d'aparició del text es defineixen al principi de `js/vista-guiada.js` (`TEMPS_INTERPOLACIO = 100` i `TEMPS_APARICIO_TEXT = 3000`, en mil·lisegons).

## Accessibilitat i compatibilitat

El web s'ha comprovat amb Firefox, Chrome i Opera. S'han incorporat textos alternatius, noms accessibles, indicadors de focus, navegació amb teclat i una alternativa estàtica a les animacions. El collage permet accedir a les set peces amb fitxa mitjançant Tab i obrir-les amb Retorn o la barra espaiadora. Amb zoom, les fletxes permeten desplaçar el collage.

Les auditories automatitzades d'accessibilitat amb Lighthouse, efectuades durant el refinament del redisseny el 30 de desembre de 2026, han obtingut una puntuació de 100/100 en les dues modalitats de visita, tant en escriptori com en mòbil. Aquest resultat no constitueix una certificació de conformitat amb les WCAG. El desplaçament del collage disposa d'una alternativa amb teclat, però no d'una alternativa amb punter sense arrossegament.

## Ús de la intel·ligència artificial generativa

S'ha utilitzat ChatGPT com a eina de suport a la conceptualització, la redacció dels continguts i el desenvolupament tècnic. Les fotografies arqueològiques s'han generat amb ChatGPT Images, després d'una fase d'experimentació en què també s'ha utilitzat Adobe Firefly.

Les decisions conceptuals, la direcció creativa, la selecció dels continguts i la validació dels resultats han estat responsabilitat de l'autor del projecte. El procés d'utilització de la IA generativa es documenta detalladament a la memòria acadèmica.

## Autoria

Marc (`magulloc`) — Grau de Multimèdia, UOC.
