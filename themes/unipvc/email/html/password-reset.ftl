<#import "template.ftl" as layout>
<@layout.emailLayout>
  <h1 style="margin:0 0 12px 0;font-size:24px;line-height:30px;font-weight:700;color:#FFFFFF;">
    Redefine a tua palavra-passe<#if user.firstName?has_content>, ${user.firstName}</#if>
  </h1>

  <p style="margin:0 0 28px 0;font-size:15px;line-height:24px;color:#8A8A90;">
    Recebemos um pedido para redefinir a palavra-passe da tua conta. Clica no botão abaixo para escolheres uma nova palavra-passe.
  </p>

  <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto 28px auto;">
    <tr>
      <td align="center" bgcolor="#FFCC00" style="background-color:#FFCC00;border-radius:10px;">
        <a href="${link}" target="_blank"
           style="display:inline-block;padding:14px 36px;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;font-weight:700;color:#161616;text-decoration:none;border-radius:10px;">
          Redefinir palavra-passe
        </a>
      </td>
    </tr>
  </table>

  <p style="margin:0 0 20px 0;font-size:13px;line-height:20px;color:#8A8A90;">
    Por segurança, este link é válido apenas durante <strong style="color:#FFAB0F;">${linkExpirationFormatter(linkExpiration)}</strong>.
  </p>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    <tr><td height="1" bgcolor="#383838" style="background-color:#383838;font-size:0;line-height:0;">&nbsp;</td></tr>
  </table>

  <p style="margin:20px 0 6px 0;font-size:12px;line-height:18px;color:#8A8A90;">
    O botão não funcionou? <a href="${link}" target="_blank" style="color:#FFCC00;text-decoration:underline;font-weight:700;">Clica aqui</a> para redefinires a palavra-passe.
  </p>
  <p style="margin:12px 0 0 0;font-size:12px;line-height:18px;color:#8A8A90;">
    Se não pediste esta alteração, ignora este email. A tua palavra-passe não será alterada.
  </p>
</@layout.emailLayout>
