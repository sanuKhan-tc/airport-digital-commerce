import Document, { Html, Head, Main, NextScript, type DocumentContext } from 'next/document'

export default class AirportDocument extends Document<{ locale: string }> {
  static override async getInitialProps(ctx: DocumentContext) {
    const initial = await Document.getInitialProps(ctx)
    return { ...initial, locale: ctx.locale ?? 'en' }
  }

  override render() {
    const locale = this.props.locale === 'ar' ? 'ar' : 'en'
    return (
      <Html lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'}>
        <Head>
          <meta name="theme-color" content="#002A26" />
          <link rel="icon" href="/assets/brand/favicon.png" />
        </Head>
        <body>
          <Main />
          <NextScript />
        </body>
      </Html>
    )
  }
}
