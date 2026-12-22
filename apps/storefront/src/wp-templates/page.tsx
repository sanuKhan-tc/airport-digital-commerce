import { gql } from '@apollo/client';

function Page({ data }: { data?: { page?: { title?: string } | null } }) {
  if (!data?.page) return <main className="starter"><h1>Page unavailable</h1></main>;
  return <main className="starter">
    <h1>{data.page.title}</h1>
    <p>Page content rendering is scheduled for the storefront foundation phase.</p>
  </main>;
}

const PageTemplate = Object.assign(Page, {
  query: gql`query AirportPage($uri: ID!) {
    page(id: $uri, idType: URI) { title }
  }`,
  variables: (seed: { uri?: string }) => ({ uri: seed?.uri })
});

export default PageTemplate;
