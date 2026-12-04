// AIエージェント向けツール（WebMCP: navigator.modelContext）
// ブラウザ上で動くAIエージェントが、画面を操作せずに共有ボタンの markdown を生成できるようにする。
// WebMCP に対応していないブラウザでは何もしない。
import {
	SERVICES,
	SERVICE_IDS,
	buildShareMarkdown,
	ShareInputError,
} from '/js/share-core.mjs';

const textResult = (text, isError = false) => ({
	content: [{ type: 'text', text }],
	...(isError ? { isError: true } : {}),
});

// SNSごとの追加パラメータのスキーマ（share-core.mjs の定義から組み立てる）
const paramsSchema = {
	type: 'object',
	description: 'SNSごとの追加パラメータ。キーはSNSのID。',
	properties: Object.fromEntries(
		SERVICES.filter((s) => s.params.length).map((s) => [
			s.id,
			{
				type: 'object',
				properties: Object.fromEntries(
					s.params.map((p) => [
						p.name,
						{ type: 'string', description: p.description },
					]),
				),
				required: s.params.filter((p) => p.required).map((p) => p.name),
			},
		]),
	),
};

const tools = [
	{
		name: 'list_share_services',
		description:
			'共有ボタンを生成できるSNSの一覧と、各SNSで指定できるパラメータを返します。',
		inputSchema: { type: 'object', properties: {} },
		annotations: { readOnlyHint: true },
		async execute() {
			const list = SERVICES.map(({ id, name, params }) => ({ id, name, params }));
			return textResult(JSON.stringify(list, null, 2));
		},
	},
	{
		name: 'generate_share_buttons',
		description:
			'指定したURLを共有するための、markdown 用SNS共有ボタン（shields.io バッジ付きリンク）の文字列を生成します。',
		inputSchema: {
			type: 'object',
			properties: {
				url: { type: 'string', description: '共有したいURL' },
				services: {
					type: 'array',
					items: { type: 'string', enum: SERVICE_IDS },
					minItems: 1,
					description: '共有先SNSのID（指定した順に出力）',
				},
				params: paramsSchema,
			},
			required: ['url', 'services'],
		},
		annotations: { readOnlyHint: true },
		async execute(input) {
			try {
				const results = buildShareMarkdown(input ?? {});
				return textResult(results.map((r) => r.markdown).join('\n'));
			} catch (err) {
				if (err instanceof ShareInputError) return textResult(err.message, true);
				throw err;
			}
		},
	},
];

const modelContext = navigator.modelContext;
if (modelContext) {
	if (typeof modelContext.registerTool === 'function') {
		for (const tool of tools) modelContext.registerTool(tool);
	} else if (typeof modelContext.provideContext === 'function') {
		modelContext.provideContext({ tools });
	}
}
