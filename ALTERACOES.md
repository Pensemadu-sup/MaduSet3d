# MAD.U SET 3D — alterações (formato Ctrl+F / DE / PARA)

O pedido de orçamento agora envia planilha + foto da vista superior. Sobre a versão anterior que enviei.

**Copie inteiro:** `js/form.js`. **Edite à mão:** `js/main.js`, abaixo. Os demais arquivos não mudaram.


---
## js/main.js

### js/main.js · alteração 1

**Ctrl+F: procure** `async function restore(b) { state.modules = b.modules; await applyBase(b.base); `

**DE:** (nada; é uma inclusão logo DEPOIS dessa linha)

**PARA:** cole depois da linha encontrada:
```js

/** Foto da vista superior (sem seleção), em PNG com o fundo laranja da MAD.U; a câmera volta como estava. */
async function topPhoto() {
  const v = viewer, pos = v.camera.position.clone(), tg = v.controls.target.clone(), view = v.currentView;
  await v.sync({ ...state, selection: null }); v.setView('top', false);
  const url = v.snapshot();
  v.camera.position.copy(pos); v.controls.target.copy(tg); v.controls.update(); v.currentView = view; v.sync(state);
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d');
  g.fillStyle = '#F39227'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0);
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  return new File([blob], 'madu-set-vista-superior.png', { type: 'image/png' });
}
```

### js/main.js · alteração 2

**Ctrl+F: procure** `whats: () => { if (!state.modules.some((m) => m.slots.some(Boolean))) return; se`

**DE:**
```js
  whats: () => { if (!state.modules.some((m) => m.slots.some(Boolean))) return; sendConfig(state, (t, k, html) => toast(html ? t.replace(/<[^>]+>/g, '') : t, k)); },
```
**PARA:**
```js
  whats: async () => {
    if (!state.modules.some((m) => m.slots.some(Boolean))) return;
    let photo = null; try { photo = await topPhoto(); } catch (e) { console.error(e); }
    sendConfig(state, (t, k, html) => toast(html ? t.replace(/<[^>]+>/g, '') : t, k), photo ? [photo] : []);
  },
```
