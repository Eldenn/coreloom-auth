import type { ManagementApi } from '../management-api.ts'

type Stored = Record<string, unknown>

/** A Logto kept in memory, with the few routes the plan uses. `writes` lists what was sent to it. */
export function fakeLogto(initial: { applications?: Stored[] } = {}) {
  const connectors: Stored[] = []
  const templates: Stored[] = []
  const experience: Stored = { signUp: { identifiers: ['username'] } }
  const applications: Stored[] = [...(initial.applications ?? [])]
  const users: Stored[] = []
  const resources: (Stored & { scopes: Stored[] })[] = []
  const roles: Stored[] = []
  const userRoles: Stored[] = []
  const state = {
    ...{ connectors, templates, experience, applications, users },
    ...{ resources, roles, userRoles },
  }
  const writes: string[] = []

  const read = (path: string): unknown => {
    if (path === '/connectors') return state.connectors
    if (path === '/email-templates') return state.templates
    if (path === '/sign-in-exp') return state.experience
    if (path === '/applications') return state.applications
    if (path === '/resources?includeScopes=true') return state.resources
    if (path === '/roles') return state.roles
    if (/^\/users\/[^/]+\/roles$/.test(path)) return state.userRoles
    if (path.startsWith('/users?')) {
      const email = new URLSearchParams(path.slice('/users?'.length)).get('search.primaryEmail')
      return state.users.filter(({ primaryEmail }) => primaryEmail === email)
    }
    if (/^\/applications\/[^/]+\/secrets$/.test(path)) {
      return [
        { value: 'expired', expiresAt: 1 },
        { value: 'current', expiresAt: null },
      ]
    }
    throw new Error(`Unexpected GET ${path}`)
  }

  const write = (request: string, body: Stored): void => {
    if (request === 'POST /connectors') {
      state.connectors.push({ id: 'connector', type: 'Email', ...body })
    } else if (request === 'PUT /email-templates' && Array.isArray(body.templates)) {
      state.templates.push(...body.templates)
    } else if (request === 'PATCH /sign-in-exp') {
      Object.assign(state.experience, body)
    } else if (request === 'POST /applications') {
      state.applications.push({ id: `app-${state.applications.length}`, ...body })
    } else if (request.startsWith('PATCH /applications/')) {
      const id = request.slice('PATCH /applications/'.length)
      Object.assign(state.applications.find((application) => application.id === id) ?? {}, body)
    } else if (request === 'DELETE /connectors/connector') {
      state.connectors.length = 0
    } else if (request.startsWith('DELETE /applications/')) {
      const id = request.slice('DELETE /applications/'.length)
      state.applications = state.applications.filter((application) => application.id !== id)
    } else if (request === 'POST /resources') {
      state.resources.push({ id: 'resource', ...body, scopes: [] })
    } else if (request === 'POST /resources/resource/scopes') {
      state.resources[0]?.scopes.push({ id: 'scope', ...body })
    } else if (request === 'POST /roles') {
      state.roles.push({ id: `role-${state.roles.length}`, ...body })
    } else if (/^POST \/users\/[^/]+\/roles$/.test(request) && Array.isArray(body.roleIds)) {
      state.userRoles.push(...body.roleIds.map((id) => ({ id })))
    } else if (request === 'POST /users') {
      state.users.push({ id: `user-${state.users.length}`, ...body })
    } else if (/^PATCH \/users\/[^/]+\/password$/.test(request)) {
      Object.assign(state.users.find(({ id }) => request.includes(`/${id}/`)) ?? {}, body)
    } else {
      throw new Error(`Unexpected ${request}`)
    }
  }

  const api: ManagementApi = {
    get: async (path, output) => output.parse(read(path)),
    send: async (method, path, body) => {
      const request = `${method} ${path}`
      writes.push(request)
      write(request, { ...Object(body) })
    },
  }
  return { api, state, writes }
}
