import { OPERATOR } from "@shared/legal";
import type { LegalText } from "./types";

export const privacyEs: LegalText = {
  title: "Política de privacidad",
  intro:
    "Esta política explica qué datos personales usa Shoco, para qué, quién los recibe y qué puedes hacer al respecto. Sigue la Ordenanza de Aruba sobre el registro de datos personales (Landsverordening persoonsregistratie, AB 2011 no. 37).",
  sections: [
    {
      title: "1. Quién es responsable",
      body: [
        `${OPERATOR.name}, ${OPERATOR.address}, es el responsable (houder) de los datos de quienes usan Shoco. Puedes escribirnos a ${OPERATOR.email}.`,
        "Respecto a los datos que un negocio pone en Shoco sobre sus propios clientes, el responsable es ese negocio y nosotros solo los procesamos por encargo suyo. ¿Recibiste una factura hecha con Shoco? Contacta primero con el negocio que te la envió.",
      ],
    },
    {
      title: "2. Qué datos usamos y para qué",
      body: [
        [
          "Tu cuenta: el nombre, el correo y la foto de perfil que Google nos da cuando entras. Los usamos para reconocerte, mostrar de quién es la cuenta y escribirte sobre el servicio.",
          "Tu negocio: nombre legal y comercial, dirección, persoonsnummer, número de la Cámara de Comercio, datos de contacto, logo y datos bancarios. Los usamos para hacer tus facturas.",
          "Tus clientes, facturas y cobros: lo que escribes para hacer facturas y darles seguimiento, y un historial de lo que pasó con cada documento.",
          "Tus recibos y notas de voz: lo que escribes para hacer un recibo, el nombre del cliente si lo añades, que también se guarda en tus clientes, y lo que dices cuando grabas una nota de voz. La nota se pasa a texto y completa el recibo. No guardamos la grabación ni el texto, solo el recibo que apruebas.",
          "Tus créditos: cuántos tienes, si pediste más y, de cada nota de voz, la fecha, la duración, lo que usó de los servicios que la leen y lo que costó. Los usamos para contar tus créditos y nuestros costos. Nunca incluyen lo que dijiste.",
          "Tu aceptación de los términos: la versión, la fecha y la hora, como prueba del acuerdo.",
          "Datos técnicos: nuestros proveedores de alojamiento registran datos como la dirección IP, el tipo de navegador y la hora de cada solicitud, para prestar el servicio, protegerlo y resolver fallos.",
        ],
        "Usamos estos datos solo para cumplir nuestro acuerdo contigo, mantener seguro el servicio y cumplir nuestras obligaciones legales. No los usamos para nada incompatible con esos fines.",
      ],
    },
    {
      title: "3. Qué no hacemos",
      body: [
        [
          "No vendemos tus datos ni los de tus clientes.",
          "No mostramos publicidad ni usamos rastreadores publicitarios o de analítica.",
          "No tomamos decisiones sobre ti solo por medios automatizados.",
          "No pedimos datos sensibles, como los de salud, religión u opiniones políticas. No los escribas, por favor, tampoco en la descripción de una factura.",
        ],
      ],
    },
    {
      title: "4. Datos de Google",
      body: [
        "Cuando entras con Google recibimos solo tu nombre, tu correo y tu foto de perfil. No podemos ver tu contraseña, tus correos, tus contactos ni tus archivos. Usamos estos datos solo para que puedas entrar y para mostrar tu cuenta, y no los cedemos con otros fines. Nuestro uso cumple la política de datos de usuario de los servicios API de Google, incluidos sus requisitos de uso limitado.",
        "Puedes retirar este acceso en cualquier momento en los ajustes de seguridad de tu cuenta de Google.",
      ],
    },
    {
      title: "5. Almacenamiento en tu dispositivo",
      body: [
        "Shoco guarda en tu navegador lo que necesita para funcionar: los códigos que mantienen tu sesión abierta, el idioma que elegiste y, en la pestaña donde editas un borrador, los cambios que aún no se han guardado. Nada de esto se usa para seguirte. Los códigos y los cambios desaparecen cuando cierras sesión, y los cambios también cuando se guardan o cierras la pestaña. El idioma se queda hasta que borras los datos del navegador.",
      ],
    },
    {
      title: "6. Quién recibe los datos",
      body: [
        "Usamos estos proveedores, que solo pueden usar los datos para prestarnos su servicio:",
        [
          "Convex, Inc.: base de datos, archivos y funciones del servidor.",
          "Vercel Inc.: entrega de la app web.",
          "Google LLC: inicio de sesión.",
          "OpenAI, L.L.C.: pasar una nota de voz a texto y a los datos de un recibo. Recibe la grabación, lo que hay en ese recibo y los nombres de tus artículos guardados, y solo cuando usas una nota de voz. Recibe el sonido mientras hablas, aunque luego canceles la nota.",
          "TypeSafe AI (Jev): mostrar de qué campos del recibo hablas mientras grabas. Recibe el texto de lo que dices y lo que hay en ese recibo, pero no la grabación.",
        ],
        "Los datos también llegan a otros cuando tú lo decides: cualquiera que tenga un enlace público que creaste puede ver ese documento, y cuando compartes por WhatsApp o correo esos servicios procesan tu mensaje según sus propias condiciones.",
        "En los demás casos solo entregamos datos si la ley nos obliga o con el consentimiento por escrito de la persona afectada.",
      ],
    },
    {
      title: "7. Datos fuera de Aruba",
      body: [
        "Nuestros proveedores guardan y procesan datos fuera de Aruba, sobre todo en Estados Unidos, donde la protección de los datos personales es distinta de la de Aruba. Elegimos proveedores que se comprometen por contrato a la confidencialidad y la seguridad, y les enviamos solo lo que necesitan.",
      ],
    },
    {
      title: "8. Cuánto tiempo los guardamos",
      body: [
        "Guardamos tus datos mientras tengas una cuenta. Cuando la eliminas, tu negocio, clientes, facturas, cobros y archivos se borran de la base de datos activa en poco tiempo, y de las copias de seguridad de nuestros proveedores cuando estas caducan. Solo guardamos datos más tiempo si la ley lo exige.",
        "Queda una cosa: cuántos créditos usaste, junto a un código hecho a partir de tu cuenta de Google, sin tu nombre ni tu correo. Así, quien elimina su cuenta y vuelve encuentra los mismos créditos.",
        "La ley fiscal de Aruba pide a los negocios conservar sus propios registros durante diez años. Esa obligación es tuya, también después de cerrar tu cuenta, así que descarga antes tus registros.",
      ],
    },
    {
      title: "9. Seguridad",
      body: [
        "Las conexiones están cifradas. Cada solicitud se comprueba en el servidor, para que un negocio solo pueda llegar a sus propios datos. Los enlaces públicos contienen un código aleatorio largo y se pueden desactivar. Solo accede a los sistemas quien lo necesita, con obligación de confidencialidad.",
        "Si es probable que una brecha te perjudique, te diremos sin demora indebida qué pasó y qué puedes hacer.",
      ],
    },
    {
      title: "10. Tus derechos",
      body: [
        "Según la ordenanza tienes derecho a:",
        [
          "saber si tenemos datos sobre ti y recibir un resumen completo por escrito, con su origen, en un mes (artículo 12);",
          "que se corrijan, completen o eliminen datos incorrectos, incompletos, irrelevantes o registrados de forma ilícita. Respondemos por escrito en dos meses (artículo 13);",
          "saber a quién se dieron tus datos en el año anterior a tu solicitud, en un mes (artículo 14);",
          "retirar un consentimiento que hayas dado.",
        ],
        "En la app puedes ver, corregir, descargar y eliminar tus datos por tu cuenta. Para lo demás, escríbenos. Tenemos que comprobar quién eres antes de responder.",
        "Si no atendemos tu solicitud, puedes acudir al Tribunal de Primera Instancia de Aruba en los dos meses siguientes a nuestra respuesta, o al final del plazo si no respondimos (artículo 16).",
      ],
    },
    {
      title: "11. Menores",
      body: ["Shoco es para negocios y no está dirigido a menores de 18 años."],
    },
    {
      title: "12. Cambios",
      body: [
        "Podemos actualizar esta política. La fecha de arriba muestra la versión vigente. Te avisaremos en la app de los cambios importantes antes de que se apliquen.",
        "Esta política existe en inglés, español y papiamento. La versión en inglés prevalece si difieren, salvo que la ley imperativa disponga otra cosa.",
      ],
    },
  ],
};
