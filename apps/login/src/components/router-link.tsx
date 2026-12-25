import { useRouter } from '@tanstack/react-router'
import type { MouseEvent } from 'react'
import type { LinkProps } from '@/lib/link'

/** Lets the links inside Coreloom UI's blocks change page without a reload. */
export function RouterLink({ href, children, ...props }: LinkProps) {
  const router = useRouter()

  const followHere = (event: MouseEvent) => {
    // A modified click asks for another tab or window: the browser handles it.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return
    }
    event.preventDefault()
    router.history.push(href)
  }

  return (
    <a {...props} href={href} onClick={followHere}>
      {children}
    </a>
  )
}
