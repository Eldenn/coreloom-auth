'use client'

// Coreloom UI — i18n, cut down to the texts this app's components read (the whole file is 67 kB
// gzipped). Same API as upstream: when a new component needs a group, copy it from there.
import * as React from 'react'

type Text = React.ReactNode

const en = {
  common: {
    close: 'Close',
    cancel: 'Cancel',
    loading: 'Loading',
    noResults: 'No results.',
    menu: 'Menu',
    openMenu: 'Open menu',
  },
  inputs: {
    showPassword: 'Show password',
    clearSearch: 'Clear search',
    copy: 'Copy',
    copied: 'Copied',
    strength: {
      levels: { none: '', weak: 'Weak', fair: 'Fair', good: 'Good', strong: 'Strong' },
      level: (level: string) => `Password strength: ${level}`,
      minLength: (n: number) => `At least ${n} characters`,
      met: 'done',
      notMet: 'not yet',
    },
  },
  form: {
    errorTitle: 'Couldn’t save',
    invalidFields: (n: number) =>
      n === 1 ? '1 field needs attention.' : `${n} fields need attention.`,
  },
  auth: {
    or: 'or',
    emailPlaceholder: 'you@company.dev',
    emailRequired: 'Enter your email address.',
    emailInvalid: 'Enter a valid email address, like you@company.dev.',
    login: {
      title: 'Sign in',
      description: 'Welcome back. Enter your email to continue.',
      email: 'Email',
      password: 'Password',
      passwordRequired: 'Enter your password.',
      forgotPassword: 'Forgot password?',
      submit: 'Sign in',
      submitting: 'Signing in',
      noAccount: 'No account yet?',
      signUp: 'Create one',
    },
    signup: {
      title: 'Create your account',
      description: 'Start a workspace in under a minute.',
      name: 'Name',
      nameRequired: 'Enter your name.',
      email: 'Work email',
      password: 'Password',
      passwordHint: (min: number) => `At least ${min} characters.`,
      passwordTooShort: (min: number) => `Use at least ${min} characters.`,
      submit: 'Create account',
      submitting: 'Creating account',
      haveAccount: 'Already have an account?',
      signIn: 'Sign in',
    },
    verify: {
      title: 'Check your inbox',
      sentTo: (destination: Text): Text => (
        <>
          We sent a 6-digit code to <span className="text-foreground">{destination}</span>.
        </>
      ),
      sent: 'Enter the 6-digit code we sent you.',
      code: 'Verification code',
      codeRequired: 'Enter the 6 digits of the code.',
      submit: 'Verify',
      submitting: 'Verifying',
      notReceived: 'Didn’t get it?',
      resendIn: (seconds: number) => `Resend in ${seconds}s`,
      resend: 'Resend code',
    },
    forgot: {
      title: 'Reset your password',
      description: 'Enter your account’s email and we’ll send you a link to choose a new password.',
      email: 'Email',
      submit: 'Send reset link',
      submitting: 'Sending',
      sentTitle: 'Check your inbox',
      sentTo: (email: Text): Text => (
        <>
          If an account uses <span className="text-foreground">{email}</span>, a link to reset its
          password is on its way.
        </>
      ),
      otherEmail: 'Use another email',
      backToSignIn: 'Back to sign in',
    },
    reset: {
      title: 'Choose a new password',
      description: 'You’ll use it to sign in from now on.',
      password: 'New password',
      confirm: 'Confirm the password',
      mismatch: 'The two passwords don’t match.',
      submit: 'Save password',
      submitting: 'Saving',
    },
  },
}

type Messages = typeof en
type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends (...args: never[]) => unknown
    ? T[K]
    : T[K] extends object
      ? DeepPartial<T[K]>
      : T[K]
}

const fr: Messages = {
  common: {
    close: 'Fermer',
    cancel: 'Annuler',
    loading: 'Chargement',
    noResults: 'Aucun résultat.',
    menu: 'Menu',
    openMenu: 'Ouvrir le menu',
  },
  inputs: {
    showPassword: 'Afficher le mot de passe',
    clearSearch: 'Effacer la recherche',
    copy: 'Copier',
    copied: 'Copié',
    strength: {
      levels: { none: '', weak: 'Faible', fair: 'Moyen', good: 'Bon', strong: 'Fort' },
      level: (level) => `Robustesse du mot de passe : ${level}`,
      minLength: (n) => `Au moins ${n} caractères`,
      met: 'fait',
      notMet: 'pas encore',
    },
  },
  form: {
    errorTitle: 'Enregistrement impossible',
    invalidFields: (n: number) =>
      n === 1 ? '1 champ est à corriger.' : `${n} champs sont à corriger.`,
  },
  auth: {
    or: 'ou',
    emailPlaceholder: 'vous@entreprise.fr',
    emailRequired: 'Saisissez votre adresse e-mail.',
    emailInvalid: 'Saisissez une adresse e-mail valide, comme vous@entreprise.fr.',
    login: {
      title: 'Connexion',
      description: 'Bon retour parmi nous. Saisissez votre e-mail pour continuer.',
      email: 'E-mail',
      password: 'Mot de passe',
      passwordRequired: 'Saisissez votre mot de passe.',
      forgotPassword: 'Mot de passe oublié ?',
      submit: 'Se connecter',
      submitting: 'Connexion',
      noAccount: 'Pas encore de compte ?',
      signUp: 'Créer un compte',
    },
    signup: {
      title: 'Créer votre compte',
      description: 'Votre espace de travail en moins d’une minute.',
      name: 'Nom',
      nameRequired: 'Saisissez votre nom.',
      email: 'E-mail professionnel',
      password: 'Mot de passe',
      passwordHint: (min) => `Au moins ${min} caractères.`,
      passwordTooShort: (min) => `Utilisez au moins ${min} caractères.`,
      submit: 'Créer le compte',
      submitting: 'Création du compte',
      haveAccount: 'Vous avez déjà un compte ?',
      signIn: 'Se connecter',
    },
    verify: {
      title: 'Consultez votre boîte de réception',
      sentTo: (destination) => (
        <>
          Nous avons envoyé un code à 6 chiffres à{' '}
          <span className="text-foreground">{destination}</span>.
        </>
      ),
      sent: 'Saisissez le code à 6 chiffres que nous vous avons envoyé.',
      code: 'Code de vérification',
      codeRequired: 'Saisissez les 6 chiffres du code.',
      submit: 'Vérifier',
      submitting: 'Vérification',
      notReceived: 'Rien reçu ?',
      resendIn: (seconds) => `Renvoyer dans ${seconds} s`,
      resend: 'Renvoyer le code',
    },
    forgot: {
      title: 'Réinitialiser le mot de passe',
      description:
        'Saisissez l’e-mail de votre compte : nous vous enverrons un lien pour choisir un nouveau mot de passe.',
      email: 'E-mail',
      submit: 'Envoyer le lien',
      submitting: 'Envoi',
      sentTitle: 'Consultez votre boîte de réception',
      sentTo: (email) => (
        <>
          Si un compte utilise <span className="text-foreground">{email}</span>, un lien pour
          réinitialiser son mot de passe est en route.
        </>
      ),
      otherEmail: 'Utiliser une autre adresse',
      backToSignIn: 'Retour à la connexion',
    },
    reset: {
      title: 'Choisir un nouveau mot de passe',
      description: 'Vous l’utiliserez désormais pour vous connecter.',
      password: 'Nouveau mot de passe',
      confirm: 'Confirmez le mot de passe',
      mismatch: 'Les deux mots de passe ne correspondent pas.',
      submit: 'Enregistrer',
      submitting: 'Enregistrement',
    },
  },
}

const builtIn: Record<string, Messages> = { en, fr }

function merge<T>(base: T, over: DeepPartial<T> | undefined): T {
  if (!over) return base
  const out = { ...base } as Record<string, unknown>
  for (const [k, v] of Object.entries(over)) {
    const b = (base as Record<string, unknown>)[k]
    out[k] =
      v && typeof v === 'object' && !React.isValidElement(v) && b && typeof b === 'object'
        ? merge(b, v)
        : v
  }
  return out as T
}

/** A date-fns locale (`import { fr } from "date-fns/locale"`), passed to Calendar and DatePicker. */
type DateLocale = { code?: string } & object

interface CoreloomI18n {
  locale: string
  messages: Messages
  dateLocale?: DateLocale
  /** Formats a number for the locale (row counts, pages). */
  formatNumber: (n: number) => string
}

const fallback: CoreloomI18n = {
  locale: 'en',
  messages: en,
  formatNumber: (n) => new Intl.NumberFormat('en').format(n),
}
const I18nContext = React.createContext<CoreloomI18n>(fallback)

function CoreloomI18nProvider({
  locale = 'en',
  messages,
  dateLocale,
  children,
}: {
  /** BCP 47 tag: "fr", "fr-CA", "en-GB"… Picks the built-in messages by language (en or fr). */
  locale?: string
  /** A full dictionary for another language, or overrides for single strings. */
  messages?: DeepPartial<Messages>
  dateLocale?: DateLocale
  children: React.ReactNode
}) {
  const value = React.useMemo<CoreloomI18n>(() => {
    const base = builtIn[locale.toLowerCase().split('-')[0]] ?? en
    const nf = new Intl.NumberFormat(locale)
    return {
      locale,
      messages: merge(base, messages),
      dateLocale,
      formatNumber: (n) => nf.format(n),
    }
  }, [locale, messages, dateLocale])
  return <I18nContext value={value}>{children}</I18nContext>
}

/** The current messages, locale and date-fns locale. English when there's no provider. */
function useCoreloomI18n() {
  return React.use(I18nContext)
}

export {
  CoreloomI18nProvider,
  type DateLocale,
  type DeepPartial,
  en,
  fr,
  type Messages,
  useCoreloomI18n,
}
