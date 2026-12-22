import { getWordPressProps, WordPressTemplate } from '@faustwp/core';

export default function WordPressPage(props: React.ComponentProps<typeof WordPressTemplate>) {
  return <WordPressTemplate {...props} />;
}

export async function getStaticPaths() {
  return { paths: [], fallback: 'blocking' };
}

export async function getStaticProps(ctx: Parameters<typeof getWordPressProps>[0]['ctx']) {
  return getWordPressProps({ ctx });
}
