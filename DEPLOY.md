# Hospedar o LockCard no Render

## Preparar o repositório

Envie o repositório da pasta `html` para um repositório Git remoto. O arquivo `.env` já está no `.gitignore`; não o remova nem publique a `DATABASE_URL`.

## Criar o serviço

1. No Render, escolha **New > Blueprint** e conecte o repositório.
2. O Render encontrará `render.yaml` e criará o serviço web Node.js.
3. Quando solicitado, informe `DATABASE_URL` usando a URL de conexão do PostgreSQL. Ela deve ser cadastrada como variável secreta no painel do Render, nunca no código.
4. Aguarde o deploy e teste `https://SUA-URL.onrender.com/api/auth/me`. Sem sessão, a resposta esperada é `{"account":null}`.

O mesmo serviço entrega o site e a API. O Render define `PORT`; o servidor já usa essa variável.

## Apontar o app Flutter

Use a URL HTTPS criada pelo Render ao executar o app:

```powershell
flutter run -d 0088679156 --dart-define=LOCKCARD_API_URL=https://SUA-URL.onrender.com
```

Substitua `SUA-URL` pelo domínio real do serviço. Não use `adb reverse` nessa configuração hospedada.

## Observações

- O plano gratuito pode suspender o serviço quando fica sem tráfego; a primeira chamada depois da suspensão pode demorar e exceder o timeout atual de 15 segundos do app.
- As sessões de login ficam na memória do processo Node. Se o serviço reiniciar, será necessário entrar novamente. Para escalar ou manter sessões após reinícios, será preciso armazená-las em um serviço persistente.