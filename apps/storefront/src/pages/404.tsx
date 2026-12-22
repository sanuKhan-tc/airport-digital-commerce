import Head from 'next/head'
import { useRouter } from 'next/router'
import { ArrowRightIcon } from '@/components/icons'
import { LinkButton } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { StatePanel } from '@/components/ui/StatePanel'
import { cn } from '@/lib/cn'

export default function NotFoundPage() {
  const { locale } = useRouter()
  const isArabic = locale === 'ar'
  const title = isArabic
    ? 'الصفحة أو المنتج غير متوفر (404) — مطار زايد الدولي'
    : 'Page or Product Not Found (404) — Zayed International Airport'

  return (
    <>
      <Head>
        <title>{title}</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>

      <section className="pdp-shell bg-surface-band">
        <Container>
          <StatePanel
            variant="empty"
            title={isArabic ? 'الصفحة أو المنتج غير متوفر' : 'Page or product unavailable'}
            description={
              isArabic
                ? 'لم نتمكن من العثور على المحتوى المطلوب. يمكنك تصفح كتالوج السوق الحرة أو العودة إلى الصفحة الرئيسية.'
                : 'The requested page or product could not be found. Browse the Duty-Free catalog or return to the homepage.'
            }
          />
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <LinkButton
              href="/shopping"
              icon={<ArrowRightIcon size={16} className={cn(isArabic && 'rotate-180')} />}
            >
              {isArabic ? 'تصفح السوق الحرة' : 'Browse Shopping'}
            </LinkButton>
            <LinkButton href="/" variant="outline">
              {isArabic ? 'العودة إلى الرئيسية' : 'Back to Homepage'}
            </LinkButton>
          </div>
        </Container>
      </section>
    </>
  )
}
