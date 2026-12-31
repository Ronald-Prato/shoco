import { OPERATOR } from "@shared/legal";
import type { LegalText } from "./types";

export const privacyEn: LegalText = {
  title: "Privacy policy",
  intro:
    "This policy explains which personal data Shoco uses, why, who receives it and what you can do about it. It follows the Aruban Ordinance on the registration of personal data (Landsverordening persoonsregistratie, AB 2011 no. 37).",
  sections: [
    {
      title: "1. Who is responsible",
      body: [
        `${OPERATOR.name}, ${OPERATOR.address}, is the holder (houder) of the data about the users of Shoco. You can reach us at ${OPERATOR.email}.`,
        "For the data that a business puts in Shoco about its own clients, that business is the holder and we only process the data on its behalf. Did you receive an invoice made with Shoco? Then contact the business that sent it first.",
      ],
    },
    {
      title: "2. The data we use and why",
      body: [
        [
          "Your account: the name, email address and profile picture that Google gives us when you sign in. We use them to recognise you, to show whose account it is and to contact you about the service.",
          "Your business: legal and trade name, address, persoonsnummer, Chamber of Commerce number, contact details, logo and bank details. We use them to make your invoices.",
          "Your clients, invoices and payments: what you enter to make invoices and keep track of them, and a history of what happened to each document.",
          "Your receipts and voice notes: what you enter to make a receipt, the name of the customer if you add it, which is also saved in your clients, and what you say when you record a voice note. A voice note is turned into text and fills in the receipt. We keep neither the recording nor the text, only the receipt that you approve.",
          "Your credits: how many you have, whether you asked for more, and for each voice note its date, its length, what it used of the services that read it and what it cost. We use it to count your credits and our costs. It never includes what you said.",
          "Your acceptance of the terms: the version, the date and the time, as proof of the agreement.",
          "Technical data: our hosting providers record data such as the IP address, the type of browser and the time of a request, to deliver the service, keep it secure and solve faults.",
        ],
        "We use this data only to carry out our agreement with you, to keep the service secure and to meet our legal obligations. We do not use it for anything that is not compatible with those purposes.",
      ],
    },
    {
      title: "3. What we do not do",
      body: [
        [
          "We do not sell your data or that of your clients.",
          "We do not show advertising and do not use advertising or analytics trackers.",
          "We do not take decisions about you by automated means alone.",
          "We do not ask for sensitive data, such as data about health, religion or political views. Please do not enter it, not even in the description of an invoice.",
        ],
      ],
    },
    {
      title: "4. Data from Google",
      body: [
        "When you sign in with Google we receive only your name, email address and profile picture. We cannot see your password, your mail, your contacts or your files. We use this data only to let you sign in and to show your account, and we do not pass it on for other purposes. Our use complies with the Google API Services User Data Policy, including its Limited Use requirements.",
        "You can withdraw this access at any time in the security settings of your Google account.",
      ],
    },
    {
      title: "5. Storage on your device",
      body: [
        "Shoco keeps in your browser what it needs to work: the tokens that keep you signed in, your choice of language and, in the tab where you edit a draft, the changes that are not saved yet. None of it is used to follow you. The tokens and the changes disappear when you sign out, and the changes also once they are saved or you close the tab. Your choice of language stays until you clear the data of the browser.",
      ],
    },
    {
      title: "6. Who receives the data",
      body: [
        "We use these service providers, who may only use the data to provide their service to us:",
        [
          "Convex, Inc.: database, files and server functions.",
          "Vercel Inc.: delivery of the web app.",
          "Google LLC: signing in.",
          "OpenAI, L.L.C.: turning a voice note into text and into the details of a receipt. It gets the recording, what is on that receipt and the names of your saved items, and only when you use a voice note. It gets the sound while you talk, even if you cancel the note afterwards.",
          "TypeSafe AI (Jev): showing which blanks of the receipt you are talking about while you record. It gets the text of what you say and what is on that receipt, but not the recording.",
        ],
        "The data also reaches others when you decide so: anyone with a public link that you create can see that document, and when you share through WhatsApp or email those services process your message under their own terms.",
        "Otherwise we only disclose data if the law obliges us to, or with the written consent of the person concerned.",
      ],
    },
    {
      title: "7. Data outside Aruba",
      body: [
        "Our providers store and process data outside Aruba, mainly in the United States, where the protection of personal data differs from that in Aruba. We choose providers that commit by contract to confidentiality and security, and we send them only what they need.",
      ],
    },
    {
      title: "8. How long we keep it",
      body: [
        "We keep your data for as long as you have an account. When you delete your account, your business, clients, invoices, payments and files are erased from the live database within a short time, and from the backups of our providers when those expire. We keep data longer only if the law requires it.",
        "One thing stays: how many credits you used, next to a code made from your Google account, without your name or email address. With it, whoever deletes an account and comes back finds the same credits.",
        "Aruban tax law asks businesses to keep their own records for ten years. That duty is yours, also after you close your account, so download your records first.",
      ],
    },
    {
      title: "9. Security",
      body: [
        "Connections are encrypted. Every request is checked on the server, so that a business can only reach its own data. Public links contain a long random code and can be switched off. Access to the systems is limited to those who need it, and they are bound to confidentiality.",
        "If a breach is likely to harm you, we will tell you without undue delay what happened and what you can do.",
      ],
    },
    {
      title: "10. Your rights",
      body: [
        "Under the ordinance you have the right to:",
        [
          "know whether we hold data about you and receive a complete written overview, with its origin, within one month (article 12);",
          "have data corrected, completed or removed if it is wrong, incomplete, not relevant or unlawfully recorded. We answer in writing within two months (article 13);",
          "know to whom your data was given in the year before your request, within one month (article 14);",
          "withdraw a consent you gave.",
        ],
        "In the app you can see, correct, download and delete your data yourself. For anything else, write to us. We must verify who you are before we answer.",
        "If we do not comply with your request, you can petition the Court of First Instance of Aruba within two months of our answer, or within two months of the end of the period if we did not answer (article 16).",
      ],
    },
    {
      title: "11. Children",
      body: ["Shoco is for businesses and is not intended for anyone under 18."],
    },
    {
      title: "12. Changes",
      body: [
        "We can update this policy. The date at the top shows the current version. We will tell you in the app about important changes before they apply.",
        "This policy exists in English, Spanish and Papiamento. The English version prevails if they differ, unless mandatory law says otherwise.",
      ],
    },
  ],
};
