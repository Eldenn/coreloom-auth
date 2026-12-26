import { toLogtoPasswordPolicy } from '@coreloom-auth/auth-policy'

/**
 * How people sign up and sign in: with an email they have verified, and a password. Without emails,
 * nobody can prove an address, so nobody signs up: accounts are created for people.
 */
export function signInExperience({ emails }: { emails: boolean }) {
  return {
    signInMode: emails ? 'SignInAndRegister' : 'SignIn',
    signUp: { identifiers: emails ? ['email'] : [], password: emails, verify: emails },
    signIn: {
      methods: [
        { identifier: 'email', password: true, verificationCode: false, isPasswordPrimary: true },
      ],
    },
    forgotPasswordMethods: emails ? ['EmailVerificationCode'] : [],
    passwordPolicy: toLogtoPasswordPolicy(),
    languageInfo: { autoDetect: true, fallbackLanguage: 'en' },
    // Off until the sign-in page has the screens for it: turned on before, it locks people out.
    mfa: { factors: [], policy: 'PromptAtSignInAndSignUp' },
  }
}
