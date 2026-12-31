/** What a person reads before connecting an AI assistant to real records, in the ERP's three languages. */
const TEXTS = {
  en: {
    title: "Connect an AI assistant",
    client: "Assistant",
    lines: [
      "This assistant asks to look up your real company records.",
      "It cannot create, change, approve, export or delete anything, and it sees only what your ERP permissions allow.",
      "What it reads is sent to that AI service.",
    ],
    approve: "Authorize",
    deny: "Deny",
  },
  ar: {
    title: "ربط مساعد ذكاء اصطناعي",
    client: "المساعد",
    lines: [
      "يطلب هذا المساعد الاطلاع على سجلات شركتك الحقيقية.",
      "لا يمكنه إنشاء أي شيء أو تغييره أو اعتماده أو تصديره أو حذفه، ولا يرى إلا ما تسمح به صلاحياتك في النظام.",
      "ما يقرؤه يُرسل إلى خدمة الذكاء الاصطناعي هذه.",
    ],
    approve: "السماح",
    deny: "رفض",
  },
  fr: {
    title: "Connecter un assistant IA",
    client: "Assistant",
    lines: [
      "Cet assistant demande à consulter les données réelles de votre société.",
      "Il ne peut rien créer, modifier, approuver, exporter ni supprimer, et ne voit que ce que vos droits dans l’ERP permettent.",
      "Ce qu’il lit est envoyé à ce service d’IA.",
    ],
    approve: "Autoriser",
    deny: "Refuser",
  },
};

/** The first language the browser asks for that the ERP has; English otherwise. */
function pageLanguage(acceptLanguage) {
  const asked = String(acceptLanguage ?? "").toLowerCase().split(",").map((part) => part.trim().slice(0, 2));
  return asked.find((code) => Object.hasOwn(TEXTS, code)) ?? "en";
}

/** `fields` are the two hidden form values. Every value from the request goes through `esc`. */
function liveConsentPage({ clientId, fields, acceptLanguage, esc }) {
  const language = pageLanguage(acceptLanguage), t = TEXTS[language];
  const hidden = Object.entries(fields).map(([name, value]) => `<input type="hidden" name="${name}" value="${esc(value)}">`).join("");
  return `<!doctype html><html lang="${language}" dir="${language === "ar" ? "rtl" : "ltr"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>HMD SYSTEM</title>`
    + `<h1>HMD SYSTEM</h1><h2>${t.title}</h2><p>${t.client}: <strong>${esc(clientId)}</strong></p>${t.lines.map((line) => `<p>${line}</p>`).join("")}`
    + `<form method="post" action="/oauth/authorize">${hidden}<button name="decision" value="approve">${t.approve}</button> <button name="decision" value="deny">${t.deny}</button></form></html>`;
}

export { liveConsentPage, pageLanguage };
