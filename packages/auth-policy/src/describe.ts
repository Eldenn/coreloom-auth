import { PASSWORD_POLICY } from './policy.ts'
import type { PasswordRuleCode } from './validate.ts'

export interface PasswordRequirement {
  code: PasswordRuleCode
  label: string
}

export type PolicyLocale = 'en' | 'fr'

const { minLength, minCharacterTypes } = PASSWORD_POLICY

const REQUIREMENTS: Record<PolicyLocale, PasswordRequirement[]> = {
  en: [
    { code: 'min-length', label: `At least ${minLength} characters` },
    {
      code: 'character-types',
      label: `At least ${minCharacterTypes} of: lowercase, uppercase, number, symbol`,
    },
    { code: 'repetition', label: 'No repeated or sequential characters (e.g. aaa, 123)' },
    { code: 'user-info', label: 'Does not contain your email or name' },
  ],
  fr: [
    { code: 'min-length', label: `Au moins ${minLength} caractères` },
    {
      code: 'character-types',
      label: `Au moins ${minCharacterTypes} parmi : minuscule, majuscule, chiffre, symbole`,
    },
    { code: 'repetition', label: 'Pas de caractères répétés ou qui se suivent (aaa, 123)' },
    { code: 'user-info', label: 'Ne contient ni votre e-mail ni votre nom' },
  ],
}

// Human-readable requirements for the locally-checkable rules, in the order
// they should be shown. Labels embed the canonical numbers so UI never repeats
// the policy values.
export function describePolicy(locale: PolicyLocale = 'en'): PasswordRequirement[] {
  return REQUIREMENTS[locale]
}
