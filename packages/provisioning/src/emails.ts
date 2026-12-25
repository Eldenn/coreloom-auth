import type { Environment } from './environment.ts'

/** Id of Logto's own SMTP connector. */
export const SMTP_CONNECTOR_ID = 'simple-mail-transfer-protocol'

type EmailText = { subject: string; intro: string; ignore: string }

const IGNORE_EN = 'If you did not ask for this code, you can ignore this email.'
const IGNORE_FR = 'Si vous n’avez pas demandé ce code, vous pouvez ignorer cet email.'

const TEXTS = {
  en: {
    Register: {
      subject: 'Create your Coreloom account',
      intro: 'Enter this code to create your account:',
      ignore: IGNORE_EN,
    },
    SignIn: {
      subject: 'Sign in to Coreloom',
      intro: 'Enter this code to sign in:',
      ignore: IGNORE_EN,
    },
    ForgotPassword: {
      subject: 'Reset your Coreloom password',
      intro: 'Enter this code to choose a new password:',
      ignore: IGNORE_EN,
    },
    BindNewIdentifier: {
      subject: 'Confirm your new email address',
      intro: 'Enter this code to use this address with your Coreloom account:',
      ignore: IGNORE_EN,
    },
    UserPermissionValidation: {
      subject: 'Confirm it is you',
      intro: 'Enter this code to confirm the change to your Coreloom account:',
      ignore: IGNORE_EN,
    },
    Generic: {
      subject: 'Your Coreloom verification code',
      intro: 'Your verification code:',
      ignore: IGNORE_EN,
    },
  },
  fr: {
    Register: {
      subject: 'Créez votre compte Coreloom',
      intro: 'Saisissez ce code pour créer votre compte :',
      ignore: IGNORE_FR,
    },
    SignIn: {
      subject: 'Connexion à Coreloom',
      intro: 'Saisissez ce code pour vous connecter :',
      ignore: IGNORE_FR,
    },
    ForgotPassword: {
      subject: 'Réinitialisez votre mot de passe Coreloom',
      intro: 'Saisissez ce code pour choisir un nouveau mot de passe :',
      ignore: IGNORE_FR,
    },
    BindNewIdentifier: {
      subject: 'Confirmez votre nouvelle adresse email',
      intro: 'Saisissez ce code pour utiliser cette adresse avec votre compte Coreloom :',
      ignore: IGNORE_FR,
    },
    UserPermissionValidation: {
      subject: 'Confirmez votre identité',
      intro: 'Saisissez ce code pour confirmer la modification de votre compte Coreloom :',
      ignore: IGNORE_FR,
    },
    Generic: {
      subject: 'Votre code de vérification Coreloom',
      intro: 'Votre code de vérification :',
      ignore: IGNORE_FR,
    },
  },
} satisfies Record<string, Record<string, EmailText>>

// Logto replaces `{{code}}` when it sends the email.
function detailsOf(text: EmailText) {
  return {
    subject: text.subject,
    contentType: 'text/html',
    content: `<p>${text.intro}</p><p style="font-size:24px"><strong>{{code}}</strong></p><p>${text.ignore}</p>`,
  }
}

/** Every email, in every language: Logto picks the reader's, or else its fallback language. */
export function emailTemplates() {
  return Object.entries(TEXTS).flatMap(([languageTag, texts]) =>
    Object.entries(texts).map(([templateType, text]) => ({
      languageTag,
      templateType,
      details: detailsOf(text),
    })),
  )
}

export function smtpConfig(env: Environment) {
  return {
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    fromEmail: env.SMTP_FROM,
    // Logto drops an empty `auth` when it saves, then refuses to send without one: a server that
    // needs no credentials still gets the type.
    auth:
      env.SMTP_USER === undefined
        ? { type: 'login' }
        : { type: 'login', user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
    // The connector requires its own copy; the translated templates above take precedence.
    templates: Object.entries(TEXTS.en).map(([usageType, text]) => ({
      usageType,
      ...detailsOf(text),
    })),
  }
}
