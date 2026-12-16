// Constantes medidas nos GLBs originais (mm). Nada aqui é estimado: ver README.md > "Origem dos números".
export const MODULE = {
  outerW: 72.4,      // largura externa do módulo (X)
  outerD: 192.87,    // profundidade externa do módulo (Z)
  wall: 2.75,        // parede medida no topo (corte do GLB de 2 módulos)
  innerD: 187.37,    // 192.87 - 2 × 2.75: cavidade útil ao longo de Z
  h: 21.0,
};
// Tolerância de medição (resolução da rasterização = 0,125 mm)
export const TOL = 0.1;

// Combinar frações diferentes no MESMO módulo: vale a SOMA das profundidades (ex.: 2 × 1/6 no lugar de 1 × 1/3;
// 1/3 + 1/2 juntos). O catálogo prevê uma peça "Divisória" que não foi enviada: o espaço que sobra fica vazio.
// Para voltar à regra antiga (uma fração por módulo), troque para false.
export const ALLOW_MIXED_FRACTIONS = true;

// Cores do catálogo (amostradas do material de referência enviado pela MAD.U).
export const COLORS = [
  { id: 'branco',   name: 'Branco',   hex: '#F6F5F2' },
  { id: 'cinza',    name: 'Cinza',    hex: '#858483' },
  { id: 'preto',    name: 'Preto',    hex: '#1B1A1B' },
  { id: 'azul',     name: 'Azul',     hex: '#026C94' },
  { id: 'verde',    name: 'Verde',    hex: '#018B42' },
  { id: 'amarelo',  name: 'Amarelo',  hex: '#ECC20B' },
  { id: 'laranja',  name: 'Laranja',  hex: '#DE7116' },
  { id: 'vermelho', name: 'Vermelho', hex: '#D31C1F' },
  { id: 'lilas',    name: 'Lilás',    hex: '#9F629B' },
  { id: 'azul-l',   name: 'Azul c/ listras',    hex: '#026C94', stripe: '#00314F' },
  { id: 'laranja-l',name: 'Laranja c/ listras', hex: '#DE7116', stripe: '#4A2300' },
  { id: 'lilas-l',  name: 'Lilás c/ listras',   hex: '#9F629B', stripe: '#3A1A47' },
];
export const BASE_COLOR = '#F3F1ED';   // bases brancas, como nas fotos de produto (GLB traz cinza escuro)
// Só existem estes tamanhos de base. A expansão automática pula para o próximo (4 → 6, nunca 5).
export const BASES = [1, 2, 3, 4, 6, 8, 10, 12];
export const AVAILABLE_BASES = BASES;
export const PROVISIONAL_BASES = [1, 6]; // 6 módulos: GLB não enviado; montado com 2 placas originais de 3 módulos
export const BASE_DIMS = { // catálogo MAD.U
  1: { catalog: '7,2 × 19,3 cm', note: 'montagem provisória' }, 2: { catalog: '14,5 × 19,3 cm' }, 3: { catalog: '22 × 19,3 cm' }, 4: { catalog: '29 × 19,3 cm' },
  6: { catalog: '22 × 39 cm', note: 'montagem provisória' },
  8: { catalog: '29 × 39 cm' }, 10: { catalog: '36 × 39 cm' }, 12: { catalog: '44 × 39 cm' },
};
// Gravação do nome na faixa superior de cada Open Set (vista de cima). TUDO provisório (a MAD.U ainda não confirmou):
// não há limite de caracteres; o texto diminui para caber (até 2 linhas) e o sistema só avisa se a fonte ficar pequena.
export const ENGRAVING = { provisional: true, margin: 1.2, maxFontMm: 5, minFontMm: 2.2, maxLines: 2, lineGap: 1.12, sampleChars: 'Dipirona sódica 500 mg' };
// Envio do pedido do assistente "Montar pela minha lista": planilha + WhatsApp.
export const ASSISTANT = {
  whatsapp: '5541995993468',   // número da MAD.U só com dígitos e DDI (ex.: 5541999999999). Vazio: o WhatsApp abre para escolher o contato.
  message: 'Olá, desejo o valor do orçamento desse MAD.U SET.',
};
// Regra de escolha das peças: ampola menor pode ir em furo maior (usa a peça maior, com menos peças). Confirmar com a MAD.U.
export const PLANNER = { allowLargerHole: true };
// Divisão em sets menores: quando um kit tem `aPartirDe` módulos ou mais, o cliente pode escolher sets de 4 ou de 2 módulos.
// padrao: 0 = um set só (automático); 4 ou 2 = já divide assim.
export const DIVIDIR = { aPartirDe: 8, tamanhos: [4, 2], padrao: 0 };
// Frações do módulo: peças por módulo, passo entre peças (mm, medido nos GLBs / arquivos enviados) e profundidade.
export const FRACTIONS = {
  '1/2': { slots: 2, pitch: 93.7, depth: 93.61 },
  '1/3': { slots: 3, pitch: 62.6, depth: 62.46 },
  '1/5': { slots: 5, pitch: 37.5, depth: 37.37 },
  '1/6': { slots: 6, pitch: 31.2, depth: 31.16 },
};
export const MAX_SLOTS = 6;
export const MISSING_FRACTIONS = [];
