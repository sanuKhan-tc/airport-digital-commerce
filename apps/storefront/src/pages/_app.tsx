import type { AppProps } from 'next/app';
import { useRouter } from 'next/router';
import { FaustProvider } from '@faustwp/core';
import '../../faust.config.mjs';
import '../../../../packages/design-tokens/tokens.css';
import '../styles.css';

export default function App({ Component, pageProps }: AppProps) {
  const router = useRouter();
  return <FaustProvider pageProps={pageProps}>
    <Component {...pageProps} key={router.asPath} />
  </FaustProvider>;
}
