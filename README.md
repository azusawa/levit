# Levit (레빗)

[![CI](https://github.com/azusawa/levit/actions/workflows/ci.yml/badge.svg)](https://github.com/azusawa/levit/actions/workflows/ci.yml)

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./brand/levit-logo-dark.svg">
    <img src="./brand/levit-logo.svg" alt="Levit" width="240">
  </picture>
  <br />
  <strong>쓰기는 편하게, 개발은 가볍게</strong>
  <br />
  <i>AI·공동 편집·댓글을 갖춘, 쉽고 가벼운 웹 에디터</i>
</p>

**[웹사이트에서 직접 써 보기](https://azusawa.github.io/levit/ko/)** · [사용법](https://azusawa.github.io/levit/ko/guide/) · [개발 문서](https://azusawa.github.io/levit/ko/docs/)

<p align="center">
  <a href="#features">기능 특징</a> •
  <a href="#quick-start">빠른 시작</a> •
  <a href="#web-component">웹 컴포넌트</a> •
  <a href="#ai-integration">AI 연동</a> •
  <a href="#api-reference">API 레퍼런스</a> •
  <a href="#license">라이선스</a>
</p>

---

## ✨ 핵심 특징 (Key Highlights)

1. **가벼운 본체 (Light)**
   - Web 표준 API(DOM, Selection, InputEvent)와 TypeScript만으로 직접 구현했습니다.
   - AI 기능은 별도 진입점(`@yonailab/levit/ai`)이라 쓸 때만 불러오고, 실시간 공동 편집은 별도 패키지(`@yonailab/levit-yjs`)라 필요할 때 설치합니다.
2. **가져다 쓰기 가장 쉬운 구조 (DX & AX First)**
   - 몇 줄의 코드로 어떤 웹사이트에도 넣을 수 있습니다.
   - `<levit-editor></levit-editor>` 웹 컴포넌트를 지원하여 React, Vue, Svelte, 바닐라 JS 어디서나 HTML 태그 하나로 동작합니다.
   - React(`@yonailab/levit-react`)와 Vue(`@yonailab/levit-vue`) 전용 컴포넌트도 있습니다.
   - **플러그인**으로 블록, 서식, 명령, 단축키를 직접 추가하고, `editor.on('update', ...)` 같은 이벤트로 변경을 받습니다.
3. **AI-Native 설계 (AI 친화적)**
   - 결정론적이고 단순한 JSON 스키마를 지원하여 LLM이 문서를 분석하고 생성하기 매우 쉽습니다.
   - 글 다듬기·이어 쓰기·요약, 서식이 살아 있는 스트리밍, 받아들이기·거절하기 **제안 모드**를 어떤 AI와도 연결해 씁니다(`aiPlugin`).
   - 문서 JSON Schema와 검사 함수로 AI가 정확한 형식의 문서를 만들게 합니다.
   - AI 코딩 에이전트(Cursor, Antigravity, Copilot 등)를 위한 `llms.txt` 표준 지원.
4. **하이브리드 편집 경험 (Modern Hybrid UX)**
   - Notion 스타일의 **슬래시(`/`) 커맨드 메뉴**
   - 텍스트 선택 시 부드럽게 나타나는 **플로팅 버블 툴바 (Floating Bubble Toolbar)** — 굵게·기울임·밑줄·취소선·**형광펜**·**색**·코드·**링크**·제목·인용
   - **글머리표 / 번호 목록** (Enter로 다음 항목, 빈 항목에서 Enter 또는 맨 앞 Backspace로 목록 종료)
   - **중첩 목록**: `Tab`으로 한 단계 들여쓰고 `Shift+Tab`으로 내어 씁니다. 번호는 단계마다 따로 매깁니다.
   - **체크리스트**: `[] ` 또는 `[ ] `로 시작하고, 상자를 누르거나 `Cmd/Ctrl+Enter`로 체크합니다.
   - **표**: 슬래시 메뉴의 `/table`(또는 `/표`)을 고르면 크기 격자가 열려 마우스나 방향키로 크기를 고릅니다. `/table 4x3`처럼 크기(열×행)를 적으면 바로 들어갑니다. `| Name | Price |`처럼 Markdown 표 한 줄을 쓰고 Enter를 눌러도 표가 되고, `Name, Price` 같은 줄들을 선택해 버블 메뉴의 **표로 바꾸기**를 눌러도 됩니다(칸은 탭, 없으면 쉼표로 나눔). `Tab`으로 다음 칸, `Shift+Tab`으로 앞 칸으로 가고, 마지막 칸에서 `Tab`을 누르면 행이 늘어납니다. 커서가 표 안에 있으면 표 위에 **표 도구 막대**가 떠서, 행·열 추가와 삭제, 머리글 행, 표 삭제를 버튼으로 할 수 있습니다(`Alt+F10`으로 키보드 이동). 표 아래와 오른쪽에 나오는 얇은 `+` 막대를 누르면 맨 아래에 행 추가, 맨 오른쪽에 열 추가가 됩니다. 칸 안에서 `Mod+Enter`는 아래에 행 추가, `Mod+Alt+Enter`는 오른쪽에 열 추가, `Mod+Shift+Backspace`는 행 삭제, `Mod+Alt+Backspace`는 열 삭제입니다(Mod는 Mac의 Cmd, 그 밖의 Ctrl). 칸 안에서 `/`를 눌러도 같은 메뉴가 나옵니다. 웹페이지·스프레드시트의 표와 Markdown 표를 붙여 넣어도 표로 들어옵니다.
   - **색**: 글을 선택하고 버블 메뉴의 `A` 버튼을 누르면 **글자색**과 **형광펜 색**을 고르는 팔레트가 열립니다. 회색·갈색·주황·노랑·초록·파랑·보라·분홍·빨강 9색이 있고, 줄 끝의 색상 피커로 아무 색이나 고를 수도 있습니다. 표 도구 막대의 **표 색**으로 칸 배경(**칸 색**)과 표의 선(**선 색**)을 칠합니다. 팔레트에서 고른 색은 다크 모드에서 읽기 좋은 색으로 바뀝니다. Google Docs나 Word에서 붙여 넣은 색은 가장 가까운 팔레트 색이 됩니다.
   - **구분선**(`---`)과 **이미지**: 이미지는 슬래시 메뉴의 `/이미지`(`/image`)로 URL을 넣거나, `uploadImage`를 연결하면 파일 선택·붙여넣기·끌어다 놓기로 올립니다. 이미지를 클릭하거나 바로 옆에서 `←`·`→`로 고르면 위에 **이미지 도구 막대**가 떠서 **대체 텍스트**, 크기(**작게**·**중간**·**전체 폭**), 정렬(왼쪽·가운데·오른쪽), 삭제를 버튼으로 할 수 있습니다(`Alt+F10`으로 키보드 이동).
   - **문단 정렬**: 문단, 제목, 인용을 왼쪽·가운데·오른쪽·양쪽으로 정렬합니다. 버블 메뉴의 정렬 버튼이나 `Mod+Shift+L`·`E`·`R`·`J`로 바꾸고, 정렬된 줄에서 Enter를 누르면 새 줄도 같은 정렬로 이어집니다.
   - **블록 옮기기**: 블록 왼쪽의 `⋮⋮` 핸들을 끌어 옮기거나 `Mod+Shift+↑`·`↓`로 옮깁니다. 핸들을 누르면 **블록 메뉴**가 열려 다른 블록으로 바꾸기, 위·아래로 옮기기, 복제, 삭제를 합니다. 표는 통째로, 목록 항목은 그 아래 중첩 항목과 함께 움직입니다.
   - **콜아웃**: 참고·팁·중요·경고·주의 다섯 종류의 강조 상자입니다. 슬래시 메뉴의 `/콜아웃`이나 줄 첫머리의 `[!warning] `로 만들고, 종류는 블록 메뉴에서 바꿉니다. Markdown에서는 GitHub 알림 문법(`> [!WARNING]`)으로 오갑니다.
   - **토글**: 첫 줄이 제목이고 나머지 줄은 접히는 블록입니다. 슬래시 메뉴의 `/토글`로 만들고, `▸` 버튼이나 `Mod+Enter`로 접고 펼칩니다. HTML과 Markdown에서는 `<details>`로 오갑니다.
   - **멘션과 이모지**: `mentionsPlugin`을 넣으면 `@`를 입력해 사람을 골라 멘션을 넣습니다(사람 목록은 앱이 넘겨줌). `emojiPlugin`을 넣으면 `:ro`처럼 입력해 이모지를 고르거나, `:fire:`처럼 이름을 다 쓰면 바로 🔥로 바뀝니다.
   - **찾기와 바꾸기**: 에디터에서 `Mod+F`를 누르면 오른쪽 위에 찾기 칸이 열립니다. 찾은 곳이 모두 칠해지고 `Enter`·`Shift+Enter`로 다음·이전 항목으로 갑니다. `Mod+Alt+F`나 `▸` 버튼으로 바꿀 내용 칸을 열어 **바꾸기**, **모두 바꾸기**를 합니다(모두 바꾸기도 실행 취소 한 번으로 되돌아감). **대소문자 구분**은 `Aa` 버튼으로 켭니다.
   - **코드 블록 언어** 지정과 문법 강조 연결 지점(`highlightCode`)
   - `# `, `> `, ` ``` `, `- `, `* `, `1. `, `[ ] `, `---` 실시간 마크다운 단축키 자동 변환
   - 한글(CJK) IME 조합 중 글자 중복 입력 현상 완벽 방어
5. **안정적인 입력 처리 (Reliable Input)**
   - 모든 입력(Delete, 단어·줄 삭제, `Shift+Enter` 줄바꿈, 자동 교정)을 문서 모델을 거쳐 처리해, 화면과 저장 데이터가 어긋나지 않습니다.
   - **붙여넣기**: 웹페이지·Google Docs의 HTML, Markdown, 일반 텍스트를 블록과 서식으로 변환합니다(위험한 링크는 제거). 코드 블록에는 일반 텍스트로 붙여 넣습니다.
   - 복사·잘라내기는 목록과 서식을 그대로 유지하고, 밖에서 끌어다 놓은 글은 놓은 위치에 들어갑니다.
   - **글 끌어 옮기기**: 선택한 글을 끌어 다른 곳에 놓으면 서식과 댓글을 그대로 지닌 채 옮겨집니다. Mac은 `Option`, 그 밖에는 `Ctrl`을 누른 채 놓으면 복사됩니다(댓글은 빼고).
   - 확장 프로그램이나 스크립트가 편집 영역을 직접 바꾸면 감지해서 되돌립니다.
   - Chrome 87, Edge 88, Firefox 78, Safari 14 이상에서 동작하며, Chrome, Firefox, Safari(WebKit)에서 자동 테스트로 확인합니다.
6. **공동 편집과 댓글**
   - `@yonailab/levit-yjs`로 여러 사람이 같은 문서를 실시간으로 고칩니다. 다른 사람의 커서와 이름이 보이고, 실행 취소는 내 변경만 되돌립니다.
   - 글에 **댓글**을 달고(`commentsPlugin`), 댓글 내용은 앱이 원하는 곳에 저장합니다.
   - 수만 개 블록의 긴 문서에서도 바뀐 블록만 다시 그려, 입력 속도가 같은 내용의 일반 편집 영역(contenteditable)과 비슷합니다.
7. **다국어와 접근성**
   - 메뉴와 안내 문구는 영어가 기본이고, `messages: ko`(한국어), `messages: ja`(일본어)를 쓰거나 원하는 문구로 바꿉니다.
   - 스크린 리더가 편집 영역, 슬래시 메뉴, 서식 도구 모음을 읽어 줍니다. `Alt+F10`으로 도구 모음에 들어가 키보드만으로 서식을 바꿀 수 있습니다.

---

## 🚀 빠른 시작 (Quick Start)

### 1. 설치
```bash
npm install @yonailab/levit
```

> Levit은 ESM 전용 패키지입니다. 번들러나 `import`로 사용하세요. 서버(SSR)에서 import해도 안전하며, `<levit-editor>`는 브라우저에서만 등록됩니다.

### 2. Vanilla JS / TypeScript에서 사용
```ts
import { createLevitEditor, createBubbleMenu, createSlashMenu, createTableToolbar, createImageToolbar, createSearchPanel, createBlockHandle } from '@yonailab/levit';
import '@yonailab/levit/levit.css';

const container = document.getElementById('editor');

// 에디터 생성
const editor = createLevitEditor(container, {
  placeholder: '내용을 입력하거나 "/" 키를 눌러보세요...',
  onChange: (ed) => {
    console.log('JSON 데이터:', ed.getJSON());
    console.log('순수 텍스트:', ed.getText());
  },
});

// 버블 메뉴 및 슬래시 커맨드 활성화
createBubbleMenu(editor);
createSlashMenu(editor);   // 줄 첫머리나 띄어쓰기 뒤의 "/"로 열고, 이어서 입력하면 걸러짐
createTableToolbar(editor);   // 커서가 있는 표 위에 표 도구 막대
createImageToolbar(editor);   // 고른 이미지 위에 이미지 도구 막대
createSearchPanel(editor);   // Mod+F로 여는 찾기와 바꾸기
createBlockHandle(editor);   // 블록 왼쪽의 ⋮⋮ 핸들: 끌어서 옮기고, 누르면 블록 메뉴
```

### 3. 이미지 업로드와 문법 강조 (선택)
```ts
import hljs from 'highlight.js';

const editor = createLevitEditor(container, {
  // 붙여 넣거나 끌어다 놓은 이미지 파일을 올리고, 받은 URL로 이미지를 넣습니다.
  uploadImage: async (file) => {
    const body = new FormData();
    body.append('file', file);
    const res = await fetch('/api/upload', { method: 'POST', body });
    return (await res.json()).url;
  },
  // 업로드 실패처럼 뒤에서 생긴 오류를 받습니다.
  onError: (error) => console.error(error),
  // 언어가 지정된 코드 블록을 강조합니다. span의 class와 style만 남깁니다.
  highlightCode: (code, language) =>
    hljs.getLanguage(language) ? hljs.highlight(code, { language }).value : code,
});
```

`uploadImage`가 없으면 이미지 파일은 무시되고, 슬래시 메뉴의 **이미지**는 줄 아래에 뜨는 입력 칸에서 URL을 받습니다(Enter나 **넣기**로 넣고, Esc로 닫음).

---

## ⚛️ React / Vue

```bash
npm install @yonailab/levit @yonailab/levit-react   # React 18, 19
npm install @yonailab/levit @yonailab/levit-vue     # Vue 3
```

```tsx
// React
import { useState } from 'react';
import { LevitEditor } from '@yonailab/levit-react';
import { ko, type DocumentData } from '@yonailab/levit';
import '@yonailab/levit/levit.css';

export function Note() {
  const [doc, setDoc] = useState<DocumentData>();
  return <LevitEditor value={doc} onChange={setDoc} messages={ko} />;
}
```

```vue
<!-- Vue -->
<script setup lang="ts">
import { ref } from 'vue';
import { LevitEditor } from '@yonailab/levit-vue';
import type { DocumentData } from '@yonailab/levit';
import '@yonailab/levit/levit.css';

const doc = ref<DocumentData>();
</script>

<template>
  <LevitEditor v-model="doc" />
</template>
```

에디터 옵션은 그대로 props로 넘기고, 메뉴는 기본으로 켜집니다. 직접 화면을 구성하려면 `useLevitEditor()`를 씁니다.
자세한 내용은 [React 패키지](packages/react/README.md), [Vue 패키지](packages/vue/README.md) 문서를 보세요.

---

## 🧩 웹 컴포넌트 (`<levit-editor>`)

별도의 번들러 설정 없이 HTML 파일에 직접 삽입할 수 있습니다:

```html
<!-- CDN 링크 삽입 -->
<script type="module" src="https://unpkg.com/@yonailab/levit/dist/index.js"></script>
<link rel="stylesheet" href="https://unpkg.com/@yonailab/levit/dist/levit.css">

<!-- 어디서나 태그 하나로 사용 -->
<levit-editor placeholder="작성해주세요..."></levit-editor>

<script>
  const editor = document.querySelector('levit-editor');
  editor.addEventListener('input', (e) => {
    console.log('문서 데이터:', e.detail.json);
  });
</script>
```

- 버블 메뉴, 슬래시 메뉴, 표 도구 막대, 이미지 도구 막대, 찾기와 바꾸기 패널, 블록 핸들이 기본으로 붙습니다. `bubble-menu="false"`, `slash-menu="false"`, `table-toolbar="false"`, `image-toolbar="false"`, `search-panel="false"`, `block-handle="false"`로 뺄 수 있습니다. React·Vue 컴포넌트에서는 `tableToolbar`, `imageToolbar`, `searchPanel`, `blockHandle` 옵션으로 끕니다.
- `lang="ko"`/`"ja"`로 메뉴 언어를 정합니다. 나중에 바꾸면 같은 내용으로 새 `editor`를 만듭니다. 요소를 다른 곳으로 옮겨도 같은 에디터가 유지되고, 제거한 뒤에도 `getJSON()`으로 문서를 얻습니다.
- 에디터 전체 기능은 `editor` 속성으로 씁니다(`el.editor.getJSON()` 등).

---

## 🤖 AI 연동 (AI-Native Integration)

AI 기능은 별도 진입점 `@yonailab/levit/ai`에 있어서, 쓰지 않으면 번들에 들어가지 않습니다.
Levit은 AI 서비스를 직접 부르지 않습니다. **`provider` 함수 하나**를 연결하면 OpenAI, Claude, 사내 모델 무엇이든 쓸 수 있습니다.

```ts
import { createLevitEditor, ko } from '@yonailab/levit';
import { aiPlugin, runAICommand } from '@yonailab/levit/ai';

const editor = createLevitEditor(container, {
  messages: ko,
  plugins: [
    aiPlugin({
      // 앱 서버를 거쳐 AI를 부르고, 답을 Markdown 텍스트 스트림으로 돌려줍니다.
      // API 키는 서버에만 두세요.
      provider: async function* ({ command, prompt, text, before, after, signal }) {
        const res = await fetch('/api/ai', {
          method: 'POST',
          body: JSON.stringify({ command, prompt, text, before, after }),
          signal, // Esc를 누르면 요청도 멈춥니다.
        });
        const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
        for (;;) {
          const { value, done } = await reader.read();
          if (done) return;
          yield value;
        }
      },
    }),
  ],
});

await runAICommand(editor, 'improve'); // 메뉴 대신 코드로 실행
```

- **글 다듬기 · 이어 쓰기 · 요약**: 슬래시(`/`) 메뉴와 버블 메뉴(✨)에 추가됩니다. `commands`로 번역 같은 명령을 더할 수 있습니다.
- **서식까지 실시간으로**: 답변이 도착하는 동안 제목·목록·굵게가 바로 서식으로 보입니다(`streamMarkdown`). 답변 전체가 실행 취소 한 번으로 되돌아가고, `Esc`로 멈춥니다.
- **제안 모드**: "다듬기"는 바로 덮어쓰지 않고 바뀐 단어만 <del>지운 글</del>·<ins>새 글</ins>로 보여 줍니다. 옆에 뜨는 버튼, `Cmd/Ctrl+Shift+Enter`(받아들이기) / `Cmd/Ctrl+Shift+Backspace`(거절하기), 또는 `editor.commands.acceptSuggestions()`로 고릅니다.
- **문서 규격**: `getDocumentSchema()`는 Levit 문서의 JSON Schema를 줍니다(파일로도 `@yonailab/levit/document.schema.json`). AI에게 구조화 출력 형식으로 주면 Markdown 대신 문서 JSON을 바로 만들게 할 수 있고, `validateDocument()`로 넣기 전에 검사합니다(위험한 링크·이미지 주소도 걸러냄).

```ts
import { getDocumentSchema, validateDocument } from '@yonailab/levit/ai';

const result = validateDocument(jsonFromAI);
if (result.valid) editor.setJSON(jsonFromAI);
else console.warn(result.errors); // [{ path: '$.blocks[2].attrs.level', message: 'must be an integer from 1 to 6' }]
```

기존 `getAIContext()`(문서와 선택한 글)와 `streamAIResponse()`(글자 그대로 넣기)도 계속 쓸 수 있습니다.

---

## 👥 공동 편집과 댓글

### 실시간 공동 편집 (Yjs)

```bash
npm install @yonailab/levit @yonailab/levit-yjs yjs
```

```ts
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { bindYjs } from '@yonailab/levit-yjs';

const ydoc = new Y.Doc();
const provider = new WebsocketProvider('wss://example.com', 'room-1', ydoc);
provider.once('sync', () => {
  bindYjs(editor, ydoc.getArray('blocks'), {
    awareness: provider.awareness,           // 다른 사람의 커서 보이기
    user: { name: '민지', color: '#e11d48' },
  });
});
```

- 동시에 같은 문단을 고쳐도 모두 같은 결과로 합쳐집니다. 다른 사람이 앞에 글을 넣어도 내 커서는 같은 글자 옆에 남습니다.
- 실행 취소는 내가 한 변경만 되돌립니다. 한글 조합 중에 들어온 변경은 조합이 끝난 뒤 반영합니다.
- 코어는 Yjs에 의존하지 않습니다. 다른 방법으로 위치를 주고받는다면 `createRemoteCursors(editor)`로 커서만 그릴 수 있습니다.
- 자세한 내용은 [`@yonailab/levit-yjs` README](packages/yjs/README.md)를 보세요.

### 댓글

```ts
import { commentsPlugin, getComments } from '@yonailab/levit';

const editor = createLevitEditor(el, {
  plugins: [commentsPlugin({
    onAdd: ({ id, text }) => threads.create(id, text),   // 댓글 내용은 앱이 저장
    onSelect: (ids) => sidebar.highlight(ids),            // 커서가 들어간 댓글
  })],
});

editor.commands.addComment();          // 선택한 글에 댓글 (버블 메뉴의 💬 버튼과 같음)
editor.commands.removeComment(id);
editor.commands.selectComment(id);     // 사이드바에서 누른 댓글의 글 선택
getComments(editor);                   // [{ id, text, from, to }] 문서 순서대로
```

- 에디터는 댓글이 달린 위치만 기억하고, 내용·작성자·답글은 앱이 id로 관리합니다. Yjs를 쓰면 위치도 함께 공유됩니다.
- 댓글이 겹쳐도 됩니다. 댓글 끝에 이어 쓴 글은 댓글에 들어가지 않고, HTML·Markdown으로 내보낼 때는 빠집니다.

### 멘션과 이모지

```ts
import { mentionsPlugin, emojiPlugin, getMentions } from '@yonailab/levit';

const editor = createLevitEditor(el, {
  plugins: [
    // 목록을 주면 이름으로 걸러 보여 줌. 함수(Promise도 됨)를 주면 서버에서 찾을 수 있음
    mentionsPlugin({ items: (query) => api.searchPeople(query) }),   // [{ id, label, description?, icon? }]
    emojiPlugin(),   // 자주 쓰는 이모지 목록이 들어 있음. emojiPlugin({ emoji: [{ emoji: '🦄', name: 'unicorn' }] })로 바꿈
  ],
});

editor.commands.insertMention({ id: 'u1', label: '김민수' });   // 커서 자리에 멘션
getMentions(editor);   // [{ id, label, blockId, offset }] 문서 순서대로 (알림 보내기 등에)
```

- 줄 첫머리나 띄어쓰기 뒤에서 `@`를 입력하면 사람 목록이 열리고, 더 입력하면 좁혀집니다. 방향키와 `Enter`(또는 `Tab`)나 마우스로 고르면 `@이름`이 멘션으로 들어가고 뒤에 띄어쓰기가 붙습니다. 메일 주소처럼 단어 안의 `@`에서는 열리지 않습니다.
- 멘션은 `Backspace`·`Delete` 한 번에 통째로 지워지고, 커서가 멘션 글자 중간에 멈추지 않아 멘션 안에 글이 섞이지 않습니다. 문서에는 사람의 id와 이름이 함께 저장되고, HTML에는 `<span class="levit-mention" data-mention-id="…">`로, Markdown에는 `@이름`으로 나갑니다.
- 이모지는 `:` 다음에 두 글자 이상 입력하면 목록이 열립니다. 그래서 `10:30`이나 `:)`는 입력한 그대로 둡니다.
- 같은 팝업으로 `#태그` 같은 자동완성을 직접 만들 수도 있습니다: `createAutocomplete(editor, { char: '#', label: '태그', items, onSelect })`. 슬래시 메뉴도 이 팝업으로 만들어져 있습니다.

---

## 🔄 포맷 변환 (Serializers)

```ts
import {
  documentToJSON,
  documentFromJSON,
  documentToMarkdown,
  markdownToDocument,
  documentToHTML,
  htmlToDocument,
} from '@yonailab/levit';

// 마크다운 양방향 변환
const md = documentToMarkdown(editor.getJSON());
const docFromMd = markdownToDocument('# 제목\n\n**굵은 텍스트**');

// HTML 양방향 변환
const html = documentToHTML(editor.getJSON());
const docFromHtml = htmlToDocument('<h1>제목</h1><p>본문</p>');
```

표는 HTML `<table>`과 GitHub 형식의 Markdown 표(`| a | b |`)로 오갑니다. 코드로 표를 다룰 때는 이렇게 씁니다.

```ts
editor.chain().insertTable(3, 3).run();   // 3행 3열, 첫 행은 머리글
editor.chain().convertToTable().run();    // 선택한 줄들을 표로(탭, 없으면 쉼표로 칸을 나눔)
editor.chain().addRowAfter().run();       // addRowBefore, addColumnBefore/After
editor.chain().deleteColumn().run();      // deleteRow, deleteTable, toggleHeaderRow
editor.isInTable();                       // 캐럿이 표 안에 있는지
```

---

## 🔌 플러그인과 이벤트

플러그인 하나로 블록 종류, 서식, 명령, 단축키, 입력 단축키, 슬래시 메뉴 항목을 추가합니다.
블록과 서식마다 HTML·Markdown 변환 방법도 정할 수 있습니다.

```ts
import { createLevitEditor, type LevitPlugin } from '@yonailab/levit';

const callout: LevitPlugin = {
  name: 'callout',
  blocks: [{
    type: 'callout',
    tag: 'aside',
    className: 'my-callout',
    toHTML: (block, content) => `<aside class="callout">${content}</aside>`,
    parseHTML: (el) => (el.matches('aside.callout') ? {} : null),
  }],
  commands: {
    setCallout: () => (tr) => void tr.setBlockType('callout'),
  },
  keymap: { 'Mod-Shift-c': (editor) => editor.commands.setCallout() },
  slashItems: [{
    id: 'callout', title: 'Callout', description: 'A highlighted note', icon: '💡',
    action: (editor) => editor.commands.setCallout(),
  }],
};

const editor = createLevitEditor(container, { plugins: [callout] });

// 이벤트: update, selectionUpdate, transaction, focus, blur, destroy
const stop = editor.on('update', ({ editor }) => save(editor.getJSON()));
editor.getHTML();      // 플러그인 블록까지 포함한 HTML
editor.isActive('bold'); // 선택한 글이 굵은지
```

이미지처럼 글이 없는 블록은 `atom: true`와 `render(block, el)`로 직접 그립니다.

명령에서 블록을 직접 바꿀 때는 `tr.editBlock(id)`로 그 블록의 사본을 받아 바꿉니다. 문서의 블록은 얼려(freeze) 있어서
`tr.doc.blocks[i]`를 바로 바꾸면 오류가 납니다. 바뀌지 않은 블록은 이전 상태와 같은 객체로 남아, 긴 문서에서도 바뀐 블록만 다시 그립니다.

```ts
commands: {
  setColor: (color: string) => (tr) => {
    const block = tr.editBlock(tr.selection.head.blockId);
    if (!block) return false;
    block.attrs = { ...block.attrs, color };
  },
},
```

---

## 🌐 다국어와 ♿ 접근성

```ts
import { createLevitEditor, ko, ja } from '@yonailab/levit';

createLevitEditor(container, { messages: ko });                 // 한국어
createLevitEditor(container, { messages: ja });                 // 일본어
createLevitEditor(container, { messages: { bold: 'Gras' } });   // 일부 문구만 바꾸기
```

웹 컴포넌트는 `<levit-editor lang="ko">`로 한국어, `lang="ja"`로 일본어를 씁니다.

- 편집 영역은 스크린 리더에 "여러 줄 텍스트 입력란"으로 알려집니다.
- 슬래시 메뉴는 방향키로 고르는 항목을 읽어 줍니다.
- 글을 선택하고 `Alt+F10`을 누르면 서식 도구 모음으로 이동합니다. 방향키로 버튼을 고르고, `Enter`로 적용하고, `Esc`로 글로 돌아갑니다. 켜진 서식은 "눌림"으로 읽어 줍니다. 코드 블록 안에서 `Alt+F10`을 누르면 언어 표시로 가고, `Enter`로 언어를 바꿉니다. 표 안에서 `Alt+F10`을 누르면 표 도구 막대로 갑니다.

---

## 🎨 모던 테마 및 커스터마이징

모든 색은 CSS 변수(`--levit-*`)로 정해져 있어, 변수만 바꾸면 테마 전체가 바뀝니다:

```css
:root {
  --levit-bg: #ffffff;
  --levit-text: #0f172a;
  --levit-primary: #2563eb;
  --levit-radius: 8px;
}

/* 다크 모드 */
[data-theme="dark"] {
  --levit-bg: #090d16;
  --levit-text: #f1f5f9;
}
```

어두운 페이지 안의 일부만 밝게 두려면 그 요소에 `data-theme="light"`를 붙입니다.

| 변수 | 용도 |
|---|---|
| `--levit-bg`, `--levit-surface`, `--levit-border` | 배경, 메뉴 배경, 테두리 |
| `--levit-text`, `--levit-text-muted`, `--levit-placeholder` | 글자, 흐린 글자, 안내 문구 |
| `--levit-primary`, `--levit-primary-hover`, `--levit-on-primary` | 강조색, 강조색 위 글자(체크 표시) |
| `--levit-selection`, `--levit-highlight` | 선택 영역, 형광펜 |
| `--levit-code-bg`, `--levit-code-text`, `--levit-quote-border` | 코드, 인용 |
| `--levit-danger` | 잘못된 입력(링크 주소) |
| `--levit-comment-bg`, `--levit-comment-active-bg`, `--levit-comment-border` | 댓글이 달린 글 |
| `--levit-suggestion-insert-bg`, `--levit-suggestion-insert-text`, `--levit-suggestion-delete-text` | AI 제안(넣을 글, 지울 글) |
| `--levit-font-sans`, `--levit-font-mono`, `--levit-radius`, `--levit-shadow` | 글꼴, 모서리, 그림자 |

변수는 상속되므로 `.levit-editor-root`에 지정하면 그 에디터에만 적용됩니다. 메뉴는 `body`에 붙으므로 메뉴까지 바꾸려면 `:root`에 지정하세요.

### 글자색·형광펜 색·칸 색·선 색

문서에는 색 이름(`red`)이 저장되고, 화면에는 테마 변수(`--levit-color-red`, `--levit-bg-red`)로 그려집니다. 그래서 같은 문서가 라이트와 다크에서 모두 읽힙니다. 색상 피커로 고른 색(`#e03131`)은 그대로 저장되고, 어느 테마에서나 같은 색으로 보입니다.

```ts
editor.chain().setColor('red').run();             // 글자색: 이름 또는 '#e03131'
editor.chain().setHighlight('blue').run();        // 형광펜 색; setHighlight()는 노랑
editor.chain().setCellBackground('green').run();  // 선택한 표 칸의 배경
editor.chain().setTableBorder('blue').run();      // 커서가 있는 표의 선 전체
editor.chain().unsetColor().unsetHighlight().run();
editor.chain().setCellBackground(null).run();
editor.chain().setTableBorder(null).run();
editor.getActiveColor('text');                    // 'red', '#e03131' 또는 null ('background'는 형광펜)
editor.getCellBackground();
editor.getTableBorder();
```

| 변수 | 용도 |
|---|---|
| `--levit-color-gray` … `--levit-color-red` | 글자색과 표의 선 색 9가지 |
| `--levit-bg-gray` … `--levit-bg-red` | 형광펜과 칸 배경 9가지 |

- 팔레트의 색은 `colors` 옵션으로 고릅니다: `colors: ['red', 'blue', { name: 'brand', label: '브랜드' }]`. 직접 만든 이름(`brand`)은 `--levit-color-brand`와 `--levit-bg-brand`를 CSS에 정해 두세요.
- `colorPicker: false`로 색상 피커를 뺄 수 있습니다. 웹 컴포넌트는 `color-picker="false"`, React·Vue 컴포넌트는 `colors`, `colorPicker` 옵션을 받습니다.
- HTML로 내보내면 색 이름(`data-color`)과 실제 색(`style`)을 함께 써서, 메일처럼 Levit CSS가 없는 곳에서도 색이 보입니다. Markdown에는 색을 나타낼 문법이 없어 글자만 남습니다.

### 이미지 크기·정렬·대체 텍스트

이미지를 고르면(클릭, 또는 바로 옆에서 `←`·`→`) 테두리가 생기고, 그 위에 **이미지 도구 막대**가 뜹니다. 고른 이미지는 `Backspace`·`Delete`로 지우고, 그대로 글을 치거나 Enter를 누르면 이미지 아래 새 줄에 써집니다.

```ts
editor.chain().updateImage({ size: 'medium', align: 'center', alt: '노을' }).run();
editor.chain().updateImage({ size: null, align: 'left' }).run();   // 원래 크기, 왼쪽 정렬(기본)
editor.getSelectedImage();   // { src, alt, size: 'medium' | null, align: 'center' } 또는 null
```

- 크기는 `'small'`(**작게**, 에디터 폭의 4분의 1), `'medium'`(**중간**, 절반), `'full'`(**전체 폭**)입니다. 크기가 없으면 이미지 원래 크기로, 에디터 폭을 넘지 않게 보입니다. 도구 막대에서 눌린 크기를 한 번 더 누르면 원래 크기로 돌아갑니다.
- 정렬은 `'left'`(기본), `'center'`, `'right'`입니다.
- **대체 텍스트**는 이미지를 볼 수 없는 사람(스크린 리더)에게 읽어 주는 설명입니다. 도구 막대의 **대체 텍스트**를 누르면 버튼 자리에 입력 칸이 나오고, Enter나 **저장**으로 저장, Esc로 취소합니다.
- HTML로 내보내면 `data-size`·`data-align`과 함께 `style`도 써서, Levit CSS가 없는 곳에서도 크기와 정렬이 보입니다. Markdown에는 이를 나타낼 문법이 없어 이미지만 남습니다.

### 문단 정렬

문단, 제목, 인용은 왼쪽(기본)·가운데·오른쪽·양쪽으로 정렬할 수 있습니다. 목록, 코드 블록, 표는 정렬하지 않습니다.

```ts
editor.chain().setTextAlign('center').run();   // 선택한 줄들. 'left'면 정렬을 뺌
editor.getTextAlign();   // 선택한 줄들의 정렬 'left' | 'center' | 'right' | 'justify', 서로 다르거나 정렬할 수 없으면 null
editor.canSetTextAlign();   // 선택에 정렬할 수 있는 줄이 있으면 true
```

- 버블 메뉴의 **왼쪽 정렬**, **가운데 정렬**, **오른쪽 정렬**, **양쪽 정렬** 버튼과 단축키 `Mod+Shift+L`·`E`·`R`·`J`(Google Docs와 같음)로도 바꿉니다.
- 문서에는 `attrs.align`(`'center'`, `'right'`, `'justify'`)으로 남고, 왼쪽은 따로 적지 않습니다.
- HTML로 내보내면 `style="text-align: center"`로 쓰고, 붙여 넣은 HTML의 `text-align`이나 `align` 속성도 읽습니다. Markdown에는 정렬 문법이 없어 글자만 남습니다.

### 블록 옮기기

`createBlockHandle(editor)`를 붙이면 마우스를 올린 블록 왼쪽에 `⋮⋮` 핸들이 나옵니다. 핸들을 끌어 놓으면 블록이 그 자리로 옮겨지고(파란 선이 놓일 자리를 보여 줌), 핸들을 누르면 **블록 메뉴**가 열립니다.

- 블록 메뉴에서는 본문·제목·목록·인용·코드 블록으로 **바꾸기**, **위로 옮기기**, **아래로 옮기기**, **복제**, **삭제**를 합니다. 선택한 블록들 중 하나의 핸들을 누르면 선택한 블록 모두에 적용됩니다. 메뉴는 방향키, `Home`·`End`, `Enter`, `Esc`로도 씁니다.
- 키보드로는 `Mod+Shift+↑`·`↓`(Notion과 같음)로 커서가 있는 블록이나 선택한 블록들을 한 칸씩 옮깁니다. 문서 맨 위나 맨 아래에서는 브라우저의 원래 동작(처음·끝까지 선택)을 그대로 둡니다.
- 표는 통째로 움직이고, 목록 항목은 그 아래 중첩 항목과 함께 움직입니다. 옮기기 한 번은 실행 취소 한 번으로 되돌아갑니다.

```ts
editor.chain().moveBlocksUp().run();   // 선택한 블록들을 한 칸 위로(moveBlocksDown은 아래로)
editor.chain().moveBlock(blockId, 0).run();   // 블록을 자리(블록 사이의 번호, 0은 맨 앞)로 옮김
editor.chain().moveSelection({ blockId, offset: 0 }).run();   // 선택한 글을 그 자리로 옮기고 선택을 유지. { copy: true }를 더하면 복사
editor.chain().duplicateBlock(blockId).run();   // 바로 아래에 복사본(새 id, 댓글은 빼고)을 넣고 커서를 그리로
editor.chain().deleteBlock(blockId).run();   // 블록을 지움. id를 빼면 선택한 블록들
```

### 찾기와 바꾸기

`createSearchPanel(editor)`를 붙이면 에디터 안에서 `Mod+F`(Mac은 `Cmd+F`, 그 밖은 `Ctrl+F`)로 브라우저 찾기 대신 Levit의 찾기 칸이 열립니다. `Mod+Alt+F`는 바꿀 내용 칸까지 함께 엽니다.

- 글을 선택한 채 열면 그 글로 찾습니다. 커서 다음에 있는 항목부터 시작하고, 칸 옆에 `5개 중 2번째`처럼 몇 번째인지 보여 줍니다.
- `Enter`는 다음 항목, `Shift+Enter`는 이전 항목입니다(끝에서 처음으로 돌아감). `Esc`로 닫으면 지금 항목이 에디터에서 선택됩니다.
- **바꾸기**(바꿀 내용 칸에서 `Enter`)는 지금 항목을 바꾸고 다음 항목으로 갑니다. **모두 바꾸기**는 한 번에 바꾸고, 실행 취소 한 번으로 모두 되돌립니다. 바꾼 글에는 원래 글 첫 글자의 서식(굵게, 링크, 색 등)이 그대로 남습니다.
- 대소문자는 구분하지 않는 것이 기본입니다. **대소문자 구분**(`Aa`)을 누르면 정확히 같은 글만 찾습니다.
- 찾은 곳은 CSS Custom Highlight API로 칠해서 문서와 화면의 글은 그대로입니다. 색은 `--levit-search-match`, 지금 항목은 `--levit-search-current`로 바꿉니다. 이 API가 없는 브라우저에서는 칠하지 않고, 개수 표시·이동·바꾸기는 똑같이 됩니다.
- 읽기 전용(`setEditable(false)`)일 때는 찾기만 됩니다.

```ts
const search = createSearchPanel(editor);
search.open({ replace: true });   // 코드에서 열기
search.matches;                   // [{ blockId, from, to, text }, ...]
search.replaceAll('새 글');        // 바꾼 개수

// 화면 없이 쓰기
import { findMatches, replaceMatches } from '@yonailab/levit';
const found = findMatches(editor.state.doc, 'levit', { caseSensitive: false });
const tr = editor.state.tr;
replaceMatches(tr, found, 'Levit');
editor.dispatch(tr);
```

---

## 🔒 보안

Levit은 화면에 그리고, 붙여넣기를 읽고, HTML로 내보내는 모든 단계에서 위험한 내용을 걸러 냅니다.

- `javascript:` 같은 위험한 링크와 SVG 이미지 주소를 막습니다.
- 붙여 넣은 HTML의 `script`, `iframe`, 이벤트 속성을 버리고, 내보내는 HTML은 모두 이스케이프합니다.
- 문법 강조 결과에서는 `span`의 class와 style만 남깁니다.

그래도 앱에서 꼭 해야 할 일이 있습니다.

1. **서버에서 다시 검사하세요.** 브라우저의 검사는 우회할 수 있습니다. 공격자는 에디터를 거치지 않고 문서 JSON이나 HTML을 서버로 바로 보낼 수 있으므로, 저장하거나 다른 사람에게 보여 줄 때 서버에서 `documentFromJSON` → `documentToHTML`로 다시 만들거나 HTML 정화 도구를 거치세요.
2. **Content-Security-Policy를 쓰세요.** 에디터는 인라인 스크립트나 `eval`이 필요 없습니다. 예: `Content-Security-Policy: script-src 'self'; object-src 'none'; base-uri 'none'`
3. **플러그인과 옵션은 믿을 수 있는 코드만 넣으세요.** 플러그인, `highlightCode`, `uploadImage`는 앱의 코드로 실행됩니다. 플러그인의 `toHTML`, `render`, `attributes`에 문서 데이터(블록·서식 attrs)를 넣을 때는 직접 이스케이프하고, `style`, `srcdoc`, `srcset`에는 넣지 마세요.

공동 편집에서는 다른 사람이 보낸 문서와 이름도 남이 쓴 데이터입니다. 이름은 글자로만 보이고 커서 색은 CSS 색만 받지만, 누가 어떤 문서에 들어올 수 있는지는 Yjs 서버에서 정하고, 저장할 때는 위의 1번처럼 서버에서 검사하세요.

Trusted Publishing으로 바꾼 뒤 배포하는 버전에는 GitHub Actions에서 빌드됐다는 provenance 서명이 붙습니다(`npm audit signatures`로 확인).
취약점은 [SECURITY.md](SECURITY.md)의 방법으로 비공개 신고해 주세요.

---

## 🛠️ 개발에 참여하기

Levit은 TDD로 개발하며, 단위 테스트와 실제 Chrome에서 도는 E2E 테스트를 푸시와 PR마다 GitHub Actions가 실행합니다.
개발 환경과 테스트 방법은 [CONTRIBUTING.md](CONTRIBUTING.md)를 보세요.

---

## 📄 라이선스 (License)

본 프로젝트는 [MIT License](LICENSE)에 따라 배포됩니다.
