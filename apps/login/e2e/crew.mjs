// Stands in for Coreloom Crew: the address people come back to once signed in.
import { createServer } from 'node:http'

const { port } = new URL(process.env.CREW_API_URL)
createServer((_request, response) => response.end('Coreloom Crew')).listen(Number(port))
