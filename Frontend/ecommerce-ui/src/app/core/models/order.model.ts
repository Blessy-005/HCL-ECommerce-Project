export interface OrderItem {
  orderItemId: number;
  productId: number;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface OrderResponse {
  orderId: number;
  orderDate: string;
  totalAmount: number;
  status: string;
  items: OrderItem[];
}

export interface OrderListItem {
  orderId: number;
  orderDate: string;
  totalAmount: number;
  status: string;
  itemCount: number;
}

export interface CancelOrderResponse {
  orderId: number;
  status: string;
  message: string;
}
