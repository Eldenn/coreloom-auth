import { describe, expect, it } from 'vitest'
import { serviceCredentials } from './credentials.ts'
import { readEnvironment } from './environment.ts'
import type { ManagementApi } from './management-api.ts'
import { buildPlan } from './plan.ts'
import { fakeLogto } from './testing/fake-logto.ts'
import { SETTINGS } from './testing/settings.ts'

const env = readEnvironment(SETTINGS)

async function applyAll(api: ManagementApi, environment = env) {
  const plan = await buildPlan(api, environment)
  for (const change of plan.changes) await change.apply()
  return plan
}

describe('buildPlan', () => {
  it('only reads until a change is applied', async () => {
    const { api, writes } = fakeLogto()
    const { changes } = await buildPlan(api, env)
    expect(changes.length).toBeGreaterThan(0)
    expect(writes).toEqual([])
  })

  it('creates the email connector before asking for sign-up by email', async () => {
    const { api, writes } = fakeLogto()
    await applyAll(api)
    expect(writes).toEqual([
      'POST /connectors',
      'PUT /email-templates',
      'PATCH /sign-in-exp',
      'POST /applications',
    ])
  })

  it('has nothing left to do the second time', async () => {
    const { api } = fakeLogto()
    await applyAll(api)
    expect((await buildPlan(api, env)).changes).toEqual([])
  })

  it('updates a service whose address changed, and keeps its application', async () => {
    const { api, state, writes } = fakeLogto()
    await applyAll(api)
    writes.length = 0
    await applyAll(api, { ...env, CREW_API_URL: 'https://new.crew.test' })
    expect(writes).toEqual(['PATCH /applications/app-0'])
    expect(state.applications).toHaveLength(1)
    expect(state.applications[0]).toMatchObject({
      oidcClientMetadata: { redirectUris: ['https://new.crew.test/auth/callback'] },
    })
  })

  it('gives Logto its own way to a service, apart from the one of browsers', async () => {
    const { api, state } = fakeLogto()
    await applyAll(api, { ...env, CREW_INTERNAL_API_URL: 'http://crew:3334' })
    expect(state.applications[0]).toMatchObject({
      oidcClientMetadata: {
        redirectUris: ['https://api.crew.test/auth/callback'],
        backchannelLogoutUri: 'http://crew:3334/auth/backchannel-logout',
      },
    })
  })

  it('takes back a redirect address added by hand', async () => {
    const { api, state } = fakeLogto()
    await applyAll(api)
    Object.assign(state.applications[0] ?? {}, {
      oidcClientMetadata: {
        redirectUris: ['https://api.crew.test/auth/callback', 'https://evil.test'],
      },
    })
    const { changes } = await buildPlan(api, env)
    expect(changes.map(({ summary }) => summary)).toEqual(['update Coreloom Crew'])
  })

  it('reports an application nobody declared, without touching it, and not its own', async () => {
    const { api } = fakeLogto({
      applications: [
        { id: 'provisioning', name: 'Own', type: 'MachineToMachine', customData: {} },
        { id: 'other', name: 'Other', type: 'SPA', customData: {} },
      ],
    })
    const { warnings } = await buildPlan(api, env)
    expect(warnings).toEqual(['application "Other" (other) is not declared in this repository'])
  })

  it('stops when two applications claim the same service', async () => {
    const twin = { name: 'Crew', type: 'Traditional', customData: { coreloomService: 'crew' } }
    const { api } = fakeLogto({
      applications: [
        { id: 'a', ...twin },
        { id: 'b', ...twin },
      ],
    })
    await expect(buildPlan(api, env)).rejects.toThrow(/several applications for "crew" \(a, b\)/)
  })
})

describe('serviceCredentials', () => {
  it('prints the settings of a service with a secret that still works', async () => {
    const { api } = fakeLogto()
    await applyAll(api)
    expect(await serviceCredentials(api, env, 'crew')).toBe(
      'OIDC_ISSUER=https://auth.test/oidc\nOIDC_CLIENT_ID=app-0\nOIDC_CLIENT_SECRET=current',
    )
  })

  it('refuses a service nobody declared, or that Logto does not have yet', async () => {
    const { api } = fakeLogto()
    await expect(serviceCredentials(api, env, 'other')).rejects.toThrow(/Known services: crew/)
    await expect(serviceCredentials(api, env, 'crew')).rejects.toThrow(/run "apply" first/)
  })
})
