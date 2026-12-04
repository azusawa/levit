// The documents the playground starts with, as Markdown, in each language.
import type { Lang } from '../lib/strings';

export interface Samples {
  write: string;
  ai: string;
  together: string;
  comments: string;
}

const en: Samples = {
  write: `## Field notes

Levit keeps your writing as **blocks**: headings, lists, quotes, code and more. Type \`/\` on an empty line to pick one, or select words to make them *italic*, **bold** or a link like [Levit on GitHub](https://github.com/azusawa/levit).

- [x] Try the slash menu
- [ ] Turn this line into a heading with \`# \`
- [ ] Paste something from another page

| Key | Does |
| --- | --- |
| Tab | Next cell, or a new row |
| Shift+Tab | Previous cell |

> Good editors get out of the way.

> [!TIP]
> Type \`/callout\` or \`/toggle\` to add a box like this one, or a toggle like the one below.

<details open>
<summary>A toggle folds its lines away</summary>

Press ▸ to fold or unfold it.
</details>

\`\`\`ts
const editor = createLevitEditor(el);
editor.getJSON();
\`\`\``,
  ai: `## Launch note

our new editor is very lite and it are so easy too add to the app.

Teams can write together, leave comments and ask AI for help without leaving the page.`,
  together: `## Meeting notes

- Agenda: the 0.7 plan
- Decide who writes the docs

Write here and watch the other side.`,
  comments: `## Draft: release notes

This release adds toggles, callouts, and find and replace. Typing in a very long document is now much faster.

Drag a block by its handle, or open the block menu to turn it into another block.`,
};

const ko: Samples = {
  write: `## 작업 노트

Levit은 글을 **블록**으로 다룹니다. 제목, 목록, 인용, 코드 같은 것들입니다. 빈 줄에서 \`/\`를 눌러 블록을 고르거나, 글자를 골라 *기울임*, **굵게**, [GitHub의 Levit](https://github.com/azusawa/levit) 같은 링크로 바꿔 보세요.

- [x] 슬래시 메뉴 써 보기
- [ ] 줄 앞에 \`# \`를 써서 제목으로 바꾸기
- [ ] 다른 페이지의 글 붙여 넣어 보기

| 키 | 하는 일 |
| --- | --- |
| Tab | 다음 칸, 또는 새 행 |
| Shift+Tab | 앞 칸 |

> 좋은 에디터는 글쓰기를 방해하지 않습니다.

> [!TIP]
> \`/콜아웃\`이나 \`/토글\`을 입력하면 이런 상자나 아래 같은 토글을 넣을 수 있습니다.

<details open>
<summary>토글은 아래 줄을 접어 둡니다</summary>

▸를 눌러 접고 펼쳐 보세요.
</details>

\`\`\`ts
const editor = createLevitEditor(el);
editor.getJSON();
\`\`\``,
  ai: `## 출시 안내

우리 새 에디터는 매우 가볍고 앱에 넣기가 아주 쉽습니다 그리고 쓰기도 편합니다.

팀은 페이지를 떠나지 않고 함께 쓰고, 댓글을 달고, AI에게 도움을 받을 수 있습니다.`,
  together: `## 회의 메모

- 안건: 0.7 계획
- 문서를 누가 쓸지 정하기

여기에 써 보고 반대쪽을 보세요.`,
  comments: `## 초안: 릴리스 노트

이번 릴리스에는 토글, 콜아웃, 찾기와 바꾸기가 들어갑니다. 아주 긴 문서에서도 입력이 훨씬 빨라졌습니다.

블록은 핸들을 끌어 옮기고, 블록 메뉴에서 다른 블록으로 바꿉니다.`,
};

const ja: Samples = {
  write: `## 作業メモ

Levitは文章を**ブロック**として扱います。見出し、リスト、引用、コードなどです。空の行で\`/\`を押してブロックを選ぶか、文字を選んで*斜体*、**太字**、[GitHubのLevit](https://github.com/azusawa/levit)のようなリンクにしてみてください。

- [x] スラッシュメニューを試す
- [ ] 行頭に\`# \`と書いて見出しにする
- [ ] ほかのページの文章を貼り付けてみる

| キー | 動き |
| --- | --- |
| Tab | 次のセル、または新しい行 |
| Shift+Tab | 前のセル |

> よいエディターは書くことの邪魔をしません。

> [!TIP]
> \`/コールアウト\`や\`/トグル\`と入力すると、このような囲みや下のようなトグルを入れられます。

<details open>
<summary>トグルは下の行を折りたたみます</summary>

▸を押して折りたたんだり開いたりしてみてください。
</details>

\`\`\`ts
const editor = createLevitEditor(el);
editor.getJSON();
\`\`\``,
  ai: `## リリースのお知らせ

私たちの新しいエディターはとても軽いですしアプリに入れるのがとても簡単ですし書きやすいです。

チームはページを離れずに一緒に書き、コメントを残し、AIに手伝ってもらえます。`,
  together: `## 会議メモ

- 議題：0.7の計画
- ドキュメントを誰が書くか決める

ここに書いて、反対側を見てください。`,
  comments: `## 下書き：リリースノート

今回のリリースでは、トグル、コールアウト、検索と置換が加わります。とても長い文書でも、入力がずっと速くなりました。

ブロックはハンドルをドラッグして移動し、ブロックメニューで別のブロックに変えます。`,
};

export const samples: Record<Lang, Samples> = { en, ko, ja };
