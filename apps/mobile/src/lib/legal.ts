// The Privacy Policy, Terms and data-deletion pages, as plain data so the same text shows in
// the app and on the web (Google Play links to the web pages). Keep this in step with what
// the app really does: if you add analytics, a crash reporter or a new AI provider, add it
// under "Who processes your data" and bump LEGAL_UPDATED.
//
// This is a plain-English starting point, not legal advice. Have it reviewed before launch.
import { APP_NAME, TAGLINE } from "./brand";

/** Where students send privacy questions and deletion requests. Must be an inbox you read. */
export const SUPPORT_EMAIL = "support@ninebands.app";
export const LEGAL_UPDATED = "13 December 2026";
/** Days before speaking recordings and unsaved guest accounts are deleted automatically. */
export const RETENTION_DAYS = 30;

export type LegalBlock = string | { bullets: string[] };
export type LegalSection = { heading: string; body: LegalBlock[] };
export type LegalDoc = { title: string; intro: string; sections: LegalSection[] };

const NOT_AFFILIATED = `${APP_NAME} offers ${TAGLINE}. It is not affiliated with, endorsed by or connected to IELTS, the British Council, IDP or Cambridge University Press & Assessment.`;

export const PRIVACY: LegalDoc = {
  title: "Privacy Policy",
  intro: `This policy explains what ${APP_NAME} collects, why, who helps us process it, how long we keep it and how you can delete it. We don't sell your data and we don't show ads.`,
  sections: [
    {
      heading: "What we collect",
      body: [
        {
          bullets: [
            "Account details: your email address, your name if you give it, and your Google profile name and email if you sign in with Google. Guests have no email until they save their progress.",
            "Study goals: why you are taking IELTS, test type, target band and any minimum band you need in each skill, exam date, daily study time, your last IELTS scores if you enter them, and how confident you feel in each skill.",
            "Practice data: your answers, scores, band estimates, weak areas, streak and daily plan.",
            "Writing: the essays you submit for feedback.",
            "Speaking: the voice recordings you make in Speaking practice, and the transcript and feedback made from them. We only use the microphone while you are recording an answer.",
            "Plan details: your free or Pro plan, credits and reviews and, if you pay, a purchase reference from Google Play or the access key you redeemed. We never see your card or wallet details.",
            "Examiner Reviews you ask for: the bands, summary and notes a human marker writes about your answer.",
            "A simple record of when you open the upgrade page and why (for example, from a Writing report), so we can see which parts of the app people find worth paying for. It contains no text you wrote.",
          ],
        },
        "We don't collect your location, contacts or advertising ID, and we don't track you across other apps.",
      ],
    },
    {
      heading: "How we use it",
      body: [
        {
          bullets: [
            "To run the app: sign you in, save your progress and build your daily plan.",
            "To mark your practice and give feedback on your Writing and Speaking.",
            "To send sign-in and verification codes by email.",
            "To show daily study reminders, if you turn them on. These are scheduled on your phone.",
            "To prevent abuse, such as the misuse of free credits.",
            "To check that our AI marking is accurate: when you ask for an Examiner Review, we compare the AI's marks with the human marker's marks.",
            "To understand, in total numbers, how many people reach each step of the app (for example, finishing the band check), so we can improve it.",
          ],
        },
        "We don't use your essays or recordings for marketing, and we don't sell or rent any personal data.",
      ],
    },
    {
      heading: "Who processes your data",
      body: [
        "We use a small number of service providers. Each one only gets what it needs to do its job:",
        {
          bullets: [
            "Supabase: our database, sign-in and file storage. All of your data is stored here.",
            "Google (Gemini API) and OpenAI (API): read your essays, and turn your speaking recordings into text and mark them, to produce scores and feedback. We use their paid API services, which don't use this data to train their models.",
            "Human markers: if you ask for an Examiner Review, a marker we work with reads that essay or listens to those recordings and their transcript. Markers don't see your name or email.",
            "Google (Sign-In and Play): if you sign in with Google or buy Pro through Google Play.",
            "RevenueCat: confirms Google Play purchases so your Pro plan works.",
            "Our email provider: delivers sign-in codes to your inbox.",
            "Sentry: if the app crashes, receives a crash report (what went wrong, the app version and your device model) so we can fix it. Crash reports never include your essays, recordings, transcripts, name or email.",
          ],
        },
        "Some of these providers process data outside your country, including in the United States and the European Union.",
      ],
    },
    {
      heading: "How long we keep it",
      body: [
        {
          bullets: [
            `Speaking recordings are deleted automatically ${RETENTION_DAYS} days after you make them. Your scores and written feedback stay.`,
            `Guest accounts that never save their progress are deleted automatically after ${RETENTION_DAYS} days.`,
            "Everything else is kept until you delete your account.",
            "Examiner Reviews, and the AI marks saved beside them, are kept until you delete your account.",
            "If you save tests or lessons for offline use, the copies stay on your phone until you remove them in the app or uninstall it.",
            "Google Play keeps its own purchase records under Google's policies.",
          ],
        },
      ],
    },
    {
      heading: "Deleting your data",
      body: [
        "In the app, go to Profile → Delete account (or Delete my data as a guest). This deletes your account, all of your progress, your essays and your recordings straight away. It can't be undone.",
        `If you can't use the app, email ${SUPPORT_EMAIL} from the address on your account and we'll delete it within 30 days. You can also email us to get a copy of your data or to correct it.`,
      ],
    },
    {
      heading: "Security",
      body: [
        "Data travels over encrypted connections (HTTPS). Each account can only read its own data, and scores and credits can only be changed by our servers. No system is perfectly secure, so please use a strong password.",
      ],
    },
    {
      heading: "Children",
      body: [
        `${APP_NAME} is meant for people aged 13 and over who are preparing for an English test. If you're under the age of digital consent where you live, use it with a parent's or guardian's permission. If you think a child has given us data without permission, email us and we'll delete it.`,
      ],
    },
    {
      heading: "Changes",
      body: ["If we change this policy we'll update the date at the top. If a change matters, we'll also tell you in the app."],
    },
    {
      heading: "Contact",
      body: [`Questions or requests: ${SUPPORT_EMAIL}`, NOT_AFFILIATED],
    },
  ],
};

export const TERMS: LegalDoc = {
  title: "Terms of Use",
  intro: `These terms apply when you use ${APP_NAME}. By using the app you agree to them. If you don't agree, please don't use the app.`,
  sections: [
    {
      heading: "What the app is",
      body: [
        NOT_AFFILIATED,
        "All of the questions, passages and recordings are our own original practice material, not real exam papers.",
      ],
    },
    {
      heading: "Scores are estimates",
      body: [
        "Band scores, AI feedback and readiness figures are practice estimates to help you study. They aren't official results and they don't promise any score in a real exam. AI feedback can be wrong, so use it as guidance.",
      ],
    },
    {
      heading: "Your account",
      body: [
        {
          bullets: [
            "Keep your login details private. You're responsible for activity on your account.",
            "Guest progress is saved only on our servers under a temporary account. If you log out or uninstall before saving it, it's lost.",
            "One person per account. Don't share accounts or create extra accounts to get more free credits.",
          ],
        },
      ],
    },
    {
      heading: "Fair use",
      body: [
        {
          bullets: [
            "Submit your own work. Don't upload anything illegal, hateful, or anything you don't have the right to share.",
            "Don't copy, resell or scrape our content, or try to get around marking, credits or payments.",
            "Don't attack, overload or reverse-engineer the service.",
          ],
        },
        "We may suspend accounts that break these rules.",
      ],
    },
    {
      heading: "Pro plans and payments",
      body: [
        "Pro bought through Google Play is billed by Google and renews until you cancel it in the Play Store. Deleting your account doesn't cancel a Play subscription. Refunds follow Google Play's refund policy. Access keys are valid for the period shown when you buy them. An Examiner Review is a one-off purchase: a human marker returns your marks within 48 hours, and until a marker starts on it you can cancel and keep the review for another answer. Unused credits, reviews and Pro time have no cash value.",
      ],
    },
    {
      heading: "Your content",
      body: [
        "Your essays and recordings stay yours. You let us store and process them only to mark them, give you feedback and run the app, as described in the Privacy Policy.",
      ],
    },
    {
      heading: "The service",
      body: [
        "We work to keep the app available and accurate, but it's provided \"as is\". We may change, pause or end features. As far as the law allows, we aren't liable for indirect losses, such as an exam result or a missed deadline. Nothing in these terms limits rights you have under the consumer laws of your country.",
      ],
    },
    {
      heading: "Ending",
      body: [
        "You can stop at any time and delete your account in Profile. We may close accounts that misuse the service.",
      ],
    },
    {
      heading: "Changes and contact",
      body: [
        "If we change these terms we'll update the date at the top. If you keep using the app after a change, the new terms apply.",
        `Questions: ${SUPPORT_EMAIL}`,
      ],
    },
  ],
};

/** The public deletion page Google Play asks for ("Delete account URL" in Data safety). */
export const DELETE_DATA: LegalDoc = {
  title: "Delete your data",
  intro: `How to delete your ${APP_NAME} account and all of the data that goes with it.`,
  sections: [
    {
      heading: "In the app (fastest)",
      body: [
        {
          bullets: [
            "Open the app and go to Profile.",
            "Tap Delete account (Delete my data if you're a guest).",
            "Type DELETE and confirm. Everything is deleted straight away.",
          ],
        },
      ],
    },
    {
      heading: "Without the app",
      body: [
        `Email ${SUPPORT_EMAIL} from the email address on your account with the subject "Delete my account". We'll confirm it's you and delete everything within 30 days.`,
      ],
    },
    {
      heading: "What is deleted",
      body: [
        {
          bullets: [
            "Your account, email address, name and sign-in details",
            "Your goals, settings, scores, band estimates, progress history, daily plan, streak and weak areas",
            "Your essays, speaking recordings, transcripts and feedback",
            "Your credits and any remaining Pro time",
          ],
        },
      ],
    },
    {
      heading: "What is kept",
      body: [
        "Nothing that identifies you stays in our app database. Google Play keeps its own record of any purchase, as its policy requires. A Play subscription must be cancelled separately in the Play Store.",
      ],
    },
  ],
};
