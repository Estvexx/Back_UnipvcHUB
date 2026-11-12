<#import "layout.ftl" as layout>
<@layout.page title="Esqueceste-te da palavra-passe?" description="Indica o teu e-mail institucional ou utilizador." kind="reset">
  <form id="kc-reset-password-form" action="${url.loginAction}" method="post">
    <div class="field <#if messagesPerField.existsError('username')>has-error</#if>">
      <label for="username"><#if !realm.loginWithEmailAllowed>Nome de utilizador<#elseif !realm.registrationEmailAsUsername>E-mail ou utilizador<#else>E-mail institucional</#if></label>
      <input id="username" name="username" type="text" autocomplete="username" value="${(auth.attemptedUsername!'')}" placeholder="nome@unipvc.pt ou utilizador" autofocus aria-invalid="${messagesPerField.existsError('username')?c}" <#if messagesPerField.existsError('username')>aria-describedby="reset-username-error"</#if>>
      <#if messagesPerField.existsError('username')><p id="reset-username-error" class="field-error">${kcSanitize(messagesPerField.get('username'))?no_esc}</p></#if>
    </div>
    <p class="reset-request-error" role="alert" hidden>Não foi possível concluir o pedido. Verifica a ligação e tenta novamente.</p>
    <button class="btn" type="submit">Enviar ligação</button>
  </form>
  <p class="footer"><a href="${url.loginUrl}">Voltar ao início de sessão</a></p>
  <script src="${url.resourcesPath}/js/reset-password.js" defer></script>
</@layout.page>
