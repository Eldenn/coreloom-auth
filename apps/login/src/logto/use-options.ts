import { getRouteApi } from '@tanstack/react-router'

const root = getRouteApi('__root__')

/** What this installation allows, read when the page opened. */
export const useOptions = () => root.useLoaderData()
