import { accountDeletionPage } from '../public/accountDeletionPage';

describe('accountDeletionPage', () => {
  it('Firebase 설정과 개인정보처리방침 URL을 스크립트 탈출 없이 직렬화한다', () => {
    const html = accountDeletionPage(
      {
        apiKey: '</script><script>alert(1)</script>',
        authDomain: 'sharelove.firebaseapp.com',
        projectId: 'sharelove-prod',
        appId: 'app-id',
      },
      'https://sharelove.example.org/privacy?next=</script>',
      'test-nonce',
    );

    expect(html).toContain('nonce="test-nonce"');
    expect(html).toContain('\\u003c/script>');
    expect(html).not.toContain('</script><script>alert(1)</script>');
    expect(html).toContain('/api/account-deletion/confirm');
    expect(html).toContain('firebasejs/12.14.0/firebase-auth.js');
    expect(html).toContain('Google에 전송·저장되는 것에 동의합니다');
    expect(html).toContain('id="send-code" type="button" disabled');
    expect(html).not.toContain('.style.display');
    expect(html).not.toContain('status.style');
  });

  it('Firebase Web 설정이 없으면 삭제 버튼을 비활성화한다', () => {
    const html = accountDeletionPage(null, '', 'nonce');

    expect(html).toContain('const firebaseConfig = null;');
    expect(html).toContain('sendButton.disabled = true');
  });
});
