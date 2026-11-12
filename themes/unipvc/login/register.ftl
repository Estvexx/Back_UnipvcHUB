<#import "layout.ftl" as layout>
<@layout.page title="Criar conta" description="Começa com o teu e-mail institucional." kind="register">

    <form action="${url.registrationAction}" method="post" novalidate>

      <div class="field <#if messagesPerField.existsError('username')>has-error</#if>">
        <label for="username">Nome de utilizador</label>
        <input id="username"
              name="username"
              type="text"
              autocomplete="username"
              placeholder="O teu nome de utilizador"
              value="${(register.formData.username!'')}"
              required
              aria-invalid="<#if messagesPerField.existsError('username')>true<#else>false</#if>"
              <#if messagesPerField.existsError('username')>
                aria-describedby="username-error"
              </#if>>

        <#if messagesPerField.existsError('username')>
          <p id="username-error" class="field-error">
            ${kcSanitize(messagesPerField.get('username'))?no_esc}
          </p>
        </#if>
      </div>

      <div class="field <#if messagesPerField.existsError('email')>has-error</#if>">
        <label for="email">E-mail institucional</label>
        <input id="email" name="email" type="email" autocomplete="email"
               placeholder="nome@unipvc.pt" value="${(register.formData.email!'')}">
        <#if messagesPerField.existsError('email')>
          <p class="field-error">${kcSanitize(messagesPerField.get('email'))?no_esc}</p>
        </#if>
      </div>

      <div class="field <#if messagesPerField.existsError('password')>has-error</#if>">
        <label for="password">Palavra-passe</label>
        <input id="password" name="password" type="password" autocomplete="new-password"
               placeholder="Mínimo de 8 caracteres">
        <#if messagesPerField.existsError('password')>
          <p class="field-error">${kcSanitize(messagesPerField.get('password'))?no_esc}</p>
        </#if>
      </div>

      <div class="field <#if messagesPerField.existsError('password-confirm')>has-error</#if>">
        <label for="password-confirm">Confirmar palavra-passe</label>
        <input id="password-confirm" name="password-confirm" type="password" autocomplete="new-password"
               placeholder="Repete a palavra-passe">
        <#if messagesPerField.existsError('password-confirm')>
          <p class="field-error">${kcSanitize(messagesPerField.get('password-confirm'))?no_esc}</p>
        </#if>
      </div>

      <button class="btn" type="submit">Continuar</button>
    </form>

    <p class="footer">Já tens conta?<a href="${url.loginUrl}">Entrar</a></p>

</@layout.page>
