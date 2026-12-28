import assert from 'node:assert/strict';
import test from 'node:test';
import { buildProductSkuQuery, requiredPluginVersions, summarizeSchema } from './graphql-schema.mjs';

const ref = (kind, name, ofType = null) => ({ kind, name, ofType });
const field = (name, type, args = []) => ({ name, type, args });

function schemaFixture() {
	return {
		queryType: { name: 'RootQuery' },
		types: [
			{ kind: 'OBJECT', name: 'RootQuery', fields: [
				field('products', ref('OBJECT', 'ProductConnection'), [
					{ name: 'first', type: ref('SCALAR', 'Int') },
					{ name: 'after', type: ref('SCALAR', 'String') },
					{ name: 'where', type: ref('INPUT_OBJECT', 'ProductWhereInput') },
				]),
				field('productCategories', ref('OBJECT', 'CategoryConnection')),
				field('productBrands', ref('OBJECT', 'BrandConnection')),
			] },
			{ kind: 'OBJECT', name: 'ProductConnection', fields: [
				field('nodes', ref('LIST', null, ref('INTERFACE', 'Product'))),
				field('pageInfo', ref('OBJECT', 'PageInfo')),
				field('totalCount', ref('SCALAR', 'Int')),
			] },
			{ kind: 'INTERFACE', name: 'Product', possibleTypes: [{ name: 'SimpleProduct' }], fields: [field('name', ref('SCALAR', 'String')), field('sku', ref('SCALAR', 'String'))] },
			{ kind: 'OBJECT', name: 'SimpleProduct', interfaces: [{ name: 'ProductWithPricing' }, { name: 'InventoriedProduct' }], fields: [field('sku', ref('SCALAR', 'String'))] },
			{ kind: 'INTERFACE', name: 'ProductWithPricing', fields: [field('price', ref('SCALAR', 'String')), field('regularPrice', ref('SCALAR', 'String'))] },
			{ kind: 'INTERFACE', name: 'InventoriedProduct', fields: [field('stockStatus', ref('ENUM', 'StockStatus')), field('stockQuantity', ref('SCALAR', 'Int'))] },
			{ kind: 'OBJECT', name: 'CategoryConnection', fields: [] },
			{ kind: 'OBJECT', name: 'BrandConnection', fields: [] },
			{ kind: 'OBJECT', name: 'PageInfo', fields: [] },
			{ kind: 'INPUT_OBJECT', name: 'ProductWhereInput', inputFields: [
				{ name: 'categoryIn', type: ref('LIST', null, ref('SCALAR', 'Int')) },
				{ name: 'brandIn', type: ref('LIST', null, ref('String')) },
			] },
		],
	};
}

test('requires all exact plugin versions when the GraphQL integration path calls the parser', () => {
	assert.throws(() => requiredPluginVersions({ OPS005_GRAPHQL_SCHEMA_VERIFY: '1' }), /Set all three pinned plugin versions before schema verification/);
	assert.deepEqual(requiredPluginVersions({
		OPS005_WPGRAPHQL_VERSION: '2.32.0',
		OPS005_FAUSTWP_VERSION: '1.9.1',
		OPS005_WOOGRAPHQL_VERSION: '1.0.3',
	}), { wpgraphql: '2.32.0', faustwp: '1.9.1', woographql: '1.0.3' });
	assert.throws(() => requiredPluginVersions({ OPS005_WPGRAPHQL_VERSION: '2.32.0' }), /Set all three pinned plugin versions/);
	assert.throws(() => requiredPluginVersions({
		OPS005_WPGRAPHQL_VERSION: 'latest',
		OPS005_FAUSTWP_VERSION: '1.9.1',
		OPS005_WOOGRAPHQL_VERSION: '1.0.3',
	}), /exact semantic version/);
});

test('summarizes actual introspection capabilities without assuming brands exist', () => {
	const result = summarizeSchema(schemaFixture());
	assert.equal(result.capabilities.products, true);
	assert.equal(result.capabilities.categories, true);
	assert.equal(result.capabilities.brands, true);
	assert.equal(result.capabilities.categoryFiltering, true);
	assert.equal(result.capabilities.brandFiltering, true);
	assert.equal(result.capabilities.prices, true);
	assert.equal(result.capabilities.inventory, true);
	assert.equal(result.capabilities.pagination, true);
	assert.deepEqual(result.pagination.arguments.map(({ name }) => name), ['first', 'after']);
	assert.deepEqual(result.productCollection, { field: 'products', firstArgument: 'first', itemsField: 'nodes', skuSelection: 'sku' });
	assert.equal(buildProductSkuQuery(result), 'query Ops005SyntheticSiteIsolation { products(first: 100) { nodes { sku } } }');
	assert.ok(result.priceFields.some(({ name }) => name === 'regularPrice'));
	assert.ok(result.inventoryFields.some(({ name }) => name === 'stockQuantity'));

	const withoutBrands = schemaFixture();
	withoutBrands.types[0].fields = withoutBrands.types[0].fields.filter(({ name }) => name !== 'productBrands');
	withoutBrands.types.find(({ name }) => name === 'ProductWhereInput').inputFields = withoutBrands.types.find(({ name }) => name === 'ProductWhereInput').inputFields.filter(({ name }) => name !== 'brandIn');
	const noBrandResult = summarizeSchema(withoutBrands);
	assert.equal(noBrandResult.capabilities.brands, false);
	assert.equal(noBrandResult.capabilities.brandFiltering, false);
	assert.deepEqual(noBrandResult.brands, []);

	const withoutSku = schemaFixture();
	withoutSku.types.find(({ name }) => name === 'Product').fields = withoutSku.types.find(({ name }) => name === 'Product').fields.filter(({ name }) => name !== 'sku');
	withoutSku.types.find(({ name }) => name === 'SimpleProduct').fields = withoutSku.types.find(({ name }) => name === 'SimpleProduct').fields.filter(({ name }) => name !== 'sku');
	const noSkuResult = summarizeSchema(withoutSku);
	assert.equal(noSkuResult.productCollection, null);
	assert.throws(() => buildProductSkuQuery(noSkuResult), /no safe first-page SKU selection/);
});
