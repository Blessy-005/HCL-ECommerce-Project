export interface OrderItem {
  orderItemId: number;
  productId: number;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface PlaceOrderRequest {
  deliveryAddress: string;
}

export interface OrderResponse {
  orderId: number;
  orderDate: string;
  totalAmount: number;
  status: string;
  deliveryAddress?: string;
  paymentStatus?: string | null;
  items: OrderItem[];
}

export interface OrderListItem {
  orderId: number;
  orderDate: string;
  totalAmount: number;
  status: string;
  deliveryAddress?: string;
  paymentStatus?: string | null;
  itemCount: number;
}

export interface CancelOrderResponse {
  orderId: number;
  status: string;
  message: string;
}
