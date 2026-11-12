<#macro emailLayout>
<!DOCTYPE html>
<html lang="pt">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="dark">
  <meta name="supported-color-schemes" content="dark">
</head>
<body style="margin:0;padding:0;background-color:#050505;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#050505" style="background-color:#050505;">
    <tr>
      <td align="center" style="padding:40px 16px;">

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
          <!-- Marca -->
          <tr>
            <td align="center" style="padding:0 0 24px 0;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:22px;font-weight:800;letter-spacing:0.5px;color:#FFFFFF;">
              UNIPVC<span style="color:#FFCC00;"> Hub</span>
            </td>
          </tr>

          <!-- Cartão -->
          <tr>
            <td bgcolor="#222226" style="background-color:#222226;border:1px solid #383838;border-radius:16px;overflow:hidden;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr><td height="4" bgcolor="#FFCC00" style="background-color:#FFCC00;font-size:0;line-height:0;">&nbsp;</td></tr>
                <tr>
                  <td style="padding:36px 32px;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#FFFFFF;">
                    <#nested>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Rodapé -->
          <tr>
            <td align="center" style="padding:24px 16px 0 16px;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;line-height:18px;color:#8A8A90;">
              Recebeste este email porque te registaste no UNIPVC Hub.<br>
              Se não foste tu, ignora esta mensagem.
            </td>
          </tr>
        </table>

      </td>
    </tr>
  </table>
</body>
</html>
</#macro>
