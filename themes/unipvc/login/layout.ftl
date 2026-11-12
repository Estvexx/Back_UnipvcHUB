<#macro page title description kind showIntro=true showMessage=true>
<!DOCTYPE html>
<html lang="pt">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="dark">
  <title>${title} · UNIPVC Hub</title>
  <link rel="icon" href="${url.resourcesPath}/img/brand-mark.png">
  <link rel="stylesheet" href="${url.resourcesPath}/css/styles.css">
  <script src="${url.resourcesPath}/js/prevent-repeat.js" defer></script>
  <script src="${url.resourcesPath}/js/password-visibility.js" defer></script>
</head>
<body class="${kind}">
  <main class="auth-layout">
    <aside class="visual-panel" aria-hidden="true">
      <p class="visual-label">UNIPVC HUB / O TEU CAMPUS</p>
      <p class="visual-title">O teu campus,<br>num só lugar.</p>
      <p class="visual-description">Tudo o que precisas para a vida académica.</p>
      <img class="visual-image" src="${url.resourcesPath}/img/campus-phone.png" alt="">
    </aside>
    <section class="auth-panel">
      <div class="auth-content">
        <div class="brand">
          <div class="brand-orbits" aria-hidden="true"><i></i><i></i><i></i></div>
          <img src="${url.resourcesPath}/img/brand-mark.png" alt="">
          <div class="brand-copy"><p class="brand-name">UNIPVC Hub</p><p class="brand-tag">O teu campus, num só lugar.</p></div>
        </div>
        <div class="form-content">
          <#if showIntro><h1>${title}</h1><p class="subtitle">${description}</p></#if>
          <#if showMessage && message?has_content && !(message.type == 'error' && ((kind == 'login' && messagesPerField.existsError('username', 'password')) || (kind == 'register' && messagesPerField.existsError('username', 'email', 'password', 'password-confirm')) || (kind == 'reset' && messagesPerField.existsError('username')) || (kind == 'update-password' && messagesPerField.existsError('password', 'password-confirm'))))>
            <div class="alert alert-${message.type!'info'}" role="alert">${kcSanitize(message.summary)?no_esc}</div>
          </#if>
          <#nested>
        </div>
      </div>
    </section>
  </main>
</body>
</html>
</#macro>
