type JsonLdProps = {
  data: Record<string, unknown> | Record<string, unknown>[]
}

/** Renders inline `<script type="application/ld+json">` structured data, safely escaped. */
export function JsonLd({ data }: JsonLdProps) {
  const json = JSON.stringify(data).replace(/</g, '\\u003c')
  return (
    <script
      type="application/ld+json"
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: json }}
    />
  )
}
