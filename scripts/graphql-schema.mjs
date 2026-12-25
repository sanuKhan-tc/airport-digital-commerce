import { createHash } from 'node:crypto';

const TYPE_REF = 'kind name ofType { kind name ofType { kind name ofType { kind name ofType { kind name ofType { kind name } } } } }';
const INTROSPECTION_QUERY = `query Ops005SchemaIntrospection { __schema { queryType { name } types { kind name interfaces { kind name } possibleTypes { kind name } fields(includeDeprecated: true) { name args { name type { ${TYPE_REF} } } type { ${TYPE_REF} } } inputFields { name type { ${TYPE_REF} } } } } }`;
const PLUGIN_VERSION_KEYS = ['OPS005_WPGRAPHQL_VERSION', 'OPS005_FAUSTWP_VERSION', 'OPS005_WOOGRAPHQL_VERSION'];

export function requiredPluginVersions(env) {
	const configured = PLUGIN_VERSION_KEYS.map((key) => [key, env[key]?.trim() ?? '']);
	if (configured.every(([, value]) => !value)) return null;
	const missing = configured.filter(([, value]) => !value).map(([key]) => key);
	if (missing.length) throw new Error(`Set all three pinned plugin versions before schema verification: ${missing.join(', ')}.`);
	for (const [key, value] of configured) {
		if (!/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(value)) throw new Error(`${key} must be an exact semantic version.`);
	}
	return {
		wpgraphql: configured[0][1],
		faustwp: configured[1][1],
		woographql: configured[2][1],
	};
}

function unwrap(type) {
	let current = type;
	while (current?.ofType) current = current.ofType;
	return current;
}

function namedType(type) {
	return unwrap(type)?.name ?? null;
}

function fieldSummary(field) {
	return {
		name: field.name,
		type: namedType(field.type),
		args: (field.args ?? []).map((argument) => ({ name: argument.name, type: namedType(argument.type) })),
	};
}

function connectionNodeNames(connection, byName) {
	const fields = connection?.fields ?? [];
	const nodeField = fields.find((field) => field.name === 'nodes');
	if (nodeField) {
		const nodeType = byName.get(namedType(nodeField.type));
		if (nodeType?.kind === 'UNION' || nodeType?.kind === 'INTERFACE') {
			return (nodeType.possibleTypes ?? []).map((type) => type.name);
		}
		return nodeType?.name ? [nodeType.name] : [];
	}
	const edgeField = fields.find((field) => field.name === 'edges');
	const edgeType = byName.get(namedType(edgeField?.type));
	const node = edgeType?.fields?.find((field) => field.name === 'node');
	const nodeType = byName.get(namedType(node?.type));
	if (nodeType?.kind === 'UNION' || nodeType?.kind === 'INTERFACE') {
		return (nodeType.possibleTypes ?? []).map((type) => type.name);
	}
	return nodeType?.name ? [nodeType.name] : [];
}

export function summarizeSchema(schema) {
	if (!schema?.queryType?.name || !Array.isArray(schema.types)) {
		throw new Error('GraphQL response did not contain a usable introspected schema.');
	}
	const byName = new Map(schema.types.filter((type) => type.name).map((type) => [type.name, type]));
	const query = byName.get(schema.queryType.name);
	const rootFields = query?.fields ?? [];
	const products = rootFields.find((field) => field.name === 'products');
	const productConnection = byName.get(namedType(products?.type));
	const productTypeNames = connectionNodeNames(productConnection, byName);
	const productTypes = productTypeNames.flatMap((name) => {
		const type = byName.get(name);
		return [type, ...(type?.interfaces ?? []).map((interfaceRef) => byName.get(interfaceRef.name))].filter(Boolean);
	});
	const productFields = [...new Map(productTypes.flatMap((type) => (type.fields ?? []).map((field) => [field.name, field]))).values()];
	const nodesField = productConnection?.fields?.find((field) => field.name === 'nodes');
	const edgesField = productConnection?.fields?.find((field) => field.name === 'edges');
	const itemType = byName.get(namedType(nodesField?.type)) ?? byName.get(namedType(byName.get(namedType(edgesField?.type))?.fields?.find((field) => field.name === 'node')?.type));
	const skuFragments = (itemType?.possibleTypes ?? [])
		.filter((typeRef) => byName.get(typeRef.name)?.fields?.some((field) => field.name === 'sku'))
		.map((typeRef) => `... on ${typeRef.name} { sku }`);
	const hasSku = itemType?.fields?.some((field) => field.name === 'sku') || skuFragments.length > 0;
	const firstArgument = (products?.args ?? []).find((argument) => argument.name === 'first' && namedType(argument.type) === 'Int');
	const productCollection = products && firstArgument && hasSku && (nodesField || edgesField)
		? { field: products.name, firstArgument: firstArgument.name, itemsField: nodesField ? 'nodes' : 'edges', skuSelection: itemType?.fields?.some((field) => field.name === 'sku') ? 'sku' : skuFragments.join(' ') }
		: null;
	const categoryQueries = rootFields.filter((field) => /categor(?:y|ies)/i.test(field.name));
	const brandQueries = rootFields.filter((field) => /brand/i.test(field.name));
	const paginationArgs = (products?.args ?? []).filter((argument) => /^(first|after|last|before|offset|page|perPage)$/i.test(argument.name));
	const filterInput = byName.get(namedType((products?.args ?? []).find((argument) => argument.name === 'where')?.type));
	const productFilters = (filterInput?.inputFields ?? []).map((field) => ({ name: field.name, type: namedType(field.type) }));
	const connectionFields = productConnection?.fields ?? [];
	const schemaHash = createHash('sha256').update(JSON.stringify(schema)).digest('hex');
	return {
		schemaHash,
		queryType: schema.queryType.name,
		products: products ? fieldSummary(products) : null,
		productTypes: productTypes.map((type) => type.name).filter(Boolean).sort(),
		productCollection,
		categories: categoryQueries.map(fieldSummary),
		brands: brandQueries.map(fieldSummary),
		productFilters,
		priceFields: productFields.filter((field) => /price|currency|amount/i.test(field.name)).map(fieldSummary).sort((a, b) => a.name.localeCompare(b.name)),
		inventoryFields: productFields.filter((field) => /stock|inventory|quantity|backorder|purchasable/i.test(field.name)).map(fieldSummary).sort((a, b) => a.name.localeCompare(b.name)),
		pagination: {
			arguments: paginationArgs.map((argument) => ({ name: argument.name, type: namedType(argument.type) })),
			connectionFields: connectionFields.filter((field) => /^(nodes|edges|pageInfo|totalCount|total)$/i.test(field.name)).map(fieldSummary),
		},
		capabilities: {
			products: Boolean(products),
			categories: categoryQueries.length > 0,
			brands: brandQueries.length > 0,
			categoryFiltering: productFilters.some((field) => /categor(?:y|ies)/i.test(field.name)),
			brandFiltering: productFilters.some((field) => /brand/i.test(field.name)),
			prices: productFields.some((field) => /price|currency|amount/i.test(field.name)),
			inventory: productFields.some((field) => /stock|inventory|quantity|backorder|purchasable/i.test(field.name)),
			pagination: paginationArgs.length > 0 && connectionFields.some((field) => field.name === 'pageInfo' || field.name === 'edges' || field.name === 'nodes'),
		},
	};
}

export function buildProductSkuQuery(schemaSummary) {
	const collection = schemaSummary.productCollection;
	if (!collection) throw new Error('The introspected product schema has no safe first-page SKU selection for site-isolation verification.');
	const itemSelection = collection.itemsField === 'edges' ? `edges { node { ${collection.skuSelection} } }` : `nodes { ${collection.skuSelection} }`;
	return `query Ops005SyntheticSiteIsolation { ${collection.field}(${collection.firstArgument}: 100) { ${itemSelection} } }`;
}

export async function queryProductSkus(endpoint, schemaSummary) {
	const query = buildProductSkuQuery(schemaSummary);
	const collection = schemaSummary.productCollection;
	const response = await fetch(endpoint, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ query }),
		signal: AbortSignal.timeout(30_000),
	});
	if (!response.ok) throw new Error(`GraphQL synthetic catalog query returned HTTP ${response.status}.`);
	const body = await response.json();
	if (body.errors?.length) throw new Error(`GraphQL synthetic catalog query failed: ${body.errors.map((error) => error.message).join('; ')}`);
	const items = body.data?.[collection.field]?.[collection.itemsField];
	if (!Array.isArray(items)) throw new Error('GraphQL synthetic catalog query returned an unexpected collection shape.');
	return items.map((item) => item.node ?? item).map((item) => item.sku).filter((sku) => typeof sku === 'string' && sku !== '');
}

export async function introspectSchema(endpoint) {
	const response = await fetch(endpoint, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ query: INTROSPECTION_QUERY }),
		signal: AbortSignal.timeout(30_000),
	});
	if (!response.ok) throw new Error(`GraphQL introspection returned HTTP ${response.status}.`);
	const body = await response.json();
	if (body.errors?.length) throw new Error(`GraphQL introspection failed: ${body.errors.map((error) => error.message).join('; ')}`);
	return summarizeSchema(body.data?.__schema);
}
