export interface MenuItem {
  id: number;
  name: string;
}

export interface MenuItemSize {
  id: number;
  menuItemId: number;
  label: string;
  sortOrder: number;
}

export interface NewRecipeLine {
  stockItemId: number;
  amount: number;
}

export interface RecipeLine extends NewRecipeLine {
  id: number;
  menuItemSizeId: number;
}

export interface RecipeLineWithItem extends RecipeLine {
  stockItemName: string;
  unit: string;
}

export interface MenuItemSizeWithRecipe extends MenuItemSize {
  recipe: RecipeLineWithItem[];
}

export interface MenuItemWithSizes extends MenuItem {
  sizes: MenuItemSizeWithRecipe[];
}
