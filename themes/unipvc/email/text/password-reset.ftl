<#ftl output_format="plainText">
Redefine a tua palavra-passe<#if user.firstName?has_content>, ${user.firstName}</#if>

Recebemos um pedido para redefinir a palavra-passe da tua conta. Usa o link abaixo para escolheres uma nova palavra-passe:

${link}

Por segurança, este link é válido apenas durante ${linkExpirationFormatter(linkExpiration)}.

Se não pediste esta alteração, ignora este email. A tua palavra-passe não será alterada.
