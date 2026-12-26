import { readInstallation } from './environment.ts'
import { run } from './hub.ts'

async function main() {
  await run(process.argv[2], readInstallation(process.env))
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
