export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
}

function serializeForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

export function accountDeletionPage(
  firebaseConfig: FirebaseWebConfig | null,
  privacyUrl: string,
  nonce: string,
): string {
  const serializedConfig = serializeForScript(firebaseConfig);
  const serializedPrivacyUrl = serializeForScript(privacyUrl);

  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="robots" content="noindex,nofollow" />
  <title>ShareLove 계정 삭제</title>
  <style nonce="${nonce}">
    :root{color-scheme:light;--brand:#ff2d6f;--ink:#191923;--muted:#6f6f7d;--line:#e9e9ef;--bg:#f7f7fa}
    *{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
    main{width:min(100% - 32px,520px);margin:48px auto;background:#fff;border-radius:22px;padding:28px;box-shadow:0 14px 42px rgba(30,30,50,.08)}
    h1{font-size:26px;margin:0 0 12px}p{color:var(--muted);line-height:1.6;margin:8px 0 20px}
    label{display:block;font-weight:700;font-size:14px;margin:18px 0 7px}
    input{width:100%;border:1px solid var(--line);border-radius:12px;padding:13px 14px;font-size:16px}
    button{width:100%;border:0;border-radius:12px;padding:14px;margin-top:14px;font-size:15px;font-weight:800;background:var(--brand);color:#fff;cursor:pointer}
    button.secondary{background:#fff;color:var(--brand);border:1px solid var(--brand)}
    button.danger{background:#b42318}button:disabled{opacity:.5;cursor:not-allowed}
    .hidden{display:none!important}.notice{background:#fff3f6;border-radius:12px;padding:13px 14px;font-size:13px;line-height:1.5;color:#7a2440}
    .consent{display:flex;align-items:flex-start;gap:9px;margin-top:14px;color:var(--muted);font-size:13px;line-height:1.5}.consent input{width:auto;margin-top:3px}
    #status{min-height:24px;margin:16px 0 0;font-size:14px;font-weight:700;color:var(--muted)}#status.error{color:#b42318}
    a{color:var(--brand)}.foot{font-size:12px;margin-top:22px}
  </style>
</head>
<body>
<main>
  <h1>ShareLove 계정 삭제</h1>
  <p>앱을 설치하지 않아도 가입한 전화번호로 본인 확인 후 계정 삭제를 요청할 수 있습니다.</p>
  <div class="notice">프로필, 매칭, 채팅 등 계정 데이터가 삭제됩니다. 안전 및 법적 의무를 위한 신고 기록은 계정 식별자를 분리해 개인정보처리방침에 따라 보관될 수 있습니다. 스토어 구독은 App Store 또는 Google Play에서 별도로 해지해야 합니다.</div>

  <section id="phone-step">
    <label for="phone">가입 전화번호</label>
    <input id="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+821012345678" />
    <label class="consent" for="phone-consent">
      <input id="phone-consent" type="checkbox" />
      <span>본인 확인을 위한 SMS 수신과 전화번호가 인증 및 스팸·악용 방지를 위해 Google에 전송·저장되는 것에 동의합니다. 통신사 요금이 발생할 수 있습니다.</span>
    </label>
    <div id="recaptcha-container"></div>
    <button id="send-code" type="button" disabled>인증번호 받기</button>
  </section>

  <section id="code-step" class="hidden">
    <label for="code">SMS 인증번호</label>
    <input id="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6자리" />
    <button id="delete-account" class="danger" type="button">본인 확인 후 계정 영구 삭제</button>
    <button id="back" class="secondary" type="button">전화번호 다시 입력</button>
  </section>

  <div id="status" role="status" aria-live="polite"></div>
  <p class="foot"><a id="privacy-link" rel="noopener noreferrer">개인정보처리방침</a></p>
</main>

<script nonce="${nonce}" type="module">
  import { initializeApp } from "https://www.gstatic.com/firebasejs/12.14.0/firebase-app.js";
  import { getAuth, RecaptchaVerifier, signInWithPhoneNumber } from "https://www.gstatic.com/firebasejs/12.14.0/firebase-auth.js";

  const firebaseConfig = ${serializedConfig};
  const privacyUrl = ${serializedPrivacyUrl};
  const status = document.getElementById("status");
  const phoneStep = document.getElementById("phone-step");
  const codeStep = document.getElementById("code-step");
  const sendButton = document.getElementById("send-code");
  const deleteButton = document.getElementById("delete-account");
  const phoneConsent = document.getElementById("phone-consent");
  const privacyLink = document.getElementById("privacy-link");
  let confirmationResult = null;
  let recaptchaVerifier = null;

  privacyLink.href = privacyUrl;

  function setBusy(button, busy) {
    button.disabled = busy;
    button.setAttribute("aria-busy", busy ? "true" : "false");
  }

  function show(message, isError = false) {
    status.textContent = message;
    status.classList.toggle("error", isError);
  }

  if (firebaseConfig === null) {
    sendButton.disabled = true;
    show("현재 웹 본인확인 설정을 사용할 수 없습니다. 앱의 고객지원 메뉴를 이용해 주세요.", true);
  } else {
    const auth = getAuth(initializeApp(firebaseConfig));
    auth.languageCode = "ko";
    recaptchaVerifier = new RecaptchaVerifier(auth, "recaptcha-container", {
      size: "normal",
    });
    phoneConsent.addEventListener("change", () => {
      sendButton.disabled = !phoneConsent.checked;
    });

    sendButton.addEventListener("click", async () => {
      const phone = document.getElementById("phone").value.trim();
      if (!phoneConsent.checked) {
        show("전화번호 처리와 SMS 수신에 동의해 주세요.", true);
        return;
      }
      if (!/^\\+[1-9]\\d{7,14}$/.test(phone)) {
        show("국가번호를 포함한 전화번호를 입력해 주세요. 예: +821012345678", true);
        return;
      }
      setBusy(sendButton, true);
      show("인증번호를 보내는 중입니다.");
      try {
        confirmationResult = await signInWithPhoneNumber(auth, phone, recaptchaVerifier);
        phoneStep.classList.add("hidden");
        codeStep.classList.remove("hidden");
        show("SMS로 받은 인증번호를 입력해 주세요.");
      } catch (error) {
        show("인증번호 발송에 실패했습니다. 잠시 후 다시 시도해 주세요.", true);
        await recaptchaVerifier.render().then((widgetId) => {
          if (window.grecaptcha) window.grecaptcha.reset(widgetId);
        });
      } finally {
        setBusy(sendButton, false);
      }
    });

    deleteButton.addEventListener("click", async () => {
      const code = document.getElementById("code").value.trim();
      if (confirmationResult === null || !/^\\d{6}$/.test(code)) {
        show("6자리 인증번호를 입력해 주세요.", true);
        return;
      }
      if (!window.confirm("계정과 서비스 데이터를 영구 삭제할까요? 이 작업은 되돌릴 수 없습니다.")) return;
      setBusy(deleteButton, true);
      show("본인 확인과 계정 삭제를 처리하고 있습니다.");
      try {
        const credential = await confirmationResult.confirm(code);
        const idToken = await credential.user.getIdToken();
        const response = await fetch("/api/account-deletion/confirm", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ idToken, confirmation: "DELETE" }),
        });
        const body = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(body?.error?.message || "계정 삭제 요청에 실패했습니다.");
        }
        phoneStep.remove();
        codeStep.remove();
        show("계정 삭제 요청이 완료되었습니다. 외부 서비스 데이터 삭제는 안전하게 재시도됩니다.");
      } catch (error) {
        show(error instanceof Error ? error.message : "계정 삭제 요청에 실패했습니다.", true);
      } finally {
        setBusy(deleteButton, false);
      }
    });

    document.getElementById("back").addEventListener("click", () => {
      confirmationResult = null;
      document.getElementById("code").value = "";
      codeStep.classList.add("hidden");
      phoneStep.classList.remove("hidden");
      show("");
    });
  }
</script>
</body>
</html>`;
}
