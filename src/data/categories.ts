// Categorias de planejamento. As metas somam R$ 1.600 e são uma SUPOSIÇÃO inicial
// (baseada em uma compra real e na lista padrão, incluindo Higiene). Editáveis em Ajustes.
export interface CategoryDef {
  id: string;
  name: string;
  icon: string;
  budget: number;
  /** ordem de corte quando o orçamento estoura: maior = cortar primeiro */
  cutOrder: number;
}

export const CATEGORIES: CategoryDef[] = [
  { id: 'proteinas', name: 'Proteínas', icon: '🥩', budget: 330, cutOrder: 2 },
  { id: 'mercearia', name: 'Mercearia', icon: '🍚', budget: 330, cutOrder: 1 },
  { id: 'cafe', name: 'Café da manhã e laticínios', icon: '🥛', budget: 220, cutOrder: 3 },
  { id: 'hortifruti', name: 'Hortifruti', icon: '🥬', budget: 160, cutOrder: 2 },
  { id: 'limpeza', name: 'Limpeza', icon: '🧴', budget: 220, cutOrder: 4 },
  { id: 'higiene', name: 'Higiene', icon: '🪥', budget: 180, cutOrder: 3 },
  { id: 'temperos', name: 'Temperos e molhos', icon: '🧂', budget: 30, cutOrder: 5 },
  { id: 'bebidas', name: 'Bebidas e extras', icon: '🍺', budget: 90, cutOrder: 6 },
  { id: 'lanches', name: 'Lanches, doces e congelados', icon: '🍿', budget: 40, cutOrder: 7 },
];

export const OTHER_CATEGORY: CategoryDef = { id: 'outros', name: 'Outros', icon: '📦', budget: 0, cutOrder: 8 };

export function categoryById(id: string, list: CategoryDef[] = CATEGORIES): CategoryDef {
  return list.find((c) => c.id === id) ?? OTHER_CATEGORY;
}
