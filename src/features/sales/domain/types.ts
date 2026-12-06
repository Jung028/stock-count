export interface NewSale {
  menuItemSizeId: number;
  quantity: number;
}

export interface Sale extends NewSale {
  id: string;
  createdAt: Date;
}
