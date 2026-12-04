// ビルド時に静的ファイルを生成するスクリプト（wrangler の build.command から dev / deploy 前に実行される）
// 元データは public/js/share-core.mjs。ここで生成したファイルは .gitignore 済み。
//
// 生成物:
//   public/api/v1/services.json, public/api/v1/services/{id}.json  … 対応SNSの一覧（読み取り専用の静的API）
//   public/openapi.json                                           … API の OpenAPI 定義
//   public/docs/api.md, public/docs/api.html                      … API ドキュメント（/docs/api で配信）
//   public/healthz                                                … ヘルスチェック
//   public/.well-known/api-catalog                                … API カタログ (RFC 9727)
//   public/.well-known/security.txt                               … 脆弱性の連絡先 (RFC 9116)
//   public/sitemap.xml                                            … サイトマップ

import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SERVICES, buildShareMarkdown } from '../public/js/share-core.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = join(ROOT, 'public');
const ORIGIN = 'https://markdown-share-button.hoshimikan6490.com';
const REPO = 'https://github.com/Hoshimikan6490/markdown-share-button';
const API_VERSION = '1.0.0';

const now = new Date();

function git(...args) {
	try {
		return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
	} catch {
		return '';
	}
}

const commit =
	process.env.WORKERS_CI_COMMIT_SHA?.slice(0, 7) ||
	git('rev-parse', '--short', 'HEAD') ||
	'unknown';

// ファイル群の最終コミット日（取得できなければビルド日）
function lastModified(...paths) {
	return git('log', '-1', '--format=%cs', '--', ...paths) || now.toISOString().slice(0, 10);
}

function write(path, content) {
	const full = join(PUBLIC, path);
	mkdirSync(dirname(full), { recursive: true });
	writeFileSync(full, content);
	console.log(`  generated ${path}`);
}

const json = (data) => JSON.stringify(data, null, '\t') + '\n';

const escapeHtml = (s) =>
	String(s)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');

// ---------------------------------------------------------------- 静的API

// 例に使う入力値（必須パラメータには例の値を入れる）
const EXAMPLE_VALUES = {
	text: 'このサイト面白いよ！',
	hashtags: 'markdown,OSS',
	via: 'hoshimikan6490',
	title: 'SNS共有ボタン作成ツール',
	to: 'example@example.com',
	subject: 'おすすめのサイト',
	body: 'このサイト面白いよ！',
};

function serviceResource(service) {
	const params = Object.fromEntries(
		service.params.map((p) => [p.name, EXAMPLE_VALUES[p.name]]),
	);
	const request = {
		url: `${ORIGIN}/`,
		services: [service.id],
		...(service.params.length ? { params: { [service.id]: params } } : {}),
	};
	return {
		id: service.id,
		name: service.name,
		parameters: service.params,
		shareUrlTemplate: service.shareUrlTemplate,
		badgeImageUrl: service.badge,
		markdownTemplate: `[![${service.alt}](${service.badge})](${service.shareUrlTemplate})`,
		example: {
			input: request,
			markdown: buildShareMarkdown(request)[0].markdown,
		},
		links: { self: `${ORIGIN}/api/v1/services/${service.id}.json` },
	};
}

const services = SERVICES.map(serviceResource);
const ENCODING_NOTE =
	'{url} などの値は encodeURIComponent でエンコードし、さらに ( ) を %28 %29 に置き換えたものを入れる。ハッシュタグは # と空白を除き、カンマ区切りで指定する。';

// 前回のビルドで残った、削除済みSNSのファイルを消す
rmSync(join(PUBLIC, 'api'), { recursive: true, force: true });

write(
	'api/v1/services.json',
	json({
		apiVersion: API_VERSION,
		encoding: ENCODING_NOTE,
		services: services.map(({ id, name, parameters, shareUrlTemplate, links }) => ({
			id,
			name,
			parameters,
			shareUrlTemplate,
			links,
		})),
	}),
);
for (const s of services) write(`api/v1/services/${s.id}.json`, json(s));

// ---------------------------------------------------------------- healthz

write(
	'healthz',
	json({ status: 'ok', commit, builtAt: now.toISOString() }),
);

// ---------------------------------------------------------------- OpenAPI

const parameterSchema = {
	type: 'object',
	required: ['name', 'required', 'description'],
	properties: {
		name: { type: 'string' },
		required: { type: 'boolean' },
		description: { type: 'string' },
	},
};
const serviceSummarySchema = {
	type: 'object',
	required: ['id', 'name', 'parameters', 'shareUrlTemplate', 'links'],
	properties: {
		id: { type: 'string', enum: SERVICES.map((s) => s.id) },
		name: { type: 'string' },
		parameters: { type: 'array', items: { $ref: '#/components/schemas/Parameter' } },
		shareUrlTemplate: { type: 'string', description: ENCODING_NOTE },
		links: {
			type: 'object',
			properties: { self: { type: 'string', format: 'uri' } },
		},
	},
};

write(
	'openapi.json',
	json({
		openapi: '3.1.0',
		info: {
			title: 'SNS共有ボタン作成ツール API',
			version: API_VERSION,
			description:
				'markdown 用SNS共有ボタンを組み立てるための情報を返す、読み取り専用の静的APIです。' +
				'対応SNSごとに、共有URLのテンプレート・バッジ画像URL・指定できるパラメータ・生成例を返します。' +
				'認証は不要で、CORS はすべてのオリジンに許可しています。',
			contact: { name: 'Hoshimikan6490', url: REPO },
		},
		externalDocs: { description: 'API ドキュメント', url: `${ORIGIN}/docs/api` },
		servers: [{ url: ORIGIN }],
		paths: {
			'/api/v1/services.json': {
				get: {
					operationId: 'listServices',
					summary: '対応SNSの一覧',
					responses: {
						200: {
							description: '対応SNSの一覧',
							content: {
								'application/json': {
									schema: {
										type: 'object',
										required: ['apiVersion', 'services'],
										properties: {
											apiVersion: { type: 'string' },
											encoding: { type: 'string' },
											services: {
												type: 'array',
												items: { $ref: '#/components/schemas/ServiceSummary' },
											},
										},
									},
								},
							},
						},
					},
				},
			},
			'/api/v1/services/{id}.json': {
				get: {
					operationId: 'getService',
					summary: 'SNSごとの詳細（テンプレートと生成例）',
					parameters: [
						{
							name: 'id',
							in: 'path',
							required: true,
							schema: { type: 'string', enum: SERVICES.map((s) => s.id) },
						},
					],
					responses: {
						200: {
							description: 'SNSの詳細',
							content: {
								'application/json': {
									schema: { $ref: '#/components/schemas/Service' },
								},
							},
						},
						404: { description: '未対応のSNS' },
					},
				},
			},
			'/healthz': {
				get: {
					operationId: 'healthz',
					summary: 'ヘルスチェック',
					responses: {
						200: {
							description: '稼働中',
							content: {
								'application/json': {
									schema: {
										type: 'object',
										properties: {
											status: { type: 'string', const: 'ok' },
											commit: { type: 'string' },
											builtAt: { type: 'string', format: 'date-time' },
										},
									},
								},
							},
						},
					},
				},
			},
		},
		components: {
			schemas: {
				Parameter: parameterSchema,
				ServiceSummary: serviceSummarySchema,
				Service: {
					allOf: [
						{ $ref: '#/components/schemas/ServiceSummary' },
						{
							type: 'object',
							required: ['badgeImageUrl', 'markdownTemplate', 'example'],
							properties: {
								badgeImageUrl: { type: 'string' },
								markdownTemplate: { type: 'string' },
								example: {
									type: 'object',
									properties: {
										input: { type: 'object' },
										markdown: { type: 'string' },
									},
								},
							},
						},
					],
				},
			},
		},
	}),
);

// ---------------------------------------------------------------- API ドキュメント

const endpoints = [
	['GET /api/v1/services.json', '対応SNSの一覧'],
	['GET /api/v1/services/{id}.json', 'SNSごとの詳細（テンプレートと生成例）'],
	['GET /healthz', 'ヘルスチェック'],
];

const md = [
	'# SNS共有ボタン作成ツール API',
	'',
	'markdown 用SNS共有ボタンを組み立てるための情報を返す、読み取り専用の静的APIです。認証は不要で、CORS はすべてのオリジンに許可しています。',
	'',
	`- OpenAPI 定義: ${ORIGIN}/openapi.json`,
	`- API カタログ: ${ORIGIN}/.well-known/api-catalog`,
	`- ブラウザ上のAIエージェント向けには、トップページで WebMCP ツール（\`list_share_services\`, \`generate_share_buttons\`）を提供しています。`,
	'',
	'## エンドポイント',
	'',
	'| エンドポイント | 内容 |',
	'| --- | --- |',
	...endpoints.map(([e, d]) => `| \`${e}\` | ${d} |`),
	'',
	'## 生成される markdown の形',
	'',
	'```markdown',
	'[![{代替テキスト}]({バッジ画像URL})]({共有URL})',
	'```',
	'',
	ENCODING_NOTE,
	'',
	'## 対応SNS',
	'',
	...services.flatMap((s) => [
		`### ${s.name} (\`${s.id}\`)`,
		'',
		`- 詳細: \`GET /api/v1/services/${s.id}.json\``,
		`- 共有URL: \`${s.shareUrlTemplate}\``,
		...(s.parameters.length
			? [
					'',
					'| パラメータ | 必須 | 説明 |',
					'| --- | --- | --- |',
					...s.parameters.map(
						(p) => `| \`${p.name}\` | ${p.required ? '必須' : '任意'} | ${p.description} |`,
					),
				]
			: []),
		'',
	]),
].join('\n');
write('docs/api.md', md);

const code = (s) => `<code>${escapeHtml(s)}</code>`;
const html = `<!doctype html>
<html lang="ja">
	<head>
		<meta charset="UTF-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1.0" />
		<meta name="description" content="SNS共有ボタン作成ツールの読み取り専用API（対応SNSの一覧・共有URLのテンプレート）のドキュメントです。" />
		<meta name="robots" content="index, follow, noimageai" />
		<link rel="canonical" href="${ORIGIN}/docs/api" />
		<link rel="alternate" type="text/markdown" href="/docs/api.md" />
		<link rel="service-desc" type="application/json" href="/openapi.json" />
		<title>API ドキュメント | SNS共有ボタン作成ツール</title>
		<style>
			body { background-color: #f4f4f4; color: #333; margin: 0; padding: 20px; }
			main { background: white; padding: 20px; border-radius: 10px; box-shadow: 0 4px 10px rgba(0,0,0,0.1); max-width: 760px; margin: 0 auto; line-height: 1.6; }
			h1 { font-size: 1.5em; text-align: center; }
			h2 { border-bottom: 2px solid #69a225; padding-bottom: 4px; margin-top: 32px; }
			code { background: #e9ecef; padding: 1px 4px; border-radius: 3px; overflow-wrap: anywhere; }
			table { border-collapse: collapse; width: 100%; margin: 8px 0; }
			th, td { border: 1px solid #ddd; padding: 6px 8px; text-align: left; vertical-align: top; }
			th { background: #f0f0f0; }
			footer { max-width: 760px; margin: 0 auto; }
		</style>
	</head>
	<body>
		<main>
			<h1>SNS共有ボタン作成ツール API</h1>
			<p>markdown 用SNS共有ボタンを組み立てるための情報を返す、読み取り専用の静的APIです。認証は不要で、CORS はすべてのオリジンに許可しています。</p>
			<ul>
				<li>OpenAPI 定義: <a href="/openapi.json">/openapi.json</a></li>
				<li>API カタログ: <a href="/.well-known/api-catalog">/.well-known/api-catalog</a></li>
				<li>Markdown 版: <a href="/docs/api.md">/docs/api.md</a></li>
				<li>ブラウザ上のAIエージェント向けには、<a href="/">トップページ</a>で WebMCP ツール（${code('list_share_services')}, ${code('generate_share_buttons')}）を提供しています。</li>
			</ul>
			<h2>エンドポイント</h2>
			<table>
				<tr><th>エンドポイント</th><th>内容</th></tr>
${endpoints.map(([e, d]) => `\t\t\t\t<tr><td>${code(e)}</td><td>${escapeHtml(d)}</td></tr>`).join('\n')}
			</table>
			<h2>生成される markdown の形</h2>
			<p>${code('[![{代替テキスト}]({バッジ画像URL})]({共有URL})')}</p>
			<p>${escapeHtml(ENCODING_NOTE)}</p>
			<h2>対応SNS</h2>
${services
	.map(
		(s) => `\t\t\t<h3>${escapeHtml(s.name)} (${code(s.id)})</h3>
			<ul>
				<li>詳細: <a href="/api/v1/services/${s.id}.json">${code(`GET /api/v1/services/${s.id}.json`)}</a></li>
				<li>共有URL: ${code(s.shareUrlTemplate)}</li>
			</ul>${
				s.parameters.length
					? `
			<table>
				<tr><th>パラメータ</th><th>必須</th><th>説明</th></tr>
${s.parameters.map((p) => `\t\t\t\t<tr><td>${code(p.name)}</td><td>${p.required ? '必須' : '任意'}</td><td>${escapeHtml(p.description)}</td></tr>`).join('\n')}
			</table>`
					: ''
			}`,
	)
	.join('\n')}
		</main>
		<footer>
			<p><a href="/">SNS共有ボタン作成ツールへ戻る</a> / created by <a href="https://hoshimikan6490.com">Hoshimikan6490</a></p>
		</footer>
	</body>
</html>
`;
write('docs/api.html', html);

// ---------------------------------------------------------------- .well-known

// RFC 9727: API カタログ（Linkset 形式）
write(
	'.well-known/api-catalog',
	json({
		linkset: [
			{
				anchor: `${ORIGIN}/api/v1/`,
				'service-desc': [{ href: `${ORIGIN}/openapi.json`, type: 'application/json' }],
				'service-doc': [
					{ href: `${ORIGIN}/docs/api`, type: 'text/html' },
					{ href: `${ORIGIN}/docs/api.md`, type: 'text/markdown' },
				],
				status: [{ href: `${ORIGIN}/healthz`, type: 'application/json' }],
			},
		],
	}),
);

// RFC 9116: Expires は1年未満が推奨のため、デプロイのたびに約11か月後へ更新する
const expires = new Date(now);
expires.setDate(expires.getDate() + 335);
write(
	'.well-known/security.txt',
	[
		`Contact: ${REPO}/security/advisories/new`,
		`Expires: ${expires.toISOString().replace(/\.\d{3}Z$/, 'Z')}`,
		'Preferred-Languages: ja, en',
		`Canonical: ${ORIGIN}/.well-known/security.txt`,
		'',
	].join('\n'),
);

// ---------------------------------------------------------------- sitemap.xml

const pages = [
	{ loc: '/', lastmod: lastModified('public/index.html', 'public/js/share-core.mjs'), priority: '1.0' },
	{ loc: '/docs/api', lastmod: lastModified('scripts/build.mjs', 'public/js/share-core.mjs'), priority: '0.5' },
];
write(
	'sitemap.xml',
	`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages
	.map(
		(p) => `	<url>
		<loc>${ORIGIN}${p.loc}</loc>
		<lastmod>${p.lastmod}</lastmod>
		<priority>${p.priority}</priority>
	</url>`,
	)
	.join('\n')}
</urlset>
`,
);

console.log(`build done (commit ${commit})`);
