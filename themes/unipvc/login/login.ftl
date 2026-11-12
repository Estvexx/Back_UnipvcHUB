<#import "layout.ftl" as layout>
<#if message?? && message.type == "success" && message.summary == msg("emailSentMessage")>
<@layout.page title="Verifica o teu email" description="" kind="reset" showIntro=false showMessage=false>
  <section class="reset-email-status" aria-labelledby="reset-email-title">
    <h1 id="reset-email-title" tabindex="-1">Verifica o teu email</h1>
    <p>Se existir uma conta associada a esse endereço, vais receber um link para redefinir a tua palavra-passe.</p>
    <p>Se o email demorar a chegar, verifica a pasta de spam.</p>
    <p class="footer"><a href="${url.loginRestartFlowUrl!url.loginUrl}">Voltar ao login</a></p>
  </section>
</@layout.page>
<#else>
<@layout.page title="Bem-vindo ao campus" description="Entra com as tuas credenciais institucionais." kind="login">
  <#if realm.password>
    <form action="${url.loginAction}" method="post" novalidate>
      <#if !usernameHidden??>
        <div class="field <#if messagesPerField.existsError('username','password')>has-error</#if>">
          <label for="username"><#if !realm.loginWithEmailAllowed>Nome de utilizador<#elseif !realm.registrationEmailAsUsername>Nome de utilizador ou e-mail<#else>E-mail institucional</#if></label>
          <input id="username" name="username" type="text" autocomplete="username" placeholder="nome@unipvc.pt" value="${(login.username!'')}" autofocus aria-invalid="${messagesPerField.existsError('username','password')?c}" <#if messagesPerField.existsError('username','password')>aria-describedby="login-error"</#if>>
          <#if messagesPerField.existsError('username','password')><p id="login-error" class="field-error">${kcSanitize(messagesPerField.getFirstError('username','password'))?no_esc}</p></#if>
        </div>
      </#if>
      <div class="field <#if messagesPerField.existsError('username','password')>has-error</#if>">
        <label for="password">Palavra-passe</label>
        <input id="password" name="password" type="password" autocomplete="current-password" placeholder="••••••••••••" aria-invalid="${messagesPerField.existsError('username','password')?c}" <#if usernameHidden?? && messagesPerField.existsError('username','password')>aria-describedby="login-error"</#if>>
        <#if usernameHidden?? && messagesPerField.existsError('username','password')><p id="login-error" class="field-error">${kcSanitize(messagesPerField.getFirstError('username','password'))?no_esc}</p></#if>
      </div>
      <#if realm.rememberMe && !usernameHidden?? || realm.resetPasswordAllowed>
        <div class="form-options">
          <#if realm.rememberMe && !usernameHidden??><label><input type="checkbox" name="rememberMe" <#if login.rememberMe??>checked</#if>> Manter sessão iniciada</label></#if>
          <#if realm.resetPasswordAllowed><a href="${url.loginResetCredentialsUrl}">Esqueceste-te da palavra-passe?</a></#if>
        </div>
      </#if>
      <input type="hidden" name="credentialId" value="${(auth.selectedCredential!'')}">
      <button class="btn" type="submit" name="login">Entrar</button>
    </form>
  </#if>
  <#if realm.password && realm.registrationAllowed && !registrationDisabled??>
    <p class="footer">Ainda não tens conta? <a href="${url.registrationUrl}">Criar conta</a></p>
  </#if>
  <#if social.providers?? && social.providers?has_content>
    <div class="social-providers"><p>Ou entra com</p><#list social.providers as provider><a href="${provider.loginUrl}">${provider.displayName!provider.alias}</a></#list></div>
  </#if>
</@layout.page>
</#if>
