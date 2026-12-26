import { OPERATOR } from "@shared/legal";
import type { LegalText } from "./types";

export const termsEn: LegalText = {
  title: "Terms and conditions",
  intro:
    "These terms are the agreement between you and the operator of Shoco. You accept them when you create your account. Please read them first, and save a copy.",
  sections: [
    {
      title: "1. Who we are",
      body: [
        `Shoco is offered by ${OPERATOR.name} (“we”, “us”).`,
        [
          `Address: ${OPERATOR.address}`,
          `Trade register: ${OPERATOR.tradeRegister}`,
          `Email: ${OPERATOR.email}`,
        ],
      ],
    },
    {
      title: "2. Who can use Shoco",
      body: [
        "Shoco is made for people who run a business or work for themselves. You must be at least 18 years old. If you act for a company, you confirm that you may represent it, and “you” also means that company.",
        "These general terms apply to every use of Shoco. Your own general terms do not apply between us.",
      ],
    },
    {
      title: "3. How the agreement is made",
      body: [
        "The agreement is made in three steps: you sign in with Google, you enter your business details, and you tick the box that says you accept these terms and press Continue. Until you press Continue you can check and correct everything you typed.",
        "We record which version you accepted and when. You can read, save and print the current version at any time on this page.",
      ],
    },
    {
      title: "4. What Shoco does",
      body: [
        "With Shoco you can prepare, number, store and share invoices and credit notes, record payments, and see an estimate of the turnover taxes (BBO, BAVP and BAZV) for each month.",
        "Shoco is a tool. It is important that you know what it does not do:",
        [
          "It does not give tax, accounting or legal advice. The checks and estimates help you, but they do not replace your own judgement or that of an adviser.",
          "It is not part of, approved by or connected to the tax authority of Aruba (Departamento di Impuesto, DIMP) or its BOi portal. It does not send anything to them.",
          "It does not file returns, pay taxes or collect money for you.",
        ],
      ],
    },
    {
      title: "5. Your responsibilities",
      body: [
        "You are the one who issues your invoices. You are responsible for:",
        [
          "the correctness of your business details, your clients’ details, the prices, the dates and the tax treatment;",
          "meeting your own obligations under Aruban law, including article 48 of the General Tax Ordinance (Algemene landsverordening belastingen) on invoices and administration;",
          "filing your returns and paying your taxes on time;",
          "keeping your records for ten years. Shoco lets you download all of them at any time. Do this regularly and before you close your account;",
          "keeping your Google account safe. Tell us at once if you think someone else has used your account.",
        ],
      ],
    },
    {
      title: "6. What is not allowed",
      body: [
        "You may not use Shoco to:",
        [
          "make false invoices, commit fraud, launder money or evade taxes;",
          "use the name, logo or details of a business you do not represent;",
          "send unsolicited advertising or misleading messages;",
          "store or share unlawful content, or content that infringes the rights of others;",
          "try to reach the data of others, disturb the service, or get around its limits or security.",
        ],
      ],
    },
    {
      title: "7. Your data and your documents",
      body: [
        "Everything you enter and every document you make remains yours. You only allow us to store, process and show it as far as needed to provide Shoco to you.",
        "When you create a public link, anyone who has that link can see that document. You decide whom you send it to, and you can switch the link off at any time.",
      ],
    },
    {
      title: "8. Personal data of your clients",
      body: [
        "For the personal data of your clients that you put in Shoco, you are the holder (houder) and we are the processor (bewerker) within the meaning of the Ordinance on the registration of personal data (Landsverordening persoonsregistratie, AB 2011 no. 37). We therefore:",
        [
          "use that data only to provide Shoco to you and on your instructions;",
          "take suitable technical and organisational measures against loss and against unauthorised access, change or disclosure;",
          "keep it confidential and ask the same of everyone who works for us;",
          "use the service providers named in our privacy policy, who may only use the data to provide their service to us;",
          "tell you without undue delay when we discover a breach that affects that data;",
          "help you to answer your clients’ requests to see, correct or remove their data;",
          "delete the data when you delete your account.",
        ],
        "You make sure that you may collect and use that data. Do not put sensitive data in Shoco, such as data about health, religion or political views. If your service touches on it, describe it in neutral words, for example with a reference of your own.",
      ],
    },
    {
      title: "9. Price",
      body: [
        "Shoco is free at the moment. If we introduce paid plans, we will tell you the price, what it includes and how to pay at least 30 days in advance. You will never pay without having expressly agreed to it first, and you can always download your records if you prefer to stop.",
      ],
    },
    {
      title: "10. Availability and changes to the service",
      body: [
        "We work to keep Shoco available and secure, but we cannot promise that it always works without interruption or errors. We may carry out maintenance and improve or change functions. If we remove a function that matters to your use, or stop the service, we will tell you at least 30 days in advance so that you can download your records.",
      ],
    },
    {
      title: "11. Intellectual property",
      body: [
        "The software, the design and the name Shoco belong to us or our licensors. You receive a personal, non-exclusive and non-transferable right to use Shoco for as long as this agreement lasts. The layouts of your own invoices may be used freely, also after the agreement ends.",
      ],
    },
    {
      title: "12. Liability",
      body: [
        "We are liable for direct damage that you suffer because we fail to meet our obligations, up to the amount you paid us in the twelve months before the damage arose, or Afl. 500 if that is higher.",
        "We are not liable for indirect damage such as lost profit, for tax assessments, fines or interest that result from data you entered or returns you filed or did not file, or for damage caused by circumstances beyond our control, such as failures of the internet, of electricity or of our suppliers.",
        "These limits do not apply to damage caused by our intent or deliberate recklessness, or where the law does not allow liability to be limited. If you are a consumer under the law, you keep all the rights that mandatory law gives you.",
      ],
    },
    {
      title: "13. Duration and ending",
      body: [
        "The agreement lasts until one of us ends it. You can end it at any time, without giving a reason, by deleting your account in Settings. Your data is then erased.",
        "We can end the agreement with 30 days’ notice by email. We can suspend or end your access at once if you seriously breach these terms, if the law requires it, or if it is needed to protect others or the service. Where the law allows it, we will tell you why and give you 30 days to receive a copy of your records.",
      ],
    },
    {
      title: "14. Changes to these terms",
      body: [
        "We can change these terms. We will tell you about important changes at least 30 days before they apply and ask you to accept the new version. If you do not agree, you can end the agreement and download your records before that date.",
      ],
    },
    {
      title: "15. Complaints, applicable law and disputes",
      body: [
        `If something is wrong, write to ${OPERATOR.email}. We will answer within 14 days and look for a solution with you.`,
        "The law of Aruba applies to this agreement. Disputes that we cannot solve together are submitted to the Court of First Instance of Aruba (Gerecht in eerste aanleg van Aruba). If you are a consumer, you have at least one month after we invoke this clause to choose the court that is competent under the law.",
      ],
    },
    {
      title: "16. Other provisions",
      body: [
        "If a provision turns out to be invalid, the others remain in force and we will replace it with a valid one that is as close as possible to its purpose. We may transfer this agreement together with the service to another party, who must then respect it; you may end the agreement if that happens.",
        "These terms exist in English, Spanish and Papiamento. The English version prevails if they differ, unless mandatory law says otherwise.",
      ],
    },
  ],
};
