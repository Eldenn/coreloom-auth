import AxeBuilder from '@axe-core/playwright'
import { connect } from '@coreloom-auth/provisioning/management-api'
import { listApplications } from '@coreloom-auth/provisioning/plan'
import { expect, type Page } from '@playwright/test'
import {
  authorizationUrl,
  env,
  expectBackAtCrew,
  NEW_PASSWORD,
  newEmail,
  PASSWORD,
  personAtCrew,
  readCode,
  register,
  test,
} from './support'

async function expectAccessible(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual([])
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBe(0)
}

test('creates an account, then signs in with it', async ({ page, comeFromCrew }) => {
  const email = newEmail()
  await comeFromCrew()
  await expectAccessible(page)
  await register(page, email)
  await expectBackAtCrew(page, email)

  await page.context().clearCookies()
  await comeFromCrew()
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expectBackAtCrew(page, email)
})

test('lets a person already signed in go straight through', async ({ page, comeFromCrew }) => {
  const email = newEmail()
  await comeFromCrew()
  await register(page, email)
  await expectBackAtCrew(page, email)
  await page.goto('about:blank')
  await comeFromCrew()
  await expectBackAtCrew(page, email)
})

test('signs out of Crew and of Logto', async ({ page, comeFromCrew }) => {
  const email = newEmail()
  await comeFromCrew()
  await register(page, email)
  await expectBackAtCrew(page, email)

  const answer = await page.request.post(`${env.CREW_API_URL}/auth/logout`)
  await page.goto((await answer.json()).redirectTo)
  await page.waitForURL(`${env.CREW_WEB_URL}/`)
  expect(await personAtCrew(page)).toBeUndefined()
  await comeFromCrew()
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
})

test('closes the session at Crew when the person signs out elsewhere', async ({
  page,
  comeFromCrew,
}) => {
  const email = newEmail()
  await comeFromCrew()
  await register(page, email)
  await expectBackAtCrew(page, email)

  // What another service opens: Crew only learns it from Logto.
  await page.goto(`${env.LOGTO_ENDPOINT}/oidc/session/end`)
  await expect.poll(() => personAtCrew(page)).toBeUndefined()
})

test('refuses a wrong code and a weak or leaked password, then goes on', async ({
  page,
  comeFromCrew,
}) => {
  const email = newEmail()
  await comeFromCrew('register')
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible()
  await expectAccessible(page)
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Send the code' }).click()
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible()
  await expectAccessible(page)

  const { code } = await readCode(email)
  await page
    .getByLabel('Verification code')
    .pressSequentially(code === '000000' ? '111111' : '000000')
  await expect(page.getByText('This code is wrong or has expired.')).toBeVisible()
  await page.getByLabel('Verification code').fill(code)
  await page.getByRole('button', { name: 'Verify' }).click()

  await page.getByLabel('Password', { exact: true }).fill('short')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByText('This password misses a rule below.')).toBeVisible()
  await expectAccessible(page)

  await page.getByLabel('Password', { exact: true }).fill('passwordpassword1')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByText('appeared in a data leak')).toBeVisible()
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expectBackAtCrew(page, email)
})

test('says that an account exists only to the owner of the address', async ({
  page,
  comeFromCrew,
}) => {
  const email = newEmail()
  await comeFromCrew()
  await register(page, email)
  await expectBackAtCrew(page, email)

  await page.context().clearCookies()
  await comeFromCrew()
  await page.getByRole('link', { name: 'Create one' }).click()
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible()
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Send the code' }).click()
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible()
  await page.getByLabel('Verification code').pressSequentially((await readCode(email, 2)).code)
  await expect(page.getByText('You already have an account with this email.')).toBeVisible()
  await expect(page.getByLabel('Email')).toHaveValue(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expectBackAtCrew(page, email)
})

test('resets a forgotten password and signs in', async ({ page, comeFromCrew }) => {
  const email = newEmail()
  await comeFromCrew()
  await register(page, email)
  await expectBackAtCrew(page, email)

  await page.context().clearCookies()
  await comeFromCrew()
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(NEW_PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByText('Wrong email or password.')).toBeVisible()

  await page.getByRole('link', { name: 'Forgot password?' }).click()
  await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible()
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Send the code' }).click()
  await page.getByLabel('Verification code').pressSequentially((await readCode(email, 2)).code)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Save and sign in' }).click()
  await expect(page.getByText('This is already your password.')).toBeVisible()
  await page.getByLabel('Password', { exact: true }).fill(NEW_PASSWORD)
  await page.getByRole('button', { name: 'Save and sign in' }).click()
  await expectBackAtCrew(page, email)
})

test('does not tell whether a reset address has an account', async ({ page, comeFromCrew }) => {
  await comeFromCrew('reset-password')
  await page.getByLabel('Email').fill(newEmail())
  await page.getByRole('button', { name: 'Send the code' }).click()
  await expect(page.getByText('If an account uses this email')).toBeVisible()
  await page.getByLabel('Verification code').pressSequentially('000000')
  await expect(page.getByText('This code is wrong or has expired.')).toBeVisible()
})

test.describe('in a French browser', () => {
  test.use({ locale: 'fr-FR' })

  test('speaks French, emails included, and switches', async ({ page, comeFromCrew }) => {
    const email = newEmail()
    await comeFromCrew('register')
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
    await page.getByLabel('E-mail').fill(email)
    await page.getByRole('button', { name: 'Envoyer le code' }).click()
    expect((await readCode(email)).subject).toBe('Créez votre compte Coreloom')

    await page.getByRole('button', { name: 'English' }).click()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible()
    await page.getByLabel('Email').fill(email)
    await page.getByRole('button', { name: 'Send the code' }).click()
    expect((await readCode(email, 2)).subject).toBe('Create your Coreloom account')
  })
})

test('explains what to do without a sign-in in progress', async ({ page }) => {
  await page.goto('/sign-in')
  await page.getByLabel('Email').fill(newEmail())
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'This sign-in has expired' })).toBeVisible()
  await expectAccessible(page)
})

test('asks what is allowed once, not on each screen', async ({ page }) => {
  let asked = 0
  page.on('request', (request) => {
    if (request.url().endsWith('/api/.well-known/sign-in-exp')) asked += 1
  })
  await page.goto('/sign-in')
  await page.getByRole('link', { name: 'Create one' }).click()
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible()
  await page.goBack()
  await page.getByRole('link', { name: 'Forgot password?' }).click()
  await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible()
  expect(asked).toBe(1)
})

test('offers no email where none can be sent', async ({ page }) => {
  await page.route('**/api/.well-known/sign-in-exp', (route) =>
    route.fulfill({ json: { signInMode: 'SignIn' } }),
  )
  await page.goto('/sign-in')
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Create one' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Forgot password?' }).click()
  await expect(page.getByRole('heading', { name: 'No email can be sent' })).toBeVisible()
  await expectAccessible(page)
  await page.getByRole('link', { name: 'Back to sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
})

test('never consents for an application that is not ours', async ({ page, comeFromCrew }) => {
  const api = await connect(env)
  const name = `Stranger ${newEmail()}`
  await api.send('POST', '/applications', {
    name,
    type: 'Traditional',
    isThirdParty: true,
    oidcClientMetadata: {
      redirectUris: [`${env.CREW_API_URL}/auth/callback`],
      postLogoutRedirectUris: [],
    },
  })
  const stranger = (await listApplications(api)).find((application) => application.name === name)
  try {
    const email = newEmail()
    await comeFromCrew()
    await register(page, email)
    await expectBackAtCrew(page, email)
    await page.goto(authorizationUrl(stranger?.id ?? '', { scope: 'openid' }))
    await expect(page).toHaveURL(/\/consent/)
  } finally {
    await api.send('DELETE', `/applications/${stranger?.id}`, undefined)
  }
})
