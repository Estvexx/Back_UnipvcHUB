<#import "layout.ftl" as layout>
<#assign expiredLink = message?? && (message.summary == msg("expiredActionTokenNoSessionMessage") || message.summary == msg("expiredActionTokenSessionExistsMessage"))>
<#if expiredLink>
  <#assign errorTitle = "Ligação expirada">
<#else>
  <#assign errorTitle = msg("errorTitle")>
</#if>
<@layout.page title=errorTitle description="" kind="reset" showIntro=false showMessage=false>
  <section class="auth-info" aria-labelledby="auth-error-title">
    <h1 id="auth-error-title">${kcSanitize(errorTitle)?no_esc}</h1>
    <#if expiredLink>
      <p>Esta ligação já não é válida. Volta à aplicação e pede uma nova ligação para continuares.</p>
    <#else>
      <p>${kcSanitize(message.summary)?no_esc}</p>
    </#if>
    <#if traceId??>
      <p id="traceId">${kcSanitize(msg("traceIdSupportMessage", traceId))?no_esc}</p>
    </#if>
    <#if !skipLink?? && client?? && client.baseUrl?has_content>
      <p class="auth-info-action"><a id="backToApplication" href="${client.baseUrl}">${msg("backToApplication")}</a></p>
    </#if>
  </section>
</@layout.page>
