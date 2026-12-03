# MAD.U SET 3D — alterações (formato Ctrl+F / DE / PARA)

Botão **Pedir orçamento no WhatsApp** na etapa Resumo. Sobre a versão anterior que enviei.

**Copie inteiro:** `js/form.js`. **Edite à mão:** `js/ui.js`, `js/main.js` e `css/styles.css`, abaixo. Os demais arquivos não mudaram. O `js/config.js` do pacote já traz o seu número de WhatsApp.


---
## js/ui.js

### js/ui.js · alteração 1

**Ctrl+F: procure** `<div class="rowbtns stack"><button class="pri big" data-act="cart" ${total ? '' `

**DE:**
```js
  <div class="rowbtns stack"><button class="pri big" data-act="cart" ${total ? '' : 'disabled'}>Adicionar ao carrinho</button><button data-act="copy">Copiar configuração (JSON)</button><a class="btn" data-act="dl" download="madu-set.png" ${img ? `href="${img}"` : ''}>Baixar imagem</a><button class="ghost" data-act="reset">Reiniciar montagem</button></div>`;
```
**PARA:**
```js
  <div class="rowbtns stack"><button class="pri big wa" data-act="whats" ${total ? '' : 'disabled'}>Pedir orçamento no WhatsApp</button><button class="pri big cart" data-act="cart" ${total ? '' : 'disabled'}>Adicionar ao carrinho</button><button data-act="copy">Copiar configuração (JSON)</button><a class="btn" data-act="dl" download="madu-set.png" ${img ? `href="${img}"` : ''}>Baixar imagem</a><button class="ghost" data-act="reset">Reiniciar montagem</button></div>`;
```


---
## js/main.js

### js/main.js · alteração 1

**Ctrl+F: procure** `import { initAssistant } from './form.js';`

**DE:**
```js
import { initAssistant } from './form.js';
```
**PARA:**
```js
import { initAssistant, sendConfig } from './form.js';
```

### js/main.js · alteração 2

**Ctrl+F: procure** `toast('Configuração pronta. A integração com o carrinho da loja ainda precisa se`

**DE:** (nada; é uma inclusão logo DEPOIS dessa linha)

**PARA:** cole depois da linha encontrada:
```js
  whats: () => { if (!state.modules.some((m) => m.slots.some(Boolean))) return; sendConfig(state, (t, k, html) => toast(html ? t.replace(/<[^>]+>/g, '') : t, k)); },
```


---
## css/styles.css

### css/styles.css · alteração 1

**Ctrl+F: procure** ``

**DE:** (nada; é uma inclusão logo DEPOIS dessa linha)

**PARA:** cole depois da linha encontrada:
```css
/* resumo: pedir orçamento no WhatsApp */
.pri.big.wa{background:#25D366;color:#08301a} .pri.big.wa:hover:not(:disabled){background:#1fb859;color:#08301a}
.pri.big.cart{background:transparent;border:2px solid var(--text);color:var(--text)} .pri.big.cart:hover:not(:disabled){background:var(--text);color:var(--bg)}

```
