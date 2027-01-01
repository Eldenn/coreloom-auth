import { createInterface } from 'node:readline/promises'

/** Asks the person, who accepts the suggestion with Enter. */
export type Ask = (question: string, suggestion?: string) => Promise<string>

/** Undefined when nobody is there to answer, as in a script. */
export function terminalAsk(): Ask | undefined {
  if (!process.stdin.isTTY || !process.stdout.isTTY) return undefined
  return async (question, suggestion) => {
    const terminal = createInterface({ input: process.stdin, output: process.stdout })
    const stop = new AbortController()
    // Ctrl+C and Ctrl+D close it, and the question would otherwise never end.
    terminal.once('close', () => stop.abort())
    try {
      const hint = suggestion ? ` (${suggestion})` : ''
      const answer = await terminal.question(`${question}${hint} `, { signal: stop.signal })
      return answer.trim() || (suggestion ?? '')
    } catch (cause) {
      throw new Error('\nStopped: nothing was declared.', { cause })
    } finally {
      terminal.close()
    }
  }
}
