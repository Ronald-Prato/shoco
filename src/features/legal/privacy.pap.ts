import { OPERATOR } from "@shared/legal";
import type { LegalText } from "./types";

export const privacyPap: LegalText = {
  title: "Maneho di privacidad",
  intro:
    "E maneho aki ta splica cua dato personal Shoco ta usa, pakico, ken ta ricibi nan y kico bo por haci. E ta sigui e ordenansa di Aruba riba registracion di dato personal (Landsverordening persoonsregistratie, AB 2011 no. 37).",
  sections: [
    {
      title: "1. Ken ta responsabel",
      body: [
        `${OPERATOR.name}, ${OPERATOR.address}, ta e titular (houder) di e datonan di e usuarionan di Shoco. Bo por tuma contacto cu nos na ${OPERATOR.email}.`,
        "Pa e datonan cu un negoshi ta pone den Shoco di su propio clientenan, e negoshi ey ta e titular y nos ta procesa e datonan den su nomber so. Bo a ricibi un factura traha cu Shoco? Tuma contacto prome cu e negoshi cu a mand'e.",
      ],
    },
    {
      title: "2. E datonan cu nos ta usa y pakico",
      body: [
        [
          "Bo cuenta: e nomber, adres di email y potret di perfil cu Google ta duna nos ora bo drenta. Nos ta usa nan pa reconoce bo, pa mustra di ken e cuenta ta y pa tuma contacto cu bo tocante e servicio.",
          "Bo negoshi: nomber legal y comercial, adres, persoonsnummer, number di Camara di Comercio, datonan di contacto, logo y datonan di banco. Nos ta usa nan pa traha bo facturanan.",
          "Bo clientenan, facturanan y pagonan: loke bo ta yena pa traha factura y tene cuenta di nan, y un historia di loke a pasa cu cada documento.",
          "Bo recibonan y notanan di voz: loke bo ta yena pa traha un recibo, e nomber di e cliente si bo agreg'e, cu tambe ta keda warda den bo clientenan, y loke bo ta bisa ora bo graba un nota di voz. Un nota di voz ta bira texto y ta yena e recibo. Nos no ta warda ni e grabacion ni e texto, solamente e recibo cu bo aproba.",
          "Bo creditonan: cuanto bo tin, si bo a pidi mas y, di cada nota di voz, e fecha, e duracion, loke e a usa di e servicionan cu ta les e y loke e a costa. Nos ta usa nan pa conta bo creditonan y nos gastonan. Nunca nan ta inclui loke bo a bisa.",
          "Bo aceptacion di e condicionnan: e version, e fecha y e ora, como prueba di e acuerdo.",
          "Dato tecnico: nos proveedornan di hosting ta registra dato manera e adres IP, e tipo di browser y e ora di un peticion, pa duna e servicio, ten'e safe y drecha fayo.",
        ],
        "Nos ta usa e datonan aki solamente pa cumpli cu nos acuerdo cu bo, pa tene e servicio safe y pa cumpli cu nos obligacionnan legal. Nos no ta usa nan pa nada cu no ta compatibel cu e metanan ey.",
      ],
    },
    {
      title: "3. Loke nos no ta haci",
      body: [
        [
          "Nos no ta bende bo datonan ni esnan di bo clientenan.",
          "Nos no ta mustra propaganda y no ta usa tracker di propaganda ni di analisis.",
          "Nos no ta tuma decision tocante bo solamente na manera automatico.",
          "Nos no ta pidi dato sensitivo, manera dato di salud, religion of opinion politico. Por fabor no yena nan, ni den e descripcion di un factura.",
        ],
      ],
    },
    {
      title: "4. Datonan di Google",
      body: [
        "Ora bo drenta cu Google nos ta ricibi solamente bo nomber, adres di email y potret di perfil. Nos no por mira bo password, bo email, bo contactonan of bo filenan. Nos ta usa e datonan aki solamente pa laga bo drenta y pa mustra bo cuenta, y nos no ta pasa nan pa otro meta. Nos uso ta cumpli cu e Google API Services User Data Policy, incluyendo su rekisitonan di Limited Use.",
        "Bo por kita e acceso aki na cualkier momento den e ahuste di seguridad di bo cuenta di Google.",
      ],
    },
    {
      title: "5. Loke ta keda riba bo aparato",
      body: [
        "Shoco ta warda den bo browser loke e mester pa funciona: e tokennan cu ta tene bo sesion habri, e idioma cu bo a scoge y, den e tab caminda bo ta cambia un concepto, e cambionan cu ainda no ta warda. Nada di esaki ta wordo usa pa sigui bo. E tokennan y e cambionan ta disparce ora bo sali, y e cambionan tambe ora nan ta warda of bo cera e tab. E idioma cu bo a scoge ta keda te ora bo kita e datonan di e browser.",
      ],
    },
    {
      title: "6. Ken ta ricibi e datonan",
      body: [
        "Nos ta usa e proveedornan aki, cu por usa e datonan solamente pa duna nos nan servicio:",
        [
          "Convex, Inc.: database, file y funcion di server.",
          "Vercel Inc.: entrega di e web app.",
          "Google LLC: login.",
          "OpenAI, L.L.C.: pa haci un nota di voz bira texto y detaye di un recibo. E ta ricibi e grabacion, loke tin riba e recibo ey y e nombernan di bo productonan warda, y solamente ora bo usa un nota di voz. E ta ricibi e zonido mientras bo ta papia, asta si bo cancela e nota despues.",
          "TypeSafe AI (Jev): pa mustra di cua parti di e recibo bo ta papiando mientras bo ta graba. E ta ricibi e texto di loke bo ta bisa y loke tin riba e recibo ey, pero no e grabacion.",
        ],
        "E datonan ta yega tambe na otro hende ora bo mes dicidi: cualkier hende cu un link publico cu bo a traha por mira e documento ey, y ora bo comparti via WhatsApp of email e servicionan ey ta procesa bo mensahe segun nan propio condicionnan.",
        "Fuera di esey nos ta duna dato solamente si ley ta obliga nos, of cu permiso por escrito di e persona concerni.",
      ],
    },
    {
      title: "7. Datonan pafor di Aruba",
      body: [
        "Nos proveedornan ta warda y procesa dato pafor di Aruba, principalmente na Merca, caminda e proteccion di dato personal ta diferente for di esun na Aruba. Nos ta scoge proveedor cu ta compromete nan mes pa contract na confidencialidad y seguridad, y nos ta manda nan solamente loke nan mester.",
      ],
    },
    {
      title: "8. Cuanto tempo nos ta warda nan",
      body: [
        "Nos ta warda bo datonan tanto tempo cu bo tin un cuenta. Ora bo elimina bo cuenta, bo negoshi, clientenan, facturanan, pagonan y filenan ta wordo elimina for di e database activo den poco tempo, y for di e backupnan di nos proveedornan ora esakinan vence. Nos ta warda dato mas tempo solamente si ley ta exigi'e.",
        "Un cos ta keda: cuanto credito bo a usa, hunto cu un code traha for di bo cuenta di Google, sin bo nomber ni bo adres di email. Asina, esun cu elimina su cuenta y bin bek ta haya e mesun creditonan.",
        "Ley di impuesto di Aruba ta pidi negoshi warda nan propio administracion pa dies aña. E obligacion ey ta di bo, tambe despues cu bo cera bo cuenta, pues download bo administracion prome.",
      ],
    },
    {
      title: "9. Seguridad",
      body: [
        "Conexionnan ta encripta. Cada peticion ta wordo controla riba e server, asina cu un negoshi por yega solamente na su propio datonan. Link publico tin un code largo y al azar y por wordo desactiva. Acceso na e sistemanan ta limita na esnan cu mester di dje, y nan ta obliga na confidencialidad.",
        "Si un violacion di seguridad probablemente ta haci bo daño, nos ta bisa bo sin tardansa innecesario kico a pasa y kico bo por haci.",
      ],
    },
    {
      title: "10. Bo derechonan",
      body: [
        "Segun e ordenansa bo tin derecho di:",
        [
          "sa si nos tin dato di bo y ricibi un bista completo por escrito, cu nan origen, den un luna (articulo 12);",
          "laga corigi, completa of kita dato si nan ta robes, incompleto, no relevante of registra contra ley. Nos ta contesta por escrito den dos luna (articulo 13);",
          "sa na ken a duna bo datonan den e aña prome cu bo peticion, den un luna (articulo 14);",
          "retira un permiso cu bo a duna.",
        ],
        "Den e app bo mes por mira, corigi, download y elimina bo datonan. Pa cualkier otro cos, skirbi nos. Nos mester verifica ken bo ta prome cu nos contesta.",
        "Si nos no cumpli cu bo peticion, bo por presenta un peticion na e Corte di Prome Instancia di Aruba den dos luna despues di nos contesta, of den dos luna despues di e fin di e termino si nos no a contesta (articulo 16).",
      ],
    },
    {
      title: "11. Mucha",
      body: ["Shoco ta pa negoshi y no ta destina pa hende bao di 18 aña."],
    },
    {
      title: "12. Cambionan",
      body: [
        "Nos por actualisa e maneho aki. E fecha ariba ta mustra e version actual. Nos ta bisa bo den e app di cambio importante prome cu nan drenta na vigor.",
        "E maneho aki ta existi na Ingles, Spaño y Papiamento. E version na Ingles ta prevalece si nan ta diferencia, salvo si ley obligatorio ta bisa otro cos.",
      ],
    },
  ],
};
