<#import "layout.ftl" as layout>
<#assign showUpdateMessage = !(message?? && (message.summary == msg("resetPasswordMessage") || message.summary == msg("updatePasswordMessage")))>
<@layout.page title="Atualizar palavra-passe" description="Escolhe uma nova palavra-passe para a tua conta." kind="update-password" showMessage=showUpdateMessage>
  <form id="kc-passwd-update-form" action="${url.loginAction}" method="post">
    <div class="field <#if messagesPerField.existsError('password')>has-error</#if>">
      <label for="password-new">Nova palavra-passe</label>
      <input id="password-new" name="password-new" type="password" autocomplete="new-password" placeholder="Nova palavra-passe" autofocus aria-invalid="${messagesPerField.existsError('password')?c}" <#if messagesPerField.existsError('password')>aria-describedby="password-new-error"</#if>>
      <#if messagesPerField.existsError('password')><p id="password-new-error" class="field-error">${kcSanitize(messagesPerField.get('password'))?no_esc}</p></#if>
    </div>
    <div class="field <#if messagesPerField.existsError('password-confirm')>has-error</#if>">
      <label for="password-confirm">Confirmar palavra-passe</label>
      <input id="password-confirm" name="password-confirm" type="password" autocomplete="new-password" placeholder="Repete a palavra-passe" aria-invalid="${messagesPerField.existsError('password-confirm')?c}" <#if messagesPerField.existsError('password-confirm')>aria-describedby="password-confirm-error"</#if>>
      <#if messagesPerField.existsError('password-confirm')><p id="password-confirm-error" class="field-error">${kcSanitize(messagesPerField.get('password-confirm'))?no_esc}</p></#if>
    </div>
    <label class="session-option"><input type="checkbox" id="logout-sessions" name="logout-sessions" value="on" checked> Sair dos outros dispositivos</label>
    <button class="btn" type="submit" name="login">Confirmar</button>
    <#if isAppInitiatedAction??><button class="secondary-btn" type="submit" name="cancel-aia" value="true">Cancelar</button></#if>
  </form>
  <#if !isAppInitiatedAction?? && url.loginUrl?has_content>
    <p class="footer"><a href="${url.loginUrl}">Voltar ao início de sessão</a></p>
  </#if>
</@layout.page>
