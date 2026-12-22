import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';

export default function Home() {
  const { locale } = useRouter();
  const arabic = locale === 'ar';
  return <>
    <Head><title>{arabic ? 'التجارة الرقمية للمطار' : 'Airport Digital Commerce'}</title>
      <meta name="robots" content="noindex" /></Head>
    <main className="starter">
      <p className="eyebrow">{arabic ? 'التجارة الرقمية للمطار' : 'Airport Digital Commerce'}</p>
      <h1>{arabic ? 'أساس المتجر' : 'Storefront foundation'}</h1>
      <p>{arabic ? 'سيتم تطوير تجربة العملاء في المراحل القادمة.' : 'Customer experiences will be delivered in the planned phases.'}</p>
      <Link href="/" locale={arabic ? 'en' : 'ar'}>{arabic ? 'English' : 'العربية'}</Link>
    </main>
  </>;
}
