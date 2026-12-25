import { toLogtoPasswordPolicy } from '@coreloom-auth/auth-policy'

/** How people sign up and sign in: with an email they have verified, and a password. */
export function signInExperience() {
  return {
    signInMode: 'SignInAndRegister',
    signUp: { identifiers: ['email'], password: true, verify: true },
    signIn: {
      methods: [
        { identifier: 'email', password: true, verificationCode: false, isPasswordPrimary: true },
      ],
    },
    forgotPasswordMethods: ['EmailVerificationCode'],
    passwordPolicy: toLogtoPasswordPolicy(),
    languageInfo: { autoDetect: true, fallbackLanguage: 'en' },
    // Off until the sign-in page has the screens for it: turned on before, it locks people out.
    mfa: { factors: [], policy: 'PromptAtSignInAndSignUp' },
  }
}
