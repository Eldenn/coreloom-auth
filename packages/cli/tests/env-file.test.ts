import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { parseEnv } from 'node:util'
import { beforeEach, describe, expect, it } from 'vitest'
import { resolveEnvFile, withVariables, writeVariables } from '../src/env-file.ts'

describe('withVariables', () => {
  it('changes only what it is given', () => {
    const before = '# Mine\nPORT=3335\nOIDC_CLIENT_ID=old\n\nOIDC_CLIENT_ID_OLD=kept'
    expect(
      withVariables(before, { OIDC_CLIENT_ID: 'new', OIDC_ISSUER: 'http://a.test/oidc' }),
    ).toBe(
      '# Mine\nPORT=3335\nOIDC_CLIENT_ID=new\n\nOIDC_CLIENT_ID_OLD=kept\nOIDC_ISSUER=http://a.test/oidc\n',
    )
  })

  it('keeps a value whole, whatever it holds', () => {
    const value = "a$& b#c'"
    expect(parseEnv(withVariables('SECRET=old\n', { SECRET: value })).SECRET).toBe(value)
  })
})

describe('the file of the secret', () => {
  let root = ''
  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'coreloom-auth-'))
    execFileSync('git', ['init', '-q'], { cwd: root })
    writeFileSync(path.join(root, '.gitignore'), '.env\n')
    mkdirSync(path.join(root, 'api'))
  })

  it('is created for its owner only', async () => {
    const file = await resolveEnvFile(root, 'api/.env')
    await writeVariables(file, { A: '1' })
    expect(readFileSync(path.join(root, 'api/.env'), 'utf8')).toBe('A=1\n')
    expect(statSync(file).mode & 0o777).toBe(0o600)
  })

  it('is refused when git would keep it', async () => {
    await expect(resolveEnvFile(root, 'api/settings')).rejects.toThrow(/not ignored by git/)
  })

  it('is refused when git cannot answer', async () => {
    writeFileSync(path.join(root, '.git/config'), 'broken [')
    await expect(resolveEnvFile(root, 'api/settings')).rejects.toThrow(/git could not say/)
  })

  it('is accepted where there is no repository', async () => {
    const folder = mkdtempSync(path.join(tmpdir(), 'coreloom-auth-'))
    expect(path.basename(await resolveEnvFile(folder, '.env'))).toBe('.env')
  })

  it('is refused outside the folder, a link included', async () => {
    await expect(resolveEnvFile(root, '../.env')).rejects.toThrow(/outside/)
    symlinkSync(tmpdir(), path.join(root, 'link'))
    await expect(resolveEnvFile(root, 'link/.env')).rejects.toThrow(/outside/)
  })
})
