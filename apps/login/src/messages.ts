export type Locale = 'en' | 'fr'

const en = {
  pageTitle: 'Coreloom account',
  language: 'Français',
  signIn: { description: 'One account for every Coreloom service.' },
  notices: {
    'account-exists': 'You already have an account with this email. Sign in to continue.',
    'password-changed': 'Your password is changed. Sign in with the new one.',
  },
  register: {
    title: 'Create your account',
    description: 'One account for every Coreloom service. We’ll email you a code first.',
    passwordTitle: 'Choose a password',
    submit: 'Create account',
    submitting: 'Creating account',
  },
  reset: {
    description: 'Enter your account’s email and we’ll send you a code.',
    codeSent: 'If an account uses this email, a 6-digit code is on its way.',
    passwordTitle: 'Choose a new password',
    submit: 'Save and sign in',
    submitting: 'Saving',
  },
  password: { label: 'Password', invalid: 'This password misses a rule below.' },
  session: {
    title: 'This sign-in has expired',
    description: 'Go back to the Coreloom service you came from, and sign in again.',
  },
  notFound: {
    title: 'Page not found',
    description: 'Go back to the Coreloom service you came from.',
  },
  noEmail: {
    title: 'No email can be sent',
    description:
      'This Coreloom has no mail server. Ask the person who installed it for an account, or a new password.',
    back: 'Back to sign in',
  },
  errors: {
    credentials: 'Wrong email or password.',
    code: 'This code is wrong or has expired. Check it, or ask for a new one.',
    codeAttempts: 'Too many wrong codes. Ask for a new one.',
    tooMany: 'Too many attempts. Wait a few minutes, then try again.',
    passwordRejected:
      'This password is too easy to guess, or appeared in a data leak. Choose another one.',
    samePassword: 'This is already your password. Choose another one.',
    suspended: 'This account is suspended.',
    unexpected: 'Something went wrong. Try again.',
  },
  // Coreloom UI's texts that speak of a link where we send a code.
  kit: { auth: { forgot: { submit: 'Send the code' } } },
}

export type Messages = typeof en

const fr: Messages = {
  pageTitle: 'Compte Coreloom',
  language: 'English',
  signIn: { description: 'Un seul compte pour tous les services Coreloom.' },
  notices: {
    'account-exists': 'Vous avez déjà un compte avec cet e-mail. Connectez-vous pour continuer.',
    'password-changed': 'Votre mot de passe est changé. Connectez-vous avec le nouveau.',
  },
  register: {
    title: 'Créer votre compte',
    description:
      'Un seul compte pour tous les services Coreloom. Nous vous envoyons d’abord un code par e-mail.',
    passwordTitle: 'Choisissez un mot de passe',
    submit: 'Créer le compte',
    submitting: 'Création du compte',
  },
  reset: {
    description: 'Saisissez l’e-mail de votre compte : nous vous enverrons un code.',
    codeSent: 'Si un compte utilise cet e-mail, un code à 6 chiffres est en route.',
    passwordTitle: 'Choisissez un nouveau mot de passe',
    submit: 'Enregistrer et se connecter',
    submitting: 'Enregistrement',
  },
  password: {
    label: 'Mot de passe',
    invalid: 'Ce mot de passe ne respecte pas une règle ci-dessous.',
  },
  session: {
    title: 'Cette connexion a expiré',
    description: 'Revenez au service Coreloom d’où vous venez, puis reconnectez-vous.',
  },
  notFound: {
    title: 'Page introuvable',
    description: 'Revenez au service Coreloom d’où vous venez.',
  },
  noEmail: {
    title: 'Aucun e-mail ne peut être envoyé',
    description:
      'Ce Coreloom n’a pas de serveur mail. Demandez un compte, ou un nouveau mot de passe, à la personne qui l’a installé.',
    back: 'Revenir à la connexion',
  },
  errors: {
    credentials: 'E-mail ou mot de passe incorrect.',
    code: 'Ce code est faux ou a expiré. Vérifiez-le, ou demandez-en un nouveau.',
    codeAttempts: 'Trop de codes faux. Demandez-en un nouveau.',
    tooMany: 'Trop de tentatives. Attendez quelques minutes, puis réessayez.',
    passwordRejected:
      'Ce mot de passe est trop facile à deviner, ou figure dans une fuite de données. Choisissez-en un autre.',
    samePassword: 'C’est déjà votre mot de passe. Choisissez-en un autre.',
    suspended: 'Ce compte est suspendu.',
    unexpected: 'Une erreur est survenue. Réessayez.',
  },
  kit: { auth: { forgot: { submit: 'Envoyer le code' } } },
}

export const MESSAGES: Record<Locale, Messages> = { en, fr }
