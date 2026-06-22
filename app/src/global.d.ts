// React 19 + @types/react@19 에서는 글로벌 JSX 네임스페이스가 제거되었습니다.
// 기존 코드와의 호환성을 위해 글로벌 선언을 다시 추가합니다.
import type { JSX as ReactJSX } from 'react';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface Element extends ReactJSX.Element {}
    interface IntrinsicElements extends ReactJSX.IntrinsicElements {}
  }
}
