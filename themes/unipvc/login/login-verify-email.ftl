<#import "layout.ftl" as layout>
<@layout.page title="Verifica o teu email" description="Confirma o teu endereço de email para ativares a tua conta." kind="reset">
  <section class="verify-email" aria-label="Verificação de email">
    <#if verifyEmail??>
      <p>Enviámos um email com instruções para <strong>${verifyEmail}</strong>.</p>
    <#elseif isAppInitiatedAction??>
      <p>Enviaremos as instruções de confirmação para <strong>${(user.email!'')}</strong>.</p>
    <#else>
      <p>Enviámos um email com instruções para confirmares o teu endereço.</p>
    </#if>

    <#if isAppInitiatedAction??>
      <form action="${url.loginAction}" method="post">
        <button class="btn" type="submit"><#if verifyEmail??>Reenviar email<#else>Enviar email</#if></button>
        <button class="secondary-btn" type="submit" name="cancel-aia" value="true" formnovalidate>Cancelar</button>
      </form>
    <#else>
      <p>Se o email demorar a chegar, verifica a pasta de spam.</p>
      <p class="verify-email-resend">Não recebeste o email? <a href="${url.loginAction}" data-single-action>Reenviar email</a></p>
      <#if url.loginRestartFlowUrl?has_content>
        <p class="footer"><a href="${url.loginRestartFlowUrl}">Voltar ao início de sessão</a></p>
      <#elseif url.loginUrl?has_content>
        <p class="footer"><a href="${url.loginUrl}">Voltar ao início de sessão</a></p>
      </#if>
    </#if>
  </section>
</@layout.page>
