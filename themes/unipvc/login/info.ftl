<#import "layout.ftl" as layout>
<#if messageHeader??>
  <#assign infoTitle = msg(messageHeader)>
<#else>
  <#assign infoTitle = "Informação">
</#if>
<@layout.page title=infoTitle description="" kind="reset" showIntro=false showMessage=false>
  <section class="auth-info" aria-labelledby="auth-info-title">
    <h1 id="auth-info-title">${kcSanitize(infoTitle)?no_esc}</h1>
    <p>${kcSanitize(message.summary)?no_esc}<#if requiredActions??><#list requiredActions>: <strong><#items as reqActionItem>${kcSanitize(msg("requiredAction.${reqActionItem}"))?no_esc}<#sep>, </#items></strong></#list></#if></p>
    <#if !skipLink??>
      <#if pageRedirectUri?has_content>
        <p class="auth-info-action"><a href="${pageRedirectUri}">${msg("backToApplication")}</a></p>
      <#elseif actionUri?has_content>
        <p class="auth-info-action"><a href="${actionUri}">${msg("proceedWithAction")}</a></p>
      <#elseif (client.baseUrl)?has_content>
        <p class="auth-info-action"><a href="${client.baseUrl}">${msg("backToApplication")}</a></p>
      </#if>
    </#if>
  </section>
</@layout.page>
