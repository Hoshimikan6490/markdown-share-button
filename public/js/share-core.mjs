// SNS共有ボタン生成の共通モジュール
// 画面 (index.html)・AIエージェント向けツール (agent-tools.js)・ビルドスクリプト (scripts/build.mjs) の
// すべてがこのファイルを唯一の元データとして使う。SNSの追加・変更はここだけで行うこと。

const enc = encodeURIComponent;

// 共有先のクエリパラメータとして渡すため、URL全体をエンコード
// （エンコードしないと `&` や `#` を含むURLが途中で切れる）
// `(` `)` はmarkdownのリンク記法を壊すため追加でエンコード
export function encodeShareUrl(rawUrl) {
	return enc(rawUrl.trim()).replace(/\(/g, '%28').replace(/\)/g, '%29');
}

// ハッシュタグの調整: `#` と半角・全角スペースを削除し、カンマで分割して空要素を除く
export function parseHashtags(input) {
	if (Array.isArray(input)) input = input.join(',');
	return String(input ?? '')
		.replace(/[#\s　]/g, '')
		.split(',')
		.filter(Boolean);
}

export const EMAIL_PATTERN =
	/^[a-zA-Z0-9.+_-]+@.+\.[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]$/;

const LOGOS = {
	twitter:
		'data:image/svg+xml;base64,PD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0iVVRGLTgiPz4KPHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHhtbDpzcGFjZT0icHJlc2VydmUiIHZpZXdCb3g9IjAgMCAyNDggMjA0Ij4KICA8cGF0aCBmaWxsPSIjMWQ5YmYwIiBkPSJNMjIxLjk1IDUxLjI5Yy4xNSAyLjE3LjE1IDQuMzQuMTUgNi41MyAwIDY2LjczLTUwLjggMTQzLjY5LTE0My42OSAxNDMuNjl2LS4wNGMtMjcuNDQuMDQtNTQuMzEtNy44Mi03Ny40MS0yMi42NCAzLjk5LjQ4IDggLjcyIDEyLjAyLjczIDIyLjc0LjAyIDQ0LjgzLTcuNjEgNjIuNzItMjEuNjYtMjEuNjEtLjQxLTQwLjU2LTE0LjUtNDcuMTgtMzUuMDcgNy41NyAxLjQ2IDE1LjM3IDEuMTYgMjIuOC0uODctMjMuNTYtNC43Ni00MC41MS0yNS40Ni00MC41MS00OS41di0uNjRjNy4wMiAzLjkxIDE0Ljg4IDYuMDggMjIuOTIgNi4zMkMxMS41OCA2My4zMSA0Ljc0IDMzLjc5IDE4LjE0IDEwLjcxYzI1LjY0IDMxLjU1IDYzLjQ3IDUwLjczIDEwNC4wOCA1Mi43Ni00LjA3LTE3LjU0IDEuNDktMzUuOTIgMTQuNjEtNDguMjUgMjAuMzQtMTkuMTIgNTIuMzMtMTguMTQgNzEuNDUgMi4xOSAxMS4zMS0yLjIzIDIyLjE1LTYuMzggMzIuMDctMTIuMjYtMy43NyAxMS42OS0xMS42NiAyMS42Mi0yMi4yIDI3LjkzIDEwLjAxLTEuMTggMTkuNzktMy44NiAyOS03Ljk1LTYuNzggMTAuMTYtMTUuMzIgMTkuMDEtMjUuMiAyNi4xNnoiLz4KPC9zdmc+',
	line: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADwAAAA8CAMAAAANIilAAAABZVBMVEUAAAAAv1AAz1AQz1AAx1AAx1gIx1AIx1gEw1QEx1QDxVQDxlMDyFQGxlMDxlMGxlMFyVYFx1YFxFUFx1UFyFUFxVUFyFUHxlQHyFcHxlQHxlYHyFQGxVQGx1QGx1YGxVQGx1QFxlYFxlMFyFYGx1UFx1UGxlQGx1UFxlQGxlQGxlQGxlUGyFQGyFYFx1QFx1UFx1UGx1UFxlQFxlUGx1UFxlQGx1UGx1UGx1UGx1UFxlUGx1UFxlUGx1UGx1UHx1UHx1YWymAWy18lzmolzmsmzmo00XU10XQ10XVE1X9E1YBU2IpU2Ypj3JVy355y359z35+B46mB46qC46qD46qR5rWR57SR57WS5rSS5rWS57Wh6r6h6r+i6r+j6r+w7cix7cmx7cq/8dTA8dTA8dXB8dTP9N7P9N/P9d7Q9N/Q9d7R9d/e+Ojf+Ojf+Ong+Ong+Ort+/Pu+/Pv+/T+//7+///////t6CW8AAAAPnRSTlMAEBAQICAgIEBAT09PT1BQXl9gYG5vb29vcHBwf39/gICOj4+en5+foKCur6+vvr6/zc7Ozs/P3d7f7u7v/u2viCUAAAL8SURBVEjHnZdpVxMxFIbTFlrqgisibsWKuxawilM0KW0EoYsKRXFp3WhRQKAy0/x+MzOdZpnMTOz7oacnyXPum3uSmzsAKBU/M3F3oYCoCnOPM2NxoK34jTkkaW5iRAsd85F9fmxo1JZxIhQdDUFt3Q4xf/klipBxLihPt5CGbqrZBaSlpwrrowWkKWNkeJbS8plReX5VqdVrlVWFc5H25aryuWOSvvZbtXJI1s6Lc+XNAeipifkF8ErQhhWoD3/BknZPMNwlAWpwq2Y9dpxnN0mwtllw6F2TgiZLyCGWQ6e1WUqXpdDcTaqTKH0TQ48yFncj4d67QWj7pEwxuEmidTwwnhFcY6KjDc53jAX+ZM+Z7V1nzW6b/j1yBo5I21E/Z5xvLtcO1e4bwKjTQNi0IzXc9UtuRqzXHnwKZAZsifhgVOVhU0wZnAKP2LlUwHQrDrzEbXrLA2a4fFVVcOnIjdyg6t+XpgfkubNZ98P1VbQi75nBBkBhtuvdMio5cJ1Kjgw5GCtg8pFOiHvmzhgHI9OFEcZ4zYNJxYHtsVU3srWmhJ3T2S7aWibLxU6jSOHj5aXNQzqCiv09H7A7zV9mZ9Nmy9YP8r1ldlv7dID+umNfXdtfWAkGz7jQ2xpH22L1IAfuIznf4VdynS1/yN9IhN5Hwn+41dfE6lf6FcEecPWXFqKYUO7xQSj7d4Wv/HGhhNn0ji5L8wXAtPRKbVh6LJwEQPLtWO+p9yuwCCal0uvdr5/+6L09LC7K+Yr+IPrWjmXxBqwP0ivrvTfq/qm89pYl7/iNrz0AIDA0VxKp5d9YnoGnvWdyNgjuuJbXfRNwZvA+pxZDIvf2VhQ9TZK1BlcDYHu364pxeJZvSrJKFvesJlaxWaEbiuWVdLWsHJ6X+rCY8R9NXFJuAVPa9POkv/lM5bVQOJ9Q9r1ZqMFmEwEd94VI64uTwa1+6k5ocJhLhn5ljBswGE1Hft+kcxAOiTrmL4k8hDB3PaH/UZdIZx7kDEpB48nMxZMB5D9iyXNg4LrCVgAAAABJRU5ErkJggg==',
	email:
		'data:image/svg+xml;base64,PD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0idXRmLTgiPz48IS0tIFVwbG9hZGVkIHRvOiBTVkcgUmVwbywgd3d3LnN2Z3JlcG8uY29tLCBHZW5lcmF0b3I6IFNWRyBSZXBvIE1peGVyIFRvb2xzIC0tPg0KPHN2ZyBmaWxsPSIjMDAwMDAwIiB3aWR0aD0iODAwcHgiIGhlaWdodD0iODAwcHgiIHZpZXdCb3g9IjAgMCAxOTIwIDE5MjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+DQogICAgPHBhdGggZD0iTTE5MjAgNDI4LjI2NnYxMTg5LjU0bC00NjQuMTYtNTgwLjE0Ni04OC4yMDMgNzAuNTg1IDQ2OC42NzkgNTg1LjkwNEg4My42ODRsNDY4LjY3OS01ODUuOTA0LTg4LjIwMi03MC41ODVMMCAxNjE3LjgwNVY0MjguMjY1bDk1OS45NDQgODMyLjQ0MUwxOTIwIDQyOC4yNjZaTTE5MTkuOTMyIDIyNnY1Mi42MjdsLTk1OS45NDMgODMyLjQ0TC4wNDUgMjc4LjYyOFYyMjZoMTkxOS44ODdaIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiLz4NCjwvc3ZnPg==',
};

const TEXT_PARAM = {
	name: 'text',
	required: false,
	description: '共有時に表示されるテキスト',
};

// 各SNSの定義
// - badge: shields.io のバッジ画像URL
// - shareUrlTemplate: 生成される共有URLの形（説明用。{url} はエンコード済みの共有対象URL）
// - build(url, p): エンコード済みURLとパラメータから共有URLを組み立てる
export const SERVICES = [
	{
		id: 'x',
		name: '𝕏 (X)',
		alt: 'X共有ボタン',
		badge:
			'https://img.shields.io/twitter/url?url=https://x.com/share&style=social&logo=x&label=𝕏で共有する',
		shareUrlTemplate:
			'https://x.com/share?text={text}&url={url}&hashtags={hashtags}&via={via}',
		params: [
			TEXT_PARAM,
			{
				name: 'hashtags',
				required: false,
				description: 'ハッシュタグ（カンマ区切り。`#` と空白は除去される）',
			},
			{ name: 'via', required: false, description: 'Xアカウント ID（@ なし）' },
		],
		build: (url, p) => buildTwitterLike('https://x.com/share', url, p),
	},
	{
		id: 'twitter',
		name: 'Twitter',
		alt: 'twitter共有ボタン',
		badge: `https://img.shields.io/twitter/url?url=https://twitter.com/share&style=social&logo=${LOGOS.twitter}&label=Twitterで共有する`,
		shareUrlTemplate:
			'https://twitter.com/share?text={text}&url={url}&hashtags={hashtags}&via={via}',
		params: [
			TEXT_PARAM,
			{
				name: 'hashtags',
				required: false,
				description: 'ハッシュタグ（カンマ区切り。`#` と空白は除去される）',
			},
			{
				name: 'via',
				required: false,
				description: 'Twitterアカウント ID（@ なし）',
			},
		],
		build: (url, p) => buildTwitterLike('https://twitter.com/share', url, p),
	},
	{
		id: 'facebook',
		name: 'Facebook',
		alt: 'Facebook共有ボタン',
		badge:
			'https://img.shields.io/twitter/url?url=https://www.facebook.com/plugins/share_button.php?&width=102&height=20&style=social&logo=facebook&logoSize=auto&label=Facebookで共有する',
		shareUrlTemplate: 'https://www.facebook.com/sharer/sharer.php?u={url}',
		params: [],
		build: (url) => `https://www.facebook.com/sharer/sharer.php?u=${url}`,
	},
	{
		id: 'line',
		name: 'LINE',
		alt: 'LINE共有ボタン',
		badge: `https://img.shields.io/twitter/url?url=https://social-plugins.line.me/lineit/share&width=102&height=20&style=social&logo=${LOGOS.line}&logoSize=auto&label=LINEで共有する`,
		shareUrlTemplate:
			'https://social-plugins.line.me/lineit/share?url={url}&text={text}',
		params: [TEXT_PARAM],
		build: (url, p) =>
			`https://social-plugins.line.me/lineit/share?url=${url}${p.text ? `&text=${enc(p.text)}` : ''}`,
	},
	{
		id: 'misskey',
		name: 'Misskey (misskey.io)',
		alt: 'misskey共有ボタン',
		badge:
			'https://img.shields.io/twitter/url?url=https://misskey.io/share&style=social&logo=misskey&logoSize=auto&label=misskeyで共有する',
		shareUrlTemplate:
			'https://misskey.io/share?url={url}&title={title}&text={text}',
		params: [
			{
				name: 'title',
				required: false,
				description: '共有時に表示されるタイトル',
			},
			TEXT_PARAM,
		],
		build: (url, p) =>
			`https://misskey.io/share?url=${url}${p.title ? `&title=${enc(p.title)}` : ''}${p.text ? `&text=${enc(p.text)}` : ''}`,
	},
	{
		id: 'pocket',
		name: 'Pocket',
		alt: 'Pocket共有ボタン',
		badge:
			'https://img.shields.io/twitter/url?url=https://getpocket.com/edit&style=social&logo=pocket&logoSize=auto&label=Pocketで共有する',
		shareUrlTemplate: 'https://getpocket.com/edit?url={url}',
		params: [],
		build: (url) => `https://getpocket.com/edit?url=${url}`,
	},
	{
		id: 'email',
		name: 'メール (mailto)',
		alt: 'Email共有ボタン',
		badge: `https://img.shields.io/twitter/url?url=http://mail.google.com&style=social&logo=${LOGOS.email}&logoColor=black&logoSize=auto&label=Emailで共有する`,
		shareUrlTemplate: 'mailto:{to}?body={body}%0D%0A{url}&subject={subject}',
		params: [
			{ name: 'to', required: true, description: '送信先メールアドレス' },
			{ name: 'subject', required: true, description: 'メールの件名' },
			{ name: 'body', required: true, description: 'メールの本文' },
		],
		build: (url, p) =>
			`mailto:${p.to.trim()}?body=${p.body ? `${enc(p.body)}%0D%0A` : ''}${url}&${p.subject ? `subject=${enc(p.subject)}` : ''}`,
	},
];

export const SERVICE_IDS = SERVICES.map((s) => s.id);

function buildTwitterLike(base, url, p) {
	const tags = parseHashtags(p.hashtags).map(enc);
	return `${base}?${p.text ? `text=${enc(p.text)}` : ''}&url=${url}${tags.length ? `&hashtags=${tags.join(',')}` : ''}${p.via ? `&via=${enc(p.via)}` : ''}`;
}

export class ShareInputError extends Error {}

// 入力の検証。問題があれば利用者向けのメッセージで ShareInputError を投げる
export function validateShareInput({ url, services = [], params = {} }) {
	if (!url || !String(url).trim()) {
		throw new ShareInputError('URLを入力してください。');
	}
	for (const id of services) {
		if (!SERVICE_IDS.includes(id)) {
			throw new ShareInputError(
				`未対応のSNSです: ${id}（対応: ${SERVICE_IDS.join(', ')}）`,
			);
		}
	}
	if (services.includes('email')) {
		const p = params.email ?? {};
		const to = String(p.to ?? '').trim();
		if (!to || !p.subject || !p.body) {
			throw new ShareInputError(
				'メールを選択した場合、送信先アドレスと件名と本文を全て入力してください。',
			);
		}
		if (!EMAIL_PATTERN.test(to)) {
			throw new ShareInputError(
				'メールアドレスの形式が正しくありません。\nメールアドレスが正しく入力されているか確認してください。',
			);
		}
	}
}

// 共有ボタンの markdown を生成する
// input: { url, services: ['x', 'line', ...], params: { x: { text, hashtags, via }, ... } }
// 戻り値: [{ id, markdown }]（services に指定した順）
export function buildShareMarkdown(input) {
	validateShareInput(input);
	const url = encodeShareUrl(String(input.url));
	const params = input.params ?? {};
	return input.services.map((id) => {
		const service = SERVICES.find((s) => s.id === id);
		const shareUrl = service.build(url, params[id] ?? {});
		return { id, markdown: `[![${service.alt}](${service.badge})](${shareUrl})` };
	});
}
