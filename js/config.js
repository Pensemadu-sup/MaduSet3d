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

// Combinar frações diferentes no MESMO módulo? Nos GLBs originais isso nunca acontece
// e o catálogo prevê uma peça "Divisória" que não foi enviada. Mantido desligado até confirmação.
export const ALLOW_MIXED_FRACTIONS = false;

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
export const BASES = [2, 3, 4, 6, 8, 10, 12];
export const AVAILABLE_BASES = [2, 3, 4, 8, 10, 12]; // 1 e 6 módulos: arquivos não enviados
export const BASE_DIMS = { // catálogo MAD.U (cm) e medida real do GLB (mm)
  1: { catalog: '—', note: 'modelo 3D não enviado' },
  2: { catalog: '14,5 × 19,3 cm' }, 3: { catalog: '22 × 19,3 cm' }, 4: { catalog: '29 × 19,3 cm' },
  6: { catalog: '22 × 39 cm', note: 'modelo 3D não enviado' },
  8: { catalog: '29 × 39 cm' }, 10: { catalog: '36 × 39 cm' }, 12: { catalog: '44 × 39 cm' },
};
export const ENGRAVING = { maxChars: 24, provisional: true };
export const FRACTIONS = { '1/3': { key: '3', label: '1/3' }, '1/5': { key: '5', label: '1/5' } };
export const MISSING_FRACTIONS = [{ label: '1/2', why: 'Os modelos 3D dos Open Sets 1/2 (60, 32, 25, 20, 15 mm, 22×22 e Blister) não foram enviados.' }];
