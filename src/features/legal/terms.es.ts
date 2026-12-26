import { OPERATOR } from "@shared/legal";
import type { LegalText } from "./types";

export const termsEs: LegalText = {
  title: "Términos y condiciones",
  intro:
    "Estos términos son el acuerdo entre tú y quien opera Shoco. Los aceptas al crear tu cuenta. Léelos antes y guarda una copia.",
  sections: [
    {
      title: "1. Quiénes somos",
      body: [
        `Shoco lo ofrece ${OPERATOR.name} («nosotros»).`,
        [
          `Dirección: ${OPERATOR.address}`,
          `Registro mercantil: ${OPERATOR.tradeRegister}`,
          `Correo: ${OPERATOR.email}`,
        ],
      ],
    },
    {
      title: "2. Quién puede usar Shoco",
      body: [
        "Shoco está hecho para personas que tienen un negocio o trabajan por su cuenta. Debes tener al menos 18 años. Si actúas por una empresa, confirmas que puedes representarla, y «tú» se refiere también a esa empresa.",
        "Estos términos generales se aplican a todo uso de Shoco. Tus propias condiciones generales no se aplican entre nosotros.",
      ],
    },
    {
      title: "3. Cómo se celebra el acuerdo",
      body: [
        "El acuerdo se celebra en tres pasos: entras con Google, escribes los datos de tu negocio, y marcas la casilla que dice que aceptas estos términos y pulsas Continuar. Hasta que pulses Continuar puedes revisar y corregir todo lo que escribiste.",
        "Registramos qué versión aceptaste y cuándo. Puedes leer, guardar e imprimir la versión vigente en cualquier momento en esta página.",
      ],
    },
    {
      title: "4. Qué hace Shoco",
      body: [
        "Con Shoco puedes preparar, numerar, guardar y compartir facturas y notas de crédito, registrar cobros y ver un cálculo estimado de los impuestos sobre las ventas (BBO, BAVP y BAZV) de cada mes.",
        "Shoco es una herramienta. Es importante que sepas qué no hace:",
        [
          "No da asesoría fiscal, contable ni legal. Las comprobaciones y los cálculos te ayudan, pero no sustituyen tu criterio ni el de un asesor.",
          "No forma parte de la autoridad fiscal de Aruba (Departamento di Impuesto, DIMP) ni de su portal BOi, ni está aprobado por ellos ni conectado con ellos. No les envía nada.",
          "No presenta declaraciones, no paga impuestos ni cobra dinero por ti.",
        ],
      ],
    },
    {
      title: "5. Tus responsabilidades",
      body: [
        "Quien emite tus facturas eres tú. Eres responsable de:",
        [
          "que sean correctos los datos de tu negocio y de tus clientes, los precios, las fechas y el tratamiento fiscal;",
          "cumplir tus propias obligaciones según la ley de Aruba, incluido el artículo 48 de la Ordenanza general de impuestos (Algemene landsverordening belastingen) sobre facturas y administración;",
          "presentar tus declaraciones y pagar tus impuestos a tiempo;",
          "conservar tus registros durante diez años. Shoco te permite descargarlos todos en cualquier momento. Hazlo con regularidad y antes de cerrar tu cuenta;",
          "mantener segura tu cuenta de Google. Avísanos de inmediato si crees que otra persona usó tu cuenta.",
        ],
      ],
    },
    {
      title: "6. Qué no está permitido",
      body: [
        "No puedes usar Shoco para:",
        [
          "hacer facturas falsas, cometer fraude, lavar dinero o evadir impuestos;",
          "usar el nombre, el logo o los datos de un negocio que no representas;",
          "enviar publicidad no solicitada o mensajes engañosos;",
          "guardar o compartir contenido ilícito o que infrinja derechos de otros;",
          "intentar acceder a datos ajenos, perturbar el servicio o eludir sus límites o su seguridad.",
        ],
      ],
    },
    {
      title: "7. Tus datos y tus documentos",
      body: [
        "Todo lo que escribes y cada documento que haces sigue siendo tuyo. Solo nos permites guardarlo, procesarlo y mostrarlo en la medida necesaria para prestarte Shoco.",
        "Cuando creas un enlace público, cualquiera que tenga ese enlace puede ver ese documento. Tú decides a quién se lo envías y puedes desactivarlo en cualquier momento.",
      ],
    },
    {
      title: "8. Datos personales de tus clientes",
      body: [
        "Respecto a los datos personales de tus clientes que pones en Shoco, tú eres el responsable (houder) y nosotros el encargado (bewerker) en el sentido de la Ordenanza sobre el registro de datos personales (Landsverordening persoonsregistratie, AB 2011 no. 37). Por eso:",
        [
          "usamos esos datos solo para prestarte Shoco y siguiendo tus instrucciones;",
          "tomamos medidas técnicas y organizativas adecuadas contra la pérdida y contra el acceso, el cambio o la divulgación sin autorización;",
          "los mantenemos confidenciales y exigimos lo mismo a quien trabaja para nosotros;",
          "usamos los proveedores que nombra nuestra política de privacidad, que solo pueden usar los datos para prestarnos su servicio;",
          "te avisamos sin demora indebida cuando descubrimos una brecha que afecta a esos datos;",
          "te ayudamos a responder las solicitudes de tus clientes para ver, corregir o eliminar sus datos;",
          "borramos los datos cuando eliminas tu cuenta.",
        ],
        "Tú te aseguras de que puedes recoger y usar esos datos. No pongas en Shoco datos sensibles, como los de salud, religión u opiniones políticas. Si tu servicio tiene que ver con ellos, descríbelo con palabras neutras, por ejemplo con una referencia tuya.",
      ],
    },
    {
      title: "9. Precio",
      body: [
        "Shoco es gratis en este momento. Si introducimos planes de pago, te diremos el precio, qué incluye y cómo se paga con al menos 30 días de antelación. Nunca pagarás sin haberlo aceptado antes expresamente, y siempre podrás descargar tus registros si prefieres dejarlo.",
      ],
    },
    {
      title: "10. Disponibilidad y cambios del servicio",
      body: [
        "Trabajamos para que Shoco esté disponible y sea seguro, pero no podemos prometer que funcione siempre sin interrupciones ni errores. Podemos hacer mantenimiento y mejorar o cambiar funciones. Si quitamos una función importante para tu uso, o cerramos el servicio, te avisaremos con al menos 30 días de antelación para que puedas descargar tus registros.",
      ],
    },
    {
      title: "11. Propiedad intelectual",
      body: [
        "El programa, el diseño y el nombre Shoco son nuestros o de nuestros licenciantes. Recibes un derecho personal, no exclusivo e intransferible a usar Shoco mientras dure este acuerdo. Puedes usar libremente el diseño de tus propias facturas, también después de que termine el acuerdo.",
      ],
    },
    {
      title: "12. Responsabilidad",
      body: [
        "Respondemos del daño directo que sufras porque incumplamos nuestras obligaciones, hasta el importe que nos pagaste en los doce meses anteriores al daño, o Afl. 500 si esta cantidad es mayor.",
        "No respondemos de daños indirectos como el lucro cesante, ni de liquidaciones, multas o intereses fiscales que resulten de datos que escribiste o de declaraciones que presentaste o dejaste de presentar, ni de daños causados por circunstancias fuera de nuestro control, como fallos de internet, de la electricidad o de nuestros proveedores.",
        "Estos límites no se aplican al daño causado por nuestro dolo o imprudencia consciente, ni cuando la ley no permite limitar la responsabilidad. Si la ley te considera consumidor, conservas todos los derechos que te da la ley imperativa.",
      ],
    },
    {
      title: "13. Duración y terminación",
      body: [
        "El acuerdo dura hasta que una de las partes lo termine. Puedes terminarlo en cualquier momento y sin dar motivos eliminando tu cuenta en Ajustes. Tus datos se borran entonces.",
        "Podemos terminar el acuerdo con 30 días de preaviso por correo. Podemos suspender o cerrar tu acceso de inmediato si incumples gravemente estos términos, si la ley lo exige o si hace falta para proteger a otras personas o al servicio. Cuando la ley lo permita, te diremos por qué y tendrás 30 días para recibir una copia de tus registros.",
      ],
    },
    {
      title: "14. Cambios de estos términos",
      body: [
        "Podemos cambiar estos términos. Te avisaremos de los cambios importantes al menos 30 días antes de que se apliquen y te pediremos que aceptes la nueva versión. Si no estás de acuerdo, puedes terminar el acuerdo y descargar tus registros antes de esa fecha.",
      ],
    },
    {
      title: "15. Quejas, ley aplicable y conflictos",
      body: [
        `Si algo va mal, escribe a ${OPERATOR.email}. Te responderemos en 14 días y buscaremos una solución contigo.`,
        "A este acuerdo se le aplica la ley de Aruba. Los conflictos que no podamos resolver juntos se someten al Tribunal de Primera Instancia de Aruba (Gerecht in eerste aanleg van Aruba). Si eres consumidor, tienes al menos un mes desde que invoquemos esta cláusula para elegir el tribunal competente según la ley.",
      ],
    },
    {
      title: "16. Otras disposiciones",
      body: [
        "Si una disposición resulta inválida, las demás siguen vigentes y la sustituiremos por una válida lo más cercana posible a su finalidad. Podemos transferir este acuerdo junto con el servicio a otra parte, que deberá respetarlo; en ese caso puedes terminar el acuerdo.",
        "Estos términos existen en inglés, español y papiamento. La versión en inglés prevalece si difieren, salvo que la ley imperativa disponga otra cosa.",
      ],
    },
  ],
};
