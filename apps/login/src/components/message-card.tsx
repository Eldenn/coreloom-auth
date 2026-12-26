import type { ReactNode } from 'react'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export function MessageCard({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children?: ReactNode
}) {
  return (
    <Card className="px-6 py-6">
      <CardHeader className="text-center">
        <CardTitle asChild className="m-0 text-[22px]">
          <h1>{title}</h1>
        </CardTitle>
        <CardDescription className="text-[14px]">{description}</CardDescription>
      </CardHeader>
      {children}
    </Card>
  )
}
