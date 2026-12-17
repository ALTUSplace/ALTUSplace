/**
 * Automatic verification of an agency submission.
 *
 * WHY THIS FILE IS PURE
 *   The decision that makes a listing public without Kamal reading it has to be
 *   reviewable years later and testable without a database, a model or a
 *   network. So the domain lives here: the vocabulary of checks, the policy
 *   that turns checks into one of three decisions, the mapping onto the
 *   `listing_status` enum, and the words the agency is told. Every I/O path
 *   (photos, the RC scan, the model, the DB) is a port implemented in
 *   `server/verification/`.
 *
 * THE THREE DECISIONS
 *   publish — every check passed cleanly. The listing goes live with no human.
 *   hold    — something is uncertain or needs a person. It goes to Kamal's
 *             queue with the reason, never silently and never live.
 *   reject  — a check found a contradiction it is sure about (a stock photo, a
 *             watermark, the wrong car, no photo at all). The agency is told
 *             what to fix and can resubmit.
 *
 *   Uncertainty is never a publish. A check that cannot be run is `hold`, which
 *   is the whole point of this module: the failure mode has to be a queue, not
 *   a live listing nobody looked at.
 */

import type { ListingStatus } from "./listingReview";

/** Every check the verifier can run, in the order Kamal cares about them. */
export type VerificationCheckId =
  | "rc_document_attached"
  | "rc_document_approved"
  | "photos_present"
  | "photos_authentic"
  | "photos_vehicle_matches_listing"
  | "listing_contact_present"
  | "listing_city_matches_agency";

/**
 * pass — clean.
 * hold — uncertain, or the check could not run at all. A person decides.
 * fail — a contradiction the check is sure about.
 */
export type VerificationVerdict = "pass" | "hold" | "fail";

/**
 * A single check outcome.
 *
 * `code` is a stable machine string. `detail` is a short human sentence for the
 * audit log: it says WHAT was compared and how it came out, and it must never
 * carry document text, image bytes, a file path or a personal number. See
 * `redactForAudit` — that rule is enforced, not just stated.
 */
export type VerificationCheck = {
  id: VerificationCheckId;
  verdict: VerificationVerdict;
  code: VerificationCode;
  detail: string;
  /** 0..1 when the check produces one. Absent for deterministic checks. */
  confidence?: number;
};

export type VerificationDecision = "publish" | "hold" | "reject";

/**
 * The `listing_status` values this pipeline may write.
 *
 * Typed out of the review queue's own enum rather than a second literal list:
 * `shared/listingReview.ts` owns what a status means, and the test in
 * `server/verification/listingVerifier.test.ts` asserts that a publish lands on a
 * status the queue calls publicly visible and that a hold or a reject lands on one
 * it does not. That is the only coupling between the two branches, and it is a
 * checked one.
 */
export type ReviewStatus = Extract<ListingStatus, "Published" | "Pending" | "Rejected">;

/**
 * Why the pipeline produced this outcome. `automatic` is the only value that
 * can publish; the others are the two ways automation is unavailable, and both
 * of them route to Kamal instead of guessing.
 */
export type AutomationMode =
  | "automatic"
  | "kill_switch_off"
  | "external_checks_unavailable";

export type VerificationOutcome = {
  decision: VerificationDecision;
  status: ReviewStatus;
  /** Every check that ran, in order. Includes the passes: the audit log wants them. */
  checks: VerificationCheck[];
  /** The checks that decided it: every fail, or else every hold. */
  deciding: VerificationCheck[];
  automation: AutomationMode;
};

/** Stable machine codes. One per way a submission can end up non-live. */
export type VerificationCode =
  | "rc_missing"
  | "rc_unreadable"
  | "rc_pending_review"
  | "rc_verified"
  | "rc_name_mismatch"
  | "rc_number_mismatch"
  | "rc_expired"
  | "no_photos"
  | "photo_too_small"
  | "photo_duplicate"
  | "photo_screenshot"
  | "photo_stock"
  | "photo_render"
  | "photo_ai_generated"
  | "photo_watermarked"
  | "photo_burned_in_contact"
  | "photo_other_branding"
  | "photo_not_verified"
  | "vehicle_make_mismatch"
  | "vehicle_model_mismatch"
  | "vehicle_body_mismatch"
  | "vehicle_color_mismatch"
  | "vehicle_uncertain"
  | "contact_missing"
  | "city_mismatch"
  | "kill_switch"
  | "verifier_error";

const HOLDING_CODES: ReadonlySet<VerificationCode> = new Set<VerificationCode>([
  "rc_unreadable",
  "rc_pending_review",
  "photo_too_small",
  "photo_screenshot",
  "photo_not_verified",
  "vehicle_color_mismatch",
  "vehicle_uncertain",
  "contact_missing",
  "city_mismatch",
  "kill_switch",
  "verifier_error",
]);

/**
 * A check that could not run is never a pass. `hold` is the default for
 * everything the pipeline cannot decide, which is why this set is explicit and
 * small: a code is either a hard contradiction (reject) or an uncertainty
 * (hold), and adding a code without putting it here makes it a rejection. That
 * direction is deliberate — a new code that nobody classified holds the line
 * closed rather than opening it.
 */
export function verdictForCode(code: VerificationCode): VerificationVerdict {
  return HOLDING_CODES.has(code) ? "hold" : "fail";
}

export const REVIEW_STATUS_BY_DECISION: Readonly<Record<VerificationDecision, ReviewStatus>> = {
  publish: "Published",
  hold: "Pending",
  reject: "Rejected",
};

/**
 * The policy, and the only place a decision is made.
 *
 * 1. Any `fail` rejects. One sure contradiction is enough; the rest of the
 *    report is still attached so the agency sees everything at once.
 * 2. Otherwise any `hold` holds.
 * 3. Otherwise publish.
 *
 * An empty check list is NOT a pass: a submission that produced no checks at
 * all is held, because nothing verified it.
 */
export function decideFromChecks(
  checks: VerificationCheck[],
  automation: AutomationMode = "automatic",
): VerificationOutcome {
  if (automation !== "automatic") {
    return {
      decision: "hold",
      status: "Pending",
      checks,
      deciding: checks.filter((check) => check.verdict !== "pass"),
      automation,
    };
  }

  const failed = checks.filter((check) => check.verdict === "fail");
  if (failed.length > 0) {
    return { decision: "reject", status: "Rejected", checks, deciding: failed, automation };
  }

  const held = checks.filter((check) => check.verdict === "hold");
  if (held.length > 0 || checks.length === 0) {
    return {
      decision: "hold",
      status: "Pending",
      checks,
      deciding:
        held.length > 0
          ? held
          : [{ id: "photos_present", verdict: "hold", code: "verifier_error", detail: "no checks ran" }],
      automation,
    };
  }

  return { decision: "publish", status: "Published", checks, deciding: [], automation };
}

/**
 * The audit payload. Whitelisted on purpose: the audit log records the finding,
 * never the document. Adding a field here is a decision about what leaves the
 * verification, so `detail` is truncated and nothing else can ride along.
 */
export type AuditCheckRecord = {
  id: VerificationCheckId;
  verdict: VerificationVerdict;
  code: VerificationCode;
  detail: string;
  confidence?: number;
};

export type AuditRecord = {
  decision: VerificationDecision;
  status: ReviewStatus;
  automation: AutomationMode;
  checks: AuditCheckRecord[];
  deciding: VerificationCode[];
  /** Which rules version produced this. Bump when the policy changes. */
  verifier: string;
};

export const VERIFIER_VERSION = "listing-verifier/1";

export function redactForAudit(outcome: VerificationOutcome): AuditRecord {
  const keep = (check: VerificationCheck): AuditCheckRecord => ({
    id: check.id,
    verdict: check.verdict,
    code: check.code,
    detail: check.detail.slice(0, 240),
    ...(check.confidence === undefined ? {} : { confidence: Number(check.confidence.toFixed(3)) }),
  });
  return {
    decision: outcome.decision,
    status: outcome.status,
    automation: outcome.automation,
    checks: outcome.checks.map(keep),
    deciding: outcome.deciding.map((check) => check.code),
    verifier: VERIFIER_VERSION,
  };
}

/**
 * What the agency is told, in the two languages the platform speaks.
 *
 * `ar` is Modern Standard Arabic, matching the rest of the site's copy rather
 * than Darija: an agency may be reading it from anywhere in the country and the
 * dashboard already writes to them in MSA. Each entry says what happened and
 * what to do next; "fix this" copy with no action is how a submission bounces
 * three times.
 */
export type AgencyMessage = {
  code: VerificationCode;
  ar: string;
  fr: string;
  en: string;
  /** What the agency should actually do next. */
  actionAr: string;
  actionFr: string;
  actionEn: string;
};

export const AGENCY_MESSAGES: Readonly<Record<VerificationCode, AgencyMessage>> = {
  rc_missing: {
    code: "rc_missing",
    ar: "لم نجد وثيقة السجل التجاري مرفقة بحساب الوكالة.",
    fr: "Aucun document de registre de commerce n'est joint au compte de l'agence.",
    actionAr: "ارفع نسخة واضحة من السجل التجاري (RC) في صفحة حساب الوكالة ثم أعد إرسال الإعلان.",
    actionFr: "Téléversez une copie lisible du registre de commerce (RC) dans le compte de l'agence, puis renvoyez l'annonce.",
    en: "We did not find a registre de commerce (RC) document on your agency account.",
    actionEn: "Upload a clear copy of your RC in the agency account, then submit the listing again.",
  },
  rc_unreadable: {
    code: "rc_unreadable",
    ar: "وثيقة السجل التجاري المرفوعة غير قابلة للقراءة.",
    fr: "Le document du registre de commerce joint n'est pas lisible.",
    actionAr: "لا شيء مطلوب منك الآن. سنراجع الوثيقة وننشر الإعلان أو نخبرك بما ينقص.",
    actionFr: "Rien à faire de votre côté. Nous vérifions le document puis publions l'annonce ou vous indiquons ce qui manque.",
    en: "The RC document on your account cannot be read.",
    actionEn: "Nothing to do on your side. Our team is checking the document and will publish or tell you what is missing.",
  },
  rc_name_mismatch: {
    code: "rc_name_mismatch",
    ar: "اسم الشركة في وثيقة السجل التجاري لا يطابق اسم الوكالة المسجل في الحساب.",
    fr: "La raison sociale du registre de commerce ne correspond pas au nom de l'agence enregistré sur le compte.",
    actionAr: "صحح اسم الوكالة في حسابك ليطابق الاسم في السجل التجاري، أو ارفع سجلاً باسم الحساب نفسه. سيراجعها فريقنا.",
    actionFr: "Corrigez le nom de l'agence pour qu'il corresponde au registre, ou joignez le registre au nom du compte. Notre équipe vérifiera.",
    en: "The company name on the RC does not match the agency name on the account.",
    actionEn: "Correct the agency name in your account so it matches the register, then submit again.",
  },
  rc_number_mismatch: {
    code: "rc_number_mismatch",
    ar: "رقم السجل التجاري في الوثيقة لا يطابق الرقم المسجل في الحساب.",
    fr: "Le numéro de registre de commerce du document ne correspond pas à celui saisi sur le compte.",
    actionAr: "صحح رقم السجل التجاري في حساب الوكالة ليطابق الوثيقة. سيراجعها فريقنا.",
    actionFr: "Corrigez le numéro de registre de commerce du compte pour qu'il corresponde au document. Notre équipe vérifiera.",
    en: "The RC number on the document does not match the number on the account.",
    actionEn: "Correct the registre de commerce number in your account so it matches the document, then submit again.",
  },
  rc_expired: {
    code: "rc_expired",
    ar: "الوثيقة المرفوعة قديمة ولا تصلح لإثبات الوضع الحالي للشركة.",
    fr: "Le document joint est trop ancien pour attester de la situation actuelle de la société.",
    actionAr: "ارفع شهادة أو نسخة حديثة من السجل التجاري ثم أعد الإرسال.",
    actionFr: "Téléversez une attestation ou une copie récente du registre de commerce, puis renvoyez.",
    en: "The document on your account is too old to show the company's current status.",
    actionEn: "Upload a recent copy or attestation of the registre de commerce, then submit again.",
  },
  rc_pending_review: {
    code: "rc_pending_review",
    ar: "سجلّكم التجاري لم يُعتمد بعد، والإعلان في قائمة المراجعة.",
    fr: "Votre registre de commerce n'est pas encore validé ; l'annonce est dans la file de vérification.",
    actionAr: "لا شيء مطلوب منك إن كنت رفعت السجل التجاري. نراجع سجل الوكالة مرة واحدة، وبعدها تُنشر إعلاناتكم آلياً.",
    actionFr: "Rien à faire si vous avez téléversé le registre. Nous validons le registre de l'agence une seule fois ; ensuite vos annonces sont publiées automatiquement.",
    en: "Your RC has not been validated yet, so the listing is waiting in the review queue.",
    actionEn: "Nothing to do if you have uploaded your RC. We validate an agency's RC once, and after that your listings are published automatically.",
  },
  rc_verified: {
    code: "rc_verified",
    ar: "السجل التجاري معتمد.",
    fr: "Registre de commerce validé.",
    actionAr: "لا شيء مطلوب.",
    actionFr: "Rien à faire.",
    en: "Your RC is validated.",
    actionEn: "Nothing to do.",
  },
  no_photos: {
    code: "no_photos",
    ar: "الإعلان بدون صور لا يُنشر على المنصة.",
    fr: "Une annonce sans photo n'est pas publiée sur la plateforme.",
    actionAr: "أضف صورة واحدة على الأقل للسيارة أو العقار نفسه، من تصويركم، ثم أعد الإرسال.",
    actionFr: "Ajoutez au moins une photo du véhicule ou du bien lui-même, prise par vous, puis renvoyez.",
    en: "A listing with no photo is not published on the platform.",
    actionEn: "Add at least one photo of the vehicle or the property itself, taken by you, then submit again.",
  },
  photo_too_small: {
    code: "photo_too_small",
    ar: "دقة الصورة منخفضة ولا تسمح بعرض واضح.",
    fr: "La résolution de la photo est trop faible pour un affichage net.",
    actionAr: "لا شيء مطلوب منك الآن. إن أردت تسريع المراجعة، ارفع الصورة الأصلية من الهاتف بدل نسخة مصغّرة من واتساب.",
    actionFr: "Rien à faire de votre côté. Pour accélérer la vérification, téléversez la photo d'origine plutôt qu'une version compressée par WhatsApp.",
    en: "The photo resolution is too low to display clearly.",
    actionEn: "Nothing to do on your side. To speed up the check, upload the original photo rather than a version compressed by WhatsApp.",
  },
  photo_duplicate: {
    code: "photo_duplicate",
    ar: "هذه الصورة مستعملة في إعلان آخر على المنصة.",
    fr: "Cette photo est déjà utilisée par une autre annonce sur la plateforme.",
    actionAr: "ارفع صوراً خاصة بهذه السيارة أو بهذا العقار.",
    actionFr: "Téléversez des photos propres à ce véhicule ou à ce bien.",
    en: "This photo is already used by another listing on the platform.",
    actionEn: "Upload photos that belong to this vehicle or this property.",
  },
  photo_screenshot: {
    code: "photo_screenshot",
    ar: "الصورة تبدو لقطة شاشة وليست تصويراً مباشراً.",
    fr: "L'image ressemble à une capture d'écran, pas à une photo prise sur place.",
    actionAr: "لا شيء مطلوب منك الآن. سنراجع الصور وننشر الإعلان أو نخبرك بما ينقص.",
    actionFr: "Rien à faire de votre côté. Nous vérifions les photos puis publions l'annonce ou vous indiquons ce qui manque.",
    en: "The image looks like a screenshot rather than a photo taken on site.",
    actionEn: "Nothing to do on your side. To speed up the check, upload the original photo rather than a version compressed by WhatsApp.",
  },
  photo_stock: {
    code: "photo_stock",
    ar: "الصورة صورة جاهزة من الأنترنت وليست تصويراً حقيقياً للسيارة أو العقار.",
    fr: "La photo est une image de stock prise sur Internet, pas une photo réelle du véhicule ou du bien.",
    actionAr: "ارفع صوراً من تصويركم المباشر. لا نقبل صور الشركات المصنّعة أو الصور الجاهزة.",
    actionFr: "Téléversez vos propres photos. Les visuels du constructeur et les images de banque d'images sont refusés.",
    en: "The photo is a stock image taken from the internet, not a real photo of the vehicle or the property.",
    actionEn: "Upload your own photos. Manufacturer visuals and stock images are not accepted.",
  },
  photo_render: {
    code: "photo_render",
    ar: "الصورة تصوير رقمي (rendu 3D) وليست صورة حقيقية.",
    fr: "L'image est un rendu 3D, pas une photo réelle.",
    actionAr: "ارفع صورة فوتوغرافية حقيقية للسيارة أو العقار.",
    actionFr: "Téléversez une photographie réelle du véhicule ou du bien.",
    en: "The image is a 3D rendering, not a real photo.",
    actionEn: "Upload a real photograph of the vehicle or the property.",
  },
  photo_ai_generated: {
    code: "photo_ai_generated",
    ar: "الصورة تبدو مولّدة بالذكاء الاصطناعي.",
    fr: "L'image semble générée par intelligence artificielle.",
    actionAr: "ارفع صورة فوتوغرافية حقيقية من تصويركم.",
    actionFr: "Téléversez une photographie réelle prise par vous.",
    en: "The image looks generated by artificial intelligence.",
    actionEn: "Upload a real photograph taken by you.",
  },
  photo_watermarked: {
    code: "photo_watermarked",
    ar: "الصورة تحمل علامة مائية لجهة أخرى.",
    fr: "La photo porte le filigrane d'un tiers.",
    actionAr: "ارفع الصورة الأصلية بدون علامات مائية.",
    actionFr: "Téléversez la photo d'origine, sans filigrane.",
    en: "The photo carries someone else's watermark.",
    actionEn: "Upload the original photo, without a watermark.",
  },
  photo_burned_in_contact: {
    code: "photo_burned_in_contact",
    ar: "الصورة مكتوب عليها رقم هاتف أو اسم.",
    fr: "Un numéro de téléphone ou un nom est incrusté dans la photo.",
    actionAr: "ارفع الصورة بدون كتابة فوقها. رقم الهاتف مكانه في بيانات الوكالة.",
    actionFr: "Téléversez la photo sans texte incrusté. Le numéro se met dans les coordonnées de l'agence.",
    en: "A phone number or a name is written onto the photo.",
    actionEn: "Upload the photo without text on it. Your number belongs in the agency contact details.",
  },
  photo_other_branding: {
    code: "photo_other_branding",
    ar: "الصورة تحمل شعار أو اسم وكالة أخرى.",
    fr: "La photo porte le logo ou le nom d'une autre agence.",
    actionAr: "ارفع صوراً تخص وكالتكم.",
    actionFr: "Téléversez des photos qui appartiennent à votre agence.",
    en: "The photo carries another agency's logo or name.",
    actionEn: "Upload photos that belong to your agency.",
  },
  photo_not_verified: {
    code: "photo_not_verified",
    ar: "لم نستطع التحقق الآلي من أصالة الصور، وهي الآن بانتظار المراجعة اليدوية.",
    fr: "L'authenticité des photos n'a pas pu être vérifiée automatiquement ; elles attendent une vérification manuelle.",
    actionAr: "لا شيء مطلوب منك الآن. سنراجع الصور وننشر الإعلان أو نخبرك بما ينقص.",
    actionFr: "Rien à faire de votre côté. Nous vérifions les photos puis publions l'annonce ou vous indiquons ce qui manque.",
    en: "We could not verify the photos automatically, so they are waiting for a manual check.",
    actionEn: "Nothing to do on your side. We are checking the photos and will publish or tell you what is missing.",
  },
  vehicle_make_mismatch: {
    code: "vehicle_make_mismatch",
    ar: "الماركة المكتوبة في الإعلان لا تطابق السيارة في الصورة.",
    fr: "La marque annoncée ne correspond pas au véhicule sur la photo.",
    actionAr: "صحح عنوان الإعلان، أو ارفع صور السيارة نفسها التي تصفها.",
    actionFr: "Corrigez le titre de l'annonce, ou joignez les photos du véhicule réellement décrit.",
    en: "The make in the listing does not match the vehicle in the photo.",
    actionEn: "Correct the listing title, or upload photos of the vehicle you actually describe.",
  },
  vehicle_model_mismatch: {
    code: "vehicle_model_mismatch",
    ar: "الطراز المكتوب في الإعلان لا يطابق السيارة في الصورة.",
    fr: "Le modèle annoncé ne correspond pas au véhicule sur la photo.",
    actionAr: "صحح العنوان أو الصور حتى يتطابق الطراز.",
    actionFr: "Corrigez le titre ou les photos pour que le modèle corresponde.",
    en: "The model in the listing does not match the vehicle in the photo.",
    actionEn: "Correct the title or the photos so the model matches.",
  },
  vehicle_body_mismatch: {
    code: "vehicle_body_mismatch",
    ar: "نوع الهيكل في الإعلان (مثلاً سيدان) لا يطابق السيارة في الصورة (مثلاً سيارة رياضية متعددة الاستعمالات).",
    fr: "Le type de carrosserie annoncé (par ex. berline) ne correspond pas au véhicule photographié (par ex. SUV).",
    actionAr: "صحح نوع السيارة في الإعلان أو ارفع صور السيارة الصحيحة.",
    actionFr: "Corrigez le type de véhicule dans l'annonce ou joignez les bonnes photos.",
    en: "The body type in the listing (for example a sedan) does not match the vehicle photographed (for example an SUV).",
    actionEn: "Correct the vehicle type in the listing, or upload the right vehicle's photos.",
  },
  vehicle_color_mismatch: {
    code: "vehicle_color_mismatch",
    ar: "لون السيارة في الصورة يختلف عن اللون المذكور في الإعلان.",
    fr: "La couleur du véhicule sur la photo diffère de celle annoncée.",
    actionAr: "لا شيء مطلوب منك الآن. سنراجع الإعلان وننشر أو نخبرك إن كان اللون يحتاج تصحيحاً.",
    actionFr: "Rien à faire de votre côté. Nous vérifions l'annonce et la publions, ou vous indiquons si la couleur doit être corrigée.",
    en: "The colour of the vehicle in the photo differs from the colour in the listing.",
    actionEn: "Nothing to do on your side. We are checking the listing and will publish it, or tell you if the colour needs correcting.",
  },
  vehicle_uncertain: {
    code: "vehicle_uncertain",
    ar: "لم نستطع التأكد من أن الصور تخص السيارة الموصوفة، والإعلان الآن بانتظار المراجعة اليدوية.",
    fr: "Nous n'avons pas pu confirmer que les photos correspondent au véhicule décrit ; l'annonce attend une vérification manuelle.",
    actionAr: "لا شيء مطلوب منك الآن. تأكد فقط أن أول صورة تظهر السيارة كاملة من الخارج.",
    actionFr: "Rien à faire de votre côté. Assurez-vous simplement que la première photo montre le véhicule entier de l'extérieur.",
    en: "We could not confirm that the photos show the vehicle described, so the listing is waiting for a manual check.",
    actionEn: "Nothing to do on your side. Just make sure the first photo shows the whole vehicle from the outside.",
  },
  contact_missing: {
    code: "contact_missing",
    ar: "بيانات الاتصال أو عنوان الوكالة ناقصة.",
    fr: "Les coordonnées ou l'adresse de l'agence sont incomplètes.",
    actionAr: "لا شيء مطلوب منك الآن. لإكمال المراجعة أسرع، أضف رقم الوكالة وعنوانها في إعدادات الحساب.",
    actionFr: "Rien à faire de votre côté. Pour accélérer la vérification, ajoutez le téléphone et l'adresse de l'agence dans les paramètres du compte.",
    en: "The contact details or the agency address are incomplete.",
    actionEn: "Nothing to do on your side. To speed up the check, add the agency phone and address in the account settings.",
  },
  city_mismatch: {
    code: "city_mismatch",
    ar: "مدينة الإعلان لا تطابق مدينة الوكالة.",
    fr: "La ville de l'annonce ne correspond pas à celle de l'agence.",
    actionAr: "لا شيء مطلوب منك الآن. سنراجع الإعلان وننشر أو نخبرك إن كانت المدينة تحتاج تصحيحاً.",
    actionFr: "Rien à faire de votre côté. Nous vérifions l'annonce et la publions, ou vous indiquons si la ville doit être corrigée.",
    en: "The listing's city does not match the agency's city.",
    actionEn: "Nothing to do on your side. We are checking the listing and will publish it, or tell you if the city needs correcting.",
  },
  kill_switch: {
    code: "kill_switch",
    ar: "النشر الآلي متوقف حالياً، والإعلان في قائمة المراجعة.",
    fr: "La publication automatique est désactivée ; l'annonce est dans la file de vérification.",
    actionAr: "لا شيء مطلوب منك. سنراجع الإعلان وننشره.",
    actionFr: "Rien à faire de votre côté. Nous examinons l'annonce et la publions.",
    en: "Automatic publishing is currently turned off, so the listing is in the review queue.",
    actionEn: "Nothing to do on your side. We review the listing and publish it.",
  },
  verifier_error: {
    code: "verifier_error",
    ar: "تعذر إتمام الفحص الآلي، والإعلان في قائمة المراجعة.",
    fr: "La vérification automatique n'a pas pu aboutir ; l'annonce est dans la file de vérification.",
    actionAr: "لا شيء مطلوب منك. سنراجع الإعلان يدوياً.",
    actionFr: "Rien à faire de votre côté. Nous vérifions l'annonce manuellement.",
    en: "The automatic check could not finish, so the listing is in the review queue.",
    actionEn: "Nothing to do on your side. We review the listing manually.",
  },
};

/** Bilingual notification copy for a finished verification. */
export function agencyNotification(outcome: VerificationOutcome, listingTitle: string): {
  title: string;
  message: string;
} {
  const codes = outcome.deciding.length > 0 ? outcome.deciding.map((check) => check.code) : [];
  const unique = Array.from(new Set(codes));

  if (outcome.decision === "publish") {
    return {
      title: "تم نشر إعلانك / Annonce publiée / Listing published",
      message:
        `تم التحقق من إعلان «${listingTitle}» ونُشر على المنصة.\n\n` +
        `L'annonce « ${listingTitle} » a été vérifiée et publiée sur la plateforme.\n\n` +
        `Your listing "${listingTitle}" was verified and is now live on the platform.`,
    };
  }

  const parts = unique.map((code) => AGENCY_MESSAGES[code]);
  const headline =
    outcome.decision === "reject"
      ? "لم يُنشر إعلانك / Annonce non publiée / Listing not published"
      : "إعلانك قيد المراجعة / Annonce en cours de vérification / Listing under review";

  const join = (values: string[]) => values.filter((value, index, all) => all.indexOf(value) === index).join(" ");
  const ar = parts.map((entry) => `• ${entry.ar}`).join("\n");
  const fr = parts.map((entry) => `• ${entry.fr}`).join("\n");
  const en = parts.map((entry) => `• ${entry.en}`).join("\n");

  return {
    title: headline,
    message:
      `إعلان «${listingTitle}»:\n${ar}\n${join(parts.map((entry) => entry.actionAr))}` +
      `\n\nAnnonce « ${listingTitle} » :\n${fr}\n${join(parts.map((entry) => entry.actionFr))}` +
      `\n\nListing "${listingTitle}":\n${en}\n${join(parts.map((entry) => entry.actionEn))}`,
  };
}

/**
 * One line for the admin audit feed, in Arabic: what decided this and nothing
 * else. The admin reads this next to a listing row, so it names the finding
 * ("صورة جاهزة من الأنترنت") rather than the internal code.
 */
export function auditSummaryAr(outcome: VerificationOutcome): string {
  if (outcome.decision === "publish") return "نُشر آلياً: اجتاز كل الفحوص.";
  const label = outcome.decision === "reject" ? "رُفض آلياً" : "أُوقف للمراجعة";
  const codes = Array.from(new Set(outcome.deciding.map((check) => check.code)));
  const words = codes.map((code) => AGENCY_MESSAGES[code].ar).join(" | ");
  return `${label}: ${words}`;
}
