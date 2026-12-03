# MAD.U SET 3D — alterações (formato Ctrl+F / DE / PARA)

Estas alterações são sobre a versão anterior que enviei (gravação por peça + assistente). Os arquivos já alterados estão nas pastas desta entrega.

**Copie inteiros (novos ou reescritos):** `js/planner.js`, `js/form.js`, `js/ampolas.js`. **Edite à mão:** `js/config.js` e `css/styles.css`, abaixo. Os demais arquivos não mudaram. `data/ampolas.exemplo.json` mostra o formato da tabela medicamento + ml (renomeie para `data/ampolas.json` quando tiver os dados).


---
## js/config.js

### js/config.js · alteração 1

**Ctrl+F: procure** `// Destino do pedido do assistente "Montar pela minha lista". Preencha quando ho`

**DE:**
```js
// Destino do pedido do assistente "Montar pela minha lista". Preencha quando houver: endpoint (POST JSON) e/ou WhatsApp (somente números, com DDI).
export const ASSISTANT = { endpoint: '', whatsapp: '', email: '' };
```
**PARA:**
```js
// Envio do pedido do assistente "Montar pela minha lista": planilha + WhatsApp.
export const ASSISTANT = {
  whatsapp: '',   // número da MAD.U só com dígitos e DDI (ex.: 5541999999999). Vazio: o WhatsApp abre para escolher o contato.
  message: 'Olá, desejo o valor do orçamento desse MAD.U SET.',
};
// Regra de escolha das peças: ampola menor pode ir em furo maior (usa a peça maior, com menos peças). Confirmar com a MAD.U.
export const PLANNER = { allowLargerHole: true };
```


---
## css/styles.css

### css/styles.css · alteração 1

**Ctrl+F: procure** ``

**DE:** (nada; é uma inclusão logo DEPOIS dessa linha)

**PARA:** cole depois da linha encontrada:
```css
/* assistente: tabela de ampolas, envio */
.r-top{grid-template-columns:30px 1.3fr .6fr 1fr 40px}
.auto{margin:0;padding:10px 12px;border-radius:12px;background:rgba(28,122,70,.12);color:var(--ok);font-size:13px;line-height:1.4} .auto b{display:block}
.lnk{justify-self:start;font-size:12.5px;color:var(--lilac-d);text-decoration:underline;min-height:36px} .msg a{color:var(--lilac-d);font-weight:600}
@media (max-width:700px){.r-top{grid-template-columns:30px 1fr 40px} .r-top .f-ml{grid-column:2/3;grid-row:2} .r-top .f-str{grid-column:2/3;grid-row:3}}

```
